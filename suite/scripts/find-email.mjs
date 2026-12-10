// Find email (Hunter): `node scripts/find-email.mjs <person id>` (gated: money; the only action that gets
// HUNTER_API_KEY). One lookup in Hunter's email finder for the person's name at their company's domain. The address
// is `valid` only when Hunter verified it and scores it 90 or more; otherwise `risky`. The person keeps their id.
// Hunter comes through Halfdesk's connection helper (the run waits while the person connects it); outside Halfdesk,
// from the environment.
import { keyValue } from './lib/mail.mjs';
import { changeSet, clean, cleanEmail, fail, filled, finish, hostOf, isEmail, isLocalHost, nameParts, readRecords, rowsOf } from './lib/records.mjs';
import { connect } from './lib/services.mjs';

const personArg = clean(process.argv[2]);
if (!personArg) fail('Name the person (their id in People).');

const records = readRecords();
const changes = changeSet(records);
const person = rowsOf(records, 'people').find((row) => row.id === personArg);
if (!person) fail(`There's no person "${personArg}". No lookup was made.`);
const domain = hostOf(person.company);
if (!filled(domain) || isLocalHost(domain)) fail(`${person.name} has no company domain to search. Add their company first. No lookup was made.`);
const { first, last } = nameParts(person.name);
if (!first || !last) fail(`Hunter needs a first and a last name; "${person.name}" has only one. No lookup was made.`);

let hunter;
try {
  hunter = await connect('hunter');
} catch (error) {
  fail(`Halfdesk couldn't reach your Hunter connection: ${error.message} No lookup was made.`);
}
const key = keyValue('HUNTER_API_KEY', hunter?.keys ?? process.env);
// Hunter's MCP server has an Email-Finder tool, but its arguments and answer aren't documented
// (https://hunter.io/llms-full.txt), so a sign-in can't run this lookup.
if (!key && hunter?.via === 'mcp') fail("Hunter is connected by sign-in, which Find email can't use: add a Hunter API key instead in Connect. No lookup was made.");
if (!key) fail('No Hunter key yet: connect Hunter in Connect. No lookup was made.');

const url = new URL('https://api.hunter.io/v2/email-finder');
url.searchParams.set('domain', domain);
url.searchParams.set('first_name', first);
url.searchParams.set('last_name', last);
url.searchParams.set('api_key', key);

let response;
try {
  response = await fetch(url, { headers: { accept: 'application/json', 'user-agent': 'SalesDesk/1.0' }, signal: AbortSignal.timeout(30_000) });
} catch (error) {
  fail(`Hunter couldn't be reached (${error.name === 'TimeoutError' ? 'no answer in 30 s' : (error.cause?.code ?? 'network error')}).`);
}
const body = await response.json().catch(() => ({}));
if (!response.ok) {
  const reason = body?.errors?.[0]?.details ?? body?.errors?.[0]?.id ?? response.statusText;
  const hint = response.status === 401 ? ' Check the key in Connect.' : response.status === 429 ? ' The plan\'s limit is reached for now.' : '';
  fail(`Hunter said ${response.status}: ${String(reason).replaceAll(key, '[HUNTER_API_KEY]')}.${hint}`);
}

const data = body?.data ?? {};
const email = cleanEmail(data.email);
if (!isEmail(email)) finish(`Hunter found no email for ${person.name} at ${domain}.`, { person: person.id, email: null });
else {
  const score = Number(data.score) || 0;
  const verified = data.verification?.status === 'valid';
  const status = verified && score >= 90 ? 'valid' : 'risky';
  const fields = { email, email_status: status };
  if (!filled(person.source_url)) fields.source_url = `Hunter email finder (${new Date().toISOString().slice(0, 10)})`;
  if (filled(person.email) && cleanEmail(person.email) !== email) {
    fields.notes = [clean(person.notes), `Earlier email: ${person.email}`].filter(Boolean).join('\n');
  }
  changes.set('people', person.id, fields);
  changes.commit();
  finish(`Found ${email} for ${person.name} (Hunter score ${score}${verified ? ', verified' : ''}); marked ${status}.`, {
    person: person.id,
    email,
    status,
    score,
    verification: data.verification?.status ?? null,
  });
}
