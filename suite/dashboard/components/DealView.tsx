import {
  Button,
  Combobox,
  Notice,
  Section,
  Skeleton,
  WorkflowButton,
} from '@halfdesk/dashboard';
import { useState } from 'react';
import { badAddress, money, num, probabilityOf, STAGES, text, useProfile, useRows } from '../lib/data';
import { save, setDealStage } from '../lib/mutations';
import { Avatar, Health, InlineSelect, InlineText, Labelled, options } from './bits';
import { CloseDealDialog } from './CloseDeal';
import { RecordDocs, RecordEmails, RecordTasks } from './Related';
import { useSheets } from './Sheets';
import { Timeline } from './Timeline';

/** One deal: what it's worth and where it stands, editable in place; what to do next; its history. */
export function DealView({ id }: { id: string }) {
  const deals = useRows('deals');
  const people = useRows('people');
  const companies = useRows('companies');
  const { currency } = useProfile();
  const { open } = useSheets();
  const [closing, setClosing] = useState<'won' | 'lost' | null>(null);

  const deal = deals.data?.find((row) => row.id === id);
  if (deals.loading) return <Skeleton className="h-40 w-full" />;
  if (deals.error) return <Notice tone="failed">{deals.error}</Notice>;
  if (!deal) return <Notice>This deal was removed.</Notice>;

  const domain = text(deal, 'company');
  const company = companies.data?.find((row) => row.id === domain);
  const contact = people.data?.find((row) => row.id === text(deal, 'contact'));
  const contacts = (people.data ?? []).filter((row) => domain && text(row, 'company') === domain);
  const set = (field: string, value: string | number | null) => void save('deals', deal.id, { [field]: value === '' ? null : value });
  const stage = text(deal, 'stage') || 'lead';
  const closed = stage === 'won' || stage === 'lost';

  return (
    <div className="flex flex-col gap-8">
      <div className="flex flex-wrap items-center gap-x-6 gap-y-2">
        <span className="text-title tabular-nums">{money(num(deal, 'amount'), currency)}</span>
        <Health row={deal} />
        <span className="text-body text-fg-secondary">{probabilityOf(deal)}% likely</span>
        {company && (
          <button type="button" className="text-body text-fg-secondary underline cursor-pointer hover:text-fg" style={{ textUnderlineOffset: 2 }} onClick={() => open({ kind: 'company', id: company.id })}>
            {text(company, 'name') || company.id}
          </button>
        )}
      </div>

      {text(deal, 'risk') && (
        <Notice>
          <span className="font-medium">Risks: </span>
          {text(deal, 'risk')}
        </Notice>
      )}

      <div className="flex flex-col gap-2">
        <div className="flex flex-wrap items-start gap-2">
          <WorkflowButton workflow="review-deal" inputs={{ deal: deal.id }} variant="primary">
            Review deal
          </WorkflowButton>
          <WorkflowButton workflow="prep-call" inputs={{ who: deal.id }}>
            Prep call
          </WorkflowButton>
          <WorkflowButton workflow="log-call" inputs={{ deal: deal.id }}>
            Log a call
          </WorkflowButton>
          {contact && !badAddress(contact) && (
            <WorkflowButton workflow="write-outreach" inputs={{ person: contact.id, kind: 'follow-up after call' }}>
              Draft follow-up
            </WorkflowButton>
          )}
          <WorkflowButton workflow="close-plan" inputs={{ deal: deal.id }}>
            Plan the close
          </WorkflowButton>
          <WorkflowButton workflow="handle-objection" inputs={{ deal: deal.id }}>
            Handle objection
          </WorkflowButton>
        </div>
        {domain && !closed && (
          <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-caption text-fg-tertiary">
            <span>Tip: before the call, read their site{contact && text(contact, 'linkedin') ? ` and ${text(contact, 'name') || 'the contact'}'s LinkedIn` : ''} as you see them. Prep call uses what it finds.</span>
            <WorkflowButton workflow="research-in-browser" inputs={{ domain, person: contact?.id, linkedin: contact ? text(contact, 'linkedin') || undefined : undefined }} size="sm" variant="ghost">
              Research in your browser
            </WorkflowButton>
          </div>
        )}
      </div>

      <Section title="Details">
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <Labelled label="Stage">
            <InlineSelect label="Stage" value={stage} options={STAGES.map((s) => ({ value: s.value, label: s.label }))} onSave={(value) => (value === 'won' || value === 'lost' ? setClosing(value) : void setDealStage(deal, value))} />
          </Labelled>
          <Labelled label={`Amount (${currency})`}>
            <InlineText label="Amount" type="number" value={text(deal, 'amount')} onSave={(value) => set('amount', value === '' ? null : Number(value))} />
          </Labelled>
          <Labelled label="Close date">
            <InlineText label="Close date" type="date" value={text(deal, 'close_date')} onSave={(value) => set('close_date', value)} />
          </Labelled>
          <Labelled label="Forecast">
            <InlineSelect label="Forecast" value={text(deal, 'forecast') || 'pipeline'} options={options(['pipeline', 'best case', 'commit', 'closed', 'omitted'])} onSave={(value) => set('forecast', value)} />
          </Labelled>
          <Labelled label="Next step">
            <InlineText label="Next step" value={text(deal, 'next_step')} placeholder="What happens next" onSave={(value) => set('next_step', value)} />
          </Labelled>
          <Labelled label="Next step by">
            <InlineText label="Next step by" type="date" value={text(deal, 'next_step_date')} onSave={(value) => set('next_step_date', value)} />
          </Labelled>
          <Labelled label="Company">
            <Combobox
              value={domain}
              onValueChange={(value) => {
                if (value === domain) return;
                // The contact works at the old company: keep them only if they're at the new one too.
                const keep = contact && text(contact, 'company') === value;
                void save('deals', deal.id, { company: value || null, ...(keep ? {} : { contact: null }) });
              }}
              placeholder="Choose a company"
              noun={['company', 'companies']}
              options={(companies.data ?? []).map((row) => ({ value: row.id, label: text(row, 'name') || row.id, description: row.id }))}
            />
          </Labelled>
          <Labelled label="Contact">
            {contacts.length > 0 ? (
              <InlineSelect label="Contact" value={text(deal, 'contact') || '-'} options={[{ value: '-', label: 'No contact' }, ...contacts.map((row) => ({ value: row.id, label: text(row, 'name') }))]} onSave={(value) => set('contact', value === '-' ? null : value)} />
            ) : (
              <span className="text-body text-fg-tertiary">No people at this company yet</span>
            )}
          </Labelled>
          <Labelled label="Probability (%)">
            <InlineText label="Probability" type="number" value={text(deal, 'probability')} placeholder={String(probabilityOf(deal))} onSave={(value) => set('probability', value === '' ? null : Math.max(0, Math.min(100, Number(value))))} />
          </Labelled>
        </div>
        {!closed && (
          <div className="mt-4 flex gap-2">
            <Button size="sm" onClick={() => setClosing('won')}>
              Mark won
            </Button>
            <Button size="sm" variant="ghost" onClick={() => setClosing('lost')}>
              Mark lost
            </Button>
          </div>
        )}
        {closed && text(deal, 'outcome_notes') && <p className="mt-4 whitespace-pre-wrap text-body text-fg-secondary">{text(deal, 'outcome_notes')}</p>}
      </Section>

      {contact && (
        <Section title="Contact">
          <button type="button" className="flex items-center gap-3 rounded-sm text-left cursor-pointer hover:bg-bg-muted" onClick={() => open({ kind: 'person', id: contact.id })}>
            <Avatar name={text(contact, 'name')} />
            <span className="flex min-w-0 flex-col">
              <span className="truncate text-body text-fg font-medium">{text(contact, 'name')}</span>
              <span className="truncate text-caption text-fg-tertiary">{[text(contact, 'title'), text(contact, 'email')].filter(Boolean).join(' · ')}</span>
            </span>
          </button>
        </Section>
      )}

      <Section title="Tasks">
        <RecordTasks match={(row) => text(row, 'deal') === deal.id} link={{ deal: deal.id, company: domain || undefined, person: text(deal, 'contact') || undefined }} />
      </Section>

      <Section title="Timeline">
        <Timeline match={(row) => text(row, 'deal') === deal.id} link={{ deal: deal.id, company: domain || undefined, person: text(deal, 'contact') || undefined }} />
      </Section>

      <Section title="Emails">
        <RecordEmails match={(row) => text(row, 'deal') === deal.id || (!!contact && text(row, 'person') === contact.id)} />
      </Section>

      <RecordDocs match={(file) => file.fields?.deal === deal.id} />

      <CloseDealDialog deal={deal} mode={closing} onDone={() => setClosing(null)} />
    </div>
  );
}
