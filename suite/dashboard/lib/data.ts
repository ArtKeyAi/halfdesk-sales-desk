import { formatMoney, useCollection, useFiles, useJsonFile, useParameters, type RecordRow } from '@halfdesk/dashboard';

/** The most rows one read takes (the SDK's cap). Lists past it say so. */
export const LIMIT = 1000;

/** Every row of a collection, newest change first, live. One shared read per collection. */
export const useRows = (name: string) => useCollection(name, { limit: LIMIT });

/** A field as text ('' when unset). */
export function text(row: RecordRow | undefined | null, field: string): string {
  const value = row?.fields[field];
  return value === null || value === undefined ? '' : String(value);
}

/** A number field, or null when unset. */
export function num(row: RecordRow | undefined | null, field: string): number | null {
  const value = row?.fields[field];
  return typeof value === 'number' && Number.isFinite(value) ? value : null;
}

export const isSample = (row: RecordRow) => row.fields.sample === true;

/** True when a person's email can't take a sequence: marked as bouncing, or not an address at all. */
export function badAddress(row: RecordRow | undefined | null): boolean {
  const email = text(row, 'email').trim();
  if (!email) return false;
  return text(row, 'email_status') === 'invalid' || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);
}

/* Dates: stored as YYYY-MM-DD or YYYY-MM-DDTHH:mm, in the user's local time. */

