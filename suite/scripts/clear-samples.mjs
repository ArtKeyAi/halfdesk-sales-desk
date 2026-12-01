// Clear sample data: `node scripts/clear-samples.mjs` (gated: delete). Removes every row marked `sample: true` in every
// collection (and the do-not-contact and forecast rows load-samples listed by id, since those have no sample field),
// the files load-samples listed in data/samples.json that are unchanged since, and, when data/profile.json is the
// sample profile, that profile and the sample playbook, so the onboarding shows again. Files you changed are kept.
import { existsSync, readFileSync, rmSync } from 'node:fs';
import { join } from 'node:path';
import { HOME, declaresField, finish, insideHome, plural, readJson, readProfile, readRecords, remove, rowsOf } from './lib/records.mjs';
import { COLLECTIONS, PLAYBOOK, SAMPLES_FILE, sha1 } from './lib/samples.mjs';

const records = readRecords();
const manifest = readJson(join(HOME, SAMPLES_FILE), {}) ?? {};
const listedRows = manifest.records && typeof manifest.records === 'object' ? manifest.records : {};

// Rows.
const removed = {};
let total = 0;
for (const collection of COLLECTIONS) {
  const marked = declaresField(collection, 'sample');
  const listed = new Set(Array.isArray(listedRows[collection]) ? listedRows[collection] : []);
  removed[collection] = 0;
  for (const row of rowsOf(records, collection)) {
    if ((marked && row.sample === true) || (!marked && listed.has(row.id))) {
      remove(collection, row.id);
      removed[collection] += 1;
      total += 1;
    }
  }
}

// Files.
const deleted = [];
const keptFiles = [];
const read = (full) => {
  try {
    return readFileSync(full, 'utf8');
  } catch {
    return null;
  }
};
const isSampleDoc = (text) => /^---\r?\n[\s\S]*?^sample:\s*true\s*$[\s\S]*?^---/m.test(String(text ?? ''));
const drop = (path) => {
  const full = insideHome(path);
  if (!full || !existsSync(full)) return;
  rmSync(full, { force: true });
  deleted.push(path);
};

const sampleProfile = readProfile()?.sample === true;
for (const file of Array.isArray(manifest.files) ? manifest.files : []) {
  const path = String(file?.path ?? '');
  if (!path || path === 'data/profile.json') continue;
  const full = insideHome(path);
  if (!full || !existsSync(full)) continue;
  const text = read(full);
  const playbook = path.startsWith('data/playbook/');
  if (text !== null && (sha1(text) === file.sha1 || (playbook && sampleProfile && isSampleDoc(text)))) drop(path);
  else keptFiles.push(path);
}
if (sampleProfile) {
  drop('data/profile.json');
  for (const name of PLAYBOOK) {
    const path = `data/playbook/${name}.md`;
    if (deleted.includes(path)) continue;
    const text = read(join(HOME, path));
    if (text !== null && isSampleDoc(text)) drop(path);
  }
}
rmSync(join(HOME, SAMPLES_FILE), { force: true });

const parts = COLLECTIONS.filter((collection) => removed[collection] > 0).map((collection) => `${removed[collection]} ${collection}`);
finish(
  total === 0 && deleted.length === 0
    ? 'There was no sample data to remove.'
    : `Removed ${plural(total, 'sample row')}${parts.length ? ` (${parts.join(', ')})` : ''} and ${plural(deleted.length, 'file')}${sampleProfile ? ', including the sample profile, so the onboarding shows again' : ''}.${keptFiles.length ? ` Kept ${plural(keptFiles.length, 'file')} you changed: ${keptFiles.slice(0, 3).join(', ')}.` : ''}`,
  { removed, files: deleted, kept: keptFiles },
);
