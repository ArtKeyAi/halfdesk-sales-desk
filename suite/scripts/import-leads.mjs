// Import leads: `node scripts/import-leads.mjs <file> <source>`. Reads a CSV from the suite folder (imports/), maps
// its columns from the header, skips do-not-contact rows, rows without a name and duplicates, and adds the people and
// companies. Rows that match an existing person or company only fill that row's empty fields; nothing is overwritten.
// Writes a short report next to the file: imports/<name>.report.md.
import { mkdirSync, readFileSync, statSync, writeFileSync } from 'node:fs';
import { basename as fileBase, dirname, extname, join, relative } from 'node:path';
import { createRequire } from 'node:module';
import { describeMapping, mapColumns } from './lib/columns.mjs';
import { basename as companyBase } from './lib/company-name.mjs';
import { readDelimited } from './lib/dsv.mjs';
import {
  HOME, changeSet, clean, cleanEmail, emailDomain, fail, filled, finish, insideHome, isEmail, normalName, normalizeDomain,
  personId, plural, readRecords, rowsOf, today,
} from './lib/records.mjs';

const require = createRequire(import.meta.url);
const FREE = new Set(require('./lib/free-email-domains.json'));
const DISPOSABLE = new Set(require('./lib/disposable-domains.json'));
const MAX_BYTES = 20 * 1024 * 1024;

const [fileArg = '', sourceArg = ''] = process.argv.slice(2);
const source = clean(sourceArg) || 'CSV import';
if (!clean(fileArg)) fail('Name the CSV file, such as imports/leads.csv.');
const path = insideHome(clean(fileArg));
if (!path) fail(`${fileArg} is outside the suite folder. Put the file in imports/ and try again.`);
let stats;
try {
  stats = statSync(path);
} catch {
  fail(`There's no file ${fileArg}. Put the CSV in imports/ and try again.`);
}
if (!stats.isFile()) fail(`${fileArg} isn't a file.`);
if (stats.size > MAX_BYTES) fail(`${fileArg} is ${(stats.size / 1024 / 1024).toFixed(1)} MB; the import reads files up to 20 MB.`);

const { delimiter, rows } = readDelimited(readFileSync(path, 'utf8'));
if (rows.length < 2) fail(`${fileArg} has no rows under its header.`);
const header = rows[0];
const map = mapColumns(header);
if (map.name === undefined && map.first === undefined && map.last === undefined) {
  fail(`No column in ${fileArg} looks like a name (its header: ${header.slice(0, 12).join(', ')}). Rename the name column to "Name", or "First name" and "Last name".`);
}

const records = readRecords();
const changes = changeSet(records);
const people = rowsOf(records, 'people');
const companies = rowsOf(records, 'companies');
const dnc = rowsOf(records, 'dnc').map((row) => String(row.value ?? row.id ?? '').trim().toLowerCase()).filter(Boolean);
const dncSet = new Set(dnc);
const blocked = (email, domain) =>
  (email && dncSet.has(email)) || [domain, emailDomain(email)].some((d) => d && [...dncSet].some((value) => !value.includes('@') && (d === value || d.endsWith(`.${value}`))));

// Indexes over the rows as they are, plus everything this import adds.
const personById = new Map(people.map((row) => [row.id, row.id]));
const personByEmail = new Map(people.filter((row) => filled(row.email)).map((row) => [cleanEmail(row.email), row.id]));
const personByName = new Map();
const nameKey = (name, company) => (normalName(name) && company ? `${normalName(name)}\u0000${company}` : '');
for (const row of people) {
  const key = nameKey(row.name, row.company);
  if (key) personByName.set(key, row.id);
}
const companyByDomain = new Map(companies.map((row) => [row.id, row.id]));
const companyByBase = new Map();
for (const row of companies) {
  const base = companyBase(row.name ?? '');
  if (base && !companyByBase.has(base)) companyByBase.set(base, row.id);
}
const added = new Set();
const addedCompanies = new Set();

const cell = (row, field) => (map[field] === undefined ? '' : clean(row[map[field]]));

