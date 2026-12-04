import React, { useCallback, useState } from 'react';
import { ArrowDown, ArrowUp, ArrowUpDown } from 'lucide-react';
import { cn } from '../../utils/cn';

/* ---------------- sorting ---------------- */

export interface SortState {
  key: string;
  dir: 'asc' | 'desc';
}

/** Click a header once for ascending, again for descending. `accessors` map a column key to a comparable value. */
export function useSort<T>(initial: SortState, accessors: Record<string, (row: T) => string | number>) {
  const [sort, setSort] = useState<SortState>(initial);
  const toggle = useCallback((key: string) => setSort((s) => (s.key === key ? { key, dir: s.dir === 'asc' ? 'desc' : 'asc' } : { key, dir: 'asc' })), []);
  const apply = (rows: T[]) => {
    const get = accessors[sort.key];
    if (!get) return rows;
    const m = sort.dir === 'asc' ? 1 : -1;
    return [...rows].sort((a, b) => {
      const x = get(a);
      const y = get(b);
      return (typeof x === 'number' && typeof y === 'number' ? x - y : String(x).localeCompare(String(y), undefined, { numeric: true, sensitivity: 'base' })) * m;
    });
  };
  return { sort, toggle, apply };
}

export const SortTh: React.FC<{ label: string; k: string; sort: SortState; onSort: (k: string) => void; className?: string }> = ({ label, k, sort, onSort, className }) => {
  const active = sort.key === k;
  return (
    <th className={className} aria-sort={active ? (sort.dir === 'asc' ? 'ascending' : 'descending') : 'none'}>
      <button type="button" onClick={() => onSort(k)} className={cn('inline-flex items-center gap-1 uppercase tracking-wider font-bold', active && 'text-[var(--cc-accent)]')} aria-label={`Sort by ${label}`}>
        {label}
        {active ? sort.dir === 'asc' ? <ArrowUp className="w-3 h-3" /> : <ArrowDown className="w-3 h-3" /> : <ArrowUpDown className="w-3 h-3 opacity-40" />}
      </button>
    </th>
  );
};

/* ---------------- small shared bits ---------------- */

export const formatInr = (n: number) => `₹${Math.round(n).toLocaleString('en-IN')}`;

/** Horizontal usage bar (turns amber near the limit and red over it). */
export const UsageBar: React.FC<{ used: number; limit: number; label?: string }> = ({ used, limit, label }) => {
  const pct = limit > 0 ? Math.min(100, Math.round((used / limit) * 100)) : 0;
  const tone = used > limit ? 'bg-rose-500' : pct >= 80 ? 'bg-amber-500' : 'bg-[var(--cc-accent)]';
  return (
    <div className="min-w-[110px]">
      <div className="h-1.5 rounded-full bg-slate-300/40 dark:bg-slate-600/40 overflow-hidden" role="progressbar" aria-valuenow={pct} aria-valuemin={0} aria-valuemax={100} aria-label={label ?? 'Usage'}>
        <div className={cn('h-full rounded-full transition-all', tone)} style={{ width: `${pct}%` }} />
      </div>
    </div>
  );
};

/** Note shown to roles that can look but not change. */
export const ReadOnlyNote: React.FC = () => (
  <div role="note" className="tone-info tone-chip rounded-lg px-3 py-2 text-xs font-medium">
    Your role has view-only access here. You can search, filter and export, but not make changes.
  </div>
);

/* ---------------- status tones (colour per status, used with the shared Chip) ---------------- */

export type Tone = 'good' | 'warn' | 'bad' | 'info' | 'violet' | 'teal' | 'muted';

export const ASSET_STATUS_TONE: Record<string, Tone> = {
  Available: 'good',
  Assigned: 'info',
  'Under Repair': 'warn',
  Damaged: 'bad',
  Lost: 'bad',
  Returned: 'teal',
};
export const ACK_TONE: Record<string, Tone> = { Pending: 'warn', Acknowledged: 'good', Declined: 'bad' };
export const RECOVERY_TONE: Record<string, Tone> = { None: 'muted', Pending: 'warn', Recovered: 'good', Waived: 'violet' };
export const HEALTH_TONE: Record<string, Tone> = { Active: 'good', 'Expiring soon': 'warn', Expired: 'bad', Inactive: 'muted' };
export const ENROL_TONE: Record<string, Tone> = { Enrolled: 'good', Pending: 'warn', 'Opted-out': 'muted', 'Not enrolled': 'bad' };
export const RENEWAL_TONE: Record<string, Tone> = { 'Not started': 'muted', 'In progress': 'info', Renewed: 'good', Lapsed: 'bad' };
export const ALLOCATION_TONE: Record<string, Tone> = { Requested: 'warn', Active: 'good', Rejected: 'bad', Ended: 'muted' };
export const PLAN_TYPE_TONE: Record<string, Tone> = { GMC: 'info', GPA: 'violet', WC: 'teal' };

/** Row action buttons that wrap onto a second line instead of pushing the table wider. */
export const ActionCell: React.FC<{ children: React.ReactNode }> = ({ children }) => <div className="flex flex-wrap items-center gap-1.5 max-w-[150px]">{children}</div>;
