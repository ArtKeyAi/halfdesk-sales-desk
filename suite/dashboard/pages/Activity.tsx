import { Approvals, History, Page, Section } from '@dashagent/dashboard';

/** The agents' side, for anyone who wants to look: what waits for you and what ran. */
export function Activity() {
  return (
    <Page title="Activity" description="Everything the agents and actions did, and anything waiting for you.">
      <Section title="Waiting for you">
        <Approvals empty="Nothing is waiting for you." />
      </Section>
      <Section title="History">
        <History />
      </Section>
    </Page>
  );
}
