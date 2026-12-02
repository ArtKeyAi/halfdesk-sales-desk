import {
  ActionButton,
  BriefcaseIcon,
  Button,
  CalendarIcon,
  CheckIcon,
  InboxIcon,
  Input,
  LoadingButton,
  MailIcon,
  Notice,
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
  SearchIcon,
  startRun,
  Textarea,
  WorkflowButton,
  writeFile,
  writeJsonFile,
} from '@halfdesk/dashboard';
import { useState, type ReactNode } from 'react';
import { PROFILE_PATH, type Profile } from '../lib/data';
import { AddDealDialog } from './AddDeal';
import { Labelled } from './bits';
import { ImportLeadsDialog } from './ImportLeads';

type Step = 'welcome' | 'business' | 'customer' | 'connect' | 'start';
const ORDER: Step[] = ['welcome', 'business', 'customer', 'connect', 'start'];
const CURRENCIES = ['USD', 'EUR', 'GBP', 'CAD', 'AUD', 'NZD', 'CHF', 'SEK', 'INR', 'AED', 'SGD', 'JPY'];

interface Customer {
  industries: string;
  size: string;
  regions: string;
  titles: string;
  pains: string;
  triggers: string;
  dealbreakers: string;
}

function icpMarkdown(profile: Profile, c: Customer): string {
  const section = (title: string, body: string) => (body.trim() ? `## ${title}\n\n${body.trim()}\n\n` : '');
  return (
    `---\ntitle: Ideal customer\nupdated: ${new Date().toISOString().slice(0, 10)}\n---\n\n# Ideal customer for ${profile.company || 'us'}\n\n` +
    section('Industries', c.industries) +
    section('Company size', c.size) +
    section('Regions', c.regions) +
    section('Buyers (titles)', c.titles) +
    section('Pains we solve', c.pains) +
    section('Triggers worth acting on', c.triggers) +
    section('Deal-breakers', c.dealbreakers) +
    'Written in the onboarding. "Draft my ideal customer" can refine it from your website and won deals.\n'
  );
}

