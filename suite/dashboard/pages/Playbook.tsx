import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogTitle,
  Button,
  deleteRecord,
  DocumentView,
  Input,
  Notice,
  Page,
  Section,
  Segmented,
  Skeleton,
  Table,
  Textarea,
  useFile,
  useFiles,
  WorkflowButton,
  writeFile,
  writeJsonFile,
  type RecordRow,
} from '@halfdesk/dashboard';
import { useEffect, useRef, useState, type ReactNode } from 'react';
import { Labelled } from '../components/bits';
import { domainOf, formatDay, localDate, PROFILE_PATH, text, useProfile, useRows, type Profile } from '../lib/data';
import { save } from '../lib/mutations';

type Part = 'company' | 'icp' | 'value' | 'voice' | 'objections' | 'dnc';

const DOCS: Record<Exclude<Part, 'company' | 'dnc'>, { path: string; title: string; lead: string; starter: string }> = {
  icp: {
    path: 'data/playbook/icp.md',
    title: 'Ideal customer',
    lead: 'Who you win with. Leads are scored against it and outreach speaks to its pains.',
    starter: '# Ideal customer\n\n## Industries\n\n## Company size\n\n## Regions\n\n## Buyers (titles)\n\n## Pains we solve\n\n## Triggers worth acting on\n\n## Deal-breakers\n',
  },
  value: {
    path: 'data/playbook/value.md',
    title: 'Value and proof',
    lead: 'What you deliver and the proof you can cite: results, customers who agreed to be named, numbers you can stand behind. Emails only claim what is here.',
    starter: '# Value and proof\n\n## What we do, in one line\n\n## Outcomes customers get\n\n## Proof we can cite (with permission)\n\n## What we never claim\n',
  },
  voice: {
    path: 'data/playbook/voice.md',
    title: 'Your voice',
    lead: 'Paste two or three emails you wrote that got replies. The writer matches how you sound: your openers, your length, your sign-off.',
    starter: '# How I write\n\n## Emails I wrote that worked\n\n(paste them here)\n\n## Words I never use\n',
  },
  objections: {
    path: 'data/playbook/objections.md',
    title: 'Objections',
    lead: 'What prospects push back with, and your best answer. Call preps and objection handling draw on it, and new ones are added as they come up.',
    starter: '# Objections\n\n## "We already use something"\n\n## "Too expensive"\n\n## "Not now"\n',
  },
};

/** The playbook: your business, your ideal customer, your proof, your voice, your objections and who never gets an email. */
export function Playbook() {
  const [part, setPart] = useState<Part>('company');
  return (
    <Page
      title="Playbook"
      description="What every agent reads before it researches or writes. The better this is, the more your emails sound like you."
      actions={
        <WorkflowButton workflow="define-icp" variant="primary">
          Draft my ideal customer
        </WorkflowButton>
      }
    >
      <div className="flex">
        <Segmented<Part>
          aria-label="Part"
          value={part}
          onValueChange={setPart}
          options={[
            { value: 'company', label: 'Company' },
            { value: 'icp', label: 'Ideal customer' },
            { value: 'value', label: 'Value and proof' },
            { value: 'voice', label: 'Voice' },
            { value: 'objections', label: 'Objections' },
            { value: 'dnc', label: 'Do not contact' },
          ]}
        />
      </div>
      {part === 'company' && <CompanyForm />}
      {part === 'dnc' && <DoNotContact />}
      {part !== 'company' && part !== 'dnc' && <DocEditor key={part} {...DOCS[part]} />}
    </Page>
  );
}

