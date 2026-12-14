import React, { useEffect, useId, useMemo, useState } from 'react';
import { AlertTriangle, ChevronDown, ChevronUp, Search, SlidersHorizontal, X } from 'lucide-react';
import { Chip } from '../dashboard/command-center/shared';
import type { Tone } from '../dashboard/command-center/types';
import { PaginationControls, PaginationSummary } from '../../components/ui/Pagination';
import { cn } from '../../utils/cn';
import { downloadCsv } from '../../utils/download';

/** Shared building blocks for the five Client Management pages (kept local so no other module is touched). */

export const PAGE_SIZE = 10;

/* ---------------- status chips ---------------- */

const STATUS_TONE: Record<string, Tone> = {
  Active: 'good',
  Inactive: 'muted',
  Dead: 'bad',
  Closed: 'violet',
  Open: 'good',
  'On Hold': 'warn',
  Filled: 'info',
  'Not submitted': 'muted',
  'Auto-approved': 'good',
  Verified: 'good',
  Pending: 'warn',
  Unverified: 'bad',
  Applicable: 'good',
  'Not Applicable': 'muted',
  'Requires Verification': 'warn',
  'Expiring Soon': 'warn',
  Published: 'good',
  Expired: 'muted',
  High: 'bad',
  Normal: 'info',
  Mandatory: 'info',
  Optional: 'violet',
  Scheduled: 'info',
  Draft: 'muted',
  'Pending Approval': 'warn',
  Approved: 'good',
  Rejected: 'bad',
  'Tier 1': 'violet',
  'Tier 2': 'info',
  'Tier 3': 'muted',
};

export const StatusChip: React.FC<{ status: string; className?: string }> = ({ status, className }) => (
  <Chip tone={STATUS_TONE[status] ?? 'muted'} className={className}>
    {status}
  </Chip>
);

/* ---------------- dialogs ---------------- */

interface ModalProps {
  title: string;
  subtitle?: string;
  icon?: React.ReactNode;
  onClose: () => void;
  footer?: React.ReactNode;
  size?: 'md' | 'lg' | 'xl';
  children: React.ReactNode;
}

const MODAL_WIDTH = { md: 'max-w-lg', lg: 'max-w-2xl', xl: 'max-w-4xl' };

export const Modal: React.FC<ModalProps> = ({ title, subtitle, icon, onClose, footer, size = 'md', children }) => {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose();
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-slate-950/60 animate-in fade-in duration-150" role="dialog" aria-modal="true" aria-label={title}>
      <div className={cn('cc-card w-full max-h-[92vh] flex flex-col overflow-hidden shadow-2xl', MODAL_WIDTH[size])}>
        <div className="p-4 flex items-start justify-between gap-3 border-b" style={{ borderColor: 'var(--cc-divider)' }}>
          <div className="flex items-start gap-2.5 min-w-0">
            {icon && <span className="tone-info tone-chip w-8 h-8 rounded-lg flex items-center justify-center shrink-0">{icon}</span>}
            <div className="min-w-0">
              <h3 className="cc-title text-sm font-bold">{title}</h3>
              {subtitle && <p className="cc-muted text-[11px] mt-0.5">{subtitle}</p>}
            </div>
          </div>
          <button type="button" onClick={onClose} aria-label="Close dialog" className="cc-muted p-1 rounded hover:opacity-70">
            <X className="w-5 h-5" />
          </button>
        </div>
        <div className="p-4 overflow-y-auto flex-1 text-xs space-y-3">{children}</div>
        {footer && (
          <div className="p-3 sm:p-4 flex flex-wrap justify-end gap-2 border-t" style={{ borderColor: 'var(--cc-divider)' }}>
            {footer}
          </div>
        )}
      </div>
    </div>
  );
};

/** Right-hand panel used by the "View" actions. Full width on phones. */
export const SidePanel: React.FC<{ title: string; subtitle?: string; onClose: () => void; children: React.ReactNode; wide?: boolean }> = ({ title, subtitle, onClose, children, wide }) => {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose();
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);
  return (
    <div className="fixed inset-0 z-50 flex justify-end bg-slate-950/50 animate-in fade-in duration-150" role="dialog" aria-modal="true" aria-label={title} onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <aside className={cn('cc-card h-full w-full flex flex-col rounded-none sm:rounded-l-2xl shadow-2xl animate-in slide-in-from-right duration-200', wide ? 'sm:max-w-3xl' : 'sm:max-w-xl')}>
        <header className="p-4 flex items-start justify-between gap-3 border-b shrink-0" style={{ borderColor: 'var(--cc-divider)' }}>
          <div className="min-w-0">
            <h3 className="cc-title text-sm font-bold truncate">{title}</h3>
            {subtitle && <p className="cc-muted text-[11px] mt-0.5">{subtitle}</p>}
          </div>
          <button type="button" onClick={onClose} aria-label="Close panel" className="cc-muted p-1 rounded hover:opacity-70 shrink-0">
            <X className="w-5 h-5" />
          </button>
        </header>
        <div className="flex-1 overflow-y-auto p-4 text-xs space-y-4">{children}</div>
      </aside>
    </div>
  );
};