/** "11-50" → 31, "1,200" → 1200, "500+" → 500; undefined when there's no number. */
function employeesOf(text) {
  const numbers = (String(text).replace(/(\d),(\d{3})/g, '$1$2').match(/\d+(?:\.\d+)?\s*[kK]?/g) ?? []).map((part) => {
    const value = Number.parseFloat(part);
    return /k/i.test(part) ? value * 1000 : value;
  });
  if (numbers.length === 0 || !numbers.every(Number.isFinite)) return undefined;
  return numbers.length >= 2 ? Math.round((numbers[0] + numbers[1]) / 2) : Math.round(numbers[0]);
}

function emailStatusOf(email) {
  if (!email) return undefined;
  if (!isEmail(email)) return 'invalid';
  const domain = emailDomain(email);
  if (DISPOSABLE.has(domain)) return 'invalid';
  if (FREE.has(domain)) return 'personal';
  return 'unknown';
}

/** Fills only the empty fields of an existing (or already added) row. Returns how many it filled. */
function fillEmpty(collection, id, fields) {
  const row = changes.get(collection, id) ?? {};
  const fill = {};
  for (const [name, value] of Object.entries(fields)) {
    if (name === 'email_status' || value === undefined || value === null || value === '') continue;
    if (!filled(row[name])) fill[name] = value;
  }
  // A person who gets an email here gets its status with it.
  if (fill.email && fields.email_status) fill.email_status = fields.email_status;
  if (Object.keys(fill).length > 0) changes.set(collection, id, fill);
  return Object.keys(fill).filter((name) => name !== 'email_status').length;
}

const counts = { added: 0, merged: 0, companiesAdded: 0, companiesMerged: 0, dnc: 0, noName: 0, duplicate: 0 };
const skipped = [];

