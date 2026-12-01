// Merge duplicates: `node scripts/merge-duplicates.mjs` (gated: delete). For each person or company whose
// `duplicate_of` names a row that exists, fills that row's empty fields from the duplicate, appends its notes, points
// every deal, activity, task, email and reply (and, for a company, its people) at the row that stays, then removes the
// duplicate. A do-not-contact status always carries over.
import { changeSet, filled, finish, plural, readRecords, remove, rowsOf, upsert } from './lib/records.mjs';

const records = readRecords();
const changes = changeSet(records);

/** Where each collection points at a person or a company. */
const REFERENCES = {
  people: [
    ['deals', 'contact'],
    ['activities', 'person'],
    ['tasks', 'person'],
    ['emails', 'person'],
    ['replies', 'person'],
  ],
  companies: [
    ['people', 'company'],
    ['deals', 'company'],
    ['activities', 'company'],
    ['tasks', 'company'],
    ['emails', 'company'],
    ['replies', 'company'],
  ],
};
/** Long text that is appended rather than filled. */
const APPENDED = new Set(['notes', 'signals', 'outcome_notes']);
const NEVER = new Set(['id', 'duplicate_of', 'domain', 'sample']);
/** Statuses that must survive a merge: someone who opted out stays out. */
const STICKY = ['do not contact', 'disqualified'];

const deleted = new Set();
const counts = { people: 0, companies: 0, references: 0 };
const names = [];

function mergeCollection(collection) {
  const rows = rowsOf(records, collection);
  const byId = new Map(rows.map((row) => [row.id, row]));
  /** The row a duplicate finally points at (following chains), or null for a loop or a missing row. */
  const keeperOf = (row) => {
    const seen = new Set([row.id]);
    let current = row;
    while (filled(current.duplicate_of)) {
      const next = byId.get(String(current.duplicate_of));
      if (!next || seen.has(next.id)) return null;
      seen.add(next.id);
      current = next;
    }
    return current.id === row.id ? null : current;
  };

  for (const duplicate of rows) {
    if (!filled(duplicate.duplicate_of)) continue;
    const keeper = keeperOf(duplicate);
    if (!keeper || deleted.has(keeper.id)) continue;
    const now = changes.get(collection, keeper.id);
    const fields = {};
    for (const [name, value] of Object.entries(duplicate)) {
      if (NEVER.has(name) || !filled(value)) continue;
      if (APPENDED.has(name)) {
        const mine = String(now[name] ?? '').trim();
        const theirs = String(value).trim();
        if (!mine) fields[name] = theirs;
        else if (!mine.includes(theirs)) fields[name] = `${mine}\n\n${theirs}`;
      } else if (!filled(now[name])) {
        fields[name] = value;
        // An address comes with its own status.
        if (name === 'email' && filled(duplicate.email_status)) fields.email_status = duplicate.email_status;
      }
    }
    if (collection === 'people' && STICKY.includes(duplicate.status) && !STICKY.includes(now.status)) fields.status = duplicate.status;
    if (filled(now.duplicate_of)) fields.duplicate_of = null;
    changes.set(collection, keeper.id, fields);

    for (const [other, field] of REFERENCES[collection]) {
      for (const row of rowsOf(records, other)) {
        if (deleted.has(`${other}\u0000${row.id}`)) continue;
        const current = changes.get(other, row.id);
        if (String(current?.[field] ?? '') !== duplicate.id) continue;
        changes.set(other, row.id, { [field]: keeper.id });
        counts.references += 1;
      }
    }
    deleted.add(`${collection}\u0000${duplicate.id}`);
    counts[collection] += 1;
    names.push(`${duplicate.name || duplicate.id} into ${keeper.name || keeper.id}`);
  }
}

mergeCollection('companies');
mergeCollection('people');

// Changes first (keepers and references), then the removals; a removed row's own pending changes are dropped.
for (const change of changes.rows()) {
  if (!deleted.has(`${change.collection}\u0000${change.id}`)) upsert(change.collection, change.id, change.fields);
}
for (const key of deleted) {
  const [collection, id] = key.split('\u0000');
  remove(collection, id);
}

const merged = counts.people + counts.companies;
finish(
  merged === 0
    ? 'Nothing to merge: no row is marked as a duplicate of another that exists. Run Find duplicates first.'
    : `Merged ${plural(counts.people, 'person', 'people')} and ${plural(counts.companies, 'company', 'companies')} (${names.slice(0, 3).join('; ')}${names.length > 3 ? '; …' : ''}) and re-pointed ${plural(counts.references, 'link')}.`,
  { ...counts, merged: names },
);
