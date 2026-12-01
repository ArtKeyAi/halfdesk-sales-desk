// Load sample data: `node scripts/load-samples.mjs`. Adds a made-up seller's pipeline (Fieldnote: scheduling and
// dispatch software for home-service businesses) from fixtures/sample.json, dated around today and marked
// `sample: true`. Rows of your own with the same id are left alone. When there is no data/profile.json yet, it also
// writes the sample profile and playbook; sample reports go to reports/ where no file of that name exists. Everything
// it wrote is listed in data/samples.json, so clear-samples removes exactly that.
import { existsSync, mkdirSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { HOME, declaresField, finish, plural, readJson, readRecords, rowsOf, today, upsert } from './lib/records.mjs';
import { COLLECTIONS, PLAYBOOK, SAMPLES_FILE, loadFixture, sampleReports, sha1 } from './lib/samples.mjs';

const day = today();
const records = readRecords();
const fixture = loadFixture(day);
const listed = readJson(join(HOME, SAMPLES_FILE), {}) ?? {};
const manifest = {
  loadedAt: new Date().toISOString(),
  files: Array.isArray(listed.files) ? listed.files : [],
  records: listed.records && typeof listed.records === 'object' ? listed.records : {},
};

// Rows.
const added = {};
let kept = 0;
for (const collection of COLLECTIONS) {
  const marked = declaresField(collection, 'sample');
  const existing = new Map(rowsOf(records, collection).map((row) => [row.id, row]));
  const ours = new Set(manifest.records[collection] ?? []);
  added[collection] = 0;
  for (const row of fixture.rows[collection]) {
    const current = existing.get(row.id);
    // Never write over a row of the user's own.
    if (current && !(marked ? current.sample === true : ours.has(row.id))) {
      kept += 1;
      continue;
    }
    upsert(collection, row.id, marked ? { ...row.fields, sample: true } : row.fields);
    added[collection] += 1;
    // Collections without a sample field are cleared by id.
    if (!marked) ours.add(row.id);
  }
  if (!marked && ours.size > 0) manifest.records[collection] = [...ours];
}

// Files.
const written = [];
const write = (path, text) => {
  const full = join(HOME, path);
  mkdirSync(dirname(full), { recursive: true });
  writeFileSync(full, text);
  written.push(path);
  manifest.files = [...manifest.files.filter((file) => file.path !== path), { path, sha1: sha1(text) }];
};
const profileMissing = !existsSync(join(HOME, 'data', 'profile.json'));
if (profileMissing) {
  write('data/profile.json', `${JSON.stringify(fixture.profile, null, 2)}\n`);
  for (const name of PLAYBOOK) {
    const path = `data/playbook/${name}.md`;
    if (fixture.playbook[name] && !existsSync(join(HOME, path))) write(path, fixture.playbook[name]);
  }
}
const reports = sampleReports(day);
for (const report of reports) {
  if (!existsSync(join(HOME, report.path))) write(report.path, report.text);
}
mkdirSync(join(HOME, 'data'), { recursive: true });
writeFileSync(join(HOME, SAMPLES_FILE), `${JSON.stringify(manifest, null, 2)}\n`);

const counts = [
  plural(added.companies, 'company', 'companies'),
  plural(added.people, 'person', 'people'),
  plural(added.deals, 'deal'),
  plural(added.activities, 'activity', 'activities'),
  plural(added.tasks, 'task'),
  plural(added.emails, 'email'),
  plural(added.replies, 'reply', 'replies'),
  plural(added.dnc, 'do-not-contact entry', 'do-not-contact entries'),
  plural(added.forecasts, 'weekly forecast'),
];
const reportCount = written.filter((path) => path.startsWith('reports/')).length;
const files = [profileMissing ? 'the sample profile and playbook' : '', reportCount ? plural(reportCount, 'report') : ''].filter(Boolean);
finish(
  `Loaded the sample pipeline: ${counts.join(', ')}${files.length ? `, plus ${files.join(' and ')}` : ''}.${kept ? ` Kept ${plural(kept, 'row')} of your own with the same id.` : ''} Clear sample data removes it all.`,
  { added, kept, files: written },
);
