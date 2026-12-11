import {
  ActionButton,
  BarChart,
  DocumentView,
  Grid,
  LineChart,
  Metric,
  Metrics,
  Notice,
  Page,
  Section,
  Segmented,
  Sheet,
  Table,
  useFiles,
  WorkflowButton,
  type DashboardFile,
  type RecordRow,
} from '@halfdesk/dashboard';
import { useMemo, useState } from 'react';
import { Health, RowButtons, Wrap } from '../components/bits';
import { useSheets } from '../components/Sheets';
import { formatDay, isOpenDeal, money, moneyFit, moneyShort, num, OPEN_STAGES, quarterOf, stageLabel, text, today, useProfile, useRows } from '../lib/data';

const KINDS = [
  { value: 'all', label: 'All' },
  { value: 'forecast', label: 'Forecasts' },
  { value: 'deal review', label: 'Deal reviews' },
  { value: 'brief', label: 'Briefs' },
  { value: 'call prep', label: 'Call preps' },
  { value: 'research notes', label: 'Research notes' },
  { value: 'win-loss', label: 'Win/loss' },
  { value: 'daily brief', label: 'Daily' },
];

const field = (file: DashboardFile, name: string) => (file.fields?.[name] === undefined || file.fields[name] === null ? '' : String(file.fields[name]));

/** The forecast, the pipeline's shape, the deals that need attention, and every document the desk wrote. */
export function Reports() {
  const deals = useRows('deals');
  const forecasts = useRows('forecasts');
  const { profile, currency } = useProfile();
  const { open } = useSheets();
  const quarter = quarterOf(today());

  const all = deals.data ?? [];
  const openDeals = all.filter(isOpenDeal);
  const sum = (rows: RecordRow[]) => rows.reduce((total, row) => total + (num(row, 'amount') ?? 0), 0);
  const inQuarter = (row: RecordRow) => {
    const close = text(row, 'close_date');
    return close >= quarter.start && close <= quarter.end;
  };
  // The same totals as the check-pipeline action and the forecast skill.
  const commit = sum(openDeals.filter((row) => text(row, 'forecast') === 'commit'));
  const best = commit + sum(openDeals.filter((row) => text(row, 'forecast') === 'best case'));
  const pipelineQ = sum(openDeals.filter((row) => text(row, 'forecast') !== 'omitted'));
  const won = sum(all.filter((row) => text(row, 'stage') === 'won' && inQuarter(row)));
  const target = profile?.target ?? 0;
  const ready = deals.data !== undefined;

  const trend = useMemo(
    () =>
      [...(forecasts.data ?? [])]
        .sort((a, b) => text(a, 'week').localeCompare(text(b, 'week')))
        .slice(-12)
        .map((row) => ({ week: text(row, 'week'), commit: num(row, 'commit') ?? 0, best: num(row, 'best_case') ?? 0, won: num(row, 'won') ?? 0 })),
    [forecasts.data],
  );
  // A forecast of nothing but zeros draws a $0 to $1 axis; say what it means instead.
  const allZero = trend.length > 0 && trend.every((point) => point.commit === 0 && point.best === 0 && point.won === 0);
  const byStage = OPEN_STAGES.map((stage) => ({ stage: stage.label, amount: sum(openDeals.filter((row) => text(row, 'stage') === stage.value)) }));
  const attention = openDeals.filter((row) => ['watch', 'at risk'].includes(text(row, 'health')) || text(row, 'risk'));

  return (
    <Page
      title="Reports"
      description={`This quarter runs to ${formatDay(quarter.end)}. The numbers update as deals move; the weekly forecast writes the story behind them.`}
      actions={
        <WorkflowButton workflow="weekly-forecast" variant="primary">
          Write weekly forecast
        </WorkflowButton>
      }
    >
      {deals.error && <Notice tone="failed">{deals.error}</Notice>}
      <Metrics>
        <Metric label="Won this quarter" value={ready ? moneyFit(won, currency) : '–'} hint={target ? `${Math.round((won / target) * 100)}% of ${moneyShort(target, currency)}` : 'No target set'} />
        <Metric label="Commit" value={ready ? moneyFit(commit, currency) : '–'} hint="Open deals you marked commit" />
        <Metric label="Best case" value={ready ? moneyFit(best, currency) : '–'} hint="Commit plus best case" />
        <Metric label="Open pipeline" value={ready ? moneyFit(pipelineQ, currency) : '–'} hint={pipelineQ === 0 ? 'No open deals yet' : target && target > won ? `${(pipelineQ / (target - won)).toFixed(1)}× what's left to target` : 'Every open deal not omitted'} />
      </Metrics>

      <Grid columns={2} gap={8}>
        <Section title="Forecast by week" description="From each week's pipeline check.">
          <LineChart
            data={forecasts.data ? (allZero ? [] : trend) : undefined}
            x="week"
            series={[
              { key: 'best', label: 'Best case' },
              { key: 'commit', label: 'Commit' },
              { key: 'won', label: 'Won', tone: 'running' },
            ]}
            format={(value) => moneyShort(value, currency)}
            formatX={(value) => formatDay(String(value))}
            label="Commit, best case and won by week"
            empty={allZero ? 'Nothing in commit, best case or won yet. Mark a deal commit or best case in its sheet.' : 'The first forecast appears after Check pipeline runs.'}
            height={220}
          />
        </Section>
        <Section title="Open pipeline by stage">
          <BarChart data={ready ? (pipelineQ > 0 ? byStage : []) : undefined} x="stage" y="amount" format={(value) => moneyShort(value, currency)} label="Open pipeline value by stage" empty="No open deals." height={220} />
        </Section>
      </Grid>

      <Section
        title="Needs attention"
        count={attention.length}
        description="Stalled, slipping or missing a next step."
        actions={<ActionButton name="check-pipeline" size="sm">Check pipeline</ActionButton>}
      >
        <Table<RecordRow>
          rows={ready ? attention : undefined}
          loading={deals.loading}
          rowKey={(row) => row.id}
          caption="Deals that need attention"
          initialSort={{ key: 'amount', direction: 'desc' }}
          onRowClick={(row) => open({ kind: 'deal', id: row.id })}
          limit={10}
          empty={openDeals.length === 0 ? 'No open deals yet. Add one on Pipeline.' : 'Every open deal is moving. Check pipeline flags the ones that stall.'}
          columns={[
            { key: 'name', title: 'Deal', value: (row) => text(row, 'name'), render: (row) => <span className="font-medium"><Wrap>{text(row, 'name')}</Wrap></span> },
            { key: 'stage', title: 'Stage', width: '120px', value: (row) => stageLabel(text(row, 'stage')), render: (row) => stageLabel(text(row, 'stage')) },
            { key: 'amount', title: 'Amount', numeric: true, width: '120px', value: (row) => num(row, 'amount') ?? 0, render: (row) => money(num(row, 'amount'), currency) },
            { key: 'health', title: 'Health', width: '110px', value: (row) => text(row, 'health'), render: (row) => <Health row={row} /> },
            { key: 'risk', title: 'Why', value: (row) => text(row, 'risk'), render: (row) => <Wrap muted>{text(row, 'risk')}</Wrap> },
            {
              key: 'actions',
              title: '',
              sortable: false,
              width: '104px',
              render: (row) => (
                <RowButtons width={96}>
                  <WorkflowButton workflow="review-deal" inputs={{ deal: row.id }} size="sm" variant="ghost">
                    Review
                  </WorkflowButton>
                </RowButtons>
              ),
            },
          ]}
        />
      </Section>

      <Documents />
    </Page>
  );
}

