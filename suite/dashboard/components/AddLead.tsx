import { Button, Combobox, Dialog, DialogContent, DialogDescription, DialogTitle, Input, Notice } from '@halfdesk/dashboard';
import { useEffect, useState, type KeyboardEvent } from 'react';
import { domainOf, slug, text, useRows } from '../lib/data';
import { save } from '../lib/mutations';
import { Labelled } from './bits';
import { useSheets } from './Sheets';

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

/** A person's id the way the import action makes it: the lowercased email, else name@company-domain. */
export function personIdOf(name: string, email: string, domain: string): string {
  const address = email.trim().toLowerCase();
  if (EMAIL.test(address)) return address;
  const who = slug(name) || 'person';
  return domain ? `${who}@${domain}` : who;
}

/** Enter in a text field submits the form, unless a picker inside it already used the key. */
export const enterSubmits = (submit: () => void) => (event: KeyboardEvent) => {
  if (event.key === 'Enter' && !event.defaultPrevented && (event.target as HTMLElement).tagName === 'INPUT') {
    event.preventDefault();
    submit();
  }
};

/**
 * One lead by hand: a referral, an inbound call, someone met at an event. Same rules as an import: do-not-contact is
 * refused, a person already here is not added twice, and a new company comes along with its domain.
 */
export function AddLeadDialog({ open, onOpenChange }: { open: boolean; onOpenChange: (open: boolean) => void }) {
  const people = useRows('people');
  const companies = useRows('companies');
  const dnc = useRows('dnc');
  const sheets = useSheets();
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [title, setTitle] = useState('');
  const [phone, setPhone] = useState('');
  const [company, setCompany] = useState('');
  const [newName, setNewName] = useState('');
  const [newSite, setNewSite] = useState('');
  const [source, setSource] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [existing, setExisting] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!open) return;
    setName('');
    setEmail('');
    setTitle('');
    setPhone('');
    setCompany('');
    setNewName('');
    setNewSite('');
    setSource('');
    setError(null);
    setExisting(null);
  }, [open]);

  const address = email.trim().toLowerCase();
  const known = (domain: string) => (companies.data ?? []).some((row) => row.id === domain);
  // A work email at a company already here links to it, unless another company is picked.
  const fromEmail = address.includes('@') ? domainOf(address.slice(address.lastIndexOf('@') + 1)) : '';
  const domain = company === '__new' ? domainOf(newSite) : company || (fromEmail && known(fromEmail) ? fromEmail : '');

  const submit = async () => {
    setExisting(null);
    if (!name.trim()) return setError('A lead needs a name.');
    if (address && !EMAIL.test(address)) return setError(`“${email.trim()}” isn't an email address. Leave it empty if you don't have one yet.`);
    if (company === '__new' && !domain) return setError("Give the new company's website, such as harborhvac.com.");
    const blocked = (dnc.data ?? []).find((row) => (address && row.id === address) || (domain && row.id === domain));
    if (blocked) return setError(`${blocked.id} is on your do-not-contact list, so it isn't added as a lead.`);
    const id = personIdOf(name, address, domain);
    const twin = (people.data ?? []).find((row) => row.id === id || (address !== '' && text(row, 'email').toLowerCase() === address));
    if (twin) {
      setExisting(twin.id);
      return setError(`${text(twin, 'name') || twin.id} is already in your leads.`);
    }
    setSaving(true);
    setError(null);
    try {
      const from = source.trim() || 'Added by you';
      if (domain && !known(domain)) await save('companies', undefined, { domain, name: (company === '__new' && newName.trim()) || domain, website: domain, status: 'prospect', tier: 'unscored', source: from });
      await save('people', id, {
        name: name.trim(),
        title: title.trim() || null,
        company: domain || null,
        email: address || null,
        email_status: address ? 'unknown' : null,
        phone: phone.trim() || null,
        status: 'new',
        source: from,
      });
      onOpenChange(false);
      sheets.open({ kind: 'person', id });
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : String(reason));
    } finally {
      setSaving(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="flex flex-col p-6" style={{ maxHeight: 'calc(100vh - 48px)' }}>
        <DialogTitle>Add lead</DialogTitle>
        <DialogDescription>One person you want to sell to. Enrich and Score work on them like any imported lead.</DialogDescription>
        <div className="-mx-1 mt-4 flex min-h-0 flex-1 flex-col gap-4 overflow-y-auto px-1 pb-1" onKeyDown={enterSubmits(() => void submit())}>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <Labelled label="Name">
              <Input autoFocus value={name} onChange={(event) => setName(event.target.value)} placeholder="Dana Reyes" />
            </Labelled>
            <Labelled label="Title">
              <Input value={title} onChange={(event) => setTitle(event.target.value)} placeholder="Operations Director" />
            </Labelled>
            <Labelled label="Email (optional)">
              <Input type="email" value={email} onChange={(event) => setEmail(event.target.value)} placeholder="dana@harborhvac.com" />
            </Labelled>
            <Labelled label="Phone (optional)">
              <Input value={phone} onChange={(event) => setPhone(event.target.value)} placeholder="(253) 555-0142" />
            </Labelled>
          </div>
          <Labelled label="Company" hint={!company && fromEmail && known(fromEmail) ? `From the email: ${fromEmail}` : undefined}>
            <Combobox
              value={company}
              onValueChange={setCompany}
              placeholder={fromEmail && known(fromEmail) ? text(companies.data?.find((row) => row.id === fromEmail), 'name') || fromEmail : 'Choose a company'}
              noun={['company', 'companies']}
              options={[{ value: '__new', label: 'A new company…' }, ...(companies.data ?? []).map((row) => ({ value: row.id, label: text(row, 'name') || row.id, description: row.id }))]}
            />
          </Labelled>
          {company === '__new' && (
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <Labelled label="Company name">
                <Input value={newName} onChange={(event) => setNewName(event.target.value)} placeholder="Harbor HVAC" />
              </Labelled>
              <Labelled label="Its website">
                <Input value={newSite} onChange={(event) => setNewSite(event.target.value)} placeholder="harborhvac.com" />
              </Labelled>
            </div>
          )}
          <Labelled label="Where they came from" hint="Saved as the lead's source.">
            <Input value={source} onChange={(event) => setSource(event.target.value)} placeholder="Referral from Marcus, inbound call…" />
          </Labelled>
          {error && (
            <Notice
              tone="failed"
              action={
                existing ? (
                  <Button size="sm" variant="ghost" onClick={() => { onOpenChange(false); sheets.open({ kind: 'person', id: existing }); }}>
                    Open
                  </Button>
                ) : undefined
              }
            >
              {error}
            </Notice>
          )}
        </div>
        <div className="mt-6 flex shrink-0 justify-end gap-2">
          <Button type="button" variant="ghost" onClick={() => onOpenChange(false)}>
            Cancel
          </Button>
          <Button type="button" variant="primary" onClick={() => void submit()} disabled={saving || !name.trim()}>
            Add lead
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
