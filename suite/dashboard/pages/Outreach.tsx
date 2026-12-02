import {
  ActionButton,
  Badge,
  Button,
  CopyIcon,
  Dialog,
  DialogContent,
  DialogDescription,
  DialogTitle,
  EmptyState,
  Grid,
  InboxIcon,
  Input,
  LoadingButton,
  MailIcon,
  Notice,
  Page,
  runAction,
  Segmented,
  Skeleton,
  StatusDot,
  Table,
  Textarea,
  WorkflowButton,
  usePages,
  type RecordRow,
} from '@halfdesk/dashboard';
import { useEffect, useMemo, useState } from 'react';
import { EmailStatus, InlineSelect, Labelled, options, RowButtons, Wrap } from '../components/bits';
import { useSheets } from '../components/Sheets';
import { Waiting } from '../components/Waiting';
import { domainOf, formatDay, localDateTime, num, text, today, useRows } from '../lib/data';
import { logActivity, save } from '../lib/mutations';

type Tab = 'review' | 'scheduled' | 'sent' | 'replies';
const REPLY_KINDS = ['positive', 'question', 'objection', 'not now', 'referral', 'out of office', 'unsubscribe', 'unsorted'];

/** Outreach: drafts to review, what's scheduled, what went out, and the replies. Nothing sends without your OK. */
export function Outreach() {
  const emails = useRows('emails');
  const replies = useRows('replies');
  const [tab, setTab] = useState<Tab>('review');
  const all = emails.data ?? [];
  const drafts = all.filter((row) => text(row, 'status') === 'draft');
  const scheduled = all.filter((row) => text(row, 'status') === 'scheduled');
  const due = scheduled.filter((row) => (text(row, 'send_on') || today()) <= today());
  const sent = all.filter((row) => ['sent', 'replied', 'failed'].includes(text(row, 'status')));
  const newReplies = (replies.data ?? []).filter((row) => text(row, 'status') === 'new').length;

  return (
    <Page
      title="Outreach"
      description="Emails you write with the agents, in your voice. Review the drafts, schedule them, and nothing sends until you approve."
      actions={
        due.length > 0 ? (
          <ActionButton name="send-email" variant="primary">
            {`Send ${due.length} due ${due.length === 1 ? 'email' : 'emails'}`}
          </ActionButton>
        ) : (
          <WorkflowButton workflow="write-outreach-batch" variant="primary">
            Write for ready leads
          </WorkflowButton>
        )
      }
    >
      <Waiting kinds={['send']} title="Waiting for your OK" description="Each email is checked again as it goes: do-not-contact, replies, opt-outs, the voice check and your daily cap." />
      <div className="flex">
        <Segmented<Tab>
          aria-label="Show"
          value={tab}
          onValueChange={setTab}
          options={[
            { value: 'review', label: `To review${drafts.length ? ` ${drafts.length}` : ''}` },
            { value: 'scheduled', label: `Scheduled${scheduled.length ? ` ${scheduled.length}` : ''}` },
            { value: 'sent', label: 'Sent' },
            { value: 'replies', label: `Replies${newReplies ? ` ${newReplies}` : ''}` },
          ]}
        />
      </div>
      {emails.error && <Notice tone="failed">{emails.error}</Notice>}
      {tab === 'review' && <Drafts rows={drafts} loading={emails.loading} />}
      {tab === 'scheduled' && <Scheduled rows={scheduled} />}
      {tab === 'sent' && <Sent rows={sent} />}
      {tab === 'replies' && <Replies />}
    </Page>
  );
}

const orderEmails = (a: RecordRow, b: RecordRow) => text(a, 'person').localeCompare(text(b, 'person')) || (num(a, 'step') ?? 0) - (num(b, 'step') ?? 0);

