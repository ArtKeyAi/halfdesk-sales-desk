import {
  Button,
  EmptyState,
  LayersIcon,
  Notice,
  Page,
  SearchInput,
  Segmented,
  Skeleton,
  StatusDot,
  Switch,
  Table,
  Toolbar,
  type RecordRow,
} from '@halfdesk/dashboard';
import { useMemo, useState, type DragEvent, type KeyboardEvent } from 'react';
import { AddDealDialog } from '../components/AddDeal';
import { Health, TwoLine, Wrap } from '../components/bits';
import { useSheets } from '../components/Sheets';
import { getDealsByStage, moveDealLocal, type DealsByStage } from '../lib/board';
import { daysBetween, formatDay, isOpenDeal, money, moneyFit, moneyShort, num, OPEN_STAGES, STAGES, stageLabel, text, today, useProfile, useRows } from '../lib/data';
import { useWideBox } from '../lib/layout';
import { setDealStage } from '../lib/mutations';
import { CloseDealDialog } from '../components/CloseDeal';

type View = 'board' | 'table';

/** The pipeline: every deal by stage, on a board you drag, or as a table. */
export function Pipeline() {
  const deals = useRows('deals');
  const companies = useRows('companies');
  const { currency } = useProfile();
  const [view, setView] = useState<View>('board');
  const [query, setQuery] = useState('');
  const [showClosed, setShowClosed] = useState(false);
  const [adding, setAdding] = useState(false);

  const companyName = useMemo(() => {
    const names = new Map<string, string>();
    for (const row of companies.data ?? []) names.set(row.id, text(row, 'name') || row.id);
    return (domain: string) => names.get(domain) ?? domain;
  }, [companies.data]);

  const rows = useMemo(() => {
    const q = query.trim().toLowerCase();
    return (deals.data ?? []).filter((row) => !q || [text(row, 'name'), companyName(text(row, 'company')), text(row, 'next_step')].some((value) => value.toLowerCase().includes(q)));
  }, [deals.data, query, companyName]);

  const open = rows.filter(isOpenDeal);
  const total = open.reduce((sum, row) => sum + (num(row, 'amount') ?? 0), 0);
  const stages = showClosed ? STAGES : OPEN_STAGES;

  return (
    <Page
      title="Pipeline"
      description={deals.data ? `${open.length.toLocaleString()} open ${open.length === 1 ? 'deal' : 'deals'} worth ${moneyFit(total, currency)}.` : 'Every deal, by stage.'}
      actions={
        <Button variant="primary" onClick={() => setAdding(true)}>
          Add deal
        </Button>
      }
    >
      <Toolbar
        end={
          <div className="flex items-center gap-4">
            <label className="flex items-center gap-2 text-body text-fg-secondary">
              <Switch checked={showClosed} onCheckedChange={setShowClosed} aria-label="Show won and lost" />
              Won and lost
            </label>
            <Segmented<View> aria-label="View" value={view} onValueChange={setView} options={[{ value: 'board', label: 'Board' }, { value: 'table', label: 'Table' }]} />
          </div>
        }
      >
        <SearchInput value={query} onChange={setQuery} placeholder="Search deals" />
      </Toolbar>

      {deals.error && <Notice tone="failed">{deals.error}</Notice>}
      {deals.loading ? (
        <BoardSkeleton />
      ) : (deals.data ?? []).length === 0 ? (
        <EmptyState icon={LayersIcon} title="No deals yet" action={<Button onClick={() => setAdding(true)}>Add deal</Button>}>
          A deal is an opportunity with a company: its amount, its stage and the next step. Add one, or move a lead here once it's real.
        </EmptyState>
      ) : view === 'board' ? (
        <Board rows={rows} stages={stages} currency={currency} companyName={companyName} />
      ) : (
        <DealTable rows={showClosed ? rows : open} currency={currency} companyName={companyName} />
      )}
      <AddDealDialog open={adding} onOpenChange={setAdding} />
    </Page>
  );
}

function BoardSkeleton() {
  return (
    <div className="flex gap-3 overflow-hidden">
      {OPEN_STAGES.map((stage) => (
        <div key={stage.value} className="flex flex-col gap-2 rounded-md border border-border bg-bg-subtle p-2" style={{ flex: '1 0 0', minWidth: 168 }}>
          <Skeleton className="h-5 w-24" />
          <Skeleton className="h-20 w-full" />
          <Skeleton className="h-20 w-full" />
        </div>
      ))}
    </div>
  );
}