function Documents() {
  const files = useFiles('reports/**/*.md', { fields: true });
  const [kind, setKind] = useState('all');
  const [openDoc, setOpenDoc] = useState(false);
  const [shown, setShown] = useState<DashboardFile | null>(null);
  const rows = (files.data ?? []).filter((file) => kind === 'all' || field(file, 'kind') === kind);
  const name = (file: DashboardFile) => field(file, 'title') || (file.path.split('/').pop() ?? file.path).replace(/\.md$/, '');

  return (
    <Section title="Documents" description="Forecasts, deal reviews, account briefs and call preps, newest first." actions={<WorkflowButton workflow="win-loss" size="sm">Win/loss review</WorkflowButton>}>
      <div className="flex flex-col gap-3">
        <div className="flex">
          <Segmented aria-label="Kind" value={kind} onValueChange={setKind} options={KINDS} />
        </div>
        {files.error && <Notice tone="failed">{files.error}</Notice>}
        <Table<DashboardFile>
          rows={files.data ? rows : undefined}
          loading={files.loading}
          rowKey={(file) => file.path}
          caption="Documents"
          initialSort={{ key: 'date', direction: 'desc' }}
          selectedKey={openDoc ? (shown?.path ?? null) : null}
          onRowClick={(file) => {
            setShown(file);
            setOpenDoc(true);
          }}
          limit={25}
          empty="No documents yet. Research account, Prep a call, Review deal and the weekly forecast write them."
          columns={[
            { key: 'title', title: 'Document', value: name, render: (file) => <span className="font-medium">{name(file)}</span> },
            { key: 'kind', title: 'Kind', width: '130px', value: (file) => field(file, 'kind'), render: (file) => <span className="text-fg-secondary">{field(file, 'kind') || '–'}</span> },
            { key: 'about', title: 'About', value: (file) => field(file, 'account') || field(file, 'deal') || field(file, 'person'), render: (file) => field(file, 'account') || field(file, 'deal') || field(file, 'person') },
            { key: 'date', title: 'Date', width: '120px', value: (file) => field(file, 'date') || new Date(file.modifiedAt).toISOString(), render: (file) => formatDay(field(file, 'date') || new Date(file.modifiedAt).toISOString().slice(0, 10)) },
          ]}
        />
      </div>
      <Sheet open={openDoc && shown !== null} onOpenChange={setOpenDoc} title={shown ? name(shown) : ''} size="lg">
        {shown && <DocumentView path={shown.path} />}
      </Sheet>
    </Section>
  );
}
