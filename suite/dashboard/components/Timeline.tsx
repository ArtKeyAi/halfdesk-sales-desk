import { Button, Notice, Skeleton, Textarea, type RecordRow } from '@dashagent/dashboard';
import { useState } from 'react';
import { formatDay, formatTime, text, useRows } from '../lib/data';
import { logActivity } from '../lib/mutations';

const KIND_LABELS: Record<string, string> = {
  'email out': 'Email sent',
  'email in': 'Email received',
  call: 'Call',
  meeting: 'Meeting',
  note: 'Note',
  'stage change': 'Stage',
};

/** The timeline of one deal, person or company, newest first, with a note box at the top. */
export function Timeline({ match, link, limit = 12 }: { match: (row: RecordRow) => boolean; link: { deal?: string; person?: string; company?: string }; limit?: number }) {
  const activities = useRows('activities');
  const [note, setNote] = useState('');
  const [saving, setSaving] = useState(false);
  const [all, setAll] = useState(false);
  const rows = (activities.data ?? []).filter(match).sort((a, b) => text(b, 'at').localeCompare(text(a, 'at')));
  const shown = all ? rows : rows.slice(0, limit);

  const add = async () => {
    if (!note.trim()) return;
    setSaving(true);
    try {
      await logActivity({ kind: 'note', summary: note.trim(), ...link });
      setNote('');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="flex flex-col gap-3">
      <div className="flex flex-col gap-2">
        <Textarea
          aria-label="Add a note"
          placeholder="Add a note…"
          rows={2}
          value={note}
          onChange={(event) => setNote(event.target.value)}
          onKeyDown={(event) => {
            if (event.key === 'Enter' && (event.ctrlKey || event.metaKey)) {
              event.preventDefault();
              void add();
            }
          }}
        />
        {note.trim() && (
          <div className="flex justify-end">
            <Button size="sm" onClick={() => void add()} disabled={saving}>
              Add note
            </Button>
          </div>
        )}
      </div>
      {activities.error && <Notice tone="failed">{activities.error}</Notice>}
      {activities.loading && <Skeleton className="h-16 w-full" />}
      {!activities.loading && rows.length === 0 && <p className="text-body text-fg-tertiary">Nothing logged yet. Calls, emails, meetings and notes show here.</p>}
      <ol className="flex flex-col divide-y divide-border">
        {shown.map((row) => (
          <li key={row.id} className="flex gap-3 py-3 starting:opacity-0 transition-opacity duration-180">
            <span className="w-24 shrink-0 text-caption text-fg-tertiary tabular-nums">
              {formatDay(text(row, 'at'))}
              {formatTime(text(row, 'at')) ? <span className="block">{formatTime(text(row, 'at'))}</span> : null}
            </span>
            <span className="flex min-w-0 flex-1 flex-col gap-0.5">
              <span className="text-label text-fg">
                {KIND_LABELS[text(row, 'kind')] ?? 'Note'}
                {text(row, 'subject') ? <span className="font-normal text-fg-secondary"> · {text(row, 'subject')}</span> : null}
              </span>
              {text(row, 'summary') && <span className="whitespace-pre-wrap text-body text-fg-secondary line-clamp-4" title={text(row, 'summary')}>{text(row, 'summary')}</span>}
              {text(row, 'outcome') && <span className="text-caption text-fg-tertiary">{text(row, 'outcome')}</span>}
            </span>
          </li>
        ))}
      </ol>
      {!all && rows.length > limit && (
        <Button variant="ghost" size="sm" className="self-start" onClick={() => setAll(true)}>
          Show all {rows.length}
        </Button>
      )}
    </div>
  );
}
