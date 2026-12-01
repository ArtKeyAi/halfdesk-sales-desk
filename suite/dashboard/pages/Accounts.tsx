import { BriefcaseIcon, EmptyState, formatCount, Notice, Page, SearchInput, Segmented, Table, Toolbar, WorkflowButton, type RecordRow } from '@dashagent/dashboard';
import { useMemo, useState } from 'react';
import { Avatar, TwoLine } from '../components/bits';
import { useSheets } from '../components/Sheets';
import { formatRelative, isOpenDeal, money, num, text, useProfile, useRows } from '../lib/data';

type Tier = 'all' | 'A' | 'B' | 'C' | 'unscored';

/** Companies: who they are, how well they fit, what's open with them, and their brief. */
export function Accounts() {
  const companies = useRows('companies');
  const people = useRows('people');
  const deals = useRows('deals');
  const { currency } = useProfile();
  const { open, shown } = useSheets();
  const [query, setQuery] = useState('');
  const [tier, setTier] = useState<Tier>('all');

  const stats = useMemo(() => {
    const map = new Map<string, { people: number; open: number; touch: string }>();
    const get = (domain: string) => map.get(domain) ?? map.set(domain, { people: 0, open: 0, touch: '' }).get(domain)!;
    for (const person of people.data ?? []) {
      const entry = get(text(person, 'company'));
      entry.people += 1;
      if (text(person, 'last_touch') > entry.touch) entry.touch = text(person, 'last_touch');
    }
    for (const deal of deals.data ?? []) if (isOpenDeal(deal)) get(text(deal, 'company')).open += num(deal, 'amount') ?? 0;
    return map;
  }, [people.data, deals.data]);

  const rows = useMemo(() => {
    const q = query.trim().toLowerCase();
    return (companies.data ?? []).filter((row) => (tier === 'all' || (text(row, 'tier') || 'unscored') === tier) && (!q || [row.id, text(row, 'name'), text(row, 'industry'), text(row, 'location')].some((value) => value.toLowerCase().includes(q))));
  }, [companies.data, query, tier]);

  return (
    <Page
      title="Accounts"
      description="Every company you sell to or might. Open one for its brief, its people and its deals."
      actions={
        <WorkflowButton workflow="research-account" variant="primary">
          Research account
        </WorkflowButton>
      }
    >
      {companies.error && <Notice tone="failed">{companies.error}</Notice>}
      <Toolbar
        end={
          <Segmented<Tier>
            aria-label="Fit"
            value={tier}
            onValueChange={setTier}
            options={[
              { value: 'all', label: 'All' },
              { value: 'A', label: 'A' },
              { value: 'B', label: 'B' },
              { value: 'C', label: 'C' },
              { value: 'unscored', label: 'Not scored' },
            ]}
          />
        }
      >
        <SearchInput value={query} onChange={setQuery} placeholder="Search companies, domains, industries" />
      </Toolbar>
      {!companies.loading && (companies.data ?? []).length === 0 ? (
        <EmptyState icon={BriefcaseIcon} title="No accounts yet" action={<WorkflowButton workflow="find-leads" inputs={{ count: 10 }} variant="primary">Find leads</WorkflowButton>}>
          Companies arrive with your leads: found on public pages, imported from a list, or added with a deal.
        </EmptyState>
      ) : (
        <Table<RecordRow>
          rows={companies.loading ? undefined : rows}
          loading={companies.loading}
          rowKey={(row) => row.id}
          caption="Accounts"
          limit={50}
          minWidth={860}
          initialSort={{ key: 'open', direction: 'desc' }}
          selectedKey={shown?.kind === 'company' ? shown.id : null}
          onRowClick={(row) => open({ kind: 'company', id: row.id })}
          empty="No accounts match."
          columns={[
            { key: 'name', title: 'Company', value: (row) => text(row, 'name') || row.id, render: (row) => <TwoLine lead={<Avatar name={text(row, 'name') || row.id} />} title={text(row, 'name') || row.id} caption={row.id} /> },
            { key: 'industry', title: 'Industry', value: (row) => text(row, 'industry'), render: (row) => text(row, 'industry') || <span className="text-fg-tertiary">–</span> },
            { key: 'employees', title: 'People', numeric: true, width: '96px', value: (row) => num(row, 'employees') ?? -1, render: (row) => (num(row, 'employees') === null ? '–' : formatCount(num(row, 'employees') ?? 0)) },
            { key: 'tier', title: 'Fit', width: '72px', value: (row) => ({ A: 0, B: 1, C: 2 })[text(row, 'tier')] ?? 3, render: (row) => (text(row, 'tier') && text(row, 'tier') !== 'unscored' ? text(row, 'tier') : <span className="text-fg-tertiary">–</span>) },
            { key: 'open', title: 'Open pipeline', numeric: true, width: '140px', value: (row) => stats.get(row.id)?.open ?? 0, render: (row) => ((stats.get(row.id)?.open ?? 0) > 0 ? money(stats.get(row.id)?.open ?? 0, currency) : <span className="text-fg-tertiary">–</span>) },
            { key: 'contacts', title: 'Contacts', numeric: true, width: '96px', value: (row) => stats.get(row.id)?.people ?? 0, render: (row) => stats.get(row.id)?.people ?? 0 },
            { key: 'touch', title: 'Last touch', width: '120px', value: (row) => stats.get(row.id)?.touch ?? '', render: (row) => <span className="text-fg-secondary">{formatRelative(stats.get(row.id)?.touch ?? '')}</span> },
            {
              key: 'actions',
              title: '',
              sortable: false,
              width: '140px',
              render: (row) => (
                <WorkflowButton workflow="research-account" inputs={{ domain: row.id }} size="sm" variant="ghost">
                  {text(row, 'researched_at') ? 'Refresh brief' : 'Research'}
                </WorkflowButton>
              ),
            },
          ]}
        />
      )}
    </Page>
  );
}