const pad = (n: number) => String(n).padStart(2, '0');
export const localDate = (d: Date) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
export const localDateTime = (d: Date) => `${localDate(d)}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
export const today = () => localDate(new Date());

export function parseDate(value: string): Date | null {
  const match = /^(\d{4})-(\d{2})-(\d{2})(?:[T ](\d{2}):(\d{2}))?/.exec(value);
  if (!match) return null;
  const [, y, m, d, h, min] = match;
  return new Date(Number(y), Number(m) - 1, Number(d), Number(h ?? 0), Number(min ?? 0));
}

export function addDays(date: string, days: number): string {
  const d = parseDate(date) ?? new Date();
  d.setDate(d.getDate() + days);
  return localDate(d);
}

/** Whole days from a to b (b later is positive), by calendar date. */
export function daysBetween(a: string, b: string): number {
  const from = parseDate(a.slice(0, 10));
  const to = parseDate(b.slice(0, 10));
  if (!from || !to) return 0;
  return Math.round((to.getTime() - from.getTime()) / 86_400_000);
}

export const timeOf = (value: string) => (/T(\d{2}:\d{2})/.exec(value)?.[1] ?? null);

export function formatTime(value: string): string {
  const time = timeOf(value);
  if (!time) return '';
  const d = parseDate(value);
  return d ? new Intl.DateTimeFormat(undefined, { hour: 'numeric', minute: '2-digit' }).format(d) : time;
}

/**
 * A date the way a seller reads it: "Today", "Tomorrow", "Yesterday", a weekday within a week, else "3 Dec".
 * Adapted from Atomic CRM's `getRelativeTimeString` (MIT, marmelab/atomic-crm, see THIRD_PARTY.md).
 */
export function formatDay(value: string): string {
  if (!value) return '–';
  const date = parseDate(value);
  if (!date) return '–';
  const diff = daysBetween(today(), value);
  if (Math.abs(diff) <= 1) {
    const rtf = new Intl.RelativeTimeFormat(undefined, { numeric: 'auto' });
    const word = rtf.format(diff, 'day');
    return word.charAt(0).toUpperCase() + word.slice(1);
  }
  if (diff > 1 && diff < 7) return new Intl.DateTimeFormat(undefined, { weekday: 'long' }).format(date);
  const sameYear = date.getFullYear() === new Date().getFullYear();
  return new Intl.DateTimeFormat(undefined, sameYear ? { day: 'numeric', month: 'short' } : { day: 'numeric', month: 'short', year: 'numeric' }).format(date);
}

/** "3 days ago", "in 2 weeks": for last touch and due dates. */
export function formatRelative(value: string): string {
  if (!value || !parseDate(value)) return '–';
  const diff = daysBetween(today(), value);
  const rtf = new Intl.RelativeTimeFormat(undefined, { numeric: 'auto' });
  if (Math.abs(diff) < 14) return rtf.format(diff, 'day');
  if (Math.abs(diff) < 60) return rtf.format(Math.round(diff / 7), 'week');
  return rtf.format(Math.round(diff / 30), 'month');
}

export function quarterOf(date: string): { start: string; end: string } {
  const d = parseDate(date) ?? new Date();
  const q = Math.floor(d.getMonth() / 3);
  const start = new Date(d.getFullYear(), q * 3, 1);
  const end = new Date(d.getFullYear(), q * 3 + 3, 0);
  return { start: localDate(start), end: localDate(end) };
}

export function mondayOf(date: string): string {
  const d = parseDate(date) ?? new Date();
  const day = (d.getDay() + 6) % 7;
  d.setDate(d.getDate() - day);
  return localDate(d);
}

/* Ids and names. */

export function slug(value: string): string {
  return value
    .toLowerCase()
    .normalize('NFKD')
    .replace(/[̀-ͯ]/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 60);
}

export function domainOf(value: string): string {
  return value
    .trim()
    .toLowerCase()
    .replace(/^[a-z]+:\/\//, '')
    .replace(/^www\./, '')
    .replace(/[/?#].*$/, '');
}

export function initials(name: string): string {
  const words = name.trim().split(/\s+/).filter((word) => !/^(jr|sr|ii|iii|iv)\.?$/i.test(word));
  const first = [...(words[0] ?? '')][0] ?? '';
  const last = words.length > 1 ? ([...(words[words.length - 1] ?? '')][0] ?? '') : '';
  return (first + last).toUpperCase() || '?';
}

/* Money. */

export function money(amount: number | null | undefined, currency: string): string {
  if (amount === null || amount === undefined) return '–';
  return formatMoney(amount, currency);
}

/** Money that fits a figure: exact up to ten million, compact beyond (the exact amount belongs in a title). */
export function moneyFit(amount: number | null | undefined, currency: string): string {
  if (amount === null || amount === undefined) return '–';
  return Math.abs(amount) >= 10_000_000 ? moneyShort(amount, currency) : formatMoney(amount, currency);
}

/** Compact money for tight places: "$48K", "$1.2M". */
export function moneyShort(amount: number, currency: string): string {
  try {
    return new Intl.NumberFormat(undefined, { style: 'currency', currency, notation: 'compact', maximumFractionDigits: 1 }).format(amount);
  } catch {
    return formatMoney(amount, currency);
  }
}

/* The pipeline's stages. */

export interface Stage {
  value: string;
  label: string;
  /** The default probability of closing from this stage, in percent. */
  probability: number;
  open: boolean;
}

export const STAGES: Stage[] = [
  { value: 'lead', label: 'Lead', probability: 10, open: true },
  { value: 'discovery', label: 'Discovery', probability: 20, open: true },
  { value: 'demo', label: 'Demo', probability: 40, open: true },
  { value: 'proposal', label: 'Proposal', probability: 50, open: true },
  { value: 'negotiation', label: 'Negotiation', probability: 70, open: true },
  { value: 'won', label: 'Won', probability: 100, open: false },
  { value: 'lost', label: 'Lost', probability: 0, open: false },
];
export const OPEN_STAGES = STAGES.filter((stage) => stage.open);
export const stageLabel = (value: string) => STAGES.find((stage) => stage.value === value)?.label ?? (value || 'Lead');
export const isOpenDeal = (row: RecordRow) => !['won', 'lost'].includes(text(row, 'stage'));

/** A deal's probability: its own, else its stage's default. */
export function probabilityOf(row: RecordRow): number {
  return num(row, 'probability') ?? STAGES.find((stage) => stage.value === text(row, 'stage'))?.probability ?? 10;
}

/*
 * The desk's own profile (data/profile.json), written by the Playbook page: your name, role, signature and target.
 * The business itself is in Halfdesk's "About you", which agents read; the currency and the postal address are
 * parameters now, and an older profile's values count until they're set.
 */

export interface Profile {
  company?: string;
  website?: string;
  product?: string;
  name?: string;
  role?: string;
  currency?: string;
  signature?: string;
  address?: string;
  target?: number;
  targetPeriod?: 'month' | 'quarter';
  sample?: boolean;
  dismissedStart?: boolean;
}

export const PROFILE_PATH = 'data/profile.json';

export function useProfile() {
  // Read the file only once it exists, so a first run (no profile yet) logs no failed read.
  const exists = useFiles(PROFILE_PATH);
  const has = (exists.data?.length ?? 0) > 0;
  const file = useJsonFile<Profile>(has ? PROFILE_PATH : null);
  const profile = has && file.data && typeof file.data === 'object' ? file.data : null;
  const values = useParameters().data?.values;
  const setting = (id: string) => (typeof values?.[id] === 'string' ? String(values[id]).trim() : '');
  return {
    profile,
    /** True until the file's first answer. */
    loading: exists.loading || (has && file.loading),
    currency: (setting('currency') || profile?.currency || 'USD').toUpperCase(),
    refresh: file.refresh,
  };
}
