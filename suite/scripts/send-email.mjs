// Send email: `node scripts/send-email.mjs [email id] [to] [subject]` (gated: send; the only action that gets
// SMTP_PASSWORD, GMAIL_APP_PASSWORD and RESEND_API_KEY). It sends by your mail server, Gmail or Resend, whichever is
// connected in Halfdesk (lib/mail.mjs). With an id it sends that email (draft or scheduled); without, every scheduled
// email whose send_on is today or earlier. The rules are checked here, in code, for each email: an address that's
// missing or bad, on the do-not-contact list, or marked invalid; a person who opted out, replied or was disqualified;
// a draft that reads like AI or still has a placeholder; the daily cap; and a second email to one person within 20
// hours. Each email that goes out gets the opt-out line and the postal address, follow-ups thread under the step
// before, and the timeline and the person are updated. With one email, `to` and `subject` are what the approval
// showed: the send refuses when the email no longer matches them, so what you approved is what goes out.
import { checkVoice, hasPlaceholder } from './lib/voice.mjs';
import { NO_TRANSPORT, TRANSPORT_NAMES, mailSettings, openMailer } from './lib/mail.mjs';
import {
  changeSet, clean, cleanEmail, dayOf, emailDomain, fail, filled, finish, isEmail, nowStamp, parameters, parseDate, plural,
  postalAddressOf, readProfile, readRecords, rowsOf, today, upsert,
} from './lib/records.mjs';

const OPT_OUT = "If this isn't relevant, reply 'no thanks' and I won't email again.";
/** A body that already says how to opt out (the writer usually adds its own line): no second one is added. */
const OPTED_OUT_LINE = /no,? thanks|won['’]?t (?:email|write|follow up|reach out|contact)|will not (?:email|write|follow up)|not relevant|isn['’]?t relevant|unsubscribe|opt[- ]?out|stop (?:emailing|writing)|take you off|off (?:my|the|our) list|rather not hear/i;
const MIN_VOICE = 60;
const GAP_HOURS = 20;

const id = clean(process.argv[2]);
const approvedTo = cleanEmail(process.argv[3]);
const approvedSubject = clean(process.argv[4]);
const records = readRecords();
const changes = changeSet(records);
const emails = rowsOf(records, 'emails');
const people = new Map(rowsOf(records, 'people').map((row) => [row.id, row]));
const companies = new Map(rowsOf(records, 'companies').map((row) => [row.id, row]));
const dnc = rowsOf(records, 'dnc').map((row) => String(row.value ?? row.id ?? '').trim().toLowerCase()).filter(Boolean);
const params = parameters();
const cap = Math.max(0, Math.floor(Number(params.daily_cap) || 0));
const profile = readProfile() ?? {};
const address = postalAddressOf(params, profile);
const day = today();

// What goes out this run.
let targets;
if (id) {
  const email = emails.find((row) => row.id === id);
  if (!email) fail(`There's no email "${id}". Nothing was sent.`);
  if (email.status !== 'draft' && email.status !== 'scheduled') fail(`"${email.subject || id}" is ${email.status}, so it isn't sent again. Nothing was sent.`);
  const mismatch = approvedMismatch(email, approvedTo, approvedSubject);
  if (mismatch) fail(mismatch);
  targets = [email];
} else {
  targets = emails
    .filter((row) => row.status === 'scheduled' && (!filled(row.send_on) || dayOf(row.send_on) <= day))
    .sort((a, b) => String(a.send_on ?? '').localeCompare(String(b.send_on ?? '')) || (Number(a.step) || 1) - (Number(b.step) || 1));
}
/** Why an email no longer matches what its approval showed, or null when it does (or the approval showed nothing). */
function approvedMismatch(email, to, subject) {
  if (to && cleanEmail(email.to) !== to) return `This email now goes to ${email.to || 'no address'}, not ${to} as approved. Nothing was sent: send it again to approve the new address.`;
  if (subject && clean(email.subject) !== subject) return `"${email.subject || '(no subject)'}" was edited after you approved "${subject}". Nothing was sent: send it again to approve this version.`;
  return null;
}

if (targets.length === 0) finish('No scheduled emails are due today. Nothing was sent.', { sent: 0, results: [] });
else await main();

