import {
  ActionButton,
  BarChart,
  Button,
  CheckIcon,
  formatCount,
  Grid,
  Metric,
  Metrics,
  Page,
  Section,
  SetupChecklist,
  Skeleton,
  StatusDot,
  usePages,
  useFiles,
  WorkflowButton,
  writeJsonFile,
  type RecordRow,
} from '@halfdesk/dashboard';
import { useMemo } from 'react';
import { useSheets } from '../components/Sheets';
import { TaskRows } from '../components/TaskList';
import { daysBetween, formatDay, formatTime, isOpenDeal, money, moneyFit, moneyShort, num, OPEN_STAGES, probabilityOf, PROFILE_PATH, quarterOf, text, today, useProfile, useRows } from '../lib/data';

const loading = <Skeleton className="h-7 w-20" />;

function greeting(name?: string) {
  const hour = new Date().getHours();
  const part = hour < 12 ? 'Good morning' : hour < 18 ? 'Good afternoon' : 'Good evening';
  const first = name?.trim().split(/\s+/)[0];
  return first ? `${part}, ${first}` : part;
}

/**
 * Where the day starts: what's left of the setup, the numbers that matter, what to do now, and the verbs. The app's
 * setup chat sets the desk up (About you, the services, the preferences), not this page.
 */
export function Today() {
  const { profile, loading: profileLoading, currency } = useProfile();
  if (profileLoading) {
    return (
      <Page title=" ">
        <Skeleton className="h-24 w-full" />
      </Page>
    );
  }
  return <Desk currency={currency} name={profile?.name} target={profile?.target} />;
}

