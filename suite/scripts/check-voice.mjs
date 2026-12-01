// Check voice: `node scripts/check-voice.mjs [email id]` (quick). Runs the voice rules (lib/voice.mjs) on one email, or
// on every email with status draft or scheduled, and writes `flags` (a short list) and `voice` (0-100, 100 reads
// human) on each row. send-email refuses an email that scores under 60 or still has a placeholder.
import { changeSet, clean, fail, finish, parameters, plural, readRecords, rowsOf } from './lib/records.mjs';
import { checkVoice } from './lib/voice.mjs';

const id = clean(process.argv[2]);
const records = readRecords();
const changes = changeSet(records);
const emails = rowsOf(records, 'emails');
const people = new Map(rowsOf(records, 'people').map((row) => [row.id, row]));
const companies = new Map(rowsOf(records, 'companies').map((row) => [row.id, row]));
const { length } = parameters();

let targets;
if (id) {
  const email = emails.find((row) => row.id === id);
  if (!email) fail(`There's no email "${id}".`);
  targets = [email];
} else {
  targets = emails.filter((row) => row.status === 'draft' || row.status === 'scheduled');
}

const results = [];
for (const email of targets) {
  const person = people.get(email.person) ?? null;
  const company = companies.get(email.company) ?? companies.get(person?.company) ?? null;
  const result = checkVoice(email, { person, company, length });
  changes.set('emails', email.id, { flags: result.flags.join(', '), voice: result.score });
  results.push({ id: email.id, subject: email.subject ?? '', score: result.score, flags: result.flags });
}
changes.commit();

const low = results.filter((result) => result.score < 60);
const flagged = results.filter((result) => result.flags.length > 0);
let summary;
if (results.length === 0) summary = 'No drafts or scheduled emails to check.';
else if (id) {
  const [one] = results;
  summary = `"${one.subject || one.id}" reads ${one.score}/100${one.flags.length ? `: ${one.flags.join(', ')}` : ' with nothing flagged'}.${one.score < 60 ? ' It needs a rewrite before it can be sent.' : ''}`;
} else {
  const average = Math.round(results.reduce((sum, result) => sum + result.score, 0) / results.length);
  summary = `Checked ${plural(results.length, 'email')}: ${flagged.length} flagged, ${low.length} under 60 (send refuses those), average ${average}/100.`;
}
finish(summary, { checked: results.length, results });
