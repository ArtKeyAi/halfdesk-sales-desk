import { Button, Combobox, Dialog, DialogContent, DialogDescription, DialogTitle, Input, Notice, Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@halfdesk/dashboard';
import { useEffect, useState } from 'react';
import { addDays, domainOf, OPEN_STAGES, text, today, useProfile, useRows } from '../lib/data';
import { logActivity, newDealId, save } from '../lib/mutations';
import { Labelled } from './bits';
import { useSheets } from './Sheets';

/** Adds a deal: what it is, with whom, what it's worth, where it stands and when it should close. */
export function AddDealDialog({ open, onOpenChange, person }: { open: boolean; onOpenChange: (open: boolean) => void; person?: string }) {
  const companies = useRows('companies');
  const people = useRows('people');
  const { currency } = useProfile();
  const sheets = useSheets();
  const preset = person ? people.data?.find((row) => row.id === person) : undefined;
  const presetCompany = preset ? text(preset, 'company') : '';
  const [name, setName] = useState('');
  const [company, setCompany] = useState(presetCompany);
  const [newCompany, setNewCompany] = useState('');
  const [contact, setContact] = useState(person ?? '');
  const [amount, setAmount] = useState('');
  const [stage, setStage] = useState('discovery');
  const [close, setClose] = useState(addDays(today(), 30));
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  // Every time it opens, it starts from scratch (or from the person it was opened for), never from the last deal.
  useEffect(() => {
    if (!open) return;
    setName('');
    setCompany(presetCompany);
    setNewCompany('');
    setContact(person ?? '');
    setAmount('');
    setStage('discovery');
    setClose(addDays(today(), 30));
    setError(null);
  }, [open, person, presetCompany]);

  const domain = company === '__new' ? domainOf(newCompany) : company;
  const staff = (people.data ?? []).filter((row) => domain && text(row, 'company') === domain);

  const submit = async () => {
    if (!name.trim()) return setError('Give the deal a name.');
    setSaving(true);
    setError(null);
    try {
      if (company === '__new' && domain) await save('companies', undefined, { domain, name: newCompany.includes('.') ? domain : newCompany.trim(), status: 'prospect', source: 'Added by you' });
      const id = newDealId(name.trim(), domain);
      await save('deals', id, {
        name: name.trim(),
        company: domain || null,
        contact: contact || null,
        amount: amount === '' ? null : Number(amount),
        stage,
        close_date: close || null,
        forecast: 'pipeline',
        health: 'on track',
        stage_since: today(),
        created: today(),
        last_activity: today(),
        source: 'Added by you',
      });
      await logActivity({ kind: 'note', deal: id, company: domain || undefined, person: contact || undefined, subject: 'Deal created' });
      onOpenChange(false);
      sheets.open({ kind: 'deal', id });
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : String(reason));
    } finally {
      setSaving(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="p-6">
        <DialogTitle>Add deal</DialogTitle>
        <DialogDescription>An opportunity with one company. You can change any of this later.</DialogDescription>
        <div
          className="mt-4 flex flex-col gap-4"
          onKeyDown={(event) => {
            if (event.key === 'Enter' && !event.defaultPrevented && (event.target as HTMLElement).tagName === 'INPUT') {
              event.preventDefault();
              void submit();
            }
          }}
        >
          <Labelled label="Deal">
            <Input autoFocus value={name} onChange={(event) => setName(event.target.value)} placeholder="Harbor HVAC rollout, 40 seats" />
          </Labelled>
          <Labelled label="Company">
            <Combobox
              value={company}
              onValueChange={(value) => {
                setCompany(value);
                // A contact belongs to one company: keep them only if they work at the new one.
                setContact((current) => (current && (people.data ?? []).some((row) => row.id === current && text(row, 'company') === value) ? current : ''));
              }}
              placeholder="Choose a company"
              noun={['company', 'companies']}
              options={[{ value: '__new', label: 'A new company…' }, ...(companies.data ?? []).map((row) => ({ value: row.id, label: text(row, 'name') || row.id, description: row.id }))]}
            />
          </Labelled>
          {company === '__new' && (
            <Labelled label="Its website" hint="We'll add the company with this domain.">
              <Input value={newCompany} onChange={(event) => setNewCompany(event.target.value)} placeholder="harborhvac.com" />
            </Labelled>
          )}
          {staff.length > 0 && (
            <Labelled label="Contact">
              <Select value={contact || '-'} onValueChange={(value) => setContact(value === '-' ? '' : value)}>
                <SelectTrigger aria-label="Contact">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="-">No contact yet</SelectItem>
                  {staff.map((row) => (
                    <SelectItem key={row.id} value={row.id} description={text(row, 'title') || undefined}>
                      {text(row, 'name')}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </Labelled>
          )}
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
            <Labelled label={`Amount (${currency})`}>
              <Input type="number" min={0} value={amount} onChange={(event) => setAmount(event.target.value)} placeholder="24000" />
            </Labelled>
            <Labelled label="Stage">
              <Select value={stage} onValueChange={setStage}>
                <SelectTrigger aria-label="Stage">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {OPEN_STAGES.map((option) => (
                    <SelectItem key={option.value} value={option.value}>
                      {option.label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </Labelled>
            <Labelled label="Close date">
              <Input type="date" value={close} onChange={(event) => setClose(event.target.value)} />
            </Labelled>
          </div>
          {error && <Notice tone="failed">{error}</Notice>}
          <div className="mt-2 flex justify-end gap-2">
            <Button type="button" variant="ghost" onClick={() => onOpenChange(false)}>
              Cancel
            </Button>
            <Button type="button" onClick={() => void submit()} variant="primary" disabled={saving}>
              Add deal
            </Button>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}