async function main() {
  let settings;
  try {
    // Waits while the person connects a way to send, when none is connected yet.
    settings = await mailSettings({ senderName: profile.name });
  } catch (error) {
    fail(`Halfdesk couldn't reach your mail connection: ${error.message} Nothing was sent.`);
  }
  if (!settings) fail(NO_TRANSPORT);
  if (!settings.from) fail(settings.kind === 'resend' ? 'Resend needs a sender on a domain you verified there: set "Send as" in Connect. Nothing was sent.' : 'SMTP needs a From address or an SMTP user: add one in Connect. Nothing was sent.');

  // Sends already made: today's count, and the latest per person (and per address).
  const sentRows = emails.filter((row) => (row.status === 'sent' || row.status === 'replied') && filled(row.sent_at));
  let sentToday = sentRows.filter((row) => dayOf(row.sent_at) === day).length;
  const lastSent = new Map();
  const noteSent = (key, at) => {
    if (!key) return;
    const time = parseDate(at)?.getTime() ?? 0;
    if (time > (lastSent.get(key) ?? 0)) lastSent.set(key, time);
  };
  for (const row of sentRows) {
    noteSent(row.person, row.sent_at);
    noteSent(cleanEmail(row.to), row.sent_at);
  }

  const results = [];
  const record = (email, outcome, reason, fields = {}) => {
    results.push({ id: email.id, to: email.to ?? '', subject: email.subject ?? '', outcome, reason });
    if (outcome !== 'sent') changes.set('emails', email.id, { ...fields, error: reason });
  };
  const refuse = (email, reason) => record(email, 'failed', reason, { status: 'failed' });
  const stop = (email, reason) => record(email, 'stopped', reason, { status: 'stopped' });
  const hold = (email, reason) => record(email, 'held', reason);

  let mailer = null;
  let broken = null;
  try {
    for (const email of targets) {
      if (broken) {
        hold(email, `Not tried: ${broken}`);
        continue;
      }
      const to = cleanEmail(email.to);
      const person = people.get(email.person) ?? null;
      const company = companies.get(email.company) ?? companies.get(person?.company) ?? null;
      const domain = emailDomain(to);

      if (!to) {
        refuse(email, 'No address in To.');
        continue;
      }
      if (!isEmail(to)) {
        refuse(email, `"${email.to}" isn't a valid address.`);
        continue;
      }
      if (dnc.includes(to) || dnc.some((value) => !value.includes('@') && (domain === value || domain.endsWith(`.${value}`)))) {
        stop(email, `${to} is on the do-not-contact list.`);
        continue;
      }
      const status = person?.status;
      if (status === 'do not contact') {
        stop(email, `${person.name} asked not to be contacted.`);
        continue;
      }
      if (status === 'disqualified') {
        refuse(email, `${person.name} is disqualified.`);
        continue;
      }
      if ((status === 'replied' || status === 'meeting') && !conversation(email)) {
        stop(email, `${person.name} already replied, so the sequence stops. Answer them yourself, or as a "reply" email.`);
        continue;
      }
      if (person?.email_status === 'invalid' && cleanEmail(person.email) === to) {
        refuse(email, `${to} is marked invalid.`);
        continue;
      }
      if (hasPlaceholder(`${email.subject ?? ''}\n${email.body ?? ''}`)) {
        refuse(email, 'It still has a placeholder to fill in.');
        continue;
      }
      const voice = checkVoice(email, { person, company, length: params.length });
      if (voice.score < MIN_VOICE) {
        refuse(email, `It reads ${voice.score}/100 (under ${MIN_VOICE}): ${voice.flags.join(', ')}. Rewrite it, then schedule it again.`);
        changes.set('emails', email.id, { flags: voice.flags.join(', '), voice: voice.score });
        continue;
      }
      if (sentToday >= cap) {
        hold(email, `Held: today's cap of ${cap} emails is reached. It goes out on a later run.`);
        continue;
      }
      const last = Math.max(lastSent.get(email.person) ?? 0, lastSent.get(to) ?? 0);
      if (last && Date.now() - last < GAP_HOURS * 3_600_000) {
        hold(email, `Held: ${person?.name ?? to} got an email in the last ${GAP_HOURS} hours. It goes out on a later run.`);
        continue;
      }

      // Threading: a follow-up goes under the step before it, with step 1's subject.
      const step = Number(email.step) || 1;
      let subject = clean(email.subject);
      let inReplyTo = null;
      let references = null;
      if (step > 1 && filled(email.sequence)) {
        const thread = emails
          .filter((row) => row.id !== email.id && row.sequence === email.sequence && (row.person === email.person || cleanEmail(row.to) === to))
          .map((row) => changes.get('emails', row.id))
          .sort((a, b) => (Number(a.step) || 1) - (Number(b.step) || 1));
        const before = thread.filter((row) => (Number(row.step) || 1) < step);
        const previous = before.at(-1);
        if (previous && (previous.status === 'draft' || previous.status === 'scheduled')) {
          hold(email, `Held: step ${Number(previous.step) || 1} of this sequence hasn't gone out yet.`);
          continue;
        }
        const first = before.find((row) => (Number(row.step) || 1) === 1);
        if (first && filled(first.subject)) subject = `Re: ${clean(first.subject).replace(/^re:\s*/i, '')}`;
        const ids = before.filter((row) => filled(row.message_id) && String(row.message_id).startsWith('<')).map((row) => row.message_id);
        if (ids.length > 0) {
          inReplyTo = ids.at(-1);
          references = ids.join(' ');
        }
      }

      const text = withFooter(String(email.body ?? '').trimEnd(), conversation(email));
      mailer ??= openMailer(settings);
      let sent;
      try {
        sent = await mailer.send({ id: email.id, to, subject, text, inReplyTo, references });
      } catch (error) {
        if (error.fatal) {
          broken = error.message;
          hold(email, `Not sent: ${error.message}`);
        } else refuse(email, `The mail server refused it: ${error.message}`);
        continue;
      }

      const at = nowStamp();
      changes.set('emails', email.id, { status: 'sent', sent_at: at, message_id: sent.messageId, error: null, subject, to });
      upsert('activities', undefined, {
        kind: 'email out',
        at,
        ...(person ? { person: person.id } : {}),
        ...(filled(email.company ?? person?.company) ? { company: email.company ?? person.company } : {}),
        ...(filled(email.deal) ? { deal: email.deal } : {}),
        subject,
        summary: clean(email.body).slice(0, 280),
      });
      if (person) {
        const update = { last_touch: day };
        if (person.status === 'new' || person.status === 'ready') update.status = 'in sequence';
        changes.set('people', person.id, update);
      }
      sentToday += 1;
      noteSent(email.person, at);
      noteSent(to, at);
      results.push({ id: email.id, to, subject, outcome: 'sent', reason: null });
    }
  } finally {
    mailer?.close();
  }

  changes.commit();
  const count = (outcome) => results.filter((result) => result.outcome === outcome).length;
  const sent = count('sent');
  const refused = count('failed') + count('stopped');
  const held = count('held');
  const parts = [`Sent ${plural(sent, 'email')}${sent > 0 ? ` by ${TRANSPORT_NAMES[settings.kind]}` : ''}`];
  if (refused > 0) {
    const reasons = results.filter((result) => result.outcome === 'failed' || result.outcome === 'stopped').map((result) => result.reason);
    parts.push(`refused ${refused} (${reasons.slice(0, 2).join(' ')}${reasons.length > 2 ? ' …' : ''})`);
  }
  if (held > 0) parts.push(`held ${held} for a later run`);
  const warning = sent > 0 && !address ? ' Add your postal address in Settings, under Preferences: cold email needs it.' : '';
  finish(`${parts.join('; ')}.${warning}`, { sent, refused, held, results });
}

/**
 * True for an email in a conversation the person is already in, rather than a cold sequence: an answer to their reply
 * (sequence "reply"), a call follow-up (sequence "call follow-up", from the call-summary skill), or an email about a
 * deal. Those still go to people who replied or have a meeting, and get no opt-out line.
 */
function conversation(email) {
  const sequence = String(email.sequence ?? '').trim().toLowerCase();
  return sequence === 'reply' || sequence === 'call follow-up' || filled(email.deal);
}

/** The body with the postal address under it, and the opt-out line only when the body has none of its own. */
function withFooter(body, isConversation) {
  const lines = [];
  // Every email gets the address; a cold one gets the opt-out line when the writer didn't put one in.
  if (!isConversation && !OPTED_OUT_LINE.test(body)) lines.push(OPT_OUT);
  if (address && !clean(body).toLowerCase().includes(clean(address).toLowerCase())) lines.push(address);
  return lines.length > 0 ? `${body}\n\n${lines.join('\n')}` : body;
}
