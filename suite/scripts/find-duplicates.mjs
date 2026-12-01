// Find duplicates: `node scripts/find-duplicates.mjs` (quick). People with the same email, or at the same company with
// names that are nearly the same (Jaro-Winkler 0.94 or more); companies whose names match without their legal
// suffixes (cleanco). Each duplicate gets `duplicate_of` = the row it repeats (the one with the most filled fields,
// then the oldest); marks that no longer hold are cleared. Nothing is merged or removed here: merge-duplicates does
// that, after you approve it.
import { basename as companyBase } from './lib/company-name.mjs';
import { jaroWinkler } from './lib/similarity.mjs';
import { changeSet, cleanEmail, declaresField, filled, filledCount, finish, normalName, plural, readRecords, rowsOf } from './lib/records.mjs';

const THRESHOLD = 0.94;

const records = readRecords();
const changes = changeSet(records);

/** Groups the rows: `same(a, b)` says two rows are one. Returns clusters of two or more, as lists of indexes. */
function clusters(rows, pairs) {
  const parent = rows.map((_, i) => i);
  const find = (i) => (parent[i] === i ? i : (parent[i] = find(parent[i])));
  for (const [a, b] of pairs) {
    const ra = find(a);
    const rb = find(b);
    if (ra !== rb) parent[Math.max(ra, rb)] = Math.min(ra, rb);
  }
  const groups = new Map();
  rows.forEach((_, i) => {
    const root = find(i);
    groups.set(root, [...(groups.get(root) ?? []), i]);
  });
  return [...groups.values()].filter((group) => group.length > 1);
}

/** The row to keep: the most filled fields, then the oldest (first in the records). */
const keeperOf = (rows, group) => group.reduce((best, i) => (filledCount(rows[i]) > filledCount(rows[best]) ? i : best), group[0]);

/** Sets duplicate_of on every row of a collection: the keeper's id for duplicates, cleared for everyone else. */
function mark(collection, rows, groups) {
  const target = new Map();
  for (const group of groups) {
    const keeper = keeperOf(rows, group);
    for (const i of group) if (i !== keeper) target.set(i, rows[keeper].id);
  }
  let marked = 0;
  let cleared = 0;
  const names = [];
  rows.forEach((row, i) => {
    const want = target.get(i) ?? null;
    const has = filled(row.duplicate_of) ? row.duplicate_of : null;
    if (want) {
      names.push(row.name || row.id);
      marked += 1;
    }
    if (want === has) return;
    if (!want) cleared += 1;
    changes.set(collection, row.id, { duplicate_of: want });
  });
  return { marked, cleared, names, groups: groups.length };
}

// People: same email, or same company and a near-identical name.
const people = rowsOf(records, 'people');
const personPairs = [];
const byEmail = new Map();
const byCompany = new Map();
people.forEach((row, i) => {
  const email = cleanEmail(row.email);
  if (email) {
    if (byEmail.has(email)) personPairs.push([byEmail.get(email), i]);
    else byEmail.set(email, i);
  }
  const company = String(row.company ?? '').trim().toLowerCase();
  if (company && normalName(row.name)) byCompany.set(company, [...(byCompany.get(company) ?? []), i]);
});
for (const members of byCompany.values()) {
  for (let a = 0; a < members.length; a += 1) {
    for (let b = a + 1; b < members.length; b += 1) {
      const x = normalName(people[members[a]].name);
      const y = normalName(people[members[b]].name);
      // Two different addresses at one company are two people, however alike their names.
      const ea = cleanEmail(people[members[a]].email);
      const eb = cleanEmail(people[members[b]].email);
      if (ea && eb && ea !== eb) continue;
      if (jaroWinkler(x, y) >= THRESHOLD) personPairs.push([members[a], members[b]]);
    }
  }
}
const peopleResult = mark('people', people, clusters(people, personPairs));

// Companies: the same name once legal suffixes, case and punctuation are gone.
const companies = rowsOf(records, 'companies');
let companyResult = { marked: 0, cleared: 0, names: [], groups: 0 };
let companyNote = '';
const companyPairs = [];
const byBase = new Map();
companies.forEach((row, i) => {
  const base = companyBase(row.name ?? '');
  if (!base) return;
  if (byBase.has(base)) companyPairs.push([byBase.get(base), i]);
  else byBase.set(base, i);
});
const companyGroups = clusters(companies, companyPairs);
if (declaresField('companies', 'duplicate_of')) companyResult = mark('companies', companies, companyGroups);
else if (companyGroups.length > 0) {
  const found = companyGroups.map((group) => group.map((i) => companies[i].id).join(' = '));
  companyNote = ` ${plural(companyGroups.length, 'company pair')} look the same (${found.slice(0, 3).join('; ')}), but Companies has no "Duplicate of" field to mark them.`;
}

changes.commit();
const examples = [...peopleResult.names, ...companyResult.names].slice(0, 4);
const total = peopleResult.marked + companyResult.marked;
const summary =
  total === 0
    ? `No duplicates found among ${plural(people.length, 'person', 'people')} and ${plural(companies.length, 'company', 'companies')}.`
    : `Marked ${plural(peopleResult.marked, 'person', 'people')} and ${plural(companyResult.marked, 'company', 'companies')} as duplicates (${examples.join(', ')}${total > examples.length ? ', …' : ''}). Merge duplicates combines them.`;
const cleared = peopleResult.cleared + companyResult.cleared;
finish(`${summary}${cleared > 0 ? ` Cleared ${cleared} old ${cleared === 1 ? 'mark' : 'marks'}.` : ''}${companyNote}`, {
  people: peopleResult,
  companies: companyResult,
});