function CompanyForm() {
  const { profile, loading } = useProfile();
  const [draft, setDraft] = useState<Profile>({});
  const [saved, setSaved] = useState(false);
  const [error, setError] = useState<string | null>(null);
  // Follow the saved profile only while nothing is typed: a refresh from a run never wipes an edit in progress.
  const dirty = useRef(false);
  useEffect(() => {
    if (!dirty.current) setDraft(profile ?? {});
  }, [profile]);
  if (loading) return <Skeleton className="h-64 w-full" />;
  const set = (field: keyof Profile, value: string | number) => {
    dirty.current = true;
    setSaved(false);
    setDraft((current) => ({ ...current, [field]: value }));
  };
  const submit = async () => {
    setError(null);
    try {
      await writeJsonFile({ path: PROFILE_PATH, data: { ...profile, ...draft } });
      dirty.current = false;
      setSaved(true);
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : String(reason));
    }
  };
  return (
    <div
      className="flex flex-col gap-4"
      style={{ maxWidth: 640 }}
      onKeyDown={(event) => {
        if (event.key === 'Enter' && !event.defaultPrevented && (event.target as HTMLElement).tagName === 'INPUT') {
          event.preventDefault();
          void submit();
        }
      }}
    >
      {profile?.sample && <Notice>This is the sample company. Clear the sample data in Settings to set up your own.</Notice>}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <Labelled label="Company">
          <Input value={draft.company ?? ''} onChange={(event) => set('company', event.target.value)} />
        </Labelled>
        <Labelled label="Website">
          <Input value={draft.website ?? ''} onChange={(event) => set('website', domainOf(event.target.value))} />
        </Labelled>
      </div>
      <Labelled label="What you sell">
        <Textarea rows={3} value={draft.product ?? ''} onChange={(event) => set('product', event.target.value)} />
      </Labelled>
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <Labelled label="Your name">
          <Input value={draft.name ?? ''} onChange={(event) => set('name', event.target.value)} />
        </Labelled>
        <Labelled label="Your role">
          <Input value={draft.role ?? ''} onChange={(event) => set('role', event.target.value)} />
        </Labelled>
        <Labelled label="Currency" hint="A three-letter code, such as USD or EUR.">
          <Input value={draft.currency ?? 'USD'} maxLength={3} onChange={(event) => set('currency', event.target.value.toUpperCase())} />
        </Labelled>
        <Labelled label="Quarterly target">
          <Input type="number" min={0} value={draft.target ?? ''} onChange={(event) => set('target', Number(event.target.value))} />
        </Labelled>
      </div>
      <Labelled label="Email signature">
        <Textarea rows={3} value={draft.signature ?? ''} onChange={(event) => set('signature', event.target.value)} />
      </Labelled>
      <Labelled label="Postal address" hint="Added under every cold email, as the law asks.">
        <Input value={draft.address ?? ''} onChange={(event) => set('address', event.target.value)} />
      </Labelled>
      {error && <Notice tone="failed">{error}</Notice>}
      <div className="flex items-center gap-3">
        <Button type="button" onClick={() => void submit()}>Save</Button>
        {saved && <span className="text-caption text-fg-tertiary">Saved</span>}
      </div>
    </div>
  );
}

function DocEditor({ path, title, lead, starter }: { path: string; title: string; lead: string; starter: string }) {
  const exists = useFiles(path);
  const file = useFile(path);
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState('');
  const [error, setError] = useState<string | null>(null);
  const has = (exists.data?.length ?? 0) > 0;
  const start = () => {
    setDraft(has && typeof file.data === 'string' ? file.data : starter);
    setEditing(true);
  };
  const submit = async () => {
    setError(null);
    try {
      await writeFile({ path, text: draft });
      setEditing(false);
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : String(reason));
    }
  };
  let body: ReactNode;
  if (exists.loading) body = <Skeleton className="h-40 w-full" />;
  else if (editing)
    body = (
      <div className="flex flex-col gap-3" style={{ maxWidth: 720 }}>
        <Textarea aria-label={title} rows={18} value={draft} onChange={(event) => setDraft(event.target.value)} className="font-mono" />
        {error && <Notice tone="failed">{error}</Notice>}
        <div className="flex gap-2">
          <Button onClick={() => void submit()}>Save</Button>
          <Button variant="ghost" onClick={() => setEditing(false)}>
            Cancel
          </Button>
        </div>
      </div>
    );
  else if (has) body = <DocumentView path={path} />;
  else body = <p className="text-body text-fg-tertiary">Not written yet.</p>;
  return (
    <Section title={title} description={lead} actions={!editing ? <Button size="sm" onClick={start}>{has ? 'Edit' : 'Write it'}</Button> : undefined}>
      {body}
    </Section>
  );
}

