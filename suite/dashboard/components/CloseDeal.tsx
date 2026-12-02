import { Button, Dialog, DialogContent, DialogDescription, DialogTitle, Select, SelectContent, SelectItem, SelectTrigger, SelectValue, Textarea, type RecordRow } from '@halfdesk/dashboard';
import { useEffect, useState } from 'react';
import { setDealStage } from '../lib/mutations';
import { Labelled, options } from './bits';

const LOSS_REASONS = ['price', 'timing', 'competitor', 'no decision', 'not a fit', 'went quiet', 'other'];

/** Won or lost: the notes that make the win/loss review worth reading. */
export function CloseDealDialog({ deal, mode, onDone }: { deal: RecordRow | null; mode: 'won' | 'lost' | null; onDone: () => void }) {
  const [notes, setNotes] = useState('');
  const [reason, setReason] = useState('price');
  const [saving, setSaving] = useState(false);
  useEffect(() => {
    if (!mode) return;
    setNotes('');
    setReason('price');
  }, [mode, deal?.id]);
  const submit = async () => {
    if (!mode || !deal) return;
    setSaving(true);
    try {
      await setDealStage(deal, mode, {
        outcome_notes: notes.trim() || null,
        ...(mode === 'lost' ? { loss_reason: reason } : {}),
      });
      onDone();
    } finally {
      setSaving(false);
    }
  };
  return (
    <Dialog open={mode !== null} onOpenChange={(value) => !value && onDone()}>
      <DialogContent className="p-6">
        <DialogTitle>{mode === 'won' ? 'Mark the deal won' : 'Mark the deal lost'}</DialogTitle>
        <DialogDescription>{mode === 'won' ? 'What won it? The win/loss review learns from these notes.' : 'Why was it lost? The win/loss review learns from these notes.'}</DialogDescription>
        <div className="mt-4 flex flex-col gap-4">
          {mode === 'lost' && (
            <Labelled label="Reason">
              <Select value={reason} onValueChange={setReason}>
                <SelectTrigger aria-label="Reason">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {options(LOSS_REASONS).map((option) => (
                    <SelectItem key={option.value} value={option.value}>
                      {option.label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </Labelled>
          )}
          <Labelled label="Notes">
            <Textarea rows={4} value={notes} onChange={(event) => setNotes(event.target.value)} placeholder={mode === 'won' ? 'The champion, the pain, what tipped it' : 'What they chose instead, what we could have done'} />
          </Labelled>
        </div>
        <div className="mt-6 flex justify-end gap-2">
          <Button variant="ghost" onClick={onDone}>
            Cancel
          </Button>
          <Button variant="primary" onClick={() => void submit()} disabled={saving}>
            {mode === 'won' ? 'Mark won' : 'Mark lost'}
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
