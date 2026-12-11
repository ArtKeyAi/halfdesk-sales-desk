import { ActionButton, Button, Notice, Section, Skeleton, useFiles, WorkflowButton } from '@halfdesk/dashboard';
import { useState } from 'react';
import { badAddress, domainOf, localDate, text, useRows } from '../lib/data';
import { save } from '../lib/mutations';
import { AddressStatus, Facts, InlineSelect, InlineText, Labelled, options, PersonStatus } from './bits';
import { isResearchNotes, RecordDocs, RecordEmails, RecordTasks } from './Related';
import { useSheets } from './Sheets';
import { Timeline } from './Timeline';

const STATUSES = ['new', 'ready', 'in sequence', 'replied', 'meeting', 'customer', 'nurture', 'disqualified', 'do not contact'];

/** One person: who they are, how to reach them, the sequence and the history. */
export function PersonView({ id }: { id: string }) {
  const people = useRows('people');
  const companies = useRows('companies');
  const dnc = useRows('dnc');
  const notes = useFiles('reports/research/*.md', { fields: true });
  const { open } = useSheets();
  const [blocking, setBlocking] = useState(false);

  const person = people.data?.find((row) => row.id === id);
  if (people.loading) return <Skeleton className="h-40 w-full" />;
  if (people.error) return <Notice tone="failed">{people.error}</Notice>;
  if (!person) return <Notice>This person was removed.</Notice>;

  const domain = text(person, 'company');
  const company = companies.data?.find((row) => row.id === domain);
  const email = text(person, 'email').toLowerCase();
  const blocked = text(person, 'status') === 'do not contact' || (dnc.data ?? []).some((row) => row.id === email || (domain && row.id === domain));
  const set = (field: string, value: string | null) => void save('people', person.id, { [field]: value === '' ? null : value });
  const linkedin = text(person, 'linkedin');
  const bounces = badAddress(person);
  const hasNotes = (notes.data ?? []).some((file) => file.fields?.person === person.id);

  const block = async () => {
    setBlocking(true);
    try {
      if (email) await save('dnc', undefined, { value: email, kind: 'email', reason: 'Marked by you', added: localDate(new Date()) });
      await save('people', person.id, { status: 'do not contact' });
    } finally {
      setBlocking(false);
    }
  };

  return (
    <div className="flex flex-col gap-8">
      <div className="flex flex-wrap items-center gap-x-6 gap-y-2">
        <span className="text-body text-fg-secondary">{text(person, 'title') || 'No title'}</span>
        {company ? (
          <button type="button" className="text-body text-fg-secondary underline cursor-pointer hover:text-fg" style={{ textUnderlineOffset: 2 }} onClick={() => open({ kind: 'company', id: company.id })}>
            {text(company, 'name') || company.id}
          </button>
        ) : domain ? (
          <span className="text-body text-fg-tertiary">{domain}</span>
        ) : null}
        <PersonStatus row={person} />
      </div>

      {blocked && <Notice>Do not contact. The send action refuses any email to {email || 'this person'}.</Notice>}
      {!blocked && bounces && <Notice>{email} doesn't work as an address, so there's no sequence to write yet. Fix the email below{domain ? ', or find it with Hunter' : ''}.</Notice>}

      <div className="flex flex-col gap-2">
        <div className="flex flex-wrap items-start gap-2">
          {!blocked && !bounces && (
            <WorkflowButton workflow="write-outreach" collection="people" record={person} inputs={{ person: person.id }} variant="primary">
              Write a sequence
            </WorkflowButton>
          )}
          {domain && (
            <WorkflowButton workflow="research-account" inputs={{ domain, person: person.id }}>
              Research
            </WorkflowButton>
          )}
          <WorkflowButton workflow="prep-call" inputs={{ who: person.id }}>
            Prep call
          </WorkflowButton>
          {(!email || bounces) && domain && !blocked && (
            <ActionButton name="find-email" inputs={{ person: person.id }}>
              Find email (Hunter)
            </ActionButton>
          )}
          {domain && !blocked && (
            <WorkflowButton workflow="research-in-browser" collection="people" record={person} inputs={{ domain, person: person.id }}>
              Research in your browser
            </WorkflowButton>
          )}
          {!blocked && (
            <Button variant="ghost" onClick={() => void block()} disabled={blocking}>
              Do not contact
            </Button>
          )}
        </div>
        {domain && !blocked && notes.data && !hasNotes && (
          <p className="text-caption text-fg-tertiary">
            Tip: read their site and LinkedIn as you see them with Research in your browser{linkedin ? '' : ' (add their LinkedIn below first)'}. Reading only: it never connects, follows or messages.
          </p>
        )}
      </div>

      <Section title="Details">
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <Labelled label="Name">
            <InlineText label="Name" value={text(person, 'name')} onSave={(value) => { if (value) set('name', value); }} />
          </Labelled>
          <Labelled label="Title">
            <InlineText label="Title" value={text(person, 'title')} onSave={(value) => set('title', value)} />
          </Labelled>
          <Labelled label="Email" hint={<AddressStatus row={person} />}>
            <InlineText label="Email" type="email" value={text(person, 'email')} onSave={(value) => void save('people', person.id, { email: value || null, email_status: value ? 'unknown' : null })} />
          </Labelled>
          <Labelled label="Phone">
            <InlineText label="Phone" value={text(person, 'phone')} onSave={(value) => set('phone', value)} />
          </Labelled>
          <Labelled label="Status">
            <InlineSelect label="Status" value={text(person, 'status') || 'new'} options={options(STATUSES)} onSave={(value) => set('status', value)} />
          </Labelled>
          <Labelled label="Company domain">
            <InlineText label="Company domain" value={domain} onSave={(value) => set('company', domainOf(value))} />
          </Labelled>
          <Labelled
            label="LinkedIn"
            hint={linkedin.startsWith('https://') ? <a href={linkedin} target="_blank" rel="noreferrer" className="underline" style={{ textUnderlineOffset: 2 }}>Open in a new tab</a> : undefined}
          >
            <InlineText label="LinkedIn" value={linkedin} placeholder="Their profile's address" onSave={(value) => set('linkedin', value)} />
          </Labelled>
          <Labelled label="Location">
            <InlineText label="Location" value={text(person, 'location')} onSave={(value) => set('location', value)} />
          </Labelled>
        </div>
        <div className="mt-4">
          <Facts
            items={[
              ['Fit', text(person, 'fit_score') ? `${text(person, 'fit_score')} of 100${text(person, 'fit_reason') ? `: ${text(person, 'fit_reason')}` : ''}` : ''],
              ['Source', [text(person, 'source'), text(person, 'source_url')].filter(Boolean).join(' · ')],
              ['Duplicate of', text(person, 'duplicate_of')],
            ]}
          />
        </div>
        <div className="mt-4">
          <Labelled label="Notes">
            <InlineText label="Notes" multiline value={text(person, 'notes')} placeholder="What you know about them" onSave={(value) => set('notes', value)} />
          </Labelled>
        </div>
      </Section>

      <RecordDocs
        title="Read in your browser"
        description="What Research in your browser found on their site and LinkedIn, each fact with its page."
        match={(file) => isResearchNotes(file) && file.fields?.person === person.id}
      />

      <Section title="Tasks">
        <RecordTasks match={(row) => text(row, 'person') === person.id} link={{ person: person.id, company: domain || undefined }} />
      </Section>

      <Section title="Emails">
        <RecordEmails match={(row) => text(row, 'person') === person.id} />
      </Section>

      <Section title="Timeline">
        <Timeline match={(row) => text(row, 'person') === person.id} link={{ person: person.id, company: domain || undefined }} />
      </Section>

      <RecordDocs match={(file) => file.fields?.person === person.id && !isResearchNotes(file)} />
    </div>
  );
}