function Drafts({ rows, loading }: { rows: RecordRow[]; loading: boolean }) {
  const people = useRows('people');
  const { go } = usePages();
  const [selected, setSelected] = useState<string | null>(null);
  const sorted = useMemo(() => [...rows].sort(orderEmails), [rows]);
  const current = sorted.find((row) => row.id === selected) ?? sorted[0];
  const name = (row: RecordRow) => text(people.data?.find((p) => p.id === text(row, 'person')), 'name') || text(row, 'to') || 'Unknown';

  if (loading) return <Skeleton className="h-64 w-full" />;
  if (sorted.length === 0) {
    return (
      <EmptyState icon={MailIcon} title="No drafts to review" action={<Button onClick={() => go('leads')}>Go to leads</Button>}>
        Drafts land here when the agents write a sequence. Start one from a lead, or write for every lead marked ready.
      </EmptyState>
    );
  }
  return (
    <Grid columns="aside-main" gap={6}>
      <ul className="flex flex-col divide-y divide-border self-start rounded-md border border-border" aria-label="Drafts">
        {sorted.map((row) => {
          const active = current?.id === row.id;
          const flags = text(row, 'flags');
          return (
            <li key={row.id}>
              <button
                type="button"
                aria-current={active ? 'true' : undefined}
                onClick={() => setSelected(row.id)}
                className={`flex w-full flex-col gap-0.5 px-3 py-2 text-left cursor-pointer transition-colors duration-120 ${active ? 'bg-bg-emphasis' : 'hover:bg-bg-muted'}`}
              >
                <span className="flex items-center justify-between gap-2">
                  <span dir="auto" className="truncate text-body text-fg font-medium">{name(row)}</span>
                  <span className="shrink-0 text-caption text-fg-tertiary tabular-nums">Email {text(row, 'step') || 1}</span>
                </span>
                <span dir="auto" className="truncate text-caption text-fg-secondary">{text(row, 'subject') || '(no subject)'}</span>
                {flags && <span className="truncate text-caption text-fg-tertiary">Voice: {flags}</span>}
              </button>
            </li>
          );
        })}
      </ul>
      {current && <DraftEditor key={current.id} email={current} siblings={sorted.filter((row) => text(row, 'person') === text(current, 'person') && text(row, 'sequence') === text(current, 'sequence'))} />}
    </Grid>
  );
}

