import React from 'react';
import { CheckCircle2 } from 'lucide-react';
import { SelectMenu } from '../../components/ui/SelectMenu';
import { cn } from '../../utils/cn';
import { CLIENT_HIERARCHIES, type Applicability } from '../../data/mockAttendanceData';

/** Short text for tables: "All clients", "TCS, Infosys" or "2COMS · 2 locations". */
export const applicabilityText = (a?: Applicability): string => {
  if (!a || a.scope === 'All clients') return 'All clients';
  const clients = CLIENT_HIERARCHIES.filter((c) => a.clientIds.includes(c.id));
  if (clients.length === 0) return 'No client selected';
  const names = clients.map((c) => c.name.replace(/ Services| Consultancy/g, '')).slice(0, 2).join(', ') + (clients.length > 2 ? ` +${clients.length - 2}` : '');
  return a.locationIds.length > 0 ? `${names} · ${a.locationIds.length} location${a.locationIds.length === 1 ? '' : 's'}` : names;
};

/** Returns an error message when the choice is not usable, otherwise null. */
export const validateApplicability = (a: Applicability): string | null => (a.scope === 'Selected' && a.clientIds.length === 0 ? 'Select at least one client, or choose All clients.' : null);

const chip = (on: boolean) =>
  cn(
    'inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border text-[11px] font-semibold transition-colors',
    on ? 'bg-sky-100 dark:bg-sky-950/60 border-sky-400 dark:border-sky-700 text-sky-800 dark:text-sky-300' : 'bg-white dark:bg-slate-800 border-slate-300 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:border-sky-400'
  );

/**
 * Client / location applicability, shared by shift and leave configuration.
 * "All clients" applies everywhere; "Selected" picks clients, and optionally narrows to some of their locations
 * (no location picked means every location of the chosen clients).
 */
export const ApplicabilityPicker: React.FC<{ value: Applicability; onChange: (v: Applicability) => void }> = ({ value, onChange }) => {
  const toggleClient = (id: string) => {
    const on = value.clientIds.includes(id);
    const clientIds = on ? value.clientIds.filter((c) => c !== id) : [...value.clientIds, id];
    const keep = new Set(CLIENT_HIERARCHIES.filter((c) => clientIds.includes(c.id)).flatMap((c) => c.locations.map((l) => l.id)));
    onChange({ ...value, clientIds, locationIds: value.locationIds.filter((l) => keep.has(l)) });
  };
  const toggleLocation = (id: string) => onChange({ ...value, locationIds: value.locationIds.includes(id) ? value.locationIds.filter((l) => l !== id) : [...value.locationIds, id] });
  const chosen = CLIENT_HIERARCHIES.filter((c) => value.clientIds.includes(c.id));

  return (
    <div className="space-y-2.5">
      <SelectMenu
        value={value.scope}
        onChange={(e) => onChange(e.target.value === 'All clients' ? { scope: 'All clients', clientIds: [], locationIds: [] } : { ...value, scope: 'Selected' })}
        aria-label="Applicable clients"
        className="w-full bg-white dark:bg-slate-800 border border-slate-300 dark:border-slate-700 text-slate-900 dark:text-slate-100 rounded-lg px-3 py-2"
      >
        <option value="All clients">All clients and locations</option>
        <option value="Selected">Selected clients / locations</option>
      </SelectMenu>
      {value.scope === 'Selected' && (
        <>
          <div>
            <p className="text-[11px] font-semibold text-slate-600 dark:text-slate-300 mb-1.5">Clients</p>
            <div className="flex flex-wrap gap-1.5">
              {CLIENT_HIERARCHIES.map((c) => (
                <button key={c.id} type="button" aria-pressed={value.clientIds.includes(c.id)} onClick={() => toggleClient(c.id)} className={chip(value.clientIds.includes(c.id))}>
                  {value.clientIds.includes(c.id) && <CheckCircle2 className="w-3 h-3" />} {c.name}
                </button>
              ))}
            </div>
          </div>
          {chosen.length > 0 && (
            <div>
              <p className="text-[11px] font-semibold text-slate-600 dark:text-slate-300 mb-1.5">
                Locations <span className="font-normal text-slate-500 dark:text-slate-400">(none selected means every location)</span>
              </p>
              <div className="flex flex-wrap gap-1.5">
                {chosen.flatMap((c) =>
                  c.locations.map((l) => (
                    <button key={l.id} type="button" aria-pressed={value.locationIds.includes(l.id)} onClick={() => toggleLocation(l.id)} className={chip(value.locationIds.includes(l.id))}>
                      {value.locationIds.includes(l.id) && <CheckCircle2 className="w-3 h-3" />} {chosen.length > 1 ? `${c.code} · ` : ''}
                      {l.name}
                    </button>
                  ))
                )}
              </div>
            </div>
          )}
        </>
      )}
    </div>
  );
};
