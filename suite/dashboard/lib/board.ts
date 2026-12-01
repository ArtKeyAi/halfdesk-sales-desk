/**
 * The board's columns and the move of one deal between them.
 *
 * Adapted from Atomic CRM (marmelab/atomic-crm, MIT, Copyright (c) 2024-present Francois Zaninotto, Marmelab),
 * `src/components/atomic-crm/deals/stages.ts` (`getDealsByStage`) and `DealListContent.tsx` (`updateDealStageLocal`),
 * at commit 0ca1989. Changed by Sales Desk: works on record rows; a deal with an unknown stage goes to the first
 * column; columns sort by close date then amount instead of a stored index, so a move writes one row, not the column.
 */
import type { RecordRow } from '@dashagent/dashboard';
import { num, text, type Stage } from './data';

export type DealsByStage = Record<string, RecordRow[]>;

/** Orders a column: the soonest close date first, then the biggest amount. Deals without a date go last. */
function compareDeals(a: RecordRow, b: RecordRow): number {
  const da = text(a, 'close_date') || '9999';
  const db = text(b, 'close_date') || '9999';
  if (da !== db) return da < db ? -1 : 1;
  return (num(b, 'amount') ?? 0) - (num(a, 'amount') ?? 0);
}

export function getDealsByStage(deals: readonly RecordRow[], stages: readonly Stage[]): DealsByStage {
  const first = stages[0]?.value ?? 'lead';
  const byStage: DealsByStage = Object.fromEntries(stages.map((stage) => [stage.value, [] as RecordRow[]]));
  for (const deal of deals) {
    const stage = text(deal, 'stage');
    (byStage[stage] ?? byStage[first])?.push(deal);
  }
  for (const stage of stages) byStage[stage.value]?.sort(compareDeals);
  return byStage;
}

/** The board with one deal moved to another stage at once, before the write comes back. */
export function moveDealLocal(byStage: DealsByStage, deal: RecordRow, to: string): DealsByStage {
  const from = text(deal, 'stage');
  if (from === to || !byStage[to]) return byStage;
  const moved: RecordRow = { ...deal, fields: { ...deal.fields, stage: to } };
  return {
    ...byStage,
    ...(byStage[from] ? { [from]: byStage[from].filter((row) => row.id !== deal.id) } : {}),
    [to]: [...byStage[to], moved].sort(compareDeals),
  };
}