function DraftEditor({ email, siblings }: { email: RecordRow; siblings: RecordRow[] }) {
  const { open } = useSheets();
  const [subject, setSubject] = useState(text(email, 'subject'));
  const [body, setBody] = useState(text(email, 'body'));
  const [sendOn, setSendOn] = useState(text(email, 'send_on') || today());
  const [copied, setCopied] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [running, setRunning] = useState<'check-voice' | 'send-email' | null>(null);
  const [result, setResult] = useState<string | null>(null);
  useEffect(() => {
    setSubject(text(email, 'subject'));
    setBody(text(email, 'body'));
  }, [email]);

  const changed = subject !== text(email, 'subject') || body !== text(email, 'body');
  const persist = () => (changed ? save('emails', email.id, { subject, body, flags: null, voice: null }) : Promise.resolve());
  const act = async (fn: () => Promise<unknown>) => {
    setError(null);
    try {
      await fn();
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : String(reason));
    }
  };
  const schedule = () => act(async () => {
    await persist();
    await save('emails', email.id, { status: 'scheduled', send_on: sendOn });
  });
  const scheduleAll = () => act(async () => {
    await persist();
    for (const row of siblings) await save('emails', row.id, { status: 'scheduled' });
    if (text(email, 'person')) await save('people', text(email, 'person'), { status: 'in sequence' });
  });
  const markSent = () => act(async () => {
    await persist();
    const now = localDateTime(new Date());
    await save('emails', email.id, { status: 'sent', sent_at: now });
    await logActivity({ kind: 'email out', person: text(email, 'person') || undefined, company: text(email, 'company') || undefined, deal: text(email, 'deal') || undefined, subject, summary: 'Sent by you from your own mail app.' });
    if (text(email, 'person')) await save('people', text(email, 'person'), { last_touch: today() });
  });
  // Check voice and Send now first save what's in the editor, so they never run on the text before the last edit.
  const run = (name: 'check-voice' | 'send-email') => act(async () => {
    setRunning(name);
    setResult(null);
    try {
      await persist();
      // Send shows the address and subject on its approval, and refuses if either changes before it goes out.
      const outcome = await runAction(name, name === 'send-email' ? { id: email.id, to: text(email, 'to'), subject: subject.trim() } : { id: email.id });
      if (outcome.kind === 'quick') {
        if (!outcome.ok) throw new Error(outcome.error || outcome.summary || 'The voice check stopped.');
        setResult(outcome.summary);
      } else setResult('Waiting for your OK at the top of the page.');
    } finally {
      setRunning(null);
    }
  });
  const copy = async () => {
    await navigator.clipboard.writeText(`${subject}\n\n${body}`);
    setCopied(true);
    window.setTimeout(() => setCopied(false), 1600);
  };
  const voice = num(email, 'voice');
  const failsVoice = !changed && voice !== null && voice < 60;
  const words = body.trim() ? body.trim().split(/\s+/).length : 0;

  return (
    <div className="flex min-w-0 flex-col gap-4 starting:opacity-0 transition-opacity duration-180">
      <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-body text-fg-secondary">
        <span>
          To{' '}
          {text(email, 'person') ? (
            <button type="button" className="underline cursor-pointer hover:text-fg" style={{ textUnderlineOffset: 2 }} onClick={() => open({ kind: 'person', id: text(email, 'person') })}>
              {text(email, 'to') || text(email, 'person')}
            </button>
          ) : (
            text(email, 'to') || 'no address yet'
          )}
        </span>
        <span>
          Email {text(email, 'step') || 1} of {siblings.length}
        </span>
        <span className="inline-flex items-center gap-1.5">
          {voice !== null && voice < 60 && <StatusDot tone="failed" />}
          {voice === null ? 'Voice not checked' : `Reads human: ${voice} of 100`}
        </span>
      </div>
      {text(email, 'flags') && <Notice>Voice check: {text(email, 'flags')}</Notice>}
      <Labelled label="Subject">
        <Input value={subject} onChange={(event) => setSubject(event.target.value)} onBlur={() => void persist()} />
      </Labelled>
      <Labelled label="Email" hint={`${words} words`}>
        <Textarea value={body} rows={12} onChange={(event) => setBody(event.target.value)} onBlur={() => void persist()} />
      </Labelled>
      {text(email, 'facts') && (
        <details className="rounded-md border border-border px-3 py-2">
          <summary className="cursor-pointer text-label text-fg-secondary">Where each fact comes from</summary>
          <p className="mt-2 whitespace-pre-wrap text-caption text-fg-secondary">{text(email, 'facts')}</p>
        </details>
      )}
      <div className="flex flex-wrap items-end gap-2">
        <Labelled label="Send on">
          <Input type="date" value={sendOn} onChange={(event) => setSendOn(event.target.value)} style={{ width: 160 }} />
        </Labelled>
        <Button onClick={() => void schedule()}>Schedule</Button>
        {siblings.length > 1 && <Button onClick={() => void scheduleAll()}>Schedule all {siblings.length}</Button>}
        <LoadingButton loading={running === 'send-email'} disabled={failsVoice || running !== null} onClick={() => void run('send-email')} title={failsVoice ? 'Reads under 60 of 100: rewrite the flagged parts, then check the voice again.' : undefined}>
          Send now
        </LoadingButton>
        <LoadingButton variant="ghost" loading={running === 'check-voice'} disabled={running === 'send-email'} onClick={() => void run('check-voice')}>
          Check voice
        </LoadingButton>
      </div>
      {failsVoice && <p className="text-caption text-fg-tertiary">Send now waits until the email reads at least 60 of 100. Rewrite the flagged parts, then check the voice again.</p>}
      {result && <p className="text-caption text-fg-secondary">{result}</p>}
      <div className="flex flex-wrap items-center gap-2 border-t border-border pt-3">
        <span className="text-caption text-fg-tertiary">No mailbox connected? Send it yourself:</span>
        <Button size="sm" variant="ghost" onClick={() => void copy()}>
          <CopyIcon />
          {copied ? 'Copied' : 'Copy'}
        </Button>
        <Button size="sm" variant="ghost" onClick={() => void markSent()}>
          Mark as sent
        </Button>
        <span className="ml-auto" />
        <Button size="sm" variant="ghost" onClick={() => void act(() => save('emails', email.id, { status: 'stopped' }))}>
          Discard
        </Button>
      </div>
      {error && <Notice tone="failed">{error}</Notice>}
    </div>
  );
}

function Scheduled({ rows }: { rows: RecordRow[] }) {
  const { open } = useSheets();
  if (rows.length === 0) return <EmptyState icon={MailIcon} title="Nothing scheduled">Schedule a draft and it waits here for its day. Send due emails sends what's due, after your OK.</EmptyState>;
  return (
    <Table<RecordRow>
      rows={rows}
      rowKey={(row) => row.id}
      caption="Scheduled emails"
      initialSort={{ key: 'on', direction: 'asc' }}
      limit={50}
      onRowClick={(row) => text(row, 'person') && open({ kind: 'person', id: text(row, 'person') })}
      columns={[
        { key: 'to', title: 'To', value: (row) => text(row, 'to'), render: (row) => text(row, 'to') },
        { key: 'subject', title: 'Subject', value: (row) => text(row, 'subject'), render: (row) => <Wrap>{text(row, 'subject')}</Wrap> },
        { key: 'step', title: 'Email', numeric: true, width: '72px', value: (row) => num(row, 'step') ?? 1, render: (row) => num(row, 'step') ?? 1 },
        {
          key: 'on',
          title: 'Sends',
          width: '140px',
          value: (row) => text(row, 'send_on'),
          render: (row) => (
            <span className="inline-flex items-center gap-1.5">
              {(text(row, 'send_on') || today()) <= today() && <StatusDot tone="waiting" />}
              {formatDay(text(row, 'send_on') || today())}
            </span>
          ),
        },
        { key: 'actions', title: '', sortable: false, width: '136px', render: (row) => <RowButtons width={112}><Button size="sm" variant="ghost" onClick={() => void save('emails', row.id, { status: 'draft' })}>Back to draft</Button></RowButtons> },
      ]}
    />
  );
}

