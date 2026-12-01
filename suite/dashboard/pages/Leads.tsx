import {
  ActionButton,
  Button,
  EmptyState,
  Notice,
  Page,
  SearchInput,
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
  Table,
  Toolbar,
  UsersIcon,
  WorkflowButton,
  type RecordRow,
} from '@dashagent/dashboard';
import { useMemo, useState } from 'react';
import { AddressStatus, Avatar, PersonStatus, TwoLine } from '../components/bits';
import { ImportLeadsDialog } from '../components/ImportLeads';
import { useSheets } from '../components/Sheets';
import { formatRelative, LIMIT, num, text, useRows } from '../lib/data';

const FILTERS = [
  { value: 'prospecting', label: 'Prospecting' },
  { value: 'all', label: 'Everyone' },
  { value: 'new', label: 'New' },
  { value: 'ready', label: 'Ready' },
  { value: 'in sequence', label: 'In sequence' },
  { value: 'replied', label: 'Replied' },
  { value: 'meeting', label: 'Meeting' },
  { value: 'customer', label: 'Customers' },
  { value: 'nurture', label: 'Nurture' },
  { value: 'disqualified', label: 'Disqualified' },
  { value: 'do not contact', label: 'Do not contact' },
];
const PROSPECTING = new Set(['new', 'ready', 'in sequence', 'replied', 'meeting']);

