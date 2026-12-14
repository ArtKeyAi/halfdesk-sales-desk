import { ActionButton, Button, LoadingButton, Notice, Page, Parameters as Preferences, proposeSchedule, Schedules, Section, showConnect, useCollection, useSchedules, useSetup } from '@halfdesk/dashboard';
import { useState } from 'react';
import { Waiting } from '../components/Waiting';

type ProposedTarget = Parameters<typeof proposeSchedule>[0]['target'];

const SUGGESTED: Array<{ title: string; cron: string; target: ProposedTarget; why: string }> = [
  { title: 'Send due emails on weekday mornings', cron: '0 9 * * 1-5', target: { kind: 'action', name: 'send-email' }, why: 'Still asks you before anything goes out, unless you choose otherwise in Halfdesk.' },
  { title: 'Sort replies on weekday mornings', cron: '30 8 * * 1-5', target: { workflow: 'sort-replies' }, why: 'Needs a mailbox server connected to read new replies.' },
  { title: 'Check the pipeline every morning', cron: '0 7 * * *', target: { kind: 'action', name: 'check-pipeline' }, why: 'Flags stalled and risky deals before your day starts. No agent, no cost.' },
  { title: 'Write the forecast on Friday afternoons', cron: '0 15 * * 5', target: { workflow: 'weekly-forecast' }, why: 'The commit, best case and pipeline story for the week.' },
];

const targetKey = (target: { workflow: string } | { name: string }) => ('workflow' in target ? `w:${target.workflow}` : `a:${target.name}`);

/**
 * What the desk connects to. A service (`service`) connects in the app's setup chat, by sign-in or key, and the
 * browser (`setup: 'browser'`) at the chat's browser step; a setting (`key`) and a server you link (neither) in the
 * app's Connect. Keys never reach this page.
 */
const CONNECTIONS: Array<{ title: string; body: string; service?: string; key?: string; setup?: string }> = [
  { title: 'Gmail', body: 'Sends the emails you approve from your Gmail, with an app password.', service: 'gmail' },
  { title: 'Resend', body: 'Sends the emails you approve through resend.com, by sign-in or API key.', service: 'resend' },
  { title: 'Your mail server', body: 'Sends the emails you approve through any mail server (SMTP).', service: 'smtp' },
  { title: 'Send as', body: 'The sender your emails show, such as "Dana Reyes <dana@yourco.com>". Resend needs one on a domain you verified there.', key: 'EMAIL_FROM' },
  { title: 'Hunter', body: 'Paid email finder, about $0.10 a lookup, and each one asks first. Find email needs its API key.', service: 'hunter' },
  { title: 'Pipedrive', body: 'Sync with your CRM, by signing in. Every write there asks you first.', service: 'pipedrive' },
  { title: 'Mailbox', body: 'A Gmail or Outlook server lets Sort replies read the answers. Its send and delete tools always ask you first.' },
  { title: 'Calendar', body: 'Lets Prep a call find your next meeting.' },
  { title: 'HubSpot or another CRM', body: "Your CRM's own server, for Sync with your CRM. Every write there asks you first." },
  { title: 'Your browser', body: "Your own Chrome, Edge or Brave, for Research in your browser: a prospect's site and the LinkedIn page you name, as you see them. Reading only, and only when you start it.", setup: 'browser' },
  { title: 'TinyFish', body: 'Free web search and page reading, so finding leads and account research go faster. Sign in; its paid tools ask first.', service: 'tinyfish' },
];

/** How the desk works and when it runs on its own: preferences, schedules, connections and the sample data. */
export function Settings() {
  const schedules = useSchedules();
  const samples = useCollection('deals', { where: { sample: true }, limit: 1 }).total ?? 0;
  const [proposed, setProposed] = useState<string[]>([]);
  const [proposing, setProposing] = useState<string | null>(null);
  const [problem, setProblem] = useState<{ key: string; message: string } | null>(null);
  const [connectProblem, setConnectProblem] = useState<string | null>(null);
  const setup = useSetup();
  const connect = (item: { service?: string; key?: string; setup?: string }) => {
    setConnectProblem(null);
    (item.setup ? setup.open(item.setup) : item.service ? setup.open(`service:${item.service}`) : showConnect(item.key ? { key: item.key } : {})).catch((reason: unknown) =>
      setConnectProblem(reason instanceof Error ? reason.message : String(reason)),
    );
  };
  const existing = new Set((schedules.data ?? []).map((schedule) => targetKey(schedule.target)));

  return (
    <Page title="Settings" description="How your emails sound, what runs on its own, and what's connected.">
      <Waiting kinds={['delete']} title="Waiting for your OK" />
      <Section title="Preferences" description="Saving updates the agents' instructions to match, as one change you can undo.">
        <Preferences />
      </Section>

      <Section title="Suggested schedules" description="Each one stays off until you turn it on in Halfdesk.">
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
                  <LoadingButton
                    size="sm"
                    loading={proposing === key}
                    onClick={async () => {
                      setProposing(key);
                      setProblem(null);
                      try {
                        await proposeSchedule({ title: item.title, cron: item.cron, target: item.target });
                        setProposed((current) => [...current, key]);
                      } catch (reason) {
                        setProblem({ key, message: reason instanceof Error ? reason.message : String(reason) });
                      } finally {
                        setProposing(null);
                      }
                    }}
                  >
                    Propose
                  </LoadingButton>
                )}
              </li>
            );
          })}
        </ul>
        {problem && <Notice tone="failed">Couldn't propose “{SUGGESTED.find((item) => targetKey(item.target) === problem.key)?.title}”: {problem.message}</Notice>}
      </Section>

      <Section title="Schedules">
        <Schedules propose={false} />
      </Section>

      <Section
        title="Connections"
        description="All optional. Connect opens Halfdesk's setup, where sign-ins and keys go; they never reach this page."
        actions={
          <Button variant="ghost" size="sm" onClick={() => void setup.open().catch((reason: unknown) => setConnectProblem(reason instanceof Error ? reason.message : String(reason)))}>
            Open setup
          </Button>
        }
      >
        <ul className="flex flex-col divide-y divide-border">
          {CONNECTIONS.map((item) => (
            <Connection key={item.title} title={item.title} body={item.body} verb={item.service || item.setup ? 'Connect' : item.key ? 'Set' : 'Link'} onConnect={() => connect(item)} />
          ))}
        </ul>
        {connectProblem && <Notice tone="failed">{connectProblem}</Notice>}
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

function Connection({ title, body, verb, onConnect }: { title: string; body: string; verb: string; onConnect: () => void }) {
  return (
    <li className="flex items-center gap-4 py-3">
      <span className="flex min-w-0 flex-1 flex-col gap-0.5">
        <span className="text-body text-fg">{title}</span>
        <span className="text-caption text-fg-tertiary">{body}</span>
      </span>
      <Button size="sm" variant="ghost" onClick={onConnect} aria-label={`${verb} ${title}`}>
        {verb}
      </Button>
    </li>
  );
}