function Desk({ currency, name, target }: { currency: string; name?: string; target?: number }) {
  const deals = useRows('deals');
  const tasks = useRows('tasks');
  const replies = useRows('replies');
  const people = useRows('people');
  const { open } = useSheets();
  const { go } = usePages();
  const now = today();
  const quarter = quarterOf(now);

  const open_ = (deals.data ?? []).filter(isOpenDeal);
  const pipeline = open_.reduce((sum, row) => sum + (num(row, 'amount') ?? 0), 0);
  const weighted = open_
    .filter((row) => {
      const close = text(row, 'close_date');
      return !close || close <= quarter.end;
    })
    .reduce((sum, row) => sum + ((num(row, 'amount') ?? 0) * probabilityOf(row)) / 100, 0);
  const won = (deals.data ?? [])
    .filter((row) => text(row, 'stage') === 'won' && text(row, 'close_date') >= quarter.start && text(row, 'close_date') <= quarter.end)
    .reduce((sum, row) => sum + (num(row, 'amount') ?? 0), 0);
  const newReplies = (replies.data ?? []).filter((row) => text(row, 'status') === 'new').sort((a, b) => text(b, 'received_at').localeCompare(text(a, 'received_at')));
  const openTasks = (tasks.data ?? []).filter((row) => text(row, 'status') === 'open');
  const due = openTasks.filter((row) => text(row, 'due') && text(row, 'due').slice(0, 10) <= now).sort((a, b) => text(a, 'due').localeCompare(text(b, 'due')));
  const overdue = due.filter((row) => daysBetween(now, text(row, 'due')) < 0);
  const calls = due.filter((row) => ['call', 'meeting'].includes(text(row, 'kind')) && text(row, 'due').slice(0, 10) === now);
  const todo = due.filter((row) => !calls.includes(row));
  const stalled = open_.filter((row) => ['watch', 'at risk'].includes(text(row, 'health'))).sort((a, b) => (num(b, 'amount') ?? 0) - (num(a, 'amount') ?? 0));

  const byStage = useMemo(
    () => OPEN_STAGES.map((stage) => ({ stage: stage.label, amount: open_.filter((row) => text(row, 'stage') === stage.value).reduce((sum, row) => sum + (num(row, 'amount') ?? 0), 0) })),
    [open_],
  );
  const ready = deals.data !== undefined;

  return (
    <Page
      title={greeting(name)}
      description={new Intl.DateTimeFormat(undefined, { weekday: 'long', day: 'numeric', month: 'long' }).format(new Date())}
      actions={
        <WorkflowButton workflow="prep-call" inputs={{ who: 'next' }} variant="primary">
          Prep my next call
        </WorkflowButton>
      }
    >
      <SetupChecklist />
      <Metrics>
        <Metric label="Open pipeline" value={ready ? <span title={money(pipeline, currency)}>{moneyFit(pipeline, currency)}</span> : loading} hint={ready ? `${formatCount(open_.length)} open ${open_.length === 1 ? 'deal' : 'deals'}` : ' '} />
        <Metric label="Weighted forecast" value={ready ? moneyFit(Math.round(weighted), currency) : loading} hint="Closing this quarter, by odds" />
        <Metric
          label="Won this quarter"
          value={ready ? moneyFit(won, currency) : loading}
          hint={target ? `${Math.round((won / target) * 100)}% of ${moneyShort(target, currency)} target` : 'Set a target in Playbook'}
        />
        <Metric
          label="Replies to handle"
          value={replies.data ? <span className="inline-flex items-center gap-2">{formatCount(newReplies.length)}{newReplies.length > 0 && <StatusDot tone="waiting" />}</span> : loading}
          hint={newReplies.length > 0 ? 'Waiting for an answer' : 'Nothing waiting'}
        />
        <Metric label="Due today" value={tasks.data ? formatCount(due.length) : loading} hint={overdue.length > 0 ? `${formatCount(overdue.length)} overdue` : 'Nothing overdue'} />
      </Metrics>

      <Section title="Quick actions">
        <div className="flex flex-wrap items-start gap-2">
          <WorkflowButton workflow="follow-up-stalled">Draft follow-ups for stalled deals</WorkflowButton>
          <WorkflowButton workflow="find-leads" inputs={{ count: 10 }}>
            Find leads
          </WorkflowButton>
          <WorkflowButton workflow="sort-replies">Sort replies</WorkflowButton>
          <WorkflowButton workflow="plan-my-day">Plan my day</WorkflowButton>
          <WorkflowButton workflow="log-call">Log a call</WorkflowButton>
        </div>
      </Section>

      <Grid columns="main-aside" gap={8}>
        <div className="flex min-w-0 flex-col gap-8">
          {calls.length > 0 && (
            <Section title="Calls and meetings today" count={calls.length}>
              <TaskRows
                tasks={calls}
                empty=""
                action={(task) => (
                  <WorkflowButton workflow="prep-call" inputs={{ who: text(task, 'deal') || text(task, 'person') || formatTime(text(task, 'due')) || text(task, 'title') }} size="sm" variant="ghost">
                    Prep
                  </WorkflowButton>
                )}
              />
            </Section>
          )}
          <Section
            title="To do"
            count={todo.length}
            actions={
              <Button variant="ghost" size="sm" onClick={() => go('tasks')}>
                All tasks
              </Button>
            }
          >
            {tasks.loading ? <Skeleton className="h-24 w-full" /> : <TaskRows tasks={todo.slice(0, 8)} empty="Nothing due today. Plan my day suggests the next best moves." />}
          </Section>
          <Section title="Deals that need you" count={stalled.length} description={stalled.length ? 'Stalled or at risk, biggest first.' : undefined}>
            {stalled.length === 0 ? (
              <p className="text-body text-fg-tertiary">{!ready ? '' : open_.length === 0 ? 'No open deals yet. Add one on Pipeline.' : 'Every open deal is moving.'}</p>
            ) : (
              <ul className="flex flex-col divide-y divide-border">
                {stalled.slice(0, 5).map((deal) => (
                  <DealLine key={deal.id} deal={deal} currency={currency} onOpen={() => open({ kind: 'deal', id: deal.id })} />
                ))}
              </ul>
            )}
          </Section>
        </div>
        <div className="flex min-w-0 flex-col gap-8">
          <GettingStarted />
          <Section
            title="Replies to handle"
            count={newReplies.length}
            actions={
              <Button variant="ghost" size="sm" onClick={() => go('outreach')}>
                Outreach
              </Button>
            }
          >
            {newReplies.length === 0 ? (
              <p className="text-body text-fg-tertiary">No new replies.</p>
            ) : (
              <ul className="flex flex-col divide-y divide-border">
                {newReplies.slice(0, 5).map((reply) => (
                  <li key={reply.id}>
                    <button type="button" className="flex w-full flex-col gap-0.5 py-2 text-left cursor-pointer hover:bg-bg-muted" onClick={() => (text(reply, 'person') ? open({ kind: 'person', id: text(reply, 'person') }) : go('outreach'))}>
                      <span className="flex items-center justify-between gap-2">
                        <span dir="auto" className="truncate text-body text-fg font-medium">{text(people.data?.find((row) => row.id === text(reply, 'person')), 'name') || text(reply, 'from')}</span>
                        <span className="shrink-0 text-caption text-fg-tertiary">{formatDay(text(reply, 'received_at'))}</span>
                      </span>
                      <span dir="auto" className="text-caption text-fg-secondary line-clamp-2">{text(reply, 'body') || text(reply, 'subject')}</span>
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </Section>
          <Section title="Pipeline by stage">
            <BarChart data={ready ? (pipeline > 0 ? byStage : []) : undefined} x="stage" y="amount" label="Open pipeline value by stage" format={(value) => moneyShort(value, currency)} height={180} empty="No open deals yet." />
          </Section>
        </div>
      </Grid>
    </Page>
  );
}

function DealLine({ deal, currency, onOpen }: { deal: RecordRow; currency: string; onOpen: () => void }) {
  return (
    <li>
      <button type="button" className="flex w-full items-center gap-3 py-2 text-left cursor-pointer hover:bg-bg-muted" onClick={onOpen}>
        <StatusDot tone={text(deal, 'health') === 'at risk' ? 'failed' : 'waiting'} />
        <span className="flex min-w-0 flex-1 flex-col">
          <span dir="auto" className="truncate text-body text-fg">{text(deal, 'name')}</span>
          <span className="truncate text-caption text-fg-tertiary" title={text(deal, 'risk')}>
            {text(deal, 'risk') || text(deal, 'next_step') || 'No next step'}
          </span>
        </span>
        <span className="shrink-0 text-body tabular-nums">{moneyFit(num(deal, 'amount'), currency)}</span>
      </button>
    </li>
  );
}

/** The first steps, until they're done or dismissed; while the desk is empty, sample data to explore with. */
function GettingStarted() {
  const { profile } = useProfile();
  const people = useRows('people');
  const emails = useRows('emails');
  const deals = useRows('deals');
  const icp = useFiles('data/playbook/icp.md');
  const { go } = usePages();
  if (profile?.dismissedStart) return null;
  const steps = [
    { title: 'Describe your ideal customer', done: (icp.data?.length ?? 0) > 0, action: () => go('playbook') },
    { title: 'Add your first leads', done: (people.total ?? 0) > 0, action: () => go('leads') },
    { title: 'Write a first sequence', done: (emails.total ?? 0) > 0, action: () => go('leads') },
    { title: 'Put a deal on the board', done: (deals.total ?? 0) > 0, action: () => go('pipeline') },
  ];
  if (steps.every((step) => step.done)) return null;
  const empty = people.total === 0 && deals.total === 0;
  return (
    <Section
      title="Getting started"
      actions={
        <Button variant="ghost" size="sm" onClick={() => void writeJsonFile({ path: PROFILE_PATH, data: { ...(profile ?? {}), dismissedStart: true } })}>
          Hide
        </Button>
      }
    >
      <ul className="flex flex-col divide-y divide-border">
        {steps.map((step) => (
          <li key={step.title} className="flex items-center gap-3 py-2">
            <span className="inline-flex size-4 shrink-0 items-center justify-center text-fg-secondary">{step.done ? <CheckIcon size={14} /> : <StatusDot tone="idle" />}</span>
            <span className={`min-w-0 flex-1 text-body ${step.done ? 'text-fg-tertiary' : 'text-fg'}`}>{step.title}</span>
            {!step.done && (
              <Button size="sm" variant="ghost" onClick={step.action}>
                Start
              </Button>
            )}
          </li>
        ))}
      </ul>
      {empty && (
        <div className="flex flex-wrap items-center gap-3 pt-3">
          <ActionButton name="load-samples" size="sm">
            Explore with sample data
          </ActionButton>
          <span className="text-caption text-fg-tertiary">A made-up pipeline, removable in Settings.</span>
        </div>
      )}
    </Section>
  );
}
