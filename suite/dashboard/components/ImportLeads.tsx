import { Button, Dialog, DialogContent, DialogDescription, DialogTitle, Input, Notice, runAction, Table, Textarea, writeFile } from '@halfdesk/dashboard';
import { useEffect, useRef, useState } from 'react';
import { slug, today } from '../lib/data';
import { Labelled } from './bits';

/** A small CSV reader for the preview only (the import action parses the file itself, with d3-dsv). */
function parseCsv(input: string, max = 6): string[][] {
  const textIn = input.replace(/^﻿/, '');
  const firstLine = textIn.split(/\r?\n/, 1)[0] ?? '';
  const delimiter = (firstLine.match(/;/g)?.length ?? 0) > (firstLine.match(/,/g)?.length ?? 0) ? ';' : ',';
  const rows: string[][] = [];
  let row: string[] = [];
  let cell = '';
  let quoted = false;
  for (let i = 0; i < textIn.length && rows.length < max; i++) {
    const c = textIn[i];
    if (quoted) {
      if (c === '"' && textIn[i + 1] === '"') {
        cell += '"';
        i++;
      } else if (c === '"') quoted = false;
      else cell += c;
    } else if (c === '"') quoted = true;
    else if (c === delimiter) {
      row.push(cell);
      cell = '';
    } else if (c === '\n' || c === '\r') {
      if (c === '\r' && textIn[i + 1] === '\n') i++;
      row.push(cell);
      rows.push(row);
      row = [];
      cell = '';
    } else cell += c;
  }
  if ((cell || row.length) && rows.length < max) rows.push([...row, cell]);
  return rows;
}

/** What each header becomes, as the import action maps it (shown so nobody is surprised). */
const GUESSES: Array<[RegExp, string]> = [
  [/^(full ?)?name$|^contact( name)?$/i, 'Name'],
  [/^first/i, 'First name'],
  [/^last|^surname/i, 'Last name'],
  [/e-?mail/i, 'Email'],
  [/title|position|role/i, 'Title'],
  [/company|organi[sz]ation|account/i, 'Company'],
  [/website|domain|url|site/i, 'Website'],
  [/linkedin/i, 'LinkedIn'],
  [/phone|mobile/i, 'Phone'],
  [/city|state|country|location|region/i, 'Location'],
  [/industry|sector/i, 'Industry'],
  [/employees|size|headcount/i, 'Employees'],
  [/note/i, 'Notes'],
];
const guess = (header: string) => GUESSES.find(([pattern]) => pattern.test(header.trim()))?.[1] ?? 'Not imported';

/**
 * Import a CSV of leads: pick a file or paste it, see how its columns map, then the import action adds the people and
 * companies, skipping do-not-contact and duplicates. The file is kept under imports/.
 */
export function ImportLeadsDialog({ open, onOpenChange }: { open: boolean; onOpenChange: (open: boolean) => void }) {
  const [csv, setCsv] = useState('');
  const [name, setName] = useState('');
  const [source, setSource] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const input = useRef<HTMLInputElement>(null);
  useEffect(() => {
    if (!open) return;
    setCsv('');
    setName('');
    setSource('');
    setError(null);
  }, [open]);

  const rows = csv ? parseCsv(csv, 6) : [];
  const headers = rows[0] ?? [];
  const lines = csv ? csv.split(/\r?\n/).filter((line) => line.trim()).length - 1 : 0;

  const pick = async (file: File | undefined) => {
    if (!file) return;
    if (file.size > 5_000_000) return setError('That file is over 5 MB. Split it into smaller files.');
    setError(null);
    setName(file.name.replace(/\.[^.]+$/, ''));
    setSource((current) => current || file.name);
    setCsv(await file.text());
  };

  const submit = async () => {
    if (headers.length < 2) return setError("That doesn't look like a CSV with a header row.");
    setBusy(true);
    setError(null);
    try {
      const file = `imports/${slug(name || 'leads') || 'leads'}-${today()}.csv`;
      await writeFile({ path: file, text: csv });
      await runAction('import-leads', { file, source: source.trim() || 'CSV import' });
      onOpenChange(false);
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : String(reason));
    } finally {
      setBusy(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="flex flex-col p-6" style={{ maxWidth: 720, maxHeight: 'calc(100vh - 48px)' }}>
        <DialogTitle>Import leads</DialogTitle>
        <DialogDescription>A CSV with a header row: names, emails, titles, companies, websites. Duplicates and do-not-contact rows are skipped.</DialogDescription>
        <div className="-mx-1 mt-4 flex min-h-0 flex-1 flex-col gap-4 overflow-y-auto px-1 pb-1">
          <div
            className="flex flex-col items-center gap-2 rounded-md border border-border-strong bg-bg-subtle p-6 text-center"
            onDragOver={(event) => event.preventDefault()}
            onDrop={(event) => {
              event.preventDefault();
              void pick(event.dataTransfer.files[0]);
            }}
          >
            <span className="text-body text-fg-secondary">{name ? `${name}.csv · ${lines.toLocaleString()} ${lines === 1 ? 'row' : 'rows'}` : 'Drop a CSV here, or'}</span>
            <input ref={input} type="file" accept=".csv,text/csv" className="sr-only" onChange={(event) => void pick(event.target.files?.[0])} />
            <Button size="sm" onClick={() => input.current?.click()}>
              {name ? 'Choose another file' : 'Choose a file'}
            </Button>
          </div>
          {!name && (
            <Labelled label="Or paste the CSV">
              <Textarea rows={csv ? 3 : 4} value={csv} onChange={(event) => setCsv(event.target.value)} placeholder={'name,email,title,company,website\nDana Reyes,dana@harborhvac.com,Operations Director,Harbor HVAC,harborhvac.com'} className="font-mono" />
            </Labelled>
          )}
          {headers.length > 1 && (
            <div className="flex flex-col gap-2">
              <span className="text-label text-fg-secondary">How the columns map</span>
              <Table<{ header: string; sample: string }>
                rows={headers.map((header, index) => ({ header, sample: rows[1]?.[index] ?? '' }))}
                rowKey={(row, index) => `${index}-${row.header}`}
                caption="Column mapping"
                columns={[
                  { key: 'header', title: 'Column', sortable: false },
                  { key: 'sample', title: 'First row', sortable: false },
                  { key: 'to', title: 'Becomes', sortable: false, width: '140px', value: (row) => guess(row.header), render: (row) => <span className={guess(row.header) === 'Not imported' ? 'text-fg-tertiary' : 'text-fg'}>{guess(row.header)}</span> },
                ]}
              />
            </div>
          )}
          <Labelled label="Where the list came from" hint="Saved on every lead as its source.">
            <Input value={source} onChange={(event) => setSource(event.target.value)} placeholder="Trade show 2026, Apollo export…" />
          </Labelled>
          {error && <Notice tone="failed">{error}</Notice>}
        </div>
        <div className="mt-6 flex shrink-0 justify-end gap-2">
          <Button variant="ghost" onClick={() => onOpenChange(false)}>
            Cancel
          </Button>
          <Button variant="primary" onClick={() => void submit()} disabled={busy || headers.length < 2}>
            {lines > 0 ? `Import ${lines.toLocaleString()} ${lines === 1 ? 'row' : 'rows'}` : 'Import'}
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
