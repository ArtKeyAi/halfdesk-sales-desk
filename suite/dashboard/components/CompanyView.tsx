import { ActionButton, DocumentView, formatCount, Notice, Section, Skeleton, useFiles, WorkflowButton } from '@halfdesk/dashboard';
import { isOpenDeal, money, num, stageLabel, text, useProfile, useRows } from '../lib/data';
import { Avatar, Facts, Health, PersonStatus } from './bits';
import { isResearchNotes, RecordDocs } from './Related';
import { useSheets } from './Sheets';
import { Timeline } from './Timeline';

const TIER_WORDS: Record<string, string> = { A: 'A, a strong fit', B: 'B, a good fit', C: 'C, a weak fit', unscored: 'Not scored yet' };

/** One company: its brief, its people and deals, its signals and its history. */
export function CompanyView({ domain }: { domain: string }) {
  const companies = useRows('companies');
  const people = useRows('people');
  const deals = useRows('deals');
  const { currency } = useProfile();
  const { open } = useSheets();
  const briefPath = `reports/accounts/${domain}.md`;
  const brief = useFiles(briefPath);
  const notes = useFiles('reports/research/*.md', { fields: true });

  const company = companies.data?.find((row) => row.id === domain);
  if (companies.loading) return <Skeleton className="h-40 w-full" />;
  if (companies.error) return <Notice tone="failed">{companies.error}</Notice>;
  if (!company) return <Notice>This company was removed.</Notice>;

  const staff = (people.data ?? []).filter((row) => text(row, 'company') === domain);
  const companyDeals = (deals.data ?? []).filter((row) => text(row, 'company') === domain);
  const website = text(company, 'website') || domain;
  const href = /^https?:\/\//.test(website) ? website : `https://${website}`;
  const hasBrief = (brief.data?.length ?? 0) > 0;
  const hasNotes = (notes.data ?? []).some((file) => file.fields?.account === domain);

  return (
    <div className="flex flex-col gap-8">
      <div className="flex flex-wrap items-center gap-x-6 gap-y-2 text-body text-fg-secondary">
        <a href={href} target="_blank" rel="noreferrer" className="underline" style={{ textUnderlineOffset: 2 }}>
          {domain}
        </a>
        {text(company, 'industry') && <span>{text(company, 'industry')}</span>}
        {num(company, 'employees') !== null && <span className="tabular-nums">{formatCount(num(company, 'employees') ?? 0)} employees</span>}
        {text(company, 'location') && <span>{text(company, 'location')}</span>}
      </div>

      <div className="flex flex-col gap-2">
        <div className="flex flex-wrap items-start gap-2">
          <WorkflowButton workflow="research-account" inputs={{ domain }} variant="primary">
            {hasBrief ? 'Refresh the brief' : 'Research account'}
          </WorkflowButton>
          <ActionButton name="enrich-leads" inputs={{ domain, limit: 1 }}>
            Enrich from website
          </ActionButton>
          <WorkflowButton workflow="research-in-browser" collection="companies" record={company} inputs={{ domain }}>
            Research in your browser
          </WorkflowButton>
        </div>
        {notes.data && !hasNotes && (
          <p className="text-caption text-fg-tertiary">
            Tip: Research in your browser reads their site as you see it (from a lead, their LinkedIn too), and the brief and call preps use what it finds. Reading only.
          </p>
        )}
      </div>

      <Section title="Brief" description={text(company, 'researched_at') ? `Researched ${text(company, 'researched_at')}` : undefined}>
        {brief.loading ? (
          <Skeleton className="h-24 w-full" />
        ) : hasBrief ? (
          <DocumentView path={briefPath} />
        ) : (
          <p className="text-body text-fg-tertiary">No brief yet. Research account writes a one-page brief with news, triggers and talking points.</p>
        )}
      </Section>

      <RecordDocs
        title="Read in your browser"
        description="What Research in your browser found on their site and LinkedIn, each fact with its page."
        match={(file) => isResearchNotes(file) && file.fields?.account === domain}
      />

      <Section title="Fit">
        <Facts
          items={[
            ['Tier', TIER_WORDS[text(company, 'tier') || 'unscored'] ?? text(company, 'tier')],
            ['Score', text(company, 'fit_score') ? `${text(company, 'fit_score')} of 100` : ''],
            ['Why', text(company, 'fit_reason')],
            ['Status', text(company, 'status')],
            ['Source', text(company, 'source')],
          ]}
        />
      </Section>

      <Section title="People" count={staff.length}>
        {staff.length === 0 ? (
          <p className="text-body text-fg-tertiary">No people here yet. Find leads or Import leads adds them.</p>
        ) : (
          <ul className="flex flex-col divide-y divide-border">
            {staff.map((person) => (
              <li key={person.id}>
                <button type="button" className="flex w-full items-center gap-3 py-2 text-left cursor-pointer hover:bg-bg-muted" onClick={() => open({ kind: 'person', id: person.id })}>
                  <Avatar name={text(person, 'name')} />
                  <span className="flex min-w-0 flex-1 flex-col">
                    <span className="truncate text-body text-fg">{text(person, 'name')}</span>
                    <span className="truncate text-caption text-fg-tertiary">{text(person, 'title') || text(person, 'email') || '–'}</span>
                  </span>
                  <PersonStatus row={person} />
                </button>
              </li>
            ))}
          </ul>
        )}
      </Section>

      <Section title="Deals" count={companyDeals.length}>
        {companyDeals.length === 0 ? (
          <p className="text-body text-fg-tertiary">No deals with this company yet.</p>
        ) : (
          <ul className="flex flex-col divide-y divide-border">
            {companyDeals.map((deal) => (
              <li key={deal.id}>
                <button type="button" className="flex w-full items-center gap-3 py-2 text-left cursor-pointer hover:bg-bg-muted" onClick={() => open({ kind: 'deal', id: deal.id })}>
                  <span className="flex min-w-0 flex-1 flex-col">
                    <span className="truncate text-body text-fg">{text(deal, 'name')}</span>
                    <span className="text-caption text-fg-tertiary">{stageLabel(text(deal, 'stage'))}</span>
                  </span>
                  {isOpenDeal(deal) && <Health row={deal} />}
                  <span className="w-24 shrink-0 text-right text-body tabular-nums">{money(num(deal, 'amount'), currency)}</span>
                </button>
              </li>
            ))}
          </ul>
        )}
      </Section>

      {(text(company, 'signals') || text(company, 'description')) && (
        <Section title="Signals and notes">
          {text(company, 'description') && <p className="mb-3 text-body text-fg-secondary">{text(company, 'description')}</p>}
          {text(company, 'signals') && <p className="whitespace-pre-wrap text-body text-fg-secondary">{text(company, 'signals')}</p>}
        </Section>
      )}

      <Section title="Timeline">
        <Timeline match={(row) => text(row, 'company') === domain} link={{ company: domain }} limit={8} />
      </Section>

      <RecordDocs match={(file) => file.fields?.account === domain && file.path !== briefPath && !isResearchNotes(file)} />
    </div>
  );
}