function Sent({ rows }: { rows: RecordRow[] }) {
  const { open } = useSheets();
  if (rows.length === 0) return <EmptyState icon={MailIcon} title="Nothing sent yet">Emails you approve, and ones you mark as sent, show here with their replies.</EmptyState>;
  return (
    <Table<RecordRow>
      rows={rows}
      rowKey={(row) => row.id}
      caption="Sent emails"
      initialSort={{ key: 'sent', direction: 'desc' }}
      limit={50}
      onRowClick={(row) => text(row, 'person') && open({ kind: 'person', id: text(row, 'person') })}
      columns={[
        { key: 'to', title: 'To', value: (row) => text(row, 'to'), render: (row) => text(row, 'to') },
        { key: 'subject', title: 'Subject', value: (row) => text(row, 'subject'), render: (row) => <Wrap>{text(row, 'subject')}</Wrap> },
        { key: 'sent', title: 'Sent', width: '130px', value: (row) => text(row, 'sent_at'), render: (row) => formatDay(text(row, 'sent_at')) },
        { key: 'status', title: 'Status', width: '120px', value: (row) => text(row, 'status'), render: (row) => <EmailStatus row={row} /> },
        { key: 'error', title: 'Problem', value: (row) => text(row, 'error'), render: (row) => <Wrap muted>{text(row, 'error') || ''}</Wrap> },
      ]}
    />
  );
}

function Replies() {
  const replies = useRows('replies');
  const people = useRows('people');
  const { open } = useSheets();
  const [selected, setSelected] = useState<string | null>(null);
  const [logging, setLogging] = useState(false);
  const rows = useMemo(
    () => [...(replies.data ?? [])].sort((a, b) => (text(a, 'status') === 'new' ? 0 : 1) - (text(b, 'status') === 'new' ? 0 : 1) || text(b, 'received_at').localeCompare(text(a, 'received_at'))),
    [replies.data],
  );
  const current = rows.find((row) => row.id === selected) ?? rows[0];

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap items-start gap-2">
        <WorkflowButton workflow="sort-replies">Sort replies</WorkflowButton>
        <Button onClick={() => setLogging(true)}>Log a reply</Button>
      </div>
      {replies.loading ? (
        <Skeleton className="h-48 w-full" />
      ) : rows.length === 0 ? (
        <EmptyState icon={InboxIcon} title="No replies yet" action={<Button onClick={() => setLogging(true)}>Log a reply</Button>}>
          With a mailbox connected, Sort replies reads them for you. Otherwise paste one in, and the desk sorts it and stops the sequence.
        </EmptyState>
      ) : (
        <Grid columns="aside-main" gap={6}>
          <ul className="flex flex-col divide-y divide-border self-start rounded-md border border-border" aria-label="Replies">
            {rows.map((row) => (
              <li key={row.id}>
                <button
                  type="button"
                  aria-current={current?.id === row.id ? 'true' : undefined}
                  onClick={() => setSelected(row.id)}
                  className={`flex w-full flex-col gap-0.5 px-3 py-2 text-left cursor-pointer transition-colors duration-120 ${current?.id === row.id ? 'bg-bg-emphasis' : 'hover:bg-bg-muted'}`}
                >
                  <span className="flex items-center justify-between gap-2">
                    <span className="inline-flex min-w-0 items-center gap-2">
                      {text(row, 'status') === 'new' && <StatusDot tone="waiting" />}
                      <span className="truncate text-body text-fg font-medium">{text(people.data?.find((p) => p.id === text(row, 'person')), 'name') || text(row, 'from')}</span>
                    </span>
                    <span className="shrink-0 text-caption text-fg-tertiary">{formatDay(text(row, 'received_at'))}</span>
                  </span>
                  <span dir="auto" className="truncate text-caption text-fg-secondary">{text(row, 'body') || text(row, 'subject')}</span>
                </button>
              </li>
            ))}
          </ul>
          {current && (
            <div key={current.id} className="flex min-w-0 flex-col gap-4 starting:opacity-0 transition-opacity duration-180">
              <div className="flex flex-wrap items-center gap-3">
                <span className="text-title-sm text-fg">{text(current, 'subject') || '(no subject)'}</span>
                <Badge>{text(current, 'kind') || 'unsorted'}</Badge>
              </div>
              <div className="flex flex-wrap items-center gap-x-4 text-body text-fg-secondary">
                <span>From {text(current, 'from')}</span>
                <span>{formatDay(text(current, 'received_at'))}</span>
              </div>
              <p dir="auto" className="whitespace-pre-wrap rounded-md border border-border bg-bg-subtle p-4 text-body text-fg">{text(current, 'body')}</p>
              {text(current, 'suggested') && (
                <div className="flex flex-col gap-1">
                  <span className="text-label text-fg-secondary">Suggested next step</span>
                  <p className="whitespace-pre-wrap text-body text-fg">{text(current, 'suggested')}</p>
                </div>
              )}
              <div className="flex flex-wrap items-end gap-2">
                <Labelled label="Kind">
                  <InlineSelect label="Kind" value={text(current, 'kind') || 'unsorted'} options={options(REPLY_KINDS)} onSave={(value) => void save('replies', current.id, { kind: value })} />
                </Labelled>
                {text(current, 'status') === 'new' ? (
                  <Button onClick={() => void save('replies', current.id, { status: 'handled' })}>Mark handled</Button>
                ) : (
                  <Button variant="ghost" onClick={() => void save('replies', current.id, { status: 'new' })}>
                    Mark new
                  </Button>
                )}
                {text(current, 'person') && (
                  <Button variant="ghost" onClick={() => open({ kind: 'person', id: text(current, 'person') })}>
                    Open person
                  </Button>
                )}
              </div>
            </div>
          )}
        </Grid>
      )}
      <LogReplyDialog open={logging} onOpenChange={setLogging} />
    </div>
  );
}