function DoNotContact() {
  const dnc = useRows('dnc');
  const [value, setValue] = useState('');
  const [reason, setReason] = useState('');
  const [removing, setRemoving] = useState<RecordRow | null>(null);
  const add = async () => {
    const entry = value.trim().toLowerCase();
    if (!entry) return;
    const isEmail = entry.includes('@');
    await save('dnc', undefined, { value: isEmail ? entry : domainOf(entry), kind: isEmail ? 'email' : 'domain', reason: reason.trim() || 'Added by you', added: localDate(new Date()) });
    setValue('');
    setReason('');
  };
  return (
    <Section title="Do not contact" count={dnc.data?.length} description="Addresses and whole domains that never get an email. The send action refuses them in its own code, and unsubscribes land here on their own.">
      <div
        className="mb-4 flex flex-wrap items-end gap-2"
        onKeyDown={(event) => {
          if (event.key === 'Enter' && !event.defaultPrevented && (event.target as HTMLElement).tagName === 'INPUT') {
            event.preventDefault();
            void add();
          }
        }}
      >
        <Labelled label="Email or domain">
          <Input value={value} onChange={(event) => setValue(event.target.value)} placeholder="name@company.com or company.com" style={{ width: 280 }} />
        </Labelled>
        <Labelled label="Reason">
          <Input value={reason} onChange={(event) => setReason(event.target.value)} placeholder="Asked not to be contacted" style={{ width: 240 }} />
        </Labelled>
        <Button type="button" onClick={() => void add()} disabled={!value.trim()}>
          Add
        </Button>
      </div>
      <Table<RecordRow>
        rows={dnc.data}
        loading={dnc.loading}
        rowKey={(row) => row.id}
        caption="Do not contact"
        initialSort={{ key: 'added', direction: 'desc' }}
        limit={50}
        empty="No one yet."
        columns={[
          { key: 'value', title: 'Email or domain', value: (row) => row.id, render: (row) => row.id },
          { key: 'kind', title: 'Kind', width: '100px', value: (row) => text(row, 'kind'), render: (row) => text(row, 'kind') },
          { key: 'reason', title: 'Reason', value: (row) => text(row, 'reason'), render: (row) => text(row, 'reason') },
          { key: 'added', title: 'Added', width: '120px', value: (row) => text(row, 'added'), render: (row) => formatDay(text(row, 'added')) },
          {
            key: 'actions',
            title: '',
            sortable: false,
            width: '104px',
            render: (row) => (
              <Button size="sm" variant="ghost" onClick={() => setRemoving(row)}>
                Remove
              </Button>
            ),
          },
        ]}
      />
      <AlertDialog open={removing !== null} onOpenChange={(open) => !open && setRemoving(null)}>
        <AlertDialogContent>
          <AlertDialogTitle>Allow email to {removing?.id}?</AlertDialogTitle>
          <AlertDialogDescription>They come off the do-not-contact list, so new emails to them can be sent once you approve them. Only do this if they asked to hear from you again.</AlertDialogDescription>
          <div className="mt-6 flex justify-end gap-2">
            <AlertDialogCancel asChild>
              <Button variant="ghost">Keep blocked</Button>
            </AlertDialogCancel>
            <AlertDialogAction asChild>
              <Button className="text-status-failed" onClick={() => removing && void deleteRecord({ collection: 'dnc', id: removing.id })}>
                Remove from list
              </Button>
            </AlertDialogAction>
          </div>
        </AlertDialogContent>
      </AlertDialog>
    </Section>
  );
}
