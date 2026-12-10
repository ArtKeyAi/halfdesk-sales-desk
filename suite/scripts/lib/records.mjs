// The app's records contract for Sales Desk's actions, and the helpers they share. Rows come in from the JSON file
// HALFDESK_RECORDS_IN names (`{ collection: [ { id, ...fields } ] }`, every collection); changes go out, one JSON
// line each, to the file HALFDESK_RECORDS_OUT names; the last line printed is `RESULT: <one sentence>`.
//
// Paths: the user's files (data/, reports/, imports/, exports/, preferences.md) are read from the working folder,
// which the app sets to the suite folder; the suite's own files (suite.yaml, fixtures/) from beside this file.
import { appendFileSync, existsSync, readFileSync, realpathSync, writeFileSync } from 'node:fs';
import { isAbsolute, join, relative, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

/** The suite folder this script ships in (suite.yaml, fixtures/, scripts/). */
export const SUITE_DIR = resolve(fileURLToPath(new URL('../..', import.meta.url)));

/** The folder the user's files live in: the working folder, which the app sets to the suite folder. */
export const HOME = process.cwd();

// ---- Running ------------------------------------------------------------------------------------------------------

/** Stops the script: the reason as a failed RESULT line, exit code 1, nothing queued written. */
export function fail(message) {
  console.log(`RESULT: failed - ${message}`);
  process.exit(1);
}

/** The collections' rows, by collection name. */
export function readRecords() {
  const input = process.env.HALFDESK_RECORDS_IN;
  if (!input) fail('HALFDESK_RECORDS_IN isn\'t set: run this from the app, or with "npx halfdesk run <action>".');
  try {
    const data = JSON.parse(readFileSync(input, 'utf8').replace(/^﻿/, ''));
    return data && typeof data === 'object' ? data : {};
  } catch (error) {
    fail(`The records file couldn't be read: ${error.message}`);
  }
}

/** A collection's rows (an empty list when it has none). */
export const rowsOf = (records, name) => (Array.isArray(records?.[name]) ? records[name] : []);

const queued = [];

/** Queues an upsert. `id` may be undefined for a new row in a collection without a key (the app makes one). */
export function upsert(collection, id, fields) {
  const line = { collection, op: 'upsert', fields };
  if (id !== undefined && id !== null && id !== '') line.id = String(id);
  queued.push(line);
}

export function remove(collection, id) {
  queued.push({ collection, op: 'delete', id: String(id) });
}

export const queuedCount = () => queued.length;

/** Writes the queued changes. Without HALFDESK_RECORDS_OUT they're printed instead. */
export function flush() {
  if (queued.length === 0) return;
  const lines = queued.map((line) => `${JSON.stringify(line)}\n`).join('');
  queued.length = 0;
  const out = process.env.HALFDESK_RECORDS_OUT;
  if (out) appendFileSync(out, lines);
  else process.stdout.write(lines);
}

/** Writes the changes and the JSON output (HALFDESK_OUTPUT), then the one-line result. */
export function finish(summary, output) {
  flush();
  if (output !== undefined && process.env.HALFDESK_OUTPUT) writeFileSync(process.env.HALFDESK_OUTPUT, JSON.stringify(output));
  console.log(`RESULT: ${summary}`);
}

/**
 * Collects field changes per row, so a row touched several times becomes one upsert, and only fields that really
 * change are written.
 */
export function changeSet(records) {
  const pending = new Map();
  const index = new Map();
  for (const [name, rows] of Object.entries(records ?? {})) {
    if (Array.isArray(rows)) index.set(name, new Map(rows.map((row) => [row.id, row])));
  }
  return {
    /** The row as it is now, with the changes queued so far. */
    get(collection, id) {
      const row = index.get(collection)?.get(id);
      const change = pending.get(`${collection}\u0000${id}`);
      if (!row && !change) return undefined;
      return { ...(row ?? {}), ...(change?.fields ?? {}), id };
    },
    set(collection, id, fields) {
      const row = index.get(collection)?.get(id);
      const key = `${collection}\u0000${id}`;
      const change = pending.get(key) ?? { collection, id, fields: {} };
      for (const [name, value] of Object.entries(fields)) {
        const before = row?.[name] ?? null;
        if (row && (value ?? null) === before && !(name in change.fields)) continue;
        change.fields[name] = value;
      }
      if (Object.keys(change.fields).length > 0) pending.set(key, change);
    },
    /** How many rows have changes. */
    get size() {
      return pending.size;
    },
    rows: () => [...pending.values()],
    /** Queues every change as an upsert. */
    commit() {
      for (const change of pending.values()) upsert(change.collection, change.id, change.fields);
      pending.clear();
    },
  };
}

// ---- Values -------------------------------------------------------------------------------------------------------

/** True for a value a person would call filled in. */
export const filled = (value) => value !== undefined && value !== null && !(typeof value === 'string' && value.trim() === '');

/** How many of a row's fields are filled (id, sample and duplicate_of left out). */
export const filledCount = (row) =>
  Object.entries(row).filter(([name, value]) => !['id', 'sample', 'duplicate_of'].includes(name) && filled(value)).length;

export const clean = (value) => String(value ?? '').replace(/\s+/g, ' ').trim();

export const plural = (count, one, many = `${one}s`) => `${count.toLocaleString('en-US')} ${count === 1 ? one : many}`;

/** A short slug: lowercase words joined by dashes. */
export function slugify(text, max = 60) {
  const slug = String(text ?? '')
    .normalize('NFKD')
    .replace(/\p{M}/gu, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
  return slug.length <= max ? slug : slug.slice(0, max).replace(/-+$/, '');
}

const EMAIL = /^[a-z0-9.!#$%&'*+/=?^_`{|}~-]+@[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?(?:\.[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?)+$/i;

/** True for an address that looks deliverable as written (`local@domain.tld`, `local@localhost` for tests). */
export function isEmail(value) {
  const text = String(value ?? '').trim();
  if (text.length > 254 || !text.includes('@')) return false;
  const [local] = text.split('@');
  if (local.length > 64 || local.startsWith('.') || local.endsWith('.') || local.includes('..')) return false;
  return EMAIL.test(text) || /^[a-z0-9._%+-]+@localhost$/i.test(text);
}

/** An address as stored: trimmed, lowercased, without `mailto:` or a display name. */
export function cleanEmail(value) {
  let text = String(value ?? '').trim();
  const angle = /<([^>]+)>/.exec(text);
  if (angle) text = angle[1];
  text = text.replace(/^mailto:/i, '').split(/[\s;,]+/)[0] ?? '';
  return text.trim().toLowerCase();
}

export const emailDomain = (email) => {
  const at = String(email ?? '').lastIndexOf('@');
  return at < 0 ? '' : String(email).slice(at + 1).trim().toLowerCase();
};

const LOCAL_HOSTS = new Set(['localhost', '127.0.0.1']);

/** True for this computer's names, which only tests use. */
export const isLocalHost = (host) => LOCAL_HOSTS.has(String(host ?? '').split(':')[0]);

/**
 * A company's domain from anything a person types: `https://www.Example.com/about` and `dana@example.com` become
 * `example.com`. A port is kept only on this computer's names (tests: `localhost:9634`). '' when it isn't one.
 */
export function normalizeDomain(value) {
  let text = String(value ?? '').trim().toLowerCase();
  if (!text) return '';
  if (!text.includes('/') && text.includes('@')) text = text.slice(text.lastIndexOf('@') + 1);
  let url;
  try {
    url = new URL(/^[a-z][a-z0-9+.-]*:\/\//.test(text) ? text : `https://${text}`);
  } catch {
    return '';
  }
  const host = url.hostname.replace(/^www\./, '').replace(/\.$/, '');
  if (LOCAL_HOSTS.has(host)) return url.port ? `${host}:${url.port}` : host;
  if (!/^[a-z0-9-]+(\.[a-z0-9-]+)+$/.test(host) || host.split('.').some((label) => !label || label.startsWith('-') || label.endsWith('-'))) return '';
  return host;
}

/** The host name of a company domain, without a port. */
export const hostOf = (domain) => String(domain ?? '').split(':')[0];

/** A person's id: the lowercased email; else `firstname-lastname@domain` (or `@company-name`, or the name alone). */
export function personId({ name, email, domain, company }) {
  const address = cleanEmail(email);
  if (isEmail(address)) return address;
  const slug = slugify(name) || 'person';
  const where = normalizeDomain(domain) || slugify(company);
  return where ? `${slug}@${where}` : slug;
}

/** A person's name split into first and last, lowercase ASCII letters only (for email patterns). */
export function nameParts(name) {
  const words = String(name ?? '')
    .normalize('NFKD')
    .replace(/\p{M}/gu, '')
    .toLowerCase()
    .replace(/[^a-z\s'-]/g, ' ')
    .replace(/['-]/g, '')
    .split(/\s+/)
    .filter(Boolean)
    .filter((word) => !['mr', 'mrs', 'ms', 'dr', 'jr', 'sr', 'ii', 'iii'].includes(word));
  return { first: words[0] ?? '', last: words.length > 1 ? words[words.length - 1] : '' };
}

/** A name for comparing: no accents, lowercase, letters and single spaces only. */
export const normalName = (name) =>
  String(name ?? '')
    .normalize('NFKD')
    .replace(/\p{M}/gu, '')
    .toLowerCase()
    .replace(/[^\p{L}\p{N}]+/gu, ' ')
    .trim();

// ---- Dates (local time) -------------------------------------------------------------------------------------------

const pad = (n) => String(n).padStart(2, '0');

/** A date as YYYY-MM-DD in local time. */
export const ymd = (date) => `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;

/** Today, YYYY-MM-DD. */
export const today = () => ymd(new Date());

/** Now, YYYY-MM-DDTHH:mm. */
export const nowStamp = (at = new Date()) => `${ymd(at)}T${pad(at.getHours())}:${pad(at.getMinutes())}`;

/** A YYYY-MM-DD (or YYYY-MM-DDTHH:mm) as a local Date at its start; null when it isn't one. */
export function parseDate(value) {
  const match = /^(\d{4})-(\d{2})-(\d{2})(?:[T ](\d{2}):(\d{2})(?::(\d{2}))?)?/.exec(String(value ?? '').trim());
  if (!match) return null;
  const [, y, m, d, h = '0', min = '0', s = '0'] = match;
  if (/[zZ]|[+-]\d{2}:?\d{2}$/.test(String(value).trim())) {
    const parsed = new Date(String(value).trim());
    return Number.isNaN(parsed.getTime()) ? null : parsed;
  }
  const date = new Date(Number(y), Number(m) - 1, Number(d), Number(h), Number(min), Number(s));
  return Number.isNaN(date.getTime()) ? null : date;
}

/** The date part (YYYY-MM-DD) of a date or time; '' when it isn't one. */
export const dayOf = (value) => {
  const date = parseDate(value);
  return date ? ymd(date) : '';
};

/** A YYYY-MM-DD plus some days. */
export function addDays(day, days) {
  const date = parseDate(day) ?? new Date();
  date.setDate(date.getDate() + days);
  return ymd(date);
}

/** Whole days from `from` to `to` (both YYYY-MM-DD or times); null when either isn't a date. */
export function daysBetween(from, to) {
  const a = parseDate(dayOf(from));
  const b = parseDate(dayOf(to));
  if (!a || !b) return null;
  return Math.round((Date.UTC(b.getFullYear(), b.getMonth(), b.getDate()) - Date.UTC(a.getFullYear(), a.getMonth(), a.getDate())) / 86_400_000);
}

/** The Monday of the week a day is in, YYYY-MM-DD. */
export function mondayOf(day = today()) {
  const date = parseDate(day) ?? new Date();
  const offset = (date.getDay() + 6) % 7;
  date.setDate(date.getDate() - offset);
  return ymd(date);
}

/** The first and last day of the quarter a day is in. */
export function quarterOf(day = today()) {
  const date = parseDate(day) ?? new Date();
  const first = new Date(date.getFullYear(), Math.floor(date.getMonth() / 3) * 3, 1);
  const last = new Date(first.getFullYear(), first.getMonth() + 3, 0);
  return { start: ymd(first), end: ymd(last) };
}

// ---- Files --------------------------------------------------------------------------------------------------------

/** A path the user gave, resolved inside the working folder; null when it leads outside it. */
export function insideHome(path) {
  const full = resolve(HOME, String(path ?? ''));
  const rel = relative(HOME, full);
  if (!rel || rel.startsWith('..') || isAbsolute(rel)) return null;
  if (existsSync(full)) {
    const real = realpathSync.native(full);
    const realRel = relative(realpathSync.native(HOME), real);
    if (!realRel || realRel.startsWith('..') || isAbsolute(realRel)) return null;
  }
  return full;
}

export function readJson(path, fallback = null) {
  try {
    return JSON.parse(readFileSync(path, 'utf8').replace(/^﻿/, ''));
  } catch {
    return fallback;
  }
}

/** `data/profile.json`, the user's company, name, signature, address and target; null when it's missing. */
export function readProfile() {
  const profile = readJson(join(HOME, 'data', 'profile.json'));
  return profile && typeof profile === 'object' && !Array.isArray(profile) ? profile : null;
}

// ---- suite.yaml and preferences.md --------------------------------------------------------------------------------

/**
 * suite.yaml as an outline: each `key:` line with its indentation and the text after the colon. Enough to read the
 * collections' field names and the parameters' defaults without a YAML library.
 */
function outline() {
  let text = '';
  try {
    text = readFileSync(join(SUITE_DIR, 'suite.yaml'), 'utf8');
  } catch {
    return [];
  }
  const nodes = [];
  const stack = [];
  for (const line of text.split(/\r?\n/)) {
    const match = /^(\s*)([A-Za-z0-9_-]+):(.*)$/.exec(line);
    if (!match || /^\s*#/.test(line)) continue;
    const indent = match[1].length;
    while (stack.length > 0 && stack[stack.length - 1].indent >= indent) stack.pop();
    const node = { indent, key: match[2], value: match[3].trim(), path: [...stack.map((item) => item.key), match[2]] };
    nodes.push(node);
    stack.push(node);
  }
  return nodes;
}

let outlineCache;
const nodes = () => (outlineCache ??= outline());

/** The field names suite.yaml declares for a collection, in order; [] when it can't be read. */
export function collectionFields(collection) {
  return nodes()
    .filter((node) => node.path.length === 4 && node.path[0] === 'collections' && node.path[1] === collection && node.path[2] === 'fields')
    .map((node) => node.key);
}

/** True when suite.yaml declares the field on the collection. */
export const declaresField = (collection, field) => collectionFields(collection).includes(field);

// currency and postal_address have no default: empty until set, so the older profile's values count until then.
const PARAMETER_DEFAULTS = { tone: 'warm', length: 'short', touches: 4, gap_days: 3, daily_cap: 40, stalled_days: 14, currency: '', postal_address: '' };

function scalar(text) {
  const raw = String(text ?? '').trim();
  // A quoted value is text as it stands (a # inside it, as in "100 Main St #4", isn't a comment).
  const quoted = /^"((?:[^"\\]|\\.)*)"|^'((?:[^']|'')*)'/.exec(raw);
  if (quoted) return quoted[1] !== undefined ? quoted[1].replace(/\\(.)/g, '$1') : quoted[2].replaceAll("''", "'");
  const value = raw.replace(/\s+#.*$/, '');
  if (/^-?\d+(\.\d+)?$/.test(value)) return Number(value);
  if (/^(true|false)$/i.test(value)) return value.toLowerCase() === 'true';
  return value;
}

/** Each parameter's default from suite.yaml (block or flow style), else the built-in ones. */
function parameterDefaults() {
  const defaults = { ...PARAMETER_DEFAULTS };
  for (const node of nodes()) {
    if (node.path[0] !== 'parameters') continue;
    if (node.path.length === 3 && node.key === 'default') defaults[node.path[1]] = scalar(node.value);
    if (node.path.length === 2) {
      const flow = /default:\s*([^,}]+)/.exec(node.value);
      if (flow) defaults[node.key] = scalar(flow[1]);
    }
  }
  return defaults;
}

/** The front matter of preferences.md, where the app keeps the parameter values; {} when there is none. */
function preferenceValues() {
  let text = '';
  try {
    text = readFileSync(join(HOME, 'preferences.md'), 'utf8').replace(/^﻿/, '');
  } catch {
    return {};
  }
  const match = /^---\r?\n([\s\S]*?)\r?\n---/.exec(text);
  if (!match) return {};
  // One value per key; a long value the app's YAML folded onto indented lines below its key is joined back.
  const raw = {};
  let last = null;
  for (const line of match[1].split(/\r?\n/)) {
    const pair = /^([A-Za-z_][A-Za-z0-9_]*):\s*(.*)$/.exec(line);
    // A block scalar (| or >) starts empty; its lines follow.
    if (pair) raw[(last = pair[1])] = /^[|>][-+]?\d?$/.test(pair[2].trim()) ? '' : pair[2];
    else if (last && /^\s+\S/.test(line)) raw[last] = `${raw[last]} ${line.trim()}`.trim();
  }
  return Object.fromEntries(Object.entries(raw).map(([name, value]) => [name, scalar(value)]));
}

/** The parameters now: preferences.md's values over suite.yaml's defaults. Numbers that aren't numbers fall back. */
export function parameters() {
  const defaults = parameterDefaults();
  const written = preferenceValues();
  const values = { ...defaults };
  for (const [name, value] of Object.entries(written)) {
    if (!(name in defaults)) continue;
    if (typeof defaults[name] === 'number') {
      if (typeof value === 'number' && Number.isFinite(value) && value >= 0) values[name] = value;
    } else if (value !== '') values[name] = value;
  }
  return values;
}

/** The deals' currency: the parameter once it's set, else the older profile's (data/profile.json), else USD. */
export function currencyOf(params = parameters(), profile = readProfile() ?? {}) {
  return String(params.currency || profile.currency || 'USD').trim().toUpperCase() || 'USD';
}

/** The postal address under cold emails: the parameter once it's set, else the older profile's; '' when neither. */
export function postalAddressOf(params = parameters(), profile = readProfile() ?? {}) {
  return String(params.postal_address || profile.address || '').trim();
}
