// The sample data, shared by load-samples, clear-samples and the dev project's tools/make-demo.mjs: the fixture
// (fixtures/sample.json) with its date placeholders resolved against a day, and the sample reports
// (fixtures/reports/**). Placeholders: @DATE and @D are the day, @D-3 / @D+5 days before or after, "@D 14:00" adds a
// time (YYYY-MM-DDTHH:mm), @MONDAY is that week's Monday (@MONDAY-7 the one before).
import { createHash } from 'node:crypto';
import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs';
import { join, relative } from 'node:path';
import { SUITE_DIR, addDays, mondayOf, today } from './records.mjs';
import { checkVoice } from './voice.mjs';

export const FIXTURE_FILE = join(SUITE_DIR, 'fixtures', 'sample.json');
export const FIXTURE_REPORTS = join(SUITE_DIR, 'fixtures', 'reports');
/** Where load-samples lists what it wrote, so clear-samples removes exactly that. */
export const SAMPLES_FILE = 'data/samples.json';
export const PLAYBOOK = ['icp', 'value', 'voice', 'objections'];
/** The collections, in the order rows are written (things before what points at them). */
export const COLLECTIONS = ['companies', 'people', 'deals', 'activities', 'tasks', 'emails', 'replies', 'dnc', 'forecasts'];
/** The key field of the keyed collections. */
export const KEYS = { companies: 'domain', dnc: 'value', forecasts: 'week' };

const TOKEN = /@(DATE|MONDAY|D)(?![A-Za-z0-9_])([+-]\d+)?(?: (\d{1,2}):(\d{2}))?/g;

/** A text with its placeholders resolved against `day` (YYYY-MM-DD). */
export function resolveText(text, day = today()) {
  return String(text).replace(TOKEN, (_match, name, offset, hours, minutes) => {
    const base = name === 'MONDAY' ? mondayOf(day) : day;
    const date = offset ? addDays(base, Number(offset)) : base;
    return hours ? `${date}T${hours.padStart(2, '0')}:${minutes}` : date;
  });
}

/** Every string in a value, at any depth, resolved. */
export function resolveDeep(value, day = today()) {
  if (typeof value === 'string') return resolveText(value, day);
  if (Array.isArray(value)) return value.map((item) => resolveDeep(item, day));
  if (value && typeof value === 'object') return Object.fromEntries(Object.entries(value).map(([key, item]) => [key, resolveDeep(item, day)]));
  return value;
}

export const sha1 = (text) => createHash('sha1').update(text).digest('hex');

/**
 * The fixture for a day: `{ profile, playbook: { icp: text, … }, rows: { collection: [ { id, fields } ] } }`. Drafts and
 * scheduled emails carry the voice check's flags and score, as check-voice would write them.
 */
export function loadFixture(day = today()) {
  const raw = JSON.parse(readFileSync(FIXTURE_FILE, 'utf8'));
  const fixture = resolveDeep(raw, day);
  const rows = {};
  for (const collection of COLLECTIONS) {
    rows[collection] = (fixture[collection] ?? []).map((item) => {
      const { id, ...fields } = item;
      return { id: KEYS[collection] ? String(fields[KEYS[collection]]) : String(id), fields };
    });
  }
  const people = new Map(rows.people.map((row) => [row.id, row.fields]));
  const companies = new Map(rows.companies.map((row) => [row.id, row.fields]));
  for (const email of rows.emails) {
    if (email.fields.status !== 'draft' && email.fields.status !== 'scheduled') continue;
    const person = people.get(email.fields.person) ?? null;
    const company = companies.get(email.fields.company) ?? null;
    const result = checkVoice(email.fields, { person, company: company ? { ...company, domain: email.fields.company } : null });
    email.fields.flags = result.flags.join(', ');
    email.fields.voice = result.score;
  }
  return { profile: fixture.profile, playbook: fixture.playbook ?? {}, rows };
}

/** The sample reports for a day: `[{ path: 'reports/…', text }]`, names and contents resolved; [] when there are none. */
export function sampleReports(day = today()) {
  if (!existsSync(FIXTURE_REPORTS)) return [];
  const files = [];
  const walk = (dir) => {
    for (const name of readdirSync(dir)) {
      const full = join(dir, name);
      if (statSync(full).isDirectory()) walk(full);
      else files.push(full);
    }
  };
  walk(FIXTURE_REPORTS);
  return files.sort().map((full) => ({
    path: resolveText(`reports/${relative(FIXTURE_REPORTS, full).replaceAll('\\', '/')}`, day),
    text: resolveText(readFileSync(full, 'utf8'), day),
  }));
}