/** Everyone being prospected: find, import, enrich, score and start a sequence. */
export function Leads() {
  const people = useRows('people');
  const companies = useRows('companies');
  const { open, shown } = useSheets();
  const [query, setQuery] = useState('');
  const [filter, setFilter] = useState('prospecting');
  const [importing, setImporting] = useState(false);

  const company = useMemo(() => {
    const byDomain = new Map<string, RecordRow>();
    for (const row of companies.data ?? []) byDomain.set(row.id, row);
    return (domain: string) => byDomain.get(domain);
  }, [companies.data]);

  const all = people.data ?? [];
  const duplicates = all.filter((row) => text(row, 'duplicate_of')).length;
  const ready = all.filter((row) => text(row, 'status') === 'ready').length;
  const unenriched = (companies.data ?? []).filter((row) => !text(row, 'enriched_at')).length;
  const unscored = all.filter((row) => text(row, 'status') === 'new' && num(row, 'fit_score') === null).length;

  const rows = useMemo(() => {
    const q = query.trim().toLowerCase();
    return all.filter((row) => {
      const status = text(row, 'status') || 'new';
      if (filter === 'prospecting' ? !PROSPECTING.has(status) : filter !== 'all' && status !== filter) return false;
      if (!q) return true;
      return [text(row, 'name'), text(row, 'title'), text(row, 'email'), text(row, 'company'), text(company(text(row, 'company')), 'name')].some((value) => value.toLowerCase().includes(q));
    });
  }, [all, query, filter, company]);

  return (
    <Page
      title="Leads"
      description="Everyone you're prospecting. Import a list or find leads that fit, then enrich, score and write to the best fits."
      actions={
        <WorkflowButton workflow="find-leads" variant="primary">
          Find leads
        </WorkflowButton>
      }
    >
      <div className="flex flex-wrap items-start gap-2">
        <Button onClick={() => setImporting(true)}>Import CSV</Button>
        <ActionButton name="enrich-leads" inputs={{ limit: 25 }}>
          {unenriched > 0 ? `Enrich ${unenriched.toLocaleString()} ${unenriched === 1 ? 'company' : 'companies'}` : 'Enrich'}
        </ActionButton>
        <WorkflowButton workflow="score-leads">{unscored > 0 ? `Score ${unscored.toLocaleString()} new` : 'Score leads'}</WorkflowButton>
        <WorkflowButton workflow="write-outreach-batch" inputs={{ count: Math.min(Math.max(ready, 1), 10) }} disabled={ready === 0}>
          {ready > 0 ? `Write for ${Math.min(ready, 10)} ready` : 'Write for ready leads'}
        </WorkflowButton>
        <ActionButton name="find-duplicates">Find duplicates</ActionButton>
      </div>

      {duplicates > 0 && (
        <Notice action={<ActionButton name="merge-duplicates" size="sm">Merge duplicates</ActionButton>}>
          {duplicates.toLocaleString()} {duplicates === 1 ? 'person looks' : 'people look'} like someone already here. Merging keeps one row with everything from both, and asks you first.
        </Notice>
      )}
      {people.error && <Notice tone="failed">{people.error}</Notice>}

      <Toolbar
        end={
          <Select value={filter} onValueChange={setFilter}>
            <SelectTrigger aria-label="Show" style={{ width: 168 }}>
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {FILTERS.map((option) => (
                <SelectItem key={option.value} value={option.value}>
                  {option.label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        }
      >
        <SearchInput value={query} onChange={setQuery} placeholder="Search names, titles, emails or companies" />
      </Toolbar>

      {!people.loading && all.length === 0 ? (
        <EmptyState
          icon={UsersIcon}
          title="No leads yet"
          action={
            <div className="flex gap-2">
              <WorkflowButton workflow="find-leads" inputs={{ count: 10 }} variant="primary">
                Find 10 leads
              </WorkflowButton>
              <Button onClick={() => setImporting(true)}>Import CSV</Button>
            </div>
          }
        >
          Find companies that fit your ideal customer on public pages, or import a list you already have.
        </EmptyState>
      ) : (
        <Table<RecordRow>
          rows={people.loading ? undefined : rows}
          loading={people.loading}
          rowKey={(row) => row.id}
          caption="Leads"
          limit={50}
          minWidth={880}
          initialSort={{ key: 'fit', direction: 'desc' }}
          selectedKey={shown?.kind === 'person' ? shown.id : null}
          onRowClick={(row) => open({ kind: 'person', id: row.id })}
          empty={query ? 'No one matches that search.' : 'No one in this view.'}
          columns={[
            {
              key: 'name',
              title: 'Name',
              value: (row) => text(row, 'name'),
              render: (row) => <TwoLine lead={<Avatar name={text(row, 'name')} />} title={text(row, 'name')} caption={text(row, 'title') || undefined} />,
            },
            {
              key: 'company',
              title: 'Company',
              value: (row) => text(company(text(row, 'company')), 'name') || text(row, 'company'),
              render: (row) => <TwoLine title={text(company(text(row, 'company')), 'name') || text(row, 'company') || '–'} caption={text(row, 'company') || undefined} />,
            },
            {
              key: 'email',
              title: 'Email',
              value: (row) => text(row, 'email'),
              render: (row) => (text(row, 'email') ? <TwoLine title={<span className="font-normal">{text(row, 'email')}</span>} caption={<AddressStatus row={row} />} /> : <span className="text-fg-tertiary">No email yet</span>),
            },
            { key: 'fit', title: 'Fit', numeric: true, width: '72px', value: (row) => num(row, 'fit_score') ?? -1, render: (row) => (num(row, 'fit_score') === null ? <span className="text-fg-tertiary">–</span> : String(num(row, 'fit_score'))) },
            { key: 'status', title: 'Status', width: '140px', value: (row) => text(row, 'status'), render: (row) => <PersonStatus row={row} /> },
            { key: 'touch', title: 'Last touch', width: '120px', value: (row) => text(row, 'last_touch'), render: (row) => <span className="text-fg-secondary">{formatRelative(text(row, 'last_touch'))}</span> },
            {
              key: 'actions',
              title: '',
              sortable: false,
              width: '156px',
              render: (row) =>
                ['new', 'ready', 'nurture'].includes(text(row, 'status') || 'new') && text(row, 'email') ? (
                  <WorkflowButton workflow="write-outreach" collection="people" record={row} inputs={{ person: row.id }} size="sm" variant="ghost">
                    Write sequence
                  </WorkflowButton>
                ) : text(row, 'company') ? (
                  <WorkflowButton workflow="research-account" inputs={{ domain: text(row, 'company'), person: row.id }} size="sm" variant="ghost">
                    Research
                  </WorkflowButton>
                ) : null,
            },
          ]}
        />
      )}
      {all.length >= LIMIT && <p className="text-caption text-fg-tertiary">Showing the {LIMIT.toLocaleString()} most recently changed people. Search narrows it down.</p>}
      <ImportLeadsDialog open={importing} onOpenChange={setImporting} />
    </Page>
  );
}
