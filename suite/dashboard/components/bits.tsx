import { Input, Select, SelectContent, SelectItem, SelectTrigger, SelectValue, StatusDot, Textarea, type RecordRow, type StatusTone } from '@halfdesk/dashboard';
import { useEffect, useState, type ReactNode } from 'react';
import { initials, text } from '../lib/data';

/** A quiet key-value list, like the kit's document fields. */
export function Facts({ items }: { items: Array<[string, ReactNode]> }) {
  const shown = items.filter(([, value]) => value !== null && value !== undefined && value !== '');
  if (shown.length === 0) return null;
  return (
    <dl className="grid gap-x-4 gap-y-2" style={{ gridTemplateColumns: 'minmax(96px, max-content) minmax(0, 1fr)' }}>
      {shown.map(([key, value]) => (
        <div key={key} className="contents">
          <dt className="text-label text-fg-tertiary">{key}</dt>
          <dd className="text-body text-fg min-w-0 line-clamp-3">{value}</dd>
        </div>
      ))}
    </dl>
  );
}

/** A person's or company's initials on a small square (only status dots are round). */
export function Avatar({ name, size = 28 }: { name: string; size?: number }) {
  return (
    <span
      aria-hidden
      className="inline-flex shrink-0 items-center justify-center rounded-sm bg-bg-muted text-fg-secondary font-medium"
      style={{ width: size, height: size, fontSize: Math.round(size * 0.4) }}
    >
      {initials(name)}
    </span>
  );
}

/** A state in words, with a dot only when the state needs a colour. */
export function StatusText({ label, tone }: { label: string; tone?: StatusTone | null }) {
  return (
    <span className="inline-flex items-center gap-2 whitespace-nowrap text-fg-secondary">
      {tone && <StatusDot tone={tone} />}
      {label}
    </span>
  );
}

const sentence = (value: string) => (value ? value.charAt(0).toUpperCase() + value.slice(1) : '–');

const PERSON_TONES: Record<string, StatusTone> = { replied: 'waiting', meeting: 'running', customer: 'running' };
export const PersonStatus = ({ row }: { row: RecordRow }) => <StatusText label={sentence(text(row, 'status') || 'new')} tone={PERSON_TONES[text(row, 'status')]} />;

const HEALTH_TONES: Record<string, StatusTone> = { 'at risk': 'failed', watch: 'waiting' };
export const Health = ({ row }: { row: RecordRow }) => <StatusText label={sentence(text(row, 'health') || 'on track')} tone={HEALTH_TONES[text(row, 'health')]} />;

const EMAIL_TONES: Record<string, StatusTone> = { failed: 'failed', sent: 'running', replied: 'running', scheduled: 'idle' };
export const EmailStatus = ({ row }: { row: RecordRow }) => <StatusText label={sentence(text(row, 'status') || 'draft')} tone={EMAIL_TONES[text(row, 'status')]} />;

const ADDRESS_LABELS: Record<string, string> = { unknown: 'Not checked', guessed: 'Guessed', valid: 'Verified', risky: 'Risky', invalid: 'Bounces', personal: 'Personal' };
export function AddressStatus({ row }: { row: RecordRow }) {
  const status = text(row, 'email_status') || 'unknown';
  return <StatusText label={ADDRESS_LABELS[status] ?? sentence(status)} tone={status === 'invalid' ? 'failed' : null} />;
}

/** Two lines in a table cell: the name in body, a caption under it. */
export function TwoLine({ title, caption, lead, max = 260 }: { title: ReactNode; caption?: ReactNode; lead?: ReactNode; max?: number }) {
  const tip = (node: ReactNode) => (typeof node === 'string' ? node : undefined);
  return (
    <span className="flex min-w-0 items-center gap-3" style={{ maxWidth: max }}>
      {lead}
      <span className="flex min-w-0 flex-col">
        <span dir="auto" className="truncate text-fg font-medium" title={tip(title)}>{title}</span>
        {caption ? <span dir="auto" className="truncate text-caption text-fg-tertiary" title={tip(caption)}>{caption}</span> : null}
      </span>
    </span>
  );
}

/** A text field that saves when it loses focus or on Enter, and shows the saved value otherwise. */
export function InlineText({
  value,
  onSave,
  placeholder,
  type = 'text',
  multiline = false,
  label,
}: {
  value: string;
  onSave: (value: string) => Promise<unknown> | void;
  placeholder?: string;
  type?: 'text' | 'number' | 'date' | 'email';
  multiline?: boolean;
  label: string;
}) {
  const [draft, setDraft] = useState(value);
  useEffect(() => setDraft(value), [value]);
  const commit = () => {
    if (draft.trim() !== value.trim()) void onSave(draft.trim());
  };
  if (multiline) {
    return <Textarea aria-label={label} value={draft} placeholder={placeholder} rows={3} onChange={(event) => setDraft(event.target.value)} onBlur={commit} />;
  }
  return (
    <Input
      aria-label={label}
      type={type}
      value={draft}
      placeholder={placeholder}
      onChange={(event) => setDraft(event.target.value)}
      onBlur={commit}
      onKeyDown={(event) => {
        if (event.key === 'Enter') (event.target as HTMLInputElement).blur();
      }}
    />
  );
}

/** A choice field that saves as soon as it changes. */
export function InlineSelect({ value, options, onSave, label }: { value: string; options: Array<{ value: string; label: string }>; onSave: (value: string) => void; label: string }) {
  return (
    <Select value={value} onValueChange={onSave}>
      <SelectTrigger aria-label={label}>
        <SelectValue />
      </SelectTrigger>
      <SelectContent>
        {options.map((option) => (
          <SelectItem key={option.value} value={option.value}>
            {option.label}
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  );
}

/** A labelled field for forms and sheets. */
export function Labelled({ label, children, hint }: { label: string; children: ReactNode; hint?: ReactNode }) {
  return (
    <label className="flex min-w-0 flex-col gap-1">
      <span className="text-label text-fg-secondary">{label}</span>
      {children}
      {hint ? <span className="text-caption text-fg-tertiary">{hint}</span> : null}
    </label>
  );
}

export const options = (values: readonly string[]) => values.map((value) => ({ value, label: sentence(value) }));
export { sentence };

/**
 * A table cell's buttons, kept wide enough for their labels (a truncating label otherwise shrinks to its icon). A click
 * or a key on them stays theirs: it never also opens the row.
 */
export function RowButtons({ width, children }: { width: number; children: ReactNode }) {
  return (
    <div className="flex justify-end" style={{ minWidth: width }} onClick={(event) => event.stopPropagation()} onKeyDown={(event) => event.stopPropagation()}>
      {children}
    </div>
  );
}

/** Plain text in a table cell that may break anywhere, so one long word never widens its column. */
export function Wrap({ children, muted = false }: { children: ReactNode; muted?: boolean }) {
  return (
    <span dir="auto" className={muted ? 'text-fg-secondary' : undefined} style={{ overflowWrap: 'anywhere' }}>
      {children}
    </span>
  );
}

/** A status (or any short value) with a quiet caption under it: how a folded column still shows on a narrow frame. */
export function WithCaption({ children, caption }: { children: ReactNode; caption: ReactNode }) {
  return (
    <span className="flex min-w-0 flex-col">
      {children}
      <span className="truncate text-caption text-fg-tertiary">{caption}</span>
    </span>
  );
}
