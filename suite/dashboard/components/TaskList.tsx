import { CheckIcon, StatusDot, type RecordRow } from '@dashagent/dashboard';
import type { ReactNode } from 'react';
import { daysBetween, formatDay, formatTime, text, today, useRows } from '../lib/data';
import { setTaskDone } from '../lib/mutations';
import { useSheets } from './Sheets';

/** A round-free check box: a 16px square that fills when done. */
export function TaskCheck({ task }: { task: RecordRow }) {
  const done = text(task, 'status') === 'done';
  return (
    <button
      type="button"
      role="checkbox"
      aria-checked={done}
      aria-label={done ? `Mark "${text(task, 'title')}" not done` : `Mark "${text(task, 'title')}" done`}
      onClick={(event) => {
        event.stopPropagation();
        void setTaskDone(task, !done);
      }}
      className={`inline-flex size-4 shrink-0 items-center justify-center rounded-xs border transition-colors duration-120 ${done ? 'border-inverse-bg bg-inverse-bg text-inverse-fg' : 'border-border-strong bg-bg hover:bg-bg-muted'}`}
    >
      {done && <CheckIcon size={12} />}
    </button>
  );
}

/** When a task is due, in words, with the failed dot once it's late. */
export function Due({ task }: { task: RecordRow }) {
  const due = text(task, 'due');
  if (!due) return <span className="text-caption text-fg-tertiary">No date</span>;
  const late = text(task, 'status') === 'open' && daysBetween(today(), due) < 0;
  const time = formatTime(due);
  return (
    <span className="inline-flex items-center gap-1.5 whitespace-nowrap text-caption text-fg-tertiary tabular-nums">
      {late && <StatusDot tone="failed" />}
      {formatDay(due)}
      {time ? ` · ${time}` : ''}
    </span>
  );
}

/** What a task belongs to, as a link that opens it. */
export function TaskLink({ task }: { task: RecordRow }) {
  const { open } = useSheets();
  const deals = useRows('deals').data;
  const people = useRows('people').data;
  const companies = useRows('companies').data;
  const deal = text(task, 'deal') ? deals?.find((row) => row.id === text(task, 'deal')) : undefined;
  const person = text(task, 'person') ? people?.find((row) => row.id === text(task, 'person')) : undefined;
  const company = text(task, 'company') ? companies?.find((row) => row.id === text(task, 'company')) : undefined;
  const target = deal ? { kind: 'deal' as const, row: deal } : person ? { kind: 'person' as const, row: person } : company ? { kind: 'company' as const, row: company } : null;
  if (!target) return null;
  const name = text(target.row, 'name') || target.row.id;
  return (
    <button
      type="button"
      className="min-w-0 truncate text-left text-caption text-fg-secondary underline cursor-pointer hover:text-fg"
      style={{ textUnderlineOffset: 2 }}
      title={name}
      onClick={(event) => {
        event.stopPropagation();
        open({ kind: target.kind, id: target.row.id });
      }}
    >
      {name}
    </button>
  );
}

/** Tasks as rows: check, title, what it's for, when it's due, and an optional action. */
export function TaskRows({ tasks, action, empty }: { tasks: RecordRow[]; action?: (task: RecordRow) => ReactNode; empty: ReactNode }) {
  if (tasks.length === 0) return <div className="text-body text-fg-tertiary py-2">{empty}</div>;
  return (
    <ul className="flex flex-col divide-y divide-border">
      {tasks.map((task) => {
        const done = text(task, 'status') === 'done';
        return (
          <li key={task.id} className="flex items-center gap-3 py-2 starting:opacity-0 transition-opacity duration-180" style={{ minHeight: 40 }}>
            <TaskCheck task={task} />
            <span className="flex min-w-0 flex-1 flex-col">
              <span dir="auto" className={`truncate text-body ${done ? 'text-fg-tertiary' : 'text-fg'}`} title={text(task, 'title')} style={done ? { textDecoration: 'line-through' } : undefined}>
                {text(task, 'title')}
              </span>
              <span className="flex min-w-0 items-center gap-2">
                <Due task={task} />
                <TaskLink task={task} />
              </span>
            </span>
            {action ? <span className="shrink-0">{action(task)}</span> : null}
          </li>
        );
      })}
    </ul>
  );
}