/** A reply typed or pasted in by hand, matched to its person by address. */
function LogReplyDialog({ open, onOpenChange }: { open: boolean; onOpenChange: (open: boolean) => void }) {
  const people = useRows('people');
  const [from, setFrom] = useState('');
  const [subject, setSubject] = useState('');
  const [body, setBody] = useState('');
  const [saving, setSaving] = useState(false);
  useEffect(() => {
    if (!open) return;
    setFrom('');
    setSubject('');
    setBody('');
  }, [open]);
  const submit = async () => {
    const address = from.trim().toLowerCase();
    if (!address || !body.trim()) return;
    setSaving(true);
    try {
      const person = people.data?.find((row) => row.id === address || text(row, 'email').toLowerCase() === address);
      await save('replies', undefined, {
        from: address,
        person: person?.id ?? null,
        company: person ? text(person, 'company') || null : address.includes('@') ? domainOf(address.split('@')[1] ?? '') : null,
        subject: subject.trim() || null,
        body: body.trim(),
        received_at: localDateTime(new Date()),
        status: 'new',
        kind: 'unsorted',
      });
      if (person) await logActivity({ kind: 'email in', person: person.id, company: text(person, 'company') || undefined, subject: subject.trim() || 'Reply', summary: body.trim().slice(0, 500) });
      onOpenChange(false);
    } finally {
      setSaving(false);
    }
  };
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="p-6">
        <DialogTitle>Log a reply</DialogTitle>
        <DialogDescription>Paste a reply from your inbox. Sort replies then sorts it, stops the sequence and drafts an answer.</DialogDescription>
        <form
          id="log-reply"
          className="mt-4 flex flex-col gap-4"
          onSubmit={(event) => {
            event.preventDefault();
            void submit();
          }}
        >
          <Labelled label="From">
            <Input autoFocus type="email" value={from} onChange={(event) => setFrom(event.target.value)} placeholder="dana@harborhvac.com" />
          </Labelled>
          <Labelled label="Subject">
            <Input value={subject} onChange={(event) => setSubject(event.target.value)} placeholder="Re: dispatch at Harbor" />
          </Labelled>
          <Labelled label="Reply">
            <Textarea rows={6} value={body} onChange={(event) => setBody(event.target.value)} />
          </Labelled>
        </form>
        <div className="mt-6 flex justify-end gap-2">
          <Button variant="ghost" onClick={() => onOpenChange(false)}>
            Cancel
          </Button>
          <Button type="submit" form="log-reply" variant="primary" disabled={saving || !from.trim() || !body.trim()}>
            Log reply
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
