// Dev-only tests of Sales Desk's action scripts, run directly with node the way the app runs them (records in and out
// through files, cwd = a scratch folder). The gated ones (send-email, merge-duplicates, clear-samples, find-email) are
// tested only here, since `halfdesk run` stops at their gate. Nothing here reaches the internet except DNS lookups of
// made-up .test domains; mail goes to the local SMTP sink and enrich reads the local fake site.
//   node --test test/
import assert from 'node:assert/strict';
import { copyFileSync, existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { after, before, describe, test } from 'node:test';
import { addDays, nowStamp, today } from '../suite/scripts/lib/records.mjs';
import { startFakeSite } from './fake-site.mjs';
import { PROJECT, applyChanges, byId, runScript, scratch, suiteCopy } from './helpers.mjs';
import { startSmtpSink } from './smtp-sink.mjs';

const day = today();
const FAKE_PASSWORD = 'fake-sink-password-123';

describe('import, find duplicates, merge', () => {
  const { dir, cleanup } = scratch();
  after(cleanup);

  test('import-leads maps, dedupes, skips do-not-contact and writes a report', async () => {
    mkdirSync(join(dir, 'imports'), { recursive: true });
    copyFileSync(join(PROJECT, 'test', 'fixtures', 'messy-leads.csv'), join(dir, 'imports', 'messy.csv'));
    const records = {
      people: [{ id: 'dana.reyes@harborhvac.test', name: 'Dana Reyes', company: 'harborhvac.test', email: 'dana.reyes@harborhvac.test', email_status: 'valid', status: 'meeting' }],
      companies: [{ id: 'harborhvac.test', domain: 'harborhvac.test', name: 'Harbor HVAC' }],
      dnc: [
        { id: 'grace.liu@pinecrestappliance.test', value: 'grace.liu@pinecrestappliance.test', kind: 'email' },
        { id: 'competitor.test', value: 'competitor.test', kind: 'domain' },
      ],
    };
    const run = await runScript('import-leads.mjs', ['imports/messy.csv', 'Test list'], { records, cwd: dir });
    assert.equal(run.code, 0, run.stdout + run.stderr);
    assert.equal(run.output.dnc, 2);
    assert.equal(run.output.noName, 6);
    assert.ok(run.output.added > 150, run.result);
    assert.ok(existsSync(join(dir, 'imports', 'messy.report.md')));
    const after = applyChanges(records, run.changes);
    // Dana was already there: her row gets her empty phone filled, nothing overwritten.
    assert.equal(byId(after.people, 'dana.reyes@harborhvac.test').status, 'meeting');
    assert.equal(byId(after.people, 'dana.reyes@harborhvac.test').phone, '(253) 555-0142');
    const statuses = Object.fromEntries(after.people.map((row) => [row.email ?? row.id, row.email_status]));
    assert.equal(statuses['temp.person.sample@mailinator.com'], 'invalid', 'disposable is invalid, not personal');
    assert.equal(statuses['bob@@brokenmail.test'], 'invalid');
    assert.ok(Object.entries(statuses).some(([email, status]) => email.endsWith('@gmail.com') && status === 'personal'));
    assert.ok(!after.people.some((row) => String(row.email).includes('grace.liu') || String(row.email).includes('competitor.test')));
    // Ids: lowercased email, else name@domain.
    assert.ok(after.people.every((row) => row.id === row.id.toLowerCase()));
    // Sizes as numbers.
    assert.ok(after.companies.every((row) => row.employees === undefined || typeof row.employees === 'number'));
  });

  test('refuses a file outside the suite folder', async () => {
    const run = await runScript('import-leads.mjs', ['../outside.csv', ''], { cwd: dir });
    assert.equal(run.code, 1);
    assert.match(run.result, /outside the suite folder/);
  });

  const records = {
    people: [
      { id: 'marcus@brightline.test', name: 'Marcus Webb', company: 'brightline.test', email: 'marcus@brightline.test', email_status: 'valid', title: 'Owner', phone: '555', status: 'replied' },
      { id: 'marcus-web@brightline.test', name: 'Marcus Web', company: 'brightline.test', status: 'do not contact', linkedin: 'https://linkedin.test/marcus', notes: 'From the second list.' },
      { id: 'jo@other.test', name: 'Jo Smith', company: 'other.test', email: 'JO@other.test' },
      { id: 'jo-smith@other.test', name: 'Joanne Smith', company: 'other.test', email: 'jo@other.test' },
      { id: 'amy@volt.test', name: 'Amy Chen', company: 'voltco.test', email: 'amy@volt.test' },
      { id: 'stale@x.test', name: 'Stale Mark', company: 'x.test', duplicate_of: 'gone@x.test' },
    ],
    companies: [
      { id: 'volt.test', domain: 'volt.test', name: 'Volt & Co Electric', industry: 'Electrical', employees: 120 },
      { id: 'voltco.test', domain: 'voltco.test', name: 'Volt and Co Electric, Inc.', location: 'Austin, TX', signals: '@2026-01-01 Old signal.' },
    ],
    deals: [{ id: 'brightline-pilot', name: 'Pilot', company: 'brightline.test', contact: 'marcus-web@brightline.test' }],
    activities: [{ id: 'a1', kind: 'note', at: day, person: 'marcus-web@brightline.test', company: 'voltco.test' }],
    emails: [{ id: 'e1', person: 'marcus-web@brightline.test', company: 'voltco.test', status: 'draft' }],
  };

  test('find-duplicates marks people by email and by name, clears stale marks, and reports companies it can\'t mark', async () => {
    // A suite without companies.duplicate_of (this one declares it; the next test covers that).
    const without = suiteCopy(dir, (yaml) => yaml.replace('      tags: { type: text, title: Tags }\n      duplicate_of: { type: text, title: Duplicate of }\n', '      tags: { type: text, title: Tags }\n'));
    const run = await runScript('find-duplicates.mjs', [], { records, cwd: dir, suiteDir: without });
    assert.equal(run.code, 0, run.stdout);
    const after = applyChanges(records, run.changes);
    assert.equal(byId(after.people, 'marcus-web@brightline.test').duplicate_of, 'marcus@brightline.test');
    // Same email in another case: the row with more fields stays.
    const jo = [byId(after.people, 'jo@other.test'), byId(after.people, 'jo-smith@other.test')];
    assert.equal(jo.filter((row) => row.duplicate_of).length, 1);
    assert.equal(byId(after.people, 'stale@x.test').duplicate_of, undefined);
    assert.match(run.result, /no "Duplicate of" field/);
    assert.ok(!run.changes.some((change) => change.collection === 'companies'), 'no line the app would refuse');
  });

  test('with companies.duplicate_of declared, companies are marked and merged (people re-pointed)', async () => {
    const copy = suiteCopy(dir, (yaml) => yaml.replace('      tags: { type: text, title: Tags }\n      sample: { type: toggle, title: Sample, default: false }\n  people:', '      tags: { type: text, title: Tags }\n      duplicate_of: { type: text, title: Duplicate of }\n      sample: { type: toggle, title: Sample, default: false }\n  people:'));
    const found = await runScript('find-duplicates.mjs', [], { records, cwd: dir, suiteDir: copy });
    assert.equal(found.code, 0, found.stdout);
    const marked = applyChanges(records, found.changes);
    assert.equal(byId(marked.companies, 'voltco.test').duplicate_of, 'volt.test');

    const merged = await runScript('merge-duplicates.mjs', [], { records: marked, cwd: dir, suiteDir: copy });
    assert.equal(merged.code, 0, merged.stdout);
    const after = applyChanges(marked, merged.changes);
    assert.equal(byId(after.companies, 'voltco.test'), undefined);
    assert.equal(byId(after.companies, 'volt.test').location, 'Austin, TX');
    assert.match(byId(after.companies, 'volt.test').signals, /Old signal/);
    assert.equal(byId(after.people, 'amy@volt.test').company, 'volt.test');
    assert.equal(byId(after.activities, 'a1').company, 'volt.test');
  });

  test('merge-duplicates fills empty fields, keeps do-not-contact, re-points links and removes the duplicate', async () => {
    const found = await runScript('find-duplicates.mjs', [], { records, cwd: dir });
    const marked = applyChanges(records, found.changes);
    const run = await runScript('merge-duplicates.mjs', [], { records: marked, cwd: dir });
    assert.equal(run.code, 0, run.stdout);
    const after = applyChanges(marked, run.changes);
    const keeper = byId(after.people, 'marcus@brightline.test');
    assert.equal(byId(after.people, 'marcus-web@brightline.test'), undefined);
    assert.equal(keeper.linkedin, 'https://linkedin.test/marcus');
    assert.equal(keeper.phone, '555', 'never overwritten');
    assert.equal(keeper.status, 'do not contact', 'an opt-out survives a merge');
    assert.match(keeper.notes, /second list/);
    assert.equal(byId(after.deals, 'brightline-pilot').contact, 'marcus@brightline.test');
    assert.equal(byId(after.activities, 'a1').person, 'marcus@brightline.test');
    assert.equal(byId(after.emails, 'e1').person, 'marcus@brightline.test');
    const deletes = run.changes.filter((change) => change.op === 'delete');
    assert.ok(deletes.length >= 2);
    assert.ok(run.changes.findIndex((change) => change.op === 'delete') > run.changes.findLastIndex((change) => change.op === 'upsert'), 'removals come last');
  });
});

describe('send-email', () => {
  const { dir, cleanup } = scratch();
  let sink;
  const outbox = join(dir, 'smtp.jsonl');
  const smtpEnv = { SMTP_HOST: '127.0.0.1', SMTP_PORT: '9631', SMTP_USER: 'sam@fieldnote.test', SMTP_PASSWORD: FAKE_PASSWORD, EMAIL_FROM: 'Sam Carter <sam@fieldnote.test>' };
  before(async () => {
    sink = await startSmtpSink({ out: outbox });
    mkdirSync(join(dir, 'data'), { recursive: true });
    writeFileSync(join(dir, 'data', 'profile.json'), JSON.stringify({ company: 'Fieldnote', address: 'Fieldnote, PO Box 1200, Portland, OR 97207', sample: true }));
  });
  after(async () => {
    await sink?.close();
    cleanup();
  });

  const good = (id, extra = {}) => ({
    id,
    status: 'scheduled',
    send_on: day,
    step: 1,
    sequence: `seq-${id}`,
    subject: 'Dispatch at Harbor',
    body: 'Hi Dana,\n\nSaw Harbor HVAC added two vans this fall. When the fleet grows, the whiteboard is usually what breaks first.\n\nWorth a 15 minute look next week?\n\nSam',
    ...extra,
  });
  const records = () => ({
    people: [
      { id: 'dana@harborhvac.test', name: 'Dana Reyes', company: 'harborhvac.test', email: 'dana@harborhvac.test', email_status: 'valid', status: 'ready' },
      { id: 'marcus@brightline.test', name: 'Marcus Webb', company: 'brightline.test', email: 'marcus@brightline.test', email_status: 'valid', status: 'replied' },
      { id: 'greg@pinecrest.test', name: 'Greg Hall', company: 'pinecrest.test', email: 'greg@pinecrest.test', email_status: 'valid', status: 'in sequence' },
      { id: 'noah@greenleaf.test', name: 'Noah Bennett', company: 'greenleaf.test', email: 'noah@greenleaf.test', email_status: 'invalid', status: 'new' },
      { id: 'rachel@cedar.test', name: 'Rachel Kim', company: 'cedar.test', email: 'rachel@cedar.test', email_status: 'valid', status: 'in sequence' },
    ],
    companies: [{ id: 'harborhvac.test', domain: 'harborhvac.test', name: 'Harbor HVAC' }, { id: 'cedar.test', domain: 'cedar.test', name: 'Cedar Pest Control' }],
    dnc: [{ id: 'greg@pinecrest.test', value: 'greg@pinecrest.test', kind: 'email' }],
    emails: [
      good('ok', { to: 'dana@harborhvac.test', person: 'dana@harborhvac.test', company: 'harborhvac.test' }),
      good('dnc', { to: 'greg@pinecrest.test', person: 'greg@pinecrest.test', body: 'Hi Greg,\n\nPinecrest came up again. Worth a look?\n\nSam' }),
      good('replied', { to: 'marcus@brightline.test', person: 'marcus@brightline.test', body: 'Hi Marcus,\n\nFollowing up on the pilot. Still on?\n\nSam' }),
      good('invalid', { to: 'noah@greenleaf.test', person: 'noah@greenleaf.test', body: 'Hi Noah,\n\nGreenleaf crews in spring?\n\nSam' }),
      good('bad-voice', { to: 'dana@harborhvac.test', person: 'dana@harborhvac.test', subject: 'Quick question about revolutionizing operations', body: 'Hi Dana,\n\nI hope this email finds you well! My name is Sam — we leverage seamless synergy to unlock growth!! https://x.test' }),
      good('placeholder', { to: 'dana@harborhvac.test', person: 'dana@harborhvac.test', body: 'Hi {{first_name}},\n\nHarbor came up. Worth a look?\n\nSam' }),
      good('bad-to', { to: 'dana.harborhvac.test', person: 'dana@harborhvac.test' }),
      good('later', { to: 'dana@harborhvac.test', person: 'dana@harborhvac.test', send_on: addDays(day, 3) }),
      {
        id: 'cedar-1', to: 'rachel@cedar.test', person: 'rachel@cedar.test', company: 'cedar.test', sequence: 'cold-cedar', step: 1, status: 'sent',
        subject: 'Route planning at Cedar', body: 'Hi Rachel', sent_at: `${addDays(day, -3)}T09:00`, message_id: '<step1@fieldnote.test>',
      },
      good('cedar-2', { to: 'rachel@cedar.test', person: 'rachel@cedar.test', company: 'cedar.test', sequence: 'cold-cedar', step: 2, subject: 'Re: Route planning at Cedar', body: 'Hi Rachel,\n\nOne example from a pest team in Raleigh: routing went from four hours to one. Want the same view for Cedar?\n\nSam' }),
    ],
  });

  test('sends what is allowed, refuses the rest in code, threads follow-ups and adds the footer', async () => {
    const input = records();
    const run = await runScript('send-email.mjs', [''], { records: input, cwd: dir, env: smtpEnv });
    assert.equal(run.code, 0, run.stdout + run.stderr);
    const outcome = Object.fromEntries(run.output.results.map((result) => [result.id, result.outcome]));
    assert.deepEqual(outcome, { ok: 'sent', dnc: 'stopped', replied: 'stopped', invalid: 'failed', 'bad-voice': 'failed', placeholder: 'failed', 'bad-to': 'failed', 'cedar-2': 'sent' });
    const sent = readFileSync(outbox, 'utf8').split('\n').filter(Boolean).map((line) => JSON.parse(line));
    assert.equal(sent.length, 2);
    const cedar = sent.find((message) => message.to.includes('rachel@cedar.test'));
    assert.equal(cedar.subject, 'Re: Route planning at Cedar');
    assert.equal(cedar.inReplyTo, '<step1@fieldnote.test>');
    assert.match(cedar.raw, /reply 'no thanks' and I won't email again/);
    assert.match(cedar.raw, /PO Box 1200/);
    const after = applyChanges(input, run.changes);
    assert.equal(byId(after.emails, 'ok').status, 'sent');
    assert.match(byId(after.emails, 'ok').message_id, /^<.+@fieldnote\.test>$/);
    assert.equal(byId(after.emails, 'dnc').status, 'stopped');
    assert.match(byId(after.emails, 'dnc').error, /do-not-contact/);
    assert.equal(byId(after.emails, 'replied').status, 'stopped');
    assert.equal(byId(after.emails, 'invalid').status, 'failed');
    assert.equal(byId(after.emails, 'bad-voice').status, 'failed');
    assert.ok(byId(after.emails, 'bad-voice').voice < 60);
    assert.equal(byId(after.emails, 'later').status, 'scheduled', 'not due yet');
    assert.equal(byId(after.people, 'dana@harborhvac.test').status, 'in sequence');
    assert.equal(byId(after.people, 'dana@harborhvac.test').last_touch, day);
    assert.equal(after.activities.filter((row) => row.kind === 'email out').length, 2);
    // The password goes nowhere it could be read back.
    assert.ok(!run.stdout.includes(FAKE_PASSWORD) && !JSON.stringify(run.output).includes(FAKE_PASSWORD) && !JSON.stringify(run.changes).includes(FAKE_PASSWORD));
  });

  test('one email sends only as approved: the address and subject the approval showed', async () => {
    const count = () => (existsSync(outbox) ? readFileSync(outbox, 'utf8').split('\n').filter(Boolean).length : 0);
    const input = () => ({ ...records(), emails: [good('ok', { to: 'dana@harborhvac.test', person: 'dana@harborhvac.test', company: 'harborhvac.test' })] });
    const before = count();

    const otherAddress = await runScript('send-email.mjs', ['ok', 'someone@else.test', 'Dispatch at Harbor'], { records: input(), cwd: dir, env: smtpEnv });
    assert.notEqual(otherAddress.code, 0);
    assert.match(otherAddress.stdout + otherAddress.stderr, /not someone@else\.test as approved/);
    const edited = await runScript('send-email.mjs', ['ok', 'dana@harborhvac.test', 'An older subject'], { records: input(), cwd: dir, env: smtpEnv });
    assert.notEqual(edited.code, 0);
    assert.match(edited.stdout + edited.stderr, /edited after you approved "An older subject"/);
    assert.equal(count(), before, 'nothing went out');

    const same = await runScript('send-email.mjs', ['ok', 'Dana@HarborHVAC.test', ' Dispatch at  Harbor '], { records: input(), cwd: dir, env: smtpEnv });
    assert.equal(same.code, 0, same.stdout + same.stderr);
    assert.deepEqual(same.output.results.map((result) => result.outcome), ['sent']);
    assert.equal(count(), before + 1);
  });

  test('holds over the daily cap and within 20 hours of the last email', async () => {
    writeFileSync(join(dir, 'preferences.md'), '---\ndaily_cap: 1\n---\nKeep it short.\n');
    const input = records();
    input.emails = [
      good('first', { to: 'dana@harborhvac.test', person: 'dana@harborhvac.test', company: 'harborhvac.test' }),
      good('second', { to: 'rachel@cedar.test', person: 'rachel@cedar.test', company: 'cedar.test', body: 'Hi Rachel,\n\nCedar Pest Control plans repeat visits. Worth a look?\n\nSam' }),
    ];
    const run = await runScript('send-email.mjs', [''], { records: input, cwd: dir, env: smtpEnv });
    rmSync(join(dir, 'preferences.md'));
    assert.equal(run.code, 0, run.stdout);
    assert.deepEqual(run.output.results.map((result) => result.outcome), ['sent', 'held']);
    const after = applyChanges(input, run.changes);
    assert.equal(byId(after.emails, 'second').status, 'scheduled');
    assert.match(byId(after.emails, 'second').error, /cap of 1/);

    // Dana got an email minutes ago: another one waits.
    const again = { ...after, emails: [...after.emails, good('third', { to: 'dana@harborhvac.test', person: 'dana@harborhvac.test', company: 'harborhvac.test', sequence: 'other' })] };
    const second = await runScript('send-email.mjs', ['third'], { records: again, cwd: dir, env: smtpEnv });
    assert.equal(second.output.results[0].outcome, 'held');
    assert.match(second.output.results[0].reason, /20 hours/);
  });

  test('adds the postal address, and an opt-out line only when the body has none', async () => {
    const before = existsSync(outbox) ? readFileSync(outbox, 'utf8').split('\n').filter(Boolean).length : 0;
    const input = records();
    input.emails = [
      good('own-line', { to: 'dana@harborhvac.test', person: 'dana@harborhvac.test', company: 'harborhvac.test', body: `${good('x').body}\n\nIf it's not relevant, say so and I won't follow up.` }),
      good('answer', { to: 'rachel@cedar.test', person: 'rachel@cedar.test', company: 'cedar.test', sequence: 'reply', subject: 'Re: Routes', body: 'Hi Rachel,\n\nYes, Cedar Pest Control routes can come straight from the plans.\n\nSam' }),
    ];
    const run = await runScript('send-email.mjs', [''], { records: input, cwd: dir, env: smtpEnv });
    assert.equal(run.code, 0, run.stdout);
    const sent = readFileSync(outbox, 'utf8').split('\n').filter(Boolean).slice(before).map((line) => JSON.parse(line));
    assert.equal(sent.length, 2);
    for (const message of sent) {
      assert.match(message.raw, /PO Box 1200/);
      assert.doesNotMatch(message.raw, /reply 'no thanks'/);
    }
  });

  test('a call follow-up or deal email still reaches someone in a meeting, with no opt-out line', async () => {
    const before = existsSync(outbox) ? readFileSync(outbox, 'utf8').split('\n').filter(Boolean).length : 0;
    const input = records();
    input.people.push({ id: 'priya@volt.test', name: 'Priya Nair', company: 'volt.test', email: 'priya@volt.test', email_status: 'valid', status: 'meeting' });
    input.emails = [
      good('call', { to: 'priya@volt.test', person: 'priya@volt.test', company: 'volt.test', sequence: 'call follow-up', subject: 'Our call', body: 'Hi Priya,\n\nThanks for the call. Volt & Co gets the agreement by Friday.\n\nSam' }),
      good('cold', { to: 'marcus@brightline.test', person: 'marcus@brightline.test', sequence: 'cold intro 2026-12-01', body: 'Hi Marcus,\n\nBrightline came up again. Worth a look?\n\nSam' }),
    ];
    const run = await runScript('send-email.mjs', [''], { records: input, cwd: dir, env: smtpEnv });
    assert.deepEqual(run.output.results.map((result) => [result.id, result.outcome]), [['call', 'sent'], ['cold', 'stopped']]);
    const [message] = readFileSync(outbox, 'utf8').split('\n').filter(Boolean).slice(before).map((line) => JSON.parse(line));
    assert.doesNotMatch(message.raw, /no thanks/);
    assert.match(message.raw, /PO Box 1200/);
  });

  test('with no way to send, nothing changes', async () => {
    for (const env of [{}, { SMTP_HOST: 'dev-placeholder-SMTP_HOST', RESEND_API_KEY: 'dev-placeholder-RESEND_API_KEY', GMAIL_ADDRESS: 'sam@gmail.test', GMAIL_APP_PASSWORD: 'dev-placeholder-GMAIL_APP_PASSWORD' }]) {
      const run = await runScript('send-email.mjs', [''], { records: records(), cwd: dir, env });
      assert.equal(run.code, 1);
      assert.equal(run.result, 'failed - No way to send yet: connect Gmail, Resend or a mail server in Connect. Nothing was sent.');
      assert.equal(run.changes.length, 0);
    }
  });
});

describe('find-email', () => {
  const { dir, cleanup } = scratch();
  after(cleanup);
  test('refuses without a Hunter key (placeholders count as none) and makes no lookup', async () => {
    const records = { people: [{ id: 'dana-reyes@harborhvac.test', name: 'Dana Reyes', company: 'harborhvac.test' }] };
    for (const env of [{}, { HUNTER_API_KEY: 'dev-placeholder-HUNTER_API_KEY' }]) {
      const run = await runScript('find-email.mjs', ['dana-reyes@harborhvac.test'], { records, cwd: dir, env });
      assert.equal(run.code, 1);
      assert.match(run.result, /No Hunter key/);
      assert.equal(run.changes.length, 0);
    }
  });
});

describe('enrich-leads', () => {
  const { dir, cleanup } = scratch();
  let site;
  before(async () => (site = await startFakeSite()));
  after(async () => {
    await site?.close();
    cleanup();
  });

  test('reads the site within robots.txt, matches printed emails, guesses from the pattern, and survives a dead domain', async () => {
    const records = {
      companies: [
        { id: 'localhost:9634', domain: 'localhost:9634', name: '' },
        { id: 'nomx-sample-enrich.test', domain: 'nomx-sample-enrich.test', name: 'No MX Sample' },
        { id: 'gmail.com', domain: 'gmail.com' },
      ],
      people: [
        { id: 'dana-reyes@localhost:9634', name: 'Dana Reyes', company: 'localhost:9634', email_status: 'unknown' },
        { id: 'luis-ortega@localhost:9634', name: 'Luis Ortega', company: 'localhost:9634', email_status: 'unknown' },
        { id: 'pat@nomx-sample-enrich.test', name: 'Pat Doe', company: 'nomx-sample-enrich.test', email: 'pat@nomx-sample-enrich.test', email_status: 'unknown' },
      ],
    };
    const run = await runScript('enrich-leads.mjs', ['', '10'], { records, cwd: dir });
    assert.equal(run.code, 0, run.stdout + run.stderr);
    const after = applyChanges(records, run.changes);
    const company = byId(after.companies, 'localhost:9634');
    assert.equal(company.name, 'Harbor Test HVAC');
    assert.match(company.description, /heating and cooling/i);
    assert.match(company.signals, /linkedin\.com\/company\/sample-harbor-test-hvac/);
    assert.match(company.signals, /253/);
    assert.equal(company.enriched_at, day);
    assert.equal(byId(after.people, 'dana-reyes@localhost:9634').email, 'dana.reyes@localhost');
    assert.equal(byId(after.people, 'luis-ortega@localhost:9634').email, 'luis.ortega@localhost');
    assert.equal(byId(after.people, 'luis-ortega@localhost:9634').email_status, 'guessed');
    assert.ok(!JSON.stringify(after).includes('hidden.sales@localhost'), 'robots.txt disallows /contact');
    assert.ok(!site.hits.some((hit) => hit.path === '/contact'));
    assert.ok(site.hits.every((hit) => /SalesDesk/.test(hit.agent)));
    assert.match(byId(after.companies, 'gmail.com').tags, /free mail/);
    // The dead domain failed on its own; its MX answer decides the person's status only when DNS answered.
    assert.equal(byId(after.companies, 'nomx-sample-enrich.test').enriched_at, day);
    const pat = byId(after.people, 'pat@nomx-sample-enrich.test');
    const mx = run.output.companies.find((item) => item.domain === 'nomx-sample-enrich.test')?.mx;
    if (mx === 'none') assert.equal(pat.email_status, 'invalid');
    else assert.equal(pat.email_status, 'unknown');
  });

  test('refuses this computer outside the test ports', async () => {
    const run = await runScript('enrich-leads.mjs', ['localhost:8080', '1'], { records: {}, cwd: dir });
    assert.equal(run.code, 0);
    assert.match(byId(applyChanges({}, run.changes).companies, 'localhost:8080').signals, /on this computer/);
  });
});

describe('samples', () => {
  const { dir, cleanup } = scratch();
  after(cleanup);

  test('load-samples writes dated rows marked sample, keeps your rows, and clear-samples removes exactly its own', async () => {
    const mine = { companies: [{ id: 'harborhvac.test', domain: 'harborhvac.test', name: 'My own Harbor', sample: false }], dnc: [{ id: 'mine.test', value: 'mine.test', kind: 'domain' }] };
    const load = await runScript('load-samples.mjs', [], { records: mine, cwd: dir });
    assert.equal(load.code, 0, load.stdout + load.stderr);
    let records = applyChanges(mine, load.changes);
    assert.equal(byId(records.companies, 'harborhvac.test').name, 'My own Harbor');
    assert.equal(records.people.length, 30);
    assert.ok(records.people.every((row) => row.sample === true));
    assert.equal(records.forecasts.length, 8);
    assert.ok(records.tasks.some((row) => row.due === `${day}T14:00`) && records.tasks.some((row) => row.due === `${day}T15:00`));
    assert.equal(byId(records.deals, 'brightline-pilot').amount, 14400);
    assert.ok(!records.people.some((row) => /kevin/i.test(row.name)), 'Kevin Park is only in the documents');
    assert.ok(!records.dnc.some((row) => 'sample' in row), 'dnc has no sample field');
    assert.ok(existsSync(join(dir, 'data', 'profile.json')));
    for (const name of ['icp', 'value', 'voice', 'objections']) assert.ok(existsSync(join(dir, 'data', 'playbook', `${name}.md`)));
    const manifest = JSON.parse(readFileSync(join(dir, 'data', 'samples.json'), 'utf8'));
    assert.deepEqual(manifest.records.dnc.sort(), ['competitor.test', 'grace.liu@pinecrestappliance.test', 'info@summitroofing.test']);

    // A report you changed stays.
    const changed = manifest.files.find((file) => file.path.startsWith('reports/'));
    if (changed) writeFileSync(join(dir, changed.path), 'My own notes.');
    records.people.push({ id: 'me@mine.test', name: 'Mine', sample: false });

    const clear = await runScript('clear-samples.mjs', [], { records, cwd: dir });
    assert.equal(clear.code, 0, clear.stdout + clear.stderr);
    records = applyChanges(records, clear.changes);
    assert.deepEqual(records.people.map((row) => row.id), ['me@mine.test']);
    assert.equal(byId(records.companies, 'harborhvac.test').name, 'My own Harbor');
    assert.deepEqual(records.dnc.map((row) => row.id), ['mine.test']);
    assert.equal(records.forecasts.length, 0);
    assert.ok(!existsSync(join(dir, 'data', 'profile.json')), 'the sample profile goes, so the desk starts empty again');
    assert.ok(!existsSync(join(dir, 'data', 'playbook', 'icp.md')));
    if (changed) assert.ok(existsSync(join(dir, changed.path)));
    assert.ok(!existsSync(join(dir, 'data', 'samples.json')));
  });

  test('clear-samples keeps a profile of your own', async () => {
    mkdirSync(join(dir, 'data', 'playbook'), { recursive: true });
    writeFileSync(join(dir, 'data', 'profile.json'), JSON.stringify({ company: 'Mine' }));
    writeFileSync(join(dir, 'data', 'playbook', 'icp.md'), '---\ntitle: Ideal customer\n---\nMine.\n');
    const run = await runScript('clear-samples.mjs', [], { records: {}, cwd: dir });
    assert.equal(run.code, 0);
    assert.ok(existsSync(join(dir, 'data', 'profile.json')));
    assert.ok(existsSync(join(dir, 'data', 'playbook', 'icp.md')));
  });
});

describe('check-pipeline and export', () => {
  const { dir, cleanup } = scratch();
  after(cleanup);
  test('flags without touching stage, amount or close date, and writes the week', async () => {
    const records = {
      deals: [
        { id: 'quiet', name: 'Quiet', stage: 'proposal', amount: 1000, forecast: 'commit', contact: 'a@b.test', close_date: addDays(day, -1), stage_since: addDays(day, -40), last_activity: addDays(day, -20) },
        { id: 'fine', name: 'Fine', stage: 'demo', amount: 2000, forecast: 'best case', contact: 'a@b.test', next_step: 'Call', next_step_date: addDays(day, 1), close_date: addDays(day, 10), stage_since: addDays(day, -2) },
        { id: 'won', name: 'Won', stage: 'won', amount: 5000, close_date: day },
        { id: 'reviewed', name: 'Reviewed', stage: 'negotiation', amount: 0, forecast: 'omitted', contact: 'a@b.test', next_step: 'Call', next_step_date: addDays(day, 2), close_date: addDays(day, 5), stage_since: addDays(day, -3), last_activity: day, health: 'at risk', risk: 'Pricing gap; single-threaded' },
      ],
      activities: [{ id: 'x', kind: 'call', at: nowStamp(), deal: 'fine' }],
    };
    const run = await runScript('check-pipeline.mjs', [], { records, cwd: dir });
    assert.equal(run.code, 0, run.stdout);
    const after = applyChanges(records, run.changes);
    assert.equal(byId(after.deals, 'quiet').health, 'at risk');
    assert.match(byId(after.deals, 'quiet').risk, /No next step; Close date passed; No activity in 20 days; In proposal for 40 days/);
    assert.equal(byId(after.deals, 'fine').health, 'on track');
    assert.equal(byId(after.deals, 'reviewed').risk, 'Pricing gap; single-threaded', "a review's risks stay");
    assert.equal(byId(after.deals, 'reviewed').health, 'at risk', "and so does the review's health while they are all the line holds");
    assert.equal(byId(after.deals, 'quiet').probability, 50, 'the stage default');

    // No ratchet: a review's "watch" goes to "at risk" while two flags fire, then back to computed once they clear.
    const base = { id: 'r2', name: 'R2', stage: 'demo', amount: 0, contact: 'a@b.test', next_step: 'Call', close_date: addDays(day, 30), last_activity: day, health: 'watch', risk: 'Champion left' };
    const first = await runScript('check-pipeline.mjs', [], { records: { deals: [{ ...base, next_step_date: addDays(day, -2), stage_since: addDays(day, -40) }] }, cwd: dir });
    const flagged = applyChanges({ deals: [{ ...base, next_step_date: addDays(day, -2), stage_since: addDays(day, -40) }] }, first.changes);
    assert.equal(byId(flagged.deals, 'r2').health, 'at risk');
    assert.equal(byId(flagged.deals, 'r2').risk, 'Champion left; Next step overdue; In demo for 40 days');
    const fixed = { deals: [{ ...byId(flagged.deals, 'r2'), next_step_date: addDays(day, 2), stage_since: addDays(day, -2) }] };
    const second = await runScript('check-pipeline.mjs', [], { records: fixed, cwd: dir });
    const cleared = applyChanges(fixed, second.changes);
    assert.equal(byId(cleared.deals, 'r2').risk, 'Champion left');
    assert.equal(byId(cleared.deals, 'r2').health, 'on track');
    assert.ok(run.changes.every((change) => !('stage' in (change.fields ?? {})) && !('amount' in (change.fields ?? {})) && !('close_date' in (change.fields ?? {}))));
    const week = after.forecasts[0];
    assert.deepEqual([week.commit, week.best_case, week.pipeline, week.won, week.open_deals], [1000, 3000, 3000, 5000, 2]);
  });

  test('export-csv writes every declared column and defuses formulas', async () => {
    const records = { people: [{ id: 'a@b.test', name: '=HYPERLINK("x")', email: 'a@b.test', notes: 'line one\nline "two"' }] };
    const run = await runScript('export-csv.mjs', ['people'], { records, cwd: dir });
    assert.equal(run.code, 0);
    const text = readFileSync(join(dir, 'exports', `people-${day}.csv`), 'utf8');
    assert.ok(text.startsWith('﻿id,name,title,company,email,email_status'));
    assert.match(text, /"'=HYPERLINK\(""x""\)"/);
  });
});
