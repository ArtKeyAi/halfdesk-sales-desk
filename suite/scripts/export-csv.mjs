// Export CSV: `node scripts/export-csv.mjs <collection>` (quick). Writes exports/<collection>-<YYYY-MM-DD>.csv with the
// id and every field the collection declares, in suite.yaml's order (UTF-8 with a byte-order mark, so spreadsheet apps
// read accents right). Text that a spreadsheet would run as a formula gets a leading apostrophe.
import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { csvFormat } from './lib/dsv.mjs';
import { HOME, clean, collectionFields, fail, finish, plural, readRecords, today } from './lib/records.mjs';

const EXPORTABLE = ['people', 'companies', 'deals', 'activities', 'tasks', 'emails', 'replies', 'dnc', 'forecasts'];

const collection = clean(process.argv[2]) || 'people';
if (!EXPORTABLE.includes(collection)) fail(`"${collection}" can't be exported. Choose one of: ${EXPORTABLE.join(', ')}.`);

const records = readRecords();
const rows = Array.isArray(records[collection]) ? records[collection] : [];
const declared = collectionFields(collection);
const seen = new Set(declared);
const extra = [];
for (const row of rows) for (const name of Object.keys(row)) if (name !== 'id' && !seen.has(name)) seen.add(name), extra.push(name);
const columns = ['id', ...declared, ...extra];

/** A cell a spreadsheet won't run: text starting with =, +, -, @, a tab or a return gets a leading apostrophe. */
const safe = (value) => (typeof value === 'string' && /^[=+\-@\t\r]/.test(value) ? `'${value}` : value);
const table = rows.map((row) => Object.fromEntries(columns.map((name) => [name, safe(row[name] ?? '')])));

const file = `exports/${collection}-${today()}.csv`;
mkdirSync(join(HOME, 'exports'), { recursive: true });
writeFileSync(join(HOME, file), `﻿${csvFormat(table, columns)}\n`);
finish(`Exported ${plural(rows.length, 'row')} of ${collection} to ${file}.`, { file, rows: rows.length, columns });