export const ConfirmDialog: React.FC<{
  title: string;
  message: React.ReactNode;
  confirmLabel: string;
  danger?: boolean;
  onConfirm: () => void;
  onClose: () => void;
}> = ({ title, message, confirmLabel, danger, onConfirm, onClose }) => (
  <Modal
    title={title}
    icon={<AlertTriangle className="w-4 h-4" />}
    onClose={onClose}
    footer={
      <>
        <button type="button" className="cc-btn cc-btn-secondary" onClick={onClose}>
          Cancel
        </button>
        <button
          type="button"
          className={cn('cc-btn', danger ? 'cc-btn-danger' : 'cc-btn-primary')}
          onClick={() => {
            onConfirm();
            onClose();
          }}
        >
          {confirmLabel}
        </button>
      </>
    }
  >
    <div className="cc-text text-xs leading-relaxed">{message}</div>
  </Modal>
);

/* ---------------- form bits ---------------- */

export const Field: React.FC<{ label: string; required?: boolean; hint?: string; className?: string; children: React.ReactNode }> = ({ label, required, hint, className, children }) => (
  <div className={cn('min-w-0', className)}>
    <label className="cc-label">
      {label}
      {required && <span className="text-rose-500"> *</span>}
    </label>
    {children}
    {hint && <p className="cc-hint">{hint}</p>}
  </div>
);

export const FormError: React.FC<{ message: string | null }> = ({ message }) =>
  message ? (
    <div role="alert" className="tone-bad tone-chip rounded-lg px-3 py-2 text-xs font-medium flex items-start gap-2">
      <AlertTriangle className="w-3.5 h-3.5 mt-0.5 shrink-0" />
      <span>{message}</span>
    </div>
  ) : null;

export const Switch: React.FC<{ checked: boolean; onChange: (v: boolean) => void; label: string; disabled?: boolean }> = ({ checked, onChange, label, disabled }) => (
  <button
    type="button"
    role="switch"
    aria-checked={checked}
    aria-label={label}
    disabled={disabled}
    onClick={() => onChange(!checked)}
    className={cn('relative inline-flex h-5 w-9 shrink-0 items-center rounded-full transition-colors disabled:opacity-50', checked ? 'bg-[var(--cc-accent)]' : 'bg-slate-300 dark:bg-slate-600')}
  >
    <span className={cn('inline-block h-4 w-4 rounded-full bg-white shadow transition-transform', checked ? 'translate-x-[18px]' : 'translate-x-0.5')} />
  </button>
);

export const SwitchRow: React.FC<{ label: string; hint?: string; checked: boolean; onChange: (v: boolean) => void }> = ({ label, hint, checked, onChange }) => (
  <div className="flex items-center justify-between gap-3 py-2">
    <div className="min-w-0">
      <p className="cc-title text-xs font-semibold">{label}</p>
      {hint && <p className="cc-muted text-[11px]">{hint}</p>}
    </div>
    <Switch checked={checked} onChange={onChange} label={label} />
  </div>
);

/* ---------------- list scaffolding ---------------- */

export const SearchBox: React.FC<{ value: string; onChange: (v: string) => void; placeholder: string }> = ({ value, onChange, placeholder }) => (
  <div className="relative min-w-0">
    <Search className="w-3.5 h-3.5 cc-muted absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
    <input type="search" className="cc-input !pl-8" value={value} onChange={(e) => onChange(e.target.value)} placeholder={placeholder} aria-label={placeholder} />
  </div>
);

/** Page slice + page number that snaps back to 1 whenever the filtered list changes. */
export function usePaging<T>(items: T[], resetKey: string, pageSize = PAGE_SIZE) {
  const [page, setPage] = useState(1);
  const totalPages = Math.max(1, Math.ceil(items.length / pageSize));
  useEffect(() => setPage(1), [resetKey]);
  useEffect(() => setPage((p) => Math.min(p, totalPages)), [totalPages]);
  const pageItems = useMemo(() => items.slice((page - 1) * pageSize, page * pageSize), [items, page, pageSize]);
  return { page, setPage, totalPages, pageItems, pageSize };
}

export const PagerBar: React.FC<{ page: number; totalPages: number; total: number; pageSize?: number; label: string; onPage: (p: number) => void }> = ({
  page,
  totalPages,
  total,
  pageSize = PAGE_SIZE,
  label,
  onPage,
}) => (
  <div className="flex items-center justify-between gap-3 mt-3">
    <PaginationSummary page={page} total={total} pageSize={pageSize} itemLabel={label} />
    {totalPages > 1 && <PaginationControls page={page} totalPages={totalPages} onPageChange={onPage} mobileIndicator />}
  </div>
);

