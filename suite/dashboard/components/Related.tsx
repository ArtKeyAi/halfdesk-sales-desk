import { Button, DocumentView, Input, Section, useFiles, type DashboardFile, type RecordRow } from '@halfdesk/dashboard';
import { useEffect, useRef, useState } from 'react';
import { addDays, formatDay, text, today, useRows } from '../lib/data';
import { save } from '../lib/mutations';
import { EmailStatus } from './bits';
import { TaskRows } from './TaskList';

/** Open tasks for one record, with a one-line form to add another. */
export function RecordTasks({ match, link }: { match: (row: RecordRow) => boolean; link: { deal?: string; person?: string; company?: string } }) {
  const tasks = useRows('tasks');
  const [title, setTitle] = useState('');
  const [due, setDue] = useState(addDays(today(), 1));
  const rows = (tasks.data ?? []).filter((row) => match(row) && text(row, 'status') !== 'done' && text(row, 'status') !== 'skipped').sort((a, b) => (text(a, 'due') || '9').localeCompare(text(b, 'due') || '9'));
  const add = async () => {
    if (!title.trim()) return;
    await save('tasks', undefined, { title: title.trim(), due, status: 'open', kind: 'to-do', ...link });
    setTitle('');
  };
  return (
    <div className="flex flex-col gap-2">
      <TaskRows tasks={rows} empty="No open tasks." />
      <div
        className="flex items-center gap-2"
        onKeyDown={(event) => {
          if (event.key === 'Enter' && !event.defaultPrevented && (event.target as HTMLElement).tagName === 'INPUT') {
            event.preventDefault();
            void add();
          }
        }}
      >
        <Input aria-label="New task" placeholder="Add a task…" value={title} onChange={(event) => setTitle(event.target.value)} />
        <Input aria-label="Due" type="date" value={due} onChange={(event) => setDue(event.target.value)} style={{ width: 150 }} />
        <Button type="button" onClick={() => void add()} size="sm" disabled={!title.trim()}>
          Add
        </Button>
      </div>
    </div>
  );
}

/** Emails linked to a record, newest first. */
export function RecordEmails({ match }: { match: (row: RecordRow) => boolean }) {
  const emails = useRows('emails');
  const rows = (emails.data ?? []).filter(match).sort((a, b) => (text(b, 'sent_at') || text(b, 'send_on')).localeCompare(text(a, 'sent_at') || text(a, 'send_on')));
  if (rows.length === 0) return <p className="text-body text-fg-tertiary">No emails yet.</p>;
  return (
    <ul className="flex flex-col divide-y divide-border">
      {rows.slice(0, 8).map((row) => (
        <li key={row.id} className="flex items-center gap-3 py-2">
          <span className="flex min-w-0 flex-1 flex-col">
            <span className="truncate text-body text-fg" title={text(row, 'subject')}>{text(row, 'subject') || '(no subject)'}</span>
            <span className="truncate text-caption text-fg-tertiary">
              {text(row, 'to')}
              {text(row, 'step') ? ` · Email ${text(row, 'step')}` : ''}
            </span>
          </span>
          <span className="shrink-0 text-caption text-fg-tertiary tabular-nums">{formatDay(text(row, 'sent_at') || text(row, 'send_on'))}</span>
          <span className="shrink-0">
            <EmailStatus row={row} />
          </span>
        </li>
      ))}
    </ul>
  );
}

const field = (file: DashboardFile, name: string) => (file.fields?.[name] === undefined || file.fields[name] === null ? '' : String(file.fields[name]));

/** Research in your browser's notes: what it read on a company's site and LinkedIn, each fact with its page. */
export const isResearchNotes = (file: DashboardFile) => field(file, 'kind') === 'research notes';

/** The documents written about a record (briefs, preps, reviews), each opening in place. */
export function RecordDocs({ match, title = 'Documents', description }: { match: (file: DashboardFile) => boolean; title?: string; description?: string }) {
  const files = useFiles('reports/**/*.md', { fields: true });
  const [openPath, setOpenPath] = useState<string | null>(null);
  const opened = useRef<HTMLLIElement | null>(null);
  // An opened document can land below the fold of a long sheet: bring its title to the top.
  useEffect(() => {
    if (openPath) opened.current?.scrollIntoView({ block: 'start', behavior: 'smooth' });
  }, [openPath]);
  const rows = (files.data ?? []).filter(match).sort((a, b) => (field(b, 'date') || String(b.modifiedAt)).localeCompare(field(a, 'date') || String(a.modifiedAt)));
  if (rows.length === 0) return null;
  return (
    <Section title={title} description={description} count={rows.length}>
      <ul className="flex flex-col divide-y divide-border">
        {rows.map((file) => (
          <li key={file.path} ref={openPath === file.path ? opened : undefined} className="flex flex-col py-2" style={{ scrollMarginTop: 16 }}>
            <button
              type="button"
              className="flex items-center gap-3 rounded-sm text-left cursor-pointer hover:bg-bg-muted"
              aria-expanded={openPath === file.path}
              onClick={() => setOpenPath(openPath === file.path ? null : file.path)}
            >
              <span className="min-w-0 flex-1 truncate text-body text-fg">{field(file, 'title') || file.path.split('/').pop()}</span>
              <span className="shrink-0 text-caption text-fg-tertiary">{field(file, 'kind')}</span>
              <span className="shrink-0 text-caption text-fg-tertiary tabular-nums">{formatDay(field(file, 'date'))}</span>
            </button>
            {openPath === file.path && (
              <div className="mt-3 rounded-md border border-border p-4 starting:opacity-0 transition-opacity duration-180">
                <DocumentView path={file.path} />
              </div>
            )}
          </li>
        ))}
      </ul>
    </Section>
  );
}
