import { upsertRecord, type RecordRow } from '@dashagent/dashboard';
import { localDateTime, slug, STAGES, stageLabel, text, today } from './data';

type Value = string | number | boolean | null;

export const save = (collection: string, id: string | undefined, fields: Record<string, Value>) =>
  upsertRecord({ collection, ...(id ? { id } : {}), fields });

/** A timeline entry. */
export function logActivity(fields: { kind: string; deal?: string; person?: string; company?: string; subject?: string; summary?: string; outcome?: string }) {
  const clean = Object.fromEntries(Object.entries(fields).filter(([, value]) => value !== undefined && value !== '')) as Record<string, Value>;
  return save('activities', undefined, { at: localDateTime(new Date()), ...clean });
}

/** Moves a deal to a stage: its stage date, its forecast category and probability follow, and the timeline says so. */
export async function setDealStage(deal: RecordRow, stage: string, extra: Record<string, Value> = {}) {
  const from = text(deal, 'stage') || 'lead';
  if (from === stage) return;
  const fields: Record<string, Value> = { stage, stage_since: today(), last_activity: today(), ...extra };
  if (stage === 'won') Object.assign(fields, { forecast: 'closed', probability: 100, health: 'on track', risk: null });
  else if (stage === 'lost') Object.assign(fields, { forecast: 'omitted', probability: 0, risk: null });
  else if (from === 'won' || from === 'lost') Object.assign(fields, { forecast: 'pipeline', probability: STAGES.find((s) => s.value === stage)?.probability ?? null });
  await save('deals', deal.id, fields);
  await logActivity({
    kind: 'stage change',
    deal: deal.id,
    company: text(deal, 'company') || undefined,
    person: text(deal, 'contact') || undefined,
    subject: `${stageLabel(from)} to ${stageLabel(stage)}`,
  });
}

export function newDealId(name: string, company: string): string {
  const base = [company.split('.')[0], slug(name)].filter(Boolean).join('-') || 'deal';
  return `${base}-${Math.random().toString(36).slice(2, 6)}`;
}

export function setTaskDone(task: RecordRow, done: boolean) {
  return save('tasks', task.id, { status: done ? 'done' : 'open', done_at: done ? localDateTime(new Date()) : null });
}
