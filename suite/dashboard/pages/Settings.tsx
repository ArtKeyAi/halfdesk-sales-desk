import { ActionButton, Button, Page, Parameters as Preferences, proposeSchedule, Schedules, Section, useCollection, useSchedules } from '@dashagent/dashboard';

type Target = Parameters<typeof proposeSchedule>[0]['target'];
import { useState } from 'react';
import { Waiting } from '../components/Waiting';

const SUGGESTED: Array<{ title: string; cron: string; target: Target; why: string }> = [
  { title: 'Send due emails on weekday mornings', cron: '0 9 * * 1-5', target: { workflow: 'send-due' }, why: 'Still asks you before anything goes out, unless you choose otherwise in Dashagent.' },
  { title: 'Sort replies on weekday mornings', cron: '30 8 * * 1-5', target: { workflow: 'sort-replies' }, why: 'Needs a mailbox server connected to read new replies.' },
  { title: 'Plan my day on weekday mornings', cron: '0 7 * * 1-5', target: { workflow: 'plan-my-day' }, why: 'Checks the pipeline for stalled deals, then lines up the day as tasks and a short brief.' },
  { title: 'Write the forecast on Friday afternoons', cron: '0 15 * * 5', target: { workflow: 'weekly-forecast' }, why: 'The commit, best case and pipeline story for the week.' },
];

const targetKey = (target: { workflow: string } | { name: string }) => ('workflow' in target ? `w:${target.workflow}` : `a:${target.name}`);

/** How the desk works and when it runs on its own: preferences, schedules, connections and the sample data. */
export function Settings() {
  const schedules = useSchedules();
  const samples = useCollection('deals', { where: { sample: true }, limit: 1 }).total ?? 0;
  const [proposed, setProposed] = useState<string[]>([]);
  const existing = new Set((schedules.data ?? []).map((schedule) => targetKey(schedule.target)));

  return (
    <Page title="Settings" description="How your emails sound, what runs on its own, and what's connected.">
      <Waiting kinds={['delete']} title="Waiting for your OK" />
      <Section title="Preferences" description="Saving updates the agents' instructions to match, as one change you can undo.">
        <Preferences />
      </Section>

      <Section title="Suggested schedules" description="Each one stays off until you turn it on in Dashagent.">
        <ul className="flex flex-col divide-y divide-border">
          {SUGGESTED.map((item) => {
            const key = targetKey(item.target);
            const has = existing.has(key) || proposed.includes(key);
            return (
              <li key={key} className="flex items-center gap-4 py-3">
                <span className="flex min-w-0 flex-1 flex-col">
                  <span className="text-body text-fg">{item.title}</span>
                  <span className="text-caption text-fg-tertiary">{item.why}</span>
                </span>
                {has ? (
                  <span className="text-caption text-fg-tertiary">Proposed</span>
                ) : (
                  <Button
                    size="sm"
                    onClick={() => {
                      setProposed((current) => [...current, key]);
                      void proposeSchedule({ title: item.title, cron: item.cron, target: item.target });
                    }}
                  >
                    Propose
                  </Button>
                )}
              </li>
            );
          })}
        </ul>
      </Section>

      <Section title="Schedules">
        <Schedules propose={false} />
      </Section>

      <Section title="Connections" description="All optional. Set them up in Dashagent: More, then Settings, in the bar above.">
        <ul className="flex flex-col divide-y divide-border">
          <Connection title="Sending" body="SMTP (server, port, user and an app password) or a Resend API key. Only the send action ever gets the password, after you approve a send." />
          <Connection title="Mailbox" body="A Gmail or Outlook server lets Sort replies read the answers. Its send and delete tools always ask you first." />
          <Connection title="Calendar" body="Lets Prep a call find your next meeting." />
          <Connection title="HubSpot or Pipedrive" body="Sync people, companies and deals with Sync with your CRM. Every write there asks you first." />
          <Connection title="Hunter" body="Optional paid email finder, about $0.10 a lookup, and each one asks first." />
        </ul>
      </Section>

      <Section title="Data">
        <div className="flex flex-col gap-4">
          <div className="flex flex-wrap items-center gap-3">
            <ActionButton name="export-csv">Export CSV</ActionButton>
            <span className="text-caption text-fg-tertiary">People, companies, deals, activities, tasks or emails, to the exports folder.</span>
          </div>
          <div className="flex flex-wrap items-center gap-3">
            {samples > 0 ? <ActionButton name="clear-samples">Clear sample data</ActionButton> : <ActionButton name="load-samples">Load sample data</ActionButton>}
            <span className="text-caption text-fg-tertiary">
              {samples > 0 ? 'Removes every sample row and document, and asks you first. Your own rows stay.' : 'A sample pipeline for a made-up company, marked as sample, to explore with.'}
            </span>
          </div>
        </div>
      </Section>
    </Page>
  );
}

function Connection({ title, body }: { title: string; body: string }) {
  return (
    <li className="flex flex-col gap-0.5 py-3">
      <span className="text-body text-fg">{title}</span>
      <span className="text-caption text-fg-tertiary">{body}</span>
    </li>
  );
}
