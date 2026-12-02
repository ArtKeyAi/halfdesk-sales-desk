import { Button, Dialog, DialogContent, DialogDescription, DialogTitle, Input, Notice } from '@halfdesk/dashboard';
import { useEffect, useState } from 'react';
import { domainOf, text, useRows } from '../lib/data';
import { save } from '../lib/mutations';
import { enterSubmits } from './AddLead';
import { Labelled } from './bits';
import { useSheets } from './Sheets';

/** One company by hand, keyed by its domain. Research and Enrich fill in the rest. */
export function AddAccountDialog({ open, onOpenChange }: { open: boolean; onOpenChange: (open: boolean) => void }) {
  const companies = useRows('companies');
  const dnc = useRows('dnc');
  const sheets = useSheets();
  const [name, setName] = useState('');
  const [site, setSite] = useState('');
  const [industry, setIndustry] = useState('');
  const [employees, setEmployees] = useState('');
  const [location, setLocation] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [existing, setExisting] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!open) return;
    setName('');
    setSite('');
    setIndustry('');
    setEmployees('');
    setLocation('');
    setError(null);
    setExisting(null);
  }, [open]);

  const domain = domainOf(site);
  const submit = async () => {
    setExisting(null);
    if (!name.trim()) return setError('An account needs a name.');
    if (!/^[a-z0-9-]+(\.[a-z0-9-]+)+$/.test(domain)) return setError('Give its website, such as harborhvac.com: the domain keeps one row per company.');
    if ((dnc.data ?? []).some((row) => row.id === domain)) return setError(`${domain} is on your do-not-contact list, so it isn't added.`);
    const twin = (companies.data ?? []).find((row) => row.id === domain);
    if (twin) {
      setExisting(twin.id);
      return setError(`${text(twin, 'name') || domain} is already in your accounts.`);
    }
    setSaving(true);
    setError(null);
    try {
      const size = employees.trim() === '' ? null : Number(employees);
      await save('companies', undefined, {
        domain,
        name: name.trim(),
        website: domain,
        industry: industry.trim() || null,
        employees: size !== null && Number.isFinite(size) && size >= 0 ? Math.round(size) : null,
        location: location.trim() || null,
        status: 'prospect',
        tier: 'unscored',
        source: 'Added by you',
      });
      onOpenChange(false);
      sheets.open({ kind: 'company', id: domain });
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : String(reason));
    } finally {
      setSaving(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="flex flex-col p-6" style={{ maxHeight: 'calc(100vh - 48px)' }}>
        <DialogTitle>Add account</DialogTitle>
        <DialogDescription>A company you sell to or want to. Research account writes its brief; Enrich reads its website.</DialogDescription>
        <div className="-mx-1 mt-4 flex min-h-0 flex-1 flex-col gap-4 overflow-y-auto px-1 pb-1" onKeyDown={enterSubmits(() => void submit())}>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <Labelled label="Company">
              <Input autoFocus value={name} onChange={(event) => setName(event.target.value)} placeholder="Harbor HVAC" />
            </Labelled>
            <Labelled label="Website">
              <Input value={site} onChange={(event) => setSite(event.target.value)} placeholder="harborhvac.com" />
            </Labelled>
            <Labelled label="Industry (optional)">
              <Input value={industry} onChange={(event) => setIndustry(event.target.value)} placeholder="HVAC" />
            </Labelled>
            <Labelled label="Employees (optional)">
              <Input type="number" min={0} value={employees} onChange={(event) => setEmployees(event.target.value)} placeholder="40" />
            </Labelled>
          </div>
          <Labelled label="Location (optional)">
            <Input value={location} onChange={(event) => setLocation(event.target.value)} placeholder="Tacoma, WA" />
          </Labelled>
          {error && (
            <Notice
              tone="failed"
              action={
                existing ? (
                  <Button size="sm" variant="ghost" onClick={() => { onOpenChange(false); sheets.open({ kind: 'company', id: existing }); }}>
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
          <Button type="button" variant="primary" onClick={() => void submit()} disabled={saving || !name.trim() || !site.trim()}>
            Add account
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