/** The board. A drag moves a deal at once on screen, then the write follows; Alt+arrows move the focused deal. */
function Board({ rows, stages, currency, companyName }: { rows: RecordRow[]; stages: typeof STAGES; currency: string; companyName: (domain: string) => string }) {
  const [pending, setPending] = useState<Record<string, string>>({});
  const [dragging, setDragging] = useState<string | null>(null);
  const [over, setOver] = useState<string | null>(null);
  const [closing, setClosing] = useState<{ deal: RecordRow; stage: 'won' | 'lost' } | null>(null);
  const [error, setError] = useState<string | null>(null);

  // What the board shows: the rows as stored, with moves still being written applied on top.
  const byStage: DealsByStage = useMemo(() => {
    let board = getDealsByStage(rows, STAGES);
    for (const [id, stage] of Object.entries(pending)) {
      const deal = rows.find((row) => row.id === id);
      if (deal && text(deal, 'stage') !== stage) board = moveDealLocal(board, deal, stage);
    }
    return board;
  }, [rows, pending]);

  const move = async (deal: RecordRow, stage: string) => {
    if ((pending[deal.id] ?? text(deal, 'stage')) === stage) return;
    if (stage === 'won' || stage === 'lost') {
      setClosing({ deal, stage });
      return;
    }
    setPending((current) => ({ ...current, [deal.id]: stage }));
    setError(null);
    try {
      await setDealStage(deal, stage);
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : String(reason));
    } finally {
      setPending((current) => {
        const next = { ...current };
        delete next[deal.id];
        return next;
      });
    }
  };

  const onKey = (event: KeyboardEvent, deal: RecordRow) => {
    if (!event.altKey || (event.key !== 'ArrowRight' && event.key !== 'ArrowLeft')) return;
    event.preventDefault();
    const current = stages.findIndex((stage) => stage.value === (pending[deal.id] ?? text(deal, 'stage')));
    const next = stages[current + (event.key === 'ArrowRight' ? 1 : -1)];
    if (next) void move(deal, next.value);
  };

  return (
    <div className="flex flex-col gap-2">
      {error && <Notice tone="failed">{error}</Notice>}
      <div className="flex gap-3 overflow-x-auto pb-2" role="list" aria-label="Deals by stage">
        {stages.map((stage) => {
          const column = byStage[stage.value] ?? [];
          const sum = column.reduce((total, row) => total + (num(row, 'amount') ?? 0), 0);
          const target = over === stage.value && dragging !== null;
          return (
            <section
              key={stage.value}
              role="listitem"
              aria-label={`${stage.label}: ${column.length} ${column.length === 1 ? 'deal' : 'deals'}`}
              className={`flex flex-col rounded-md border transition-colors duration-120 ${target ? 'border-border-strong bg-bg-muted' : 'border-border bg-bg-subtle'}`}
              style={{ flex: '1 0 0', minWidth: 168, maxWidth: 320, minHeight: 280 }}
              onDragOver={(event: DragEvent) => {
                if (!dragging) return;
                event.preventDefault();
                event.dataTransfer.dropEffect = 'move';
                if (over !== stage.value) setOver(stage.value);
              }}
              onDragLeave={(event: DragEvent) => {
                if (!(event.currentTarget as HTMLElement).contains(event.relatedTarget as Node | null)) setOver(null);
              }}
              onDrop={(event: DragEvent) => {
                event.preventDefault();
                const id = event.dataTransfer.getData('text/plain') || dragging;
                const deal = rows.find((row) => row.id === id);
                setOver(null);
                setDragging(null);
                if (deal) void move(deal, stage.value);
              }}
            >
              <header className="flex items-baseline justify-between gap-2 px-3 pt-3 pb-2">
                <span className="flex items-baseline gap-2">
                  <span className="text-label text-fg">{stage.label}</span>
                  <span className="text-caption text-fg-tertiary tabular-nums">{column.length}</span>
                </span>
                <span className="text-caption text-fg-secondary tabular-nums" title={money(sum, currency)}>
                  {sum > 0 ? moneyShort(sum, currency) : ''}
                </span>
              </header>
              <ol className="flex flex-1 flex-col gap-2 overflow-y-auto px-2 pb-2" style={{ maxHeight: 'calc(100vh - 260px)', minHeight: 64 }}>
                {column.map((deal) => (
                  <li key={deal.id}>
                    <DealCard
                      deal={deal}
                      currency={currency}
                      company={companyName(text(deal, 'company'))}
                      moving={pending[deal.id] !== undefined}
                      dragging={dragging === deal.id}
                      onDragStart={() => setDragging(deal.id)}
                      onDragEnd={() => {
                        setDragging(null);
                        setOver(null);
                      }}
                      onKeyDown={(event) => onKey(event, deal)}
                    />
                  </li>
                ))}
                {column.length === 0 && <li className="px-1 py-6 text-center text-caption text-fg-tertiary">{target ? 'Drop here' : 'No deals'}</li>}
              </ol>
            </section>
          );
        })}
      </div>
      <p className="text-caption text-fg-tertiary">Drag a deal to move it, or focus one and press Alt and an arrow key.</p>
      <CloseDealDialog
        deal={closing?.deal ?? null}
        mode={closing?.stage ?? null}
        onDone={() => setClosing(null)}
      />
    </div>
  );
}

