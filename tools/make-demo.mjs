// Dev-only: writes the demo data `dashagent dev` shows, dated around today, from the same fixture load-samples uses.
//   node tools/make-demo.mjs [YYYY-MM-DD]
// Writes suite/data/<collection>.json (snapshot files: a JSON array of { id, updatedAt, ...fields }), the sample
// profile and playbook in suite/data/, suite/reports/** from suite/fixtures/reports/** when there are any, and
// suite/data/samples.json (what clear-samples removes). Collection logs (suite/data/<collection>/) are removed, so the
// snapshots are what dev reads. Run it again on another day to move the dates.
import { existsSync, mkdirSync, rmSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { declaresField, readJson } from '../suite/scripts/lib/records.mjs';
import { COLLECTIONS, KEYS, PLAYBOOK, loadFixture, sampleReports, sha1 } from '../suite/scripts/lib/samples.mjs';

const project = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const suite = join(project, 'suite');
const data = join(suite, 'data');
const day = process.argv[2] && /^\d{4}-\d{2}-\d{2}$/.test(process.argv[2]) ? process.argv[2] : undefined;
const fixture = loadFixture(day);
const updatedAt = new Date().toISOString();

mkdirSync(data, { recursive: true });
const previous = readJson(join(data, 'samples.json'), {}) ?? {};
// The template's leftover collection, if any.
for (const leftover of ['leads', 'leads.json']) rmSync(join(data, leftover), { recursive: true, force: true });

const manifest = { loadedAt: updatedAt, files: [], records: {} };
const counts = {};
for (const collection of COLLECTIONS) {
  const marked = declaresField(collection, 'sample');
  const rows = fixture.rows[collection].map((row) => ({
    ...(KEYS[collection] ? {} : { id: row.id }),
    updatedAt,
    ...row.fields,
    ...(marked ? { sample: true } : {}),
  }));
  rmSync(join(data, collection), { recursive: true, force: true });
  writeFileSync(join(data, `${collection}.json`), `${JSON.stringify(rows, null, 2)}\n`);
  if (!marked) manifest.records[collection] = fixture.rows[collection].map((row) => row.id);
  counts[collection] = rows.length;
}

const write = (path, text) => {
  const full = join(suite, path);
  mkdirSync(dirname(full), { recursive: true });
  writeFileSync(full, text);
  manifest.files.push({ path, sha1: sha1(text) });
};
write('data/profile.json', `${JSON.stringify(fixture.profile, null, 2)}\n`);
for (const name of PLAYBOOK) if (fixture.playbook[name]) write(`data/playbook/${name}.md`, fixture.playbook[name]);
// Reports from an earlier run (their names hold dates) go first; nothing else in suite/reports/ is touched.
for (const file of previous.files ?? []) if (String(file.path).startsWith('reports/')) rmSync(join(suite, file.path), { force: true });
const reports = sampleReports(day);
for (const report of reports) write(report.path, report.text);
writeFileSync(join(data, 'samples.json'), `${JSON.stringify(manifest, null, 2)}\n`);

console.log(`Demo data for ${day ?? 'today'}: ${Object.entries(counts).map(([name, count]) => `${count} ${name}`).join(', ')}; profile, ${PLAYBOOK.length} playbook files, ${reports.length} reports.`);
if (!existsSync(join(suite, 'fixtures', 'reports'))) console.log('(No suite/fixtures/reports yet: run this again once it exists.)');
