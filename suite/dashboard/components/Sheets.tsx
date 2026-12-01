import { Button, ChevronLeftIcon, Sheet } from '@dashagent/dashboard';
import { createContext, useCallback, useContext, useMemo, useState, type ReactNode } from 'react';
import { text, useRows } from '../lib/data';
import { CompanyView } from './CompanyView';
import { DealView } from './DealView';
import { PersonView } from './PersonView';

/** A record any page can open in a sheet: a deal, a person or a company. */
export type Opened = { kind: 'deal' | 'person' | 'company'; id: string };

interface SheetsApi {
  open: (item: Opened) => void;
  /** The record shown, for a list's selected row. */
  shown: Opened | null;
}

const SheetsContext = createContext<SheetsApi>({ open: () => {}, shown: null });
export const useSheets = () => useContext(SheetsContext);

/**
 * One sheet for every record. Opening a record from inside a sheet (a deal's contact) stacks it, with Back; opening
 * from a page starts a new stack. The stack stays while the sheet slides out, so it never empties mid-animation.
 */
export function SheetsProvider({ children }: { children: ReactNode }) {
  const [stack, setStack] = useState<Opened[]>([]);
  const [isOpen, setOpen] = useState(false);

  const open = useCallback(
    (item: Opened) => {
      setStack((current) => (isOpen ? [...current.filter((entry) => !(entry.kind === item.kind && entry.id === item.id)), item] : [item]));
      setOpen(true);
    },
    [isOpen],
  );
  const top = stack[stack.length - 1] ?? null;
  const api = useMemo(() => ({ open, shown: isOpen ? top : null }), [open, isOpen, top]);

  return (
    <SheetsContext.Provider value={api}>
      {children}
      <Sheet
        open={isOpen && top !== null}
        onOpenChange={setOpen}
        size="lg"
        title={top ? <SheetTitle item={top} /> : ''}
        actions={
          stack.length > 1 ? (
            <Button variant="ghost" size="sm" onClick={() => setStack((current) => current.slice(0, -1))}>
              <ChevronLeftIcon />
              Back
            </Button>
          ) : undefined
        }
      >
        {top?.kind === 'deal' && <DealView id={top.id} />}
        {top?.kind === 'person' && <PersonView id={top.id} />}
        {top?.kind === 'company' && <CompanyView domain={top.id} />}
      </Sheet>
    </SheetsContext.Provider>
  );
}


function SheetTitle({ item }: { item: Opened }) {
  const collection = item.kind === 'deal' ? 'deals' : item.kind === 'person' ? 'people' : 'companies';
  const row = useRows(collection).data?.find((entry) => entry.id === item.id);
  const name = text(row, 'name') || item.id;
  return <span className="truncate" title={name}>{name}</span>;
}