/** The first run: welcome, the business, the ideal customer, connections, and a first quick win. */
export function Onboarding({ initial }: { initial: Profile | null }) {
  const [step, setStep] = useState<Step>(initial?.company ? 'customer' : 'welcome');
  const [profile, setProfile] = useState<Profile>({ currency: 'USD', targetPeriod: 'quarter', ...initial });
  const [customer, setCustomer] = useState<Customer>({ industries: '', size: '', regions: '', titles: '', pains: '', triggers: '', dealbreakers: '' });
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [importing, setImporting] = useState(false);
  const [adding, setAdding] = useState(false);
  const index = ORDER.indexOf(step);

  // Typing clears the last problem: it was about what was there before.
  const setField = (field: keyof Profile, value: string | number) => {
    setError(null);
    setProfile((current) => ({ ...current, [field]: value }));
  };
  const setC = (field: keyof Customer, value: string) => {
    setError(null);
    setCustomer((current) => ({ ...current, [field]: value }));
  };
  const next = () => setStep(ORDER[Math.min(index + 1, ORDER.length - 1)] ?? 'start');
  const back = () => setStep(ORDER[Math.max(index - 1, 0)] ?? 'welcome');

  const saveProfile = async (extra: Partial<Profile> = {}) => {
    setSaving(true);
    setError(null);
    try {
      await writeJsonFile({ path: PROFILE_PATH, data: { ...profile, ...extra } });
      return true;
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : String(reason));
      return false;
    } finally {
      setSaving(false);
    }
  };

  const continueBusiness = async () => {
    if (!profile.company?.trim() || !profile.product?.trim()) return setError('Your company and what you sell are needed: every email and brief starts from them.');
    if (await saveProfile({ onboarded: false })) next();
  };

  const continueCustomer = async (draft: boolean) => {
    setError(null);
    const filled = Object.values(customer).some((value) => value.trim());
    try {
      if (filled) await writeFile({ path: 'data/playbook/icp.md', text: icpMarkdown(profile, customer) });
      if (draft) await startRun({ workflow: 'define-icp', inputs: {} });
      next();
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : String(reason));
    }
  };

  const finish = () => void saveProfile({ onboarded: true });

  return (
    <div className="mx-auto flex w-full flex-col gap-6 py-6" style={{ maxWidth: 640 }}>
      {step !== 'welcome' && (
        <div className="flex items-center gap-3">
          <span className="text-caption text-fg-tertiary tabular-nums">
            Step {index} of {ORDER.length - 1}
          </span>
          <span className="flex flex-1 gap-1" aria-hidden>
            {ORDER.slice(1).map((name, i) => (
              <span key={name} className={`h-1 flex-1 rounded-xs transition-colors duration-180 ${i < index ? 'bg-inverse-bg' : 'bg-bg-emphasis'}`} />
            ))}
          </span>
        </div>
      )}

      {step === 'welcome' && (
        <section className="flex flex-col gap-6 starting:opacity-0 transition-opacity duration-240">
          <h1 className="text-display text-fg">Your sales desk</h1>
          <p className="text-body text-fg-secondary">
            A CRM with the legwork done for you. It finds and enriches leads that fit your ideal customer, researches accounts before your calls, writes outreach in your own voice, keeps your pipeline honest and drafts the weekly forecast.
          </p>
          <ul className="flex flex-col divide-y divide-border border-y border-border">
            <Point title="Nothing goes out without you">Every email waits for your OK. Do-not-contact and opt-outs are enforced, and paid lookups ask first.</Point>
            <Point title="Facts, not filler">Every claim in an email or a brief keeps its source, and nothing reads like a template.</Point>
            <Point title="Works with what you have">Your own records and free public pages. Mailbox, calendar and CRM sync are optional.</Point>
          </ul>
          <div className="flex flex-wrap items-center gap-3">
            <Button variant="primary" onClick={() => setStep('business')} autoFocus>
              Set up my desk
            </Button>
            <ActionButton name="load-samples">Explore with sample data</ActionButton>
          </div>
        </section>
      )}

      {step === 'business' && (
        <StepBody title="Your business" lead="Every email, brief and forecast starts here. You can change it any time in Playbook." onSubmit={() => void continueBusiness()}>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <Labelled label="Company">
              <Input autoFocus value={profile.company ?? ''} onChange={(event) => setField('company', event.target.value)} placeholder="Fieldnote" />
            </Labelled>
            <Labelled label="Website">
              <Input value={profile.website ?? ''} onChange={(event) => setField('website', event.target.value)} placeholder="fieldnote.com" />
            </Labelled>
          </div>
          <Labelled label="What you sell, in one or two sentences" hint="Who it's for and the problem it solves. Agents use your words, so write it the way you'd say it.">
            <Textarea rows={2} value={profile.product ?? ''} onChange={(event) => setField('product', event.target.value)} placeholder="Scheduling and dispatch software for home-service companies, so office managers stop juggling spreadsheets and techs get to more jobs a day." />
          </Labelled>
          <div className="grid grid-cols-2 gap-4 sm:grid-cols-4">
            <Labelled label="Your name">
              <Input value={profile.name ?? ''} onChange={(event) => setField('name', event.target.value)} placeholder="Sam Carter" />
            </Labelled>
            <Labelled label="Your role">
              <Input value={profile.role ?? ''} onChange={(event) => setField('role', event.target.value)} placeholder="Founder" />
            </Labelled>
            <Labelled label="Currency">
              <Select value={profile.currency ?? 'USD'} onValueChange={(value) => setField('currency', value)}>
                <SelectTrigger aria-label="Currency">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {CURRENCIES.map((code) => (
                    <SelectItem key={code} value={code}>
                      {code}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </Labelled>
            <Labelled label="Quarterly target">
              <Input type="number" min={0} value={profile.target ?? ''} onChange={(event) => setField('target', Number(event.target.value))} placeholder="150000" />
            </Labelled>
          </div>
          <Labelled label="Email signature">
            <Textarea rows={2} value={profile.signature ?? ''} onChange={(event) => setField('signature', event.target.value)} placeholder={'Sam Carter\nFounder, Fieldnote'} />
          </Labelled>
          <Labelled label="Postal address" hint="Cold email laws (CAN-SPAM, CASL) want a real address under every email. The send action adds it.">
            <Input value={profile.address ?? ''} onChange={(event) => setField('address', event.target.value)} placeholder="Fieldnote Inc., 100 Main St, Austin, TX 78701" />
          </Labelled>
          <Footer error={error} onBack={back}>
            <LoadingButton type="submit" variant="primary" loading={saving}>
              Continue
            </LoadingButton>
          </Footer>
        </StepBody>
      )}

      {step === 'customer' && (
        <StepBody title="Your ideal customer" lead="Who you win with. Leads are scored against it, and outreach speaks to its pains. Fill what you know, or let an agent draft it from your website." onSubmit={() => void continueCustomer(false)}>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <Labelled label="Industries">
              <Input autoFocus value={customer.industries} onChange={(event) => setC('industries', event.target.value)} placeholder="Plumbing, HVAC, electrical" />
            </Labelled>
            <Labelled label="Company size">
              <Input value={customer.size} onChange={(event) => setC('size', event.target.value)} placeholder="10 to 200 people" />
            </Labelled>
            <Labelled label="Regions">
              <Input value={customer.regions} onChange={(event) => setC('regions', event.target.value)} placeholder="United States and Canada" />
            </Labelled>
            <Labelled label="Who buys (titles)">
              <Input value={customer.titles} onChange={(event) => setC('titles', event.target.value)} placeholder="Owner, GM, Operations Director" />
            </Labelled>
          </div>
          <Labelled label="Pains you solve">
            <Textarea rows={2} value={customer.pains} onChange={(event) => setC('pains', event.target.value)} placeholder="Double-booked techs, paper job sheets, slow invoicing" />
          </Labelled>
          <Labelled label="Triggers worth acting on">
            <Textarea rows={2} value={customer.triggers} onChange={(event) => setC('triggers', event.target.value)} placeholder="Hiring dispatchers, opening a new location, a new GM" />
          </Labelled>
          <Labelled label="Deal-breakers">
            <Input value={customer.dealbreakers} onChange={(event) => setC('dealbreakers', event.target.value)} placeholder="Under 5 staff, franchise HQ buys centrally" />
          </Labelled>
          <Footer error={error} onBack={back}>
            {profile.website ? (
              <Button type="button" onClick={() => void continueCustomer(true)}>
                Draft it from my website
              </Button>
            ) : null}
            <Button type="submit" variant="primary">
              Continue
            </Button>
          </Footer>
        </StepBody>
      )}

      {step === 'connect' && (
        <StepBody title="Connect what you use" lead="All optional. The desk works on its own records and public pages; these make it reach further. Set them up in Halfdesk under More, then Connect, in the bar above.">
          <ul className="flex flex-col divide-y divide-border border-y border-border">
            <Point icon={<MailIcon />} title="Send email" note="Optional">Your mailbox over SMTP (host, user and an app password) or a Resend key. Until then, emails wait as drafts you can copy and send yourself.</Point>
            <Point icon={<InboxIcon />} title="Read replies" note="Optional">A mailbox server (Gmail or Outlook) lets Sort replies read the answers. Without it, log a reply in Outreach.</Point>
            <Point icon={<CalendarIcon />} title="Calendar" note="Optional">Lets Prep a call find your next meeting. Without it, calls come from your tasks.</Point>
            <Point icon={<BriefcaseIcon />} title="HubSpot or Pipedrive" note="Optional">Two-way sync with the CRM your team already uses.</Point>
            <Point icon={<SearchIcon />} title="Hunter" note="Optional, paid">A paid email finder, about $0.10 a lookup. Each lookup asks you first.</Point>
          </ul>
          <Footer error={error} onBack={back}>
            <Button variant="primary" onClick={next} autoFocus>
              Continue
            </Button>
          </Footer>
        </StepBody>
      )}

      {step === 'start' && (
        <StepBody title="Your first win" lead="Pick one to start with. The rest is one click away on Today.">
          <ul className="flex flex-col divide-y divide-border border-y border-border">
            <Choice title="Import a list of leads" body="A CSV from a trade show, a spreadsheet or another tool. Duplicates and do-not-contact are skipped." action={<Button onClick={() => setImporting(true)}>Import a CSV</Button>} />
            <Choice title="Find 10 leads that fit" body="An agent searches public pages for companies like your best customers, then enriches and scores them." action={<WorkflowButton workflow="find-leads" inputs={{ count: 10 }}>Find leads</WorkflowButton>} />
            <Choice title="Add a deal you're working" body="Put a live opportunity on the board, then prep the next call for it." action={<Button onClick={() => setAdding(true)}>Add deal</Button>} />
          </ul>
          <Footer error={error} onBack={back}>
            <LoadingButton variant="primary" onClick={finish} loading={saving}>
              {saving ? 'Opening your desk…' : 'Go to my desk'}
            </LoadingButton>
          </Footer>
          <ImportLeadsDialog open={importing} onOpenChange={setImporting} />
          <AddDealDialog open={adding} onOpenChange={setAdding} />
        </StepBody>
      )}
    </div>
  );
}

/** One step. With `onSubmit` its fields are a form: Enter in any field continues, as the primary button does. */
function StepBody({ title, lead, children, onSubmit }: { title: string; lead: string; children: ReactNode; onSubmit?: () => void }) {
  const head = (
    <div className="flex flex-col gap-2">
      <h1 className="text-title text-fg">{title}</h1>
      <p className="text-body text-fg-secondary">{lead}</p>
    </div>
  );
  const className = 'flex flex-col gap-4 starting:opacity-0 transition-opacity duration-240';
  if (!onSubmit) {
    return (
      <section className={className}>
        {head}
        {children}
      </section>
    );
  }
  return (
    <form
      className={className}
      noValidate
      onSubmit={(event) => {
        event.preventDefault();
        onSubmit();
      }}
    >
      {head}
      {children}
    </form>
  );
}

function Footer({ error, onBack, children }: { error: string | null; onBack: () => void; children: ReactNode }) {
  return (
    <div className="flex flex-col gap-3 pt-2">
      {error && <Notice tone="failed">{error}</Notice>}
      <div className="flex items-center justify-between gap-2">
        <Button type="button" variant="ghost" onClick={onBack}>
          Back
        </Button>
        <div className="flex items-center gap-2">{children}</div>
      </div>
    </div>
  );
}

/** A line with an icon: a check for what the desk promises, a neutral icon for something you may connect. */
function Point({ title, children, icon, note }: { title: string; children: ReactNode; icon?: ReactNode; note?: string }) {
  return (
    <li className="flex gap-3 py-3">
      <span className="mt-0.5 text-fg-tertiary" aria-hidden>
        {icon ?? <CheckIcon />}
      </span>
      <span className="flex min-w-0 flex-1 flex-col gap-0.5">
        <span className="flex items-baseline justify-between gap-3">
          <span className="text-body font-medium text-fg">{title}</span>
          {note && <span className="shrink-0 text-caption text-fg-tertiary">{note}</span>}
        </span>
        <span className="text-body text-fg-secondary">{children}</span>
      </span>
    </li>
  );
}

function Choice({ title, body, action }: { title: string; body: string; action: ReactNode }) {
  return (
    <li className="flex items-center gap-4 py-4">
      <span className="flex min-w-0 flex-1 flex-col gap-0.5">
        <span className="text-body font-medium text-fg">{title}</span>
        <span className="text-body text-fg-secondary">{body}</span>
      </span>
      <span className="shrink-0">{action}</span>
    </li>
  );
}
