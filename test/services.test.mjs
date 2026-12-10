// Dev-only tests of the connection helper (0.2.0): scripts reach Gmail, Resend, a mail server and Hunter through a fake
// Halfdesk (HALFDESK_SERVICES_URL), connected by key, by MCP sign-in or not at all; the currency and postal address
// come from the parameters (preferences.md), else the older profile. Nothing leaves 127.0.0.1.
//   node --test test/
import assert from 'node:assert/strict';
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { createServer } from 'node:http';
import { join } from 'node:path';
import { after, before, describe, test } from 'node:test';
import { mailSettings } from '../suite/scripts/lib/mail.mjs';
import { today } from '../suite/scripts/lib/records.mjs';
import { applyChanges, byId, runScript, scratch } from './helpers.mjs';
import { startSmtpSink } from './smtp-sink.mjs';

const day = today();
const SINK_PORT = 9641;

/**
 * A fake Halfdesk connection helper: `connections` by service id (`{ via: 'mcp' }` or `{ via: 'key', keys }`). A
 * service that isn't connected answers 409 at once, as when the person chooses Later. MCP tool calls answer the way
 * Resend's send-email does.
 */
function fakeHalfdesk(connections) {
  const calls = [];
  const server = createServer(async (request, response) => {
    let body = '';
    for await (const chunk of request) body += chunk;
    const url = new URL(request.url, 'http://127.0.0.1');
    const [service, , tool] = url.pathname.split('/').filter(Boolean).map(decodeURIComponent);
    calls.push({ method: request.method, service, tool, wait: url.searchParams.get('wait'), auth: request.headers.authorization, args: body ? JSON.parse(body) : null });
    const send = (status, value) => {
      response.writeHead(status, { 'content-type': 'application/json' });
      response.end(JSON.stringify(value));
    };
    if (!connections[service]) return send(409, { error: 'not_connected', message: `${service} isn't connected.` });
    if (request.method === 'GET') return send(200, { service, ...connections[service] });
    return send(200, { content: [{ type: 'text', text: 'Email sent successfully! {"id":"re_fake_123"}' }] });
  });
  return new Promise((resolve) =>
    server.listen(0, '127.0.0.1', () =>
      resolve({
        env: { HALFDESK_SERVICES_URL: `http://127.0.0.1:${server.address().port}`, HALFDESK_SERVICES_TOKEN: 'test-token' },
        calls,
        close: () => new Promise((done) => server.close(done)),
      }),
    ),
  );
}

const people = [{ id: 'dana@harborhvac.test', name: 'Dana Reyes', company: 'harborhvac.test', email: 'dana@harborhvac.test', email_status: 'valid', status: 'ready' }];
const companies = [{ id: 'harborhvac.test', domain: 'harborhvac.test', name: 'Harbor HVAC' }];
const email = {
  id: 'ok',
  to: 'dana@harborhvac.test',
  person: 'dana@harborhvac.test',
  company: 'harborhvac.test',
  status: 'scheduled',
  send_on: day,
  step: 1,
  sequence: 'seq-ok',
  subject: 'Dispatch at Harbor',
  body: 'Hi Dana,\n\nSaw Harbor HVAC added two vans this fall. When the fleet grows, the whiteboard is usually what breaks first.\n\nWorth a 15 minute look next week?\n\nSam',
};
const records = () => ({ people: people.map((row) => ({ ...row })), companies, emails: [{ ...email }] });