rows.slice(1).forEach((row, index) => {
  const line = index + 2;
  let name = cell(row, 'name');
  if (!name) name = clean(`${cell(row, 'first')} ${cell(row, 'last')}`);
  const rawEmail = cell(row, 'email');
  const email = rawEmail ? cleanEmail(rawEmail) : '';
  const status = emailStatusOf(email);
  const fromEmail = email && status === 'unknown' ? emailDomain(email) : '';
  const domain = normalizeDomain(cell(row, 'website')) || normalizeDomain(fromEmail);
  const companyName = cell(row, 'company');

  if (!name) {
    counts.noName += 1;
    skipped.push(`Row ${line}: no name${email ? ` (${email})` : ''}`);
    return;
  }
  if (blocked(email, domain)) {
    counts.dnc += 1;
    skipped.push(`Row ${line}: ${name} is on the do-not-contact list`);
    return;
  }

  // The company: by domain, else by its name without legal suffixes.
  const base = companyBase(companyName);
  let companyId = domain && companyByDomain.has(domain) ? domain : '';
  if (!companyId && !domain && base) companyId = companyByBase.get(base) ?? '';
  const location = cell(row, 'location') || [cell(row, 'city'), cell(row, 'state'), cell(row, 'country')].filter(Boolean).join(', ');
  const employees = employeesOf(cell(row, 'employees'));
  const companyFields = {
    domain: domain || undefined,
    name: companyName || undefined,
    website: domain ? (cell(row, 'website') && /^https?:\/\//i.test(cell(row, 'website')) ? cell(row, 'website') : `https://${domain}`) : undefined,
    industry: cell(row, 'industry') || undefined,
    employees,
    location: location || undefined,
    source,
  };
  if (companyId) {
    if (fillEmpty('companies', companyId, { ...companyFields, domain: undefined, source: undefined }) > 0 && !addedCompanies.has(companyId)) counts.companiesMerged += 1;
  } else if (domain) {
    companyId = domain;
    changes.set('companies', domain, Object.fromEntries(Object.entries(companyFields).filter(([, value]) => value !== undefined)));
    companyByDomain.set(domain, domain);
    if (base) companyByBase.set(base, domain);
    addedCompanies.add(domain);
    counts.companiesAdded += 1;
  }

  const id = personId({ name, email, domain: companyId, company: companyName });
  const notes = [cell(row, 'notes'), !companyId && companyName ? `Company: ${companyName}` : ''].filter(Boolean).join('\n');
  const fields = {
    name,
    title: cell(row, 'title') || undefined,
    company: companyId || undefined,
    email: email || undefined,
    email_status: status,
    phone: cell(row, 'phone') || undefined,
    linkedin: cell(row, 'linkedin') || undefined,
    location: location || undefined,
    notes: notes || undefined,
  };

  // The person: by id, email, or name at the same company.
  const match =
    personById.get(id) ?? (email ? personByEmail.get(email) : undefined) ?? personByName.get(nameKey(name, companyId || companyName));
  if (match) {
    const filledCount = fillEmpty('people', match, fields);
    if (added.has(match)) {
      counts.duplicate += 1;
      skipped.push(`Row ${line}: ${name} is already in this file`);
    } else if (filledCount > 0) counts.merged += 1;
    else {
      counts.duplicate += 1;
      skipped.push(`Row ${line}: ${name} is already in People`);
    }
    return;
  }
  changes.set('people', id, { ...Object.fromEntries(Object.entries(fields).filter(([, value]) => value !== undefined)), status: 'new', source });
  added.add(id);
  personById.set(id, id);
  if (email) personByEmail.set(email, id);
  const key = nameKey(name, companyId || companyName);
  if (key) personByName.set(key, id);
  counts.added += 1;
});

// The report, next to the file.
const reportName = `${fileBase(path, extname(path))}.report.md`;
const reportPath = join(dirname(path), reportName);
const relFile = relative(HOME, path).replaceAll('\\', '/');
const relReport = relative(HOME, reportPath).replaceAll('\\', '/');
const skippedTotal = counts.dnc + counts.noName + counts.duplicate;
const report = [
  '---',
  `title: Import of ${fileBase(path)}`,
  'kind: import',
  `date: ${today()}`,
  '---',
  '',
  `# Import of ${fileBase(path)}`,
  '',
  `${plural(rows.length - 1, 'row')} read from \`${relFile}\` (source: ${source}).`,
  '',
  `- Added: ${plural(counts.added, 'person', 'people')} and ${plural(counts.companiesAdded, 'company', 'companies')}`,
  `- Merged into existing rows (empty fields filled): ${plural(counts.merged, 'person', 'people')}, ${plural(counts.companiesMerged, 'company', 'companies')}`,
  `- Skipped: ${skippedTotal} (${counts.dnc} do not contact, ${counts.noName} without a name, ${counts.duplicate} duplicates)`,
  '',
  '## Columns',
  '',
  ...describeMapping(header, map).map((line) => `- ${line}`),
  ...(header.length > Object.keys(map).length ? [`- Not used: ${header.filter((_, i) => !Object.values(map).includes(i)).map((h) => `"${clean(h)}"`).join(', ')}`] : []),
  `- Separator: ${delimiter === '\t' ? 'tab' : `"${delimiter}"`}`,
  '',
  ...(skipped.length > 0 ? ['## Skipped rows', '', ...skipped.slice(0, 100).map((line) => `- ${line}`), ...(skipped.length > 100 ? [`- …and ${skipped.length - 100} more`] : []), ''] : []),
].join('\n');
mkdirSync(dirname(reportPath), { recursive: true });
writeFileSync(reportPath, report);

changes.commit();
finish(
  `Added ${plural(counts.added, 'person', 'people')} and ${plural(counts.companiesAdded, 'company', 'companies')}, merged ${counts.merged + counts.companiesMerged}, skipped ${skippedTotal} (${counts.dnc} do not contact, ${counts.noName} without a name, ${counts.duplicate} duplicates). Report: ${relReport}.`,
  { ...counts, skipped: skippedTotal, report: relReport, columns: Object.fromEntries(Object.entries(map).map(([field, index]) => [field, header[index]])) },
);