export const EmptyRow: React.FC<{ cols: number; children: React.ReactNode }> = ({ cols, children }) => (
  <tr>
    <td colSpan={cols} className="!text-center cc-muted py-8">
      {children}
    </td>
  </tr>
);

export const countBy = <T,>(items: T[], pred: (i: T) => boolean) => items.filter(pred).length;

/* ---------------- CSV export (client side) ---------------- */

const csvCell = (v: unknown) => {
  const s = String(v ?? '');
  return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
};

export const exportRowsCsv = (fileName: string, header: string[], rows: unknown[][]) =>
  downloadCsv([header, ...rows].map((r) => r.map(csvCell).join(',')).join('\n'), fileName);

export const formatDate = (iso: string) => {
  if (!iso) return '—';
  const d = new Date(`${iso.slice(0, 10)}T00:00:00`);
  return Number.isNaN(d.getTime()) ? iso : d.toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' });
};

/* ---------------- row actions ---------------- */

export const ActionBtn: React.FC<{ icon: React.ReactNode; label: string; onClick: () => void; tone?: 'good' | 'bad' | 'info' | 'warn' }> = ({ icon, label, onClick, tone }) => (
  <button
    type="button"
    title={label}
    aria-label={label}
    onClick={onClick}
    className={cn('cc-btn !h-8 !px-2 sm:!px-2.5 gap-1', tone ? `cc-btn-tone tone-${tone}` : 'cc-btn-secondary')}
  >
    {icon}
    <span className="lg:hidden text-[11px]">{label}</span>
  </button>
);

export const RowActions: React.FC<{ children: React.ReactNode }> = ({ children }) => <div className="flex flex-wrap lg:flex-nowrap items-center gap-1.5">{children}</div>;

/** KPI row: 2 columns on phones, 4 from lg. */
export const KpiGrid: React.FC<{ children: React.ReactNode }> = ({ children }) => <div className="grid grid-cols-2 lg:grid-cols-4 gap-2.5 sm:gap-3">{children}</div>;

/** Controls always visible in a filter bar: Search plus the three most-used filters (Client, Location, Status ...). Anything after them goes behind "More Filters". */
export const PRIMARY_FILTERS = 4;

/** How many filter controls inside these nodes are set (a dropdown/input with a value other than empty or "all", or a ticked box). */
const countActiveFilters = (nodes: React.ReactNode): number => {
  let n = 0;
  React.Children.forEach(nodes, (child) => {
    if (!React.isValidElement(child)) return;
    const p = child.props as { value?: unknown; checked?: unknown; children?: React.ReactNode };
    if ('value' in p || 'checked' in p) {
      if (p.checked === true || (typeof p.value === 'string' && p.value !== '' && p.value !== 'all')) n += 1;
    } else if (p.children) {
      n += countActiveFilters(p.children);
    }
  });
  return n;
};

/**
 * Filter card used by every list page: Search + the main filters stay in view; any further filters sit behind one
 * "More Filters" button (same look as the Candidate List) that opens and closes an inline panel. Values live in the page,
 * so filtering keeps working while the panel is closed and the button shows how many extra filters are set.
 */
export const FilterBar: React.FC<{ children: React.ReactNode; className?: string; primary?: number }> = ({ children, className, primary = PRIMARY_FILTERS }) => {
  const [open, setOpen] = useState(false);
  const panelId = useId();
  const items = React.Children.toArray(children);
  if (items.length <= primary) {
    return <div className={cn('grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2 mb-3', className)}>{children}</div>;
  }
  const more = items.slice(primary);
  const active = countActiveFilters(more);
  const highlighted = open || active > 0;
  return (
    <div className="mb-3 space-y-2">
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 items-end gap-2">
        {items.slice(0, primary)}
        <button
          type="button"
          className={cn('cc-btn cc-btn-secondary w-full justify-center', highlighted && '!border-[var(--cc-accent)] !text-[var(--cc-accent)]')}
          aria-expanded={open}
          aria-controls={panelId}
          onClick={() => setOpen((o) => !o)}
        >
          <SlidersHorizontal className="w-3.5 h-3.5" />
          <span>More Filters</span>
          {active > 0 && <span className="px-1.5 rounded-full text-[10px] font-bold bg-sky-600 text-white tabular-nums">{active}</span>}
          {open ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
        </button>
      </div>
      {open && (
        <div
          id={panelId}
          role="group"
          aria-label="More filters"
          className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2 rounded-xl border p-3 [border-color:var(--cc-divider)]"
          onKeyDown={(e) => e.key === 'Escape' && setOpen(false)}
        >
          {more}
        </div>
      )}
    </div>
  );
};