describe('send-email through the connection helper', () => {
  const { dir, cleanup } = scratch();
  const outbox = join(dir, 'smtp.jsonl');
  let sink;
  before(async () => {
    sink = await startSmtpSink({ port: SINK_PORT, out: outbox });
    mkdirSync(join(dir, 'data'), { recursive: true });
    // An older profile's address, which the parameter overrides once it's set.
    writeFileSync(join(dir, 'data', 'profile.json'), JSON.stringify({ name: 'Sam Carter', address: 'Old address, PO Box 1' }));
  });
  after(async () => {
    await sink?.close();
    cleanup();
  });

  test('a mail server connected in Halfdesk sends with its own keys, and the postal_address parameter is the footer', async () => {
    writeFileSync(join(dir, 'preferences.md'), '---\ntone: direct\npostal_address: "Fieldnote, 100 Main St #4, Austin, TX 78701"\n---\n\nPreferences.\n');
    const keys = { SMTP_HOST: '127.0.0.1', SMTP_PORT: String(SINK_PORT), SMTP_USER: 'sam@fieldnote.test', SMTP_PASSWORD: 'fake-sink-password-456', EMAIL_FROM: 'Sam Carter <sam@fieldnote.test>' };
    const halfdesk = await fakeHalfdesk({ smtp: { via: 'key', keys } });
    try {
      const input = records();
      const run = await runScript('send-email.mjs', [''], { records: input, cwd: dir, env: halfdesk.env });
      assert.equal(run.code, 0, run.stdout + run.stderr);
      assert.match(run.result, /^Sent 1 email by SMTP/);
      assert.deepEqual(halfdesk.calls.map((call) => [call.service, call.wait]), [['smtp', '0']]);
      assert.ok(halfdesk.calls.every((call) => call.auth === 'Bearer test-token'));
      const [message] = readFileSync(outbox, 'utf8').split('\n').filter(Boolean).map((line) => JSON.parse(line));
      assert.match(message.raw, /^From: Sam Carter <sam@fieldnote\.test>/m);
      assert.match(message.raw, /100 Main St #4, Austin/);
      assert.doesNotMatch(message.raw, /Old address/);
      assert.equal(byId(applyChanges(input, run.changes).emails, 'ok').status, 'sent');
      assert.ok(!JSON.stringify(run.changes).includes(keys.SMTP_PASSWORD));
    } finally {
      await halfdesk.close();
    }
  });

  test('Resend by sign-in sends through its MCP send-email tool, From being "Send as"', async () => {
    writeFileSync(join(dir, 'preferences.md'), '');
    const halfdesk = await fakeHalfdesk({ resend: { via: 'mcp' } });
    try {
      const input = records();
      const run = await runScript('send-email.mjs', [''], { records: input, cwd: dir, env: { ...halfdesk.env, EMAIL_FROM: 'Sam Carter <sam@fieldnote.test>' } });
      assert.equal(run.code, 0, run.stdout + run.stderr);
      assert.match(run.result, /^Sent 1 email by Resend/);
      assert.deepEqual(
        halfdesk.calls.filter((call) => call.method === 'GET').map((call) => [call.service, call.wait]),
        [['smtp', '0'], ['gmail', '0'], ['resend', '0']],
      );
      const call = halfdesk.calls.find((entry) => entry.method === 'POST');
      assert.equal(call.service, 'resend');
      assert.equal(call.tool, 'send-email');
      assert.equal(call.args.from, 'Sam Carter <sam@fieldnote.test>');
      assert.deepEqual(call.args.to, ['dana@harborhvac.test']);
      assert.equal(call.args.subject, 'Dispatch at Harbor');
      assert.equal(call.args.idempotencyKey, 'sales-desk/ok');
      // Without the parameter, the older profile's address is the footer.
      assert.match(call.args.text, /Old address, PO Box 1/);
      const sent = byId(applyChanges(input, run.changes).emails, 'ok');
      assert.equal(sent.status, 'sent');
      assert.equal(sent.message_id, 'resend:re_fake_123');
    } finally {
      await halfdesk.close();
    }
  });

  test('Resend by sign-in without "Send as" sends nothing', async () => {
    const halfdesk = await fakeHalfdesk({ resend: { via: 'mcp' } });
    try {
      const run = await runScript('send-email.mjs', [''], { records: records(), cwd: dir, env: halfdesk.env });
      assert.equal(run.code, 1);
      assert.match(run.result, /Resend needs a sender on a domain you verified there/);
      assert.ok(!halfdesk.calls.some((call) => call.method === 'POST'));
      assert.equal(run.changes.length, 0);
    } finally {
      await halfdesk.close();
    }
  });

  test('nothing connected: it asks for Gmail, and on Later nothing changes', async () => {
    const halfdesk = await fakeHalfdesk({});
    try {
      const run = await runScript('send-email.mjs', [''], { records: records(), cwd: dir, env: halfdesk.env });
      assert.equal(run.code, 1);
      assert.equal(run.result, 'failed - No way to send yet: connect Gmail, Resend or a mail server in Connect. Nothing was sent.');
      assert.deepEqual(halfdesk.calls.map((call) => [call.service, call.wait]), [['smtp', '0'], ['gmail', '0'], ['resend', '0'], ['gmail', null]]);
      assert.equal(run.changes.length, 0);
    } finally {
      await halfdesk.close();
    }
  });

  test('nothing due: no connection is asked for', async () => {
    const halfdesk = await fakeHalfdesk({});
    try {
      const run = await runScript('send-email.mjs', [''], { records: { ...records(), emails: [{ ...email, send_on: '2999-01-01' }] }, cwd: dir, env: halfdesk.env });
      assert.equal(run.code, 0);
      assert.equal(halfdesk.calls.length, 0);
    } finally {
      await halfdesk.close();
    }
  });
});

describe('Gmail settings', () => {
  test('Gmail sends from its own address on smtp.gmail.com:465, with the app password without its spaces', async () => {
    const env = { GMAIL_ADDRESS: 'sam.carter@gmail.test', GMAIL_APP_PASSWORD: 'abcd efgh ijkl mnop' };
    const settings = await mailSettings({ env, senderName: 'Sam Carter' });
    assert.deepEqual(settings, { kind: 'gmail', host: 'smtp.gmail.com', port: 465, user: 'sam.carter@gmail.test', pass: 'abcdefghijklmnop', from: '"Sam Carter" <sam.carter@gmail.test>' });
    // "Send as" with the same address keeps its name; another address isn't used (Gmail would rewrite it).
    assert.equal((await mailSettings({ env: { ...env, EMAIL_FROM: 'Sam C <Sam.Carter@gmail.test>' } })).from, 'Sam C <Sam.Carter@gmail.test>');
    assert.equal((await mailSettings({ env: { ...env, EMAIL_FROM: 'Sam <sam@fieldnote.test>' } })).from, 'sam.carter@gmail.test');
    // A mail server, when there is one, goes first.
    assert.equal((await mailSettings({ env: { ...env, SMTP_HOST: 'smtp.fieldnote.test' } })).kind, 'smtp');
  });
});

describe('find-email through the connection helper', () => {
  const { dir, cleanup } = scratch();
  after(cleanup);
  test('Hunter by sign-in stops with one clear line and makes no lookup', async () => {
    const halfdesk = await fakeHalfdesk({ hunter: { via: 'mcp' } });
    try {
      const records = { people: [{ id: 'dana-reyes@harborhvac.test', name: 'Dana Reyes', company: 'harborhvac.test' }] };
      const run = await runScript('find-email.mjs', ['dana-reyes@harborhvac.test'], { records, cwd: dir, env: halfdesk.env });
      assert.equal(run.code, 1);
      assert.equal(run.result, "failed - Hunter is connected by sign-in, which Find email can't use: add a Hunter API key instead in Connect. No lookup was made.");
      assert.deepEqual(halfdesk.calls.map((call) => [call.service, call.wait]), [['hunter', null]]);
      assert.equal(run.changes.length, 0);
    } finally {
      await halfdesk.close();
    }
  });
});

describe('the currency parameter', () => {
  const { dir, cleanup } = scratch();
  after(cleanup);
  const deals = [{ id: 'big', name: 'Big', stage: 'proposal', amount: 12000, forecast: 'commit', close_date: day, last_activity: day, next_step: 'Call', next_step_date: day }];
  test('check-pipeline uses the parameter once set, else the older profile', async () => {
    mkdirSync(join(dir, 'data'), { recursive: true });
    writeFileSync(join(dir, 'data', 'profile.json'), JSON.stringify({ currency: 'GBP' }));
    const older = await runScript('check-pipeline.mjs', [], { records: { deals }, cwd: dir });
    assert.equal(older.code, 0, older.stdout + older.stderr);
    assert.match(older.result, /commit GBP 12,000/);
    writeFileSync(join(dir, 'preferences.md'), '---\ncurrency: EUR\n---\n');
    const set = await runScript('check-pipeline.mjs', [], { records: { deals }, cwd: dir });
    assert.match(set.result, /commit EUR 12,000/);
  });
});
