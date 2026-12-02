import {
  Button,
  ClipboardCheckIcon,
  Dialog,
  DialogContent,
  DialogDescription,
  DialogTitle,
  EmptyState,
  Input,
  Notice,
  Page,
  Section,
  Segmented,
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
  Skeleton,
  WorkflowButton,
  type RecordRow,
} from '@halfdesk/dashboard';
import { useEffect, useMemo, useState } from 'react';
import { Labelled, options } from '../components/bits';
import { TaskRows } from '../components/TaskList';
import { addDays, text, today, useRows } from '../lib/data';
import { save } from '../lib/mutations';

type View = 'now' | 'upcoming' | 'done';
const KINDS = ['call', 'email', 'follow-up', 'meeting', 'to-do'];

/** Tasks: what's late, what's due today, what's coming, and what's done. Tick one off in place. */
export function Tasks() {
  const tasks = useRows('tasks');
  const [view, setView] = useState<View>('now');
  const [adding, setAdding] = useState(false);
  const now = today();

  const groups = useMemo(() => {
    const rows = tasks.data ?? [];
    const open = rows.filter((row) => text(row, 'status') === 'open').sort((a, b) => (text(a, 'due') || '9999').localeCompare(text(b, 'due') || '9999'));
    return {
      overdue: open.filter((row) => text(row, 'due') && text(row, 'due').slice(0, 10) < now),
      today: open.filter((row) => text(row, 'due').slice(0, 10) === now),
      upcoming: open.filter((row) => !text(row, 'due') || text(row, 'due').slice(0, 10) > now),
      done: rows.filter((row) => text(row, 'status') === 'done').sort((a, b) => text(b, 'done_at').localeCompare(text(a, 'done_at'))),
    };
  }, [tasks.data, now]);

  const nowCount = groups.overdue.length + groups.today.length;
  return (
    <Page
      title="Tasks"
      description="Calls to make, emails to answer, things you promised. Agents add them as they work; you tick them off."
      actions={
        <Button variant="primary" onClick={() => setAdding(true)}>
          Add task
        </Button>
      }
    >
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Segmented<View>
          aria-label="Show"
          value={view}
          onValueChange={setView}
          options={[
            { value: 'now', label: `Now${nowCount ? ` ${nowCount}` : ''}` },
            { value: 'upcoming', label: `Upcoming${groups.upcoming.length ? ` ${groups.upcoming.length}` : ''}` },
            { value: 'done', label: 'Done' },
          ]}
        />
        <WorkflowButton workflow="plan-my-day">Plan my day</WorkflowButton>
      </div>
      {tasks.error && <Notice tone="failed">{tasks.error}</Notice>}
      {tasks.loading ? (
        <Skeleton className="h-40 w-full" />
      ) : (tasks.data ?? []).length === 0 ? (
        <EmptyState icon={ClipboardCheckIcon} title="No tasks yet" action={<Button onClick={() => setAdding(true)}>Add task</Button>}>
          Tasks come from call notes, reviews and Plan my day, or add your own.
        </EmptyState>
      ) : view === 'now' ? (
        <div className="flex flex-col gap-8">
          {groups.overdue.length > 0 && (
            <Section title="Overdue" count={groups.overdue.length}>
              <TaskRows tasks={groups.overdue} empty="" />
            </Section>
          )}
          <Section title="Today" count={groups.today.length}>
            <TaskRows tasks={groups.today} empty="Nothing due today." />
          </Section>
        </div>
      ) : view === 'upcoming' ? (
        <TaskRows tasks={groups.upcoming} empty="Nothing coming up." />
      ) : (
        <TaskRows tasks={groups.done.slice(0, 100)} empty="Nothing done yet." />
      )}
      <AddTaskDialog open={adding} onOpenChange={setAdding} />
    </Page>
  );
}

function AddTaskDialog({ open, onOpenChange, link }: { open: boolean; onOpenChange: (open: boolean) => void; link?: Partial<Record<'deal' | 'person' | 'company', string>> }) {
  const deals = useRows('deals');
  const [title, setTitle] = useState('');
  const [kind, setKind] = useState('to-do');
  const [due, setDue] = useState(today());
  const [time, setTime] = useState('');
  const [deal, setDeal] = useState(link?.deal ?? '');
  // A fresh form each time it opens: a new task never inherits the last one's deal, kind or date.
  useEffect(() => {
    if (!open) return;
    setTitle('');
    setKind('to-do');
    setDue(today());
    setTime('');
    setDeal(link?.deal ?? '');
  }, [open, link?.deal]);
  const submit = async () => {
    if (!title.trim()) return;
    const row: RecordRow | undefined = deals.data?.find((entry) => entry.id === deal);
    await save('tasks', undefined, {
      title: title.trim(),
      kind,
      due: time ? `${due}T${time}` : due,
      status: 'open',
      priority: 'normal',
      deal: deal || null,
      company: row ? text(row, 'company') || null : (link?.company ?? null),
      person: row ? text(row, 'contact') || null : (link?.person ?? null),
    });
    onOpenChange(false);
  };
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="p-6">
        <DialogTitle>Add task</DialogTitle>
        <DialogDescription>Something to do, and when. Link it to a deal to see it there too.</DialogDescription>
        <div
          className="mt-4 flex flex-col gap-4"
          onKeyDown={(event) => {
            if (event.key === 'Enter' && !event.defaultPrevented && (event.target as HTMLElement).tagName === 'INPUT') {
              event.preventDefault();
              void submit();
            }
          }}
        >
          <Labelled label="Task">
            <Input autoFocus value={title} onChange={(event) => setTitle(event.target.value)} placeholder="Call Dana about the pilot results" />
          </Labelled>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
            <Labelled label="Kind">
              <Select value={kind} onValueChange={setKind}>
                <SelectTrigger aria-label="Kind">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {options(KINDS).map((option) => (
                    <SelectItem key={option.value} value={option.value}>
                      {option.label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </Labelled>
            <Labelled label="Due">
              <Input type="date" value={due} min={addDays(today(), -365)} onChange={(event) => setDue(event.target.value)} />
            </Labelled>
            <Labelled label="Time (optional)">
              <Input type="time" value={time} onChange={(event) => setTime(event.target.value)} />
            </Labelled>
          </div>
          {(deals.data ?? []).length > 0 && (
            <Labelled label="Deal (optional)">
              <Select value={deal || '-'} onValueChange={(value) => setDeal(value === '-' ? '' : value)}>
                <SelectTrigger aria-label="Deal">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="-">No deal</SelectItem>
                  {(deals.data ?? []).map((row) => (
                    <SelectItem key={row.id} value={row.id}>
                      {text(row, 'name')}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </Labelled>
          )}
          <div className="mt-2 flex justify-end gap-2">
            <Button type="button" variant="ghost" onClick={() => onOpenChange(false)}>
              Cancel
            </Button>
            <Button type="button" onClick={() => void submit()} variant="primary" disabled={!title.trim()}>
              Add task
            </Button>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}