function DealCard({
  deal,
  currency,
  company,
  moving,
  dragging,
  onDragStart,
  onDragEnd,
  onKeyDown,
}: {
  deal: RecordRow;
  currency: string;
  company: string;
  moving: boolean;
  dragging: boolean;
  onDragStart: () => void;
  onDragEnd: () => void;
  onKeyDown: (event: KeyboardEvent) => void;
}) {
  const { open, shown } = useSheets();
  const close = text(deal, 'close_date');
  const late = isOpenDeal(deal) && close !== '' && daysBetween(today(), close) < 0;
  const stalled = isOpenDeal(deal) && text(deal, 'health') !== 'on track' && text(deal, 'health') !== '';
  const selected = shown?.kind === 'deal' && shown.id === deal.id;
  return (
    <button
      type="button"
      draggable
      onDragStart={(event) => {
        event.dataTransfer.setData('text/plain', deal.id);
        event.dataTransfer.effectAllowed = 'move';
        onDragStart();
      }}
      onDragEnd={onDragEnd}
      onKeyDown={onKeyDown}
      onClick={() => open({ kind: 'deal', id: deal.id })}
      aria-label={`${text(deal, 'name')}, ${company}, ${money(num(deal, 'amount'), currency)}`}
      className={`flex w-full flex-col gap-2 rounded-md border p-3 text-left cursor-pointer transition-opacity duration-120 starting:opacity-0 ${selected ? 'border-border-strong bg-bg-emphasis' : 'border-border bg-bg hover:bg-bg-muted'} ${dragging || moving ? 'opacity-50' : 'opacity-100'}`}
    >
      <span className="flex items-start justify-between gap-2">
        <span dir="auto" className="min-w-0 text-body font-medium text-fg line-clamp-2" title={text(deal, 'name')}>
          {text(deal, 'name')}
        </span>
        <span className="shrink-0 text-body tabular-nums text-fg">{num(deal, 'amount') === null ? '–' : moneyShort(num(deal, 'amount') ?? 0, currency)}</span>
      </span>
      <span dir="auto" className="truncate text-caption text-fg-secondary" title={company}>
        {company || 'No company'}
      </span>
      {text(deal, 'next_step') && (
        <span dir="auto" className="text-caption text-fg-tertiary line-clamp-2" title={text(deal, 'next_step')}>
          {text(deal, 'next_step')}
        </span>
      )}
      <span className="flex items-center justify-between gap-2 text-caption text-fg-tertiary">
        <span className="inline-flex items-center gap-1.5 tabular-nums">
          {late && <StatusDot tone="failed" />}
          {close ? `Closes ${formatDay(close)}` : 'No close date'}
        </span>
        {stalled && <Health row={deal} />}
      </span>
    </button>
  );
}

function DealTable({ rows, currency, companyName }: { rows: RecordRow[]; currency: string; companyName: (domain: string) => string }) {
  const { open, shown } = useSheets();
  const [box, wide] = useWideBox();
  return (
    <div ref={box} className="min-w-0">
    <Table<RecordRow>
      rows={rows}
      rowKey={(row) => row.id}
      minWidth={720}
      caption="Deals"
      initialSort={{ key: 'close', direction: 'asc' }}
      selectedKey={shown?.kind === 'deal' ? shown.id : null}
      onRowClick={(row) => open({ kind: 'deal', id: row.id })}
      limit={50}
      empty="No deals match."
      columns={[
        { key: 'name', title: 'Deal', value: (row) => text(row, 'name'), render: (row) => <TwoLine max={wide ? 280 : 240} title={text(row, 'name')} caption={wide ? undefined : companyName(text(row, 'company')) || 'No company'} /> },
        ...(wide ? [{ key: 'company', title: 'Company', value: (row: RecordRow) => companyName(text(row, 'company')), render: (row: RecordRow) => <Wrap>{companyName(text(row, 'company')) || '–'}</Wrap> }] : []),
        { key: 'stage', title: 'Stage', width: '112px', value: (row) => STAGES.findIndex((s) => s.value === text(row, 'stage')), render: (row) => stageLabel(text(row, 'stage')) },
        { key: 'amount', title: 'Amount', numeric: true, width: '120px', value: (row) => num(row, 'amount') ?? -1, render: (row) => money(num(row, 'amount'), currency) },
        { key: 'close', title: 'Close date', width: '120px', value: (row) => text(row, 'close_date') || '9999', render: (row) => formatDay(text(row, 'close_date')) },
        { key: 'health', title: 'Health', width: '112px', value: (row) => text(row, 'health'), render: (row) => (isOpenDeal(row) ? <Health row={row} /> : '–') },
        { key: 'next', title: 'Next step', value: (row) => text(row, 'next_step'), render: (row) => (text(row, 'next_step') ? <Wrap>{text(row, 'next_step')}</Wrap> : <span className="text-fg-tertiary">–</span>) },
      ]}
    />
    </div>
  );
}
