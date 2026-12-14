import React, { useMemo, useState } from 'react';
import { CheckCircle2, Download, Layers, Pencil, Plus, Power, PowerOff, XCircle, type LucideIcon } from 'lucide-react';
import { KpiCard } from '../../components/page/KpiCard';
import { SectionCard } from '../../components/page/SectionCard';
import { SelectMenu } from '../../components/ui/SelectMenu';
import {
  ActionBtn,
  EmptyRow,
  exportRowsCsv,
  Field,
  FilterBar,
  FormError,
  KpiGrid,
  Modal,
  PagerBar,
  RowActions,
  SearchBox,
  StatusChip,
  usePaging,
} from '../clients/ClientUi';
import type { ListStore, MasterStatus } from './listStore';

export interface FieldDef<T> {
  key: keyof T & string;
  label: string;
  type?: 'text' | 'textarea' | 'select' | 'number' | 'date';
  required?: boolean;
  /** Fixed list, or a list that depends on what is already filled in (dependent dropdowns). */
  options?: string[] | ((draft: Partial<T>) => string[]);
  placeholder?: string;
  hint?: string;
  maxLength?: number;
  /** Clearing these keys when this field changes (child dropdowns). */
  resets?: (keyof T & string)[];
  /** Spans both columns in the dialog. */
  wide?: boolean;
}

export interface ColumnDef<T> {
  label: string;
  render: (row: T) => React.ReactNode;
  csv?: (row: T) => string | number;
  className?: string;
}

interface MasterSectionProps<T extends { id: string; status: MasterStatus }> {
  noun: string;
  title: string;
  subtitle: string;
  store: ListStore<T>;
  idPrefix: string;
  fields: FieldDef<T>[];
  columns: ColumnDef<T>[];
  searchText: (row: T) => string;
  /** Row keys to offer as dropdown filters. */
  filterKeys?: (keyof T & string)[];
  filterLabels?: Partial<Record<keyof T & string, string>>;
  /** Fields that must be unique (compared case-insensitively, together with `uniqueWithin`). */
  uniqueKey?: keyof T & string;
  uniqueWithin?: (keyof T & string)[];
  /** Fixed values added to a new row (created date, counters). */
  defaults: (draft: Partial<T>) => Partial<T>;
  icon: LucideIcon;
  addLabel: string;
  exportName: string;
  minWidth?: number;
  /** Extra buttons in each row's Action cell (preview, notify, ...). */
  extraActions?: (row: T) => React.ReactNode;
  /** Replaces the add/edit dialog with a full-page form (the page shows it instead of the list while open). */
  customForm?: (a: { row: T | null; rows: T[]; onCancel: () => void; save: (draft: Partial<T>) => void }) => React.ReactNode;
  /** Hide the running S. No. column when a column already shows the record id. */
  hideSerial?: boolean;
  onToast: (msg: string) => void;
}

/** One master list (search, filters, add/edit dialog, activate/deactivate, CSV) in the same look as the Client Management pages. */
export function MasterSection<T extends { id: string; status: MasterStatus }>(p: MasterSectionProps<T>) {
  const rows = p.store.use();
  const [search, setSearch] = useState('');
  const [status, setStatus] = useState('all');
  const [filters, setFilters] = useState<Record<string, string>>({});
  const [editing, setEditing] = useState<T | 'new' | null>(null);

  const filterKeys = p.filterKeys ?? [];
  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return rows.filter(
      (r) =>
        (status === 'all' || r.status === status) &&
        filterKeys.every((k) => !filters[k] || filters[k] === 'all' || String(r[k]) === filters[k]) &&
        (!q || p.searchText(r).toLowerCase().includes(q))
    );
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [rows, search, status, filters]);
  const { page, setPage, totalPages, pageItems } = usePaging(filtered, `${search}|${status}|${JSON.stringify(filters)}`);

  const active = rows.filter((r) => r.status === 'Active').length;

  const toggle = (r: T) => {
    const next: MasterStatus = r.status === 'Active' ? 'Inactive' : 'Active';
    p.store.update(r.id, { status: next } as Partial<T>);
    p.onToast(`${cap(p.noun)} ${next === 'Active' ? 'activated' : 'deactivated'}.`);
  };

  const saveCustom = (draft: Partial<T>) => {
    const row = editing && editing !== 'new' ? editing : null;
    if (row) {
      p.store.update(row.id, draft);
      p.onToast(`${cap(p.noun)} updated.`);
    } else {
      p.store.add({ ...(p.defaults(draft) as object), status: 'Active', ...draft, id: p.store.nextId(p.idPrefix) } as T);
      p.onToast(`${cap(p.noun)} added.`);
    }
    setEditing(null);
  };

  if (editing && p.customForm) {
    return <div className="space-y-4">{p.customForm({ row: editing === 'new' ? null : editing, rows, onCancel: () => setEditing(null), save: saveCustom })}</div>;
  }

  return (
    <div className="space-y-4">
      <KpiGrid>
        <KpiCard label={`Total ${p.noun}s`} value={String(rows.length)} detail="In the master" icon={Layers} tone="info" />
        <KpiCard label="Active" value={String(active)} detail="Available in dropdowns" icon={CheckCircle2} tone="good" />
        <KpiCard label="Inactive" value={String(rows.length - active)} detail="Hidden from new records" icon={XCircle} tone="muted" />
        <KpiCard label="Showing" value={String(filtered.length)} detail="Match the filters below" icon={p.icon} tone="violet" />
      </KpiGrid>

      <SectionCard
        title={p.title}
        subtitle={p.subtitle}
        action={
          <div className="flex gap-2 [&>.cc-btn]:flex-1 sm:[&>.cc-btn]:flex-none">
            <button
              type="button"
              className="cc-btn cc-btn-secondary"
              onClick={() => exportRowsCsv(`${p.exportName}.csv`, [...p.columns.map((c) => c.label), 'Status'], filtered.map((r) => [...p.columns.map((c) => c.csv?.(r) ?? ''), r.status]))}
            >
              <Download className="w-3.5 h-3.5" /> Export
            </button>
            <button type="button" className="cc-btn cc-btn-primary" onClick={() => setEditing('new')}>
              <Plus className="w-3.5 h-3.5" /> {p.addLabel}
            </button>
          </div>
        }
      >
        <FilterBar className={filterKeys.length >= 2 ? 'lg:grid-cols-4' : 'lg:grid-cols-3'}>
          <SearchBox value={search} onChange={setSearch} placeholder={`Search ${p.noun}`} />
          <SelectMenu aria-label="Filter by status" className="cc-input" value={status} onChange={(e) => setStatus(e.target.value)}>
            <option value="all">All statuses</option>
            <option value="Active">Active</option>
            <option value="Inactive">Inactive</option>
          </SelectMenu>
          {filterKeys.map((k) => {
            const values = [...new Set(rows.map((r) => String(r[k] ?? '')).filter(Boolean))].sort();
            const label = p.filterLabels?.[k] ?? k;
            return (
              <SelectMenu key={k} aria-label={`Filter by ${label}`} className="cc-input" value={filters[k] ?? 'all'} onChange={(e) => setFilters((f) => ({ ...f, [k]: e.target.value }))}>
                <option value="all">{`All ${label}`}</option>
                {values.map((v) => (
                  <option key={v} value={v}>
                    {v}
                  </option>
                ))}
              </SelectMenu>
            );
          })}
        </FilterBar>

        <div className="cc-table-wrap">
          <table className="cc-table" style={{ minWidth: p.minWidth ?? 760 }}>
            <thead>
              <tr>
                {!p.hideSerial && <th>S. No.</th>}
                {p.columns.map((c) => (
                  <th key={c.label}>{c.label}</th>
                ))}
                <th>Status</th>
                <th>Action</th>
              </tr>
            </thead>
            <tbody>
              {pageItems.length === 0 && <EmptyRow cols={p.columns.length + (p.hideSerial ? 2 : 3)}>{`No ${p.noun}s match these filters.`}</EmptyRow>}
              {pageItems.map((r, i) => (
                <tr key={r.id}>
                  {!p.hideSerial && <td className="tabular-nums cc-muted">{(page - 1) * 10 + i + 1}</td>}
                  {p.columns.map((c) => (
                    <td key={c.label} className={c.className}>
                      {c.render(r)}
                    </td>
                  ))}
                  <td>
                    <StatusChip status={r.status} />
                  </td>
                  <td>
                    <RowActions>
                      {p.extraActions?.(r)}
                      <ActionBtn icon={<Pencil className="w-3.5 h-3.5" />} label="Edit" onClick={() => setEditing(r)} />
                      {r.status === 'Active' ? (
                        <ActionBtn icon={<PowerOff className="w-3.5 h-3.5" />} label="Deactivate" tone="bad" onClick={() => toggle(r)} />
                      ) : (
                        <ActionBtn icon={<Power className="w-3.5 h-3.5" />} label="Activate" tone="good" onClick={() => toggle(r)} />
                      )}
                    </RowActions>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <PagerBar page={page} totalPages={totalPages} total={filtered.length} label={`${p.noun}s`} onPage={setPage} />
      </SectionCard>

      {editing && !p.customForm && <MasterDialog {...p} rows={rows} row={editing === 'new' ? null : editing} onClose={() => setEditing(null)} />}
    </div>
  );
}

const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);

function MasterDialog<T extends { id: string; status: MasterStatus }>(p: MasterSectionProps<T> & { rows: T[]; row: T | null; onClose: () => void }) {
  const [draft, setDraft] = useState<Partial<T>>(() => (p.row ? { ...p.row } : ({ status: 'Active' } as Partial<T>)));
  const [error, setError] = useState<string | null>(null);
  const formId = `master-${p.idPrefix}`;
  const set = (k: keyof T & string, v: string, resets?: (keyof T & string)[]) =>
    setDraft((d) => {
      const next = { ...d, [k]: v } as Partial<T>;
      resets?.forEach((r) => ((next as Record<string, unknown>)[r] = ''));
      return next;
    });

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    for (const f of p.fields) {
      if (f.required && !String(draft[f.key] ?? '').trim()) return setError(`${f.label} is required.`);
    }
    if (p.uniqueKey) {
      const key = p.uniqueKey;
      const clash = p.rows.some(
        (r) => r.id !== p.row?.id && String(r[key]).trim().toLowerCase() === String(draft[key] ?? '').trim().toLowerCase() && (p.uniqueWithin ?? []).every((w) => r[w] === draft[w])
      );
      if (clash) return setError(`A ${p.noun} named "${String(draft[key]).trim()}" already exists${p.uniqueWithin?.length ? ' here' : ''}.`);
    }
    const clean = Object.fromEntries(Object.entries(draft).map(([k, v]) => [k, typeof v === 'string' ? v.trim() : v])) as Partial<T>;
    if (p.row) {
      p.store.update(p.row.id, clean);
      p.onToast(`${cap(p.noun)} updated.`);
    } else {
      p.store.add({ ...(p.defaults(clean) as object), ...clean, id: p.store.nextId(p.idPrefix) } as T);
      p.onToast(`${cap(p.noun)} added.`);
    }
    p.onClose();
  };

  return (
    <Modal
      title={p.row ? `Edit ${cap(p.noun)}` : p.addLabel}
      subtitle={p.subtitle}
      icon={<p.icon className="w-4 h-4" />}
      onClose={p.onClose}
      footer={
        <>
          <button type="button" className="cc-btn cc-btn-secondary" onClick={p.onClose}>
            Cancel
          </button>
          <button type="submit" form={formId} className="cc-btn cc-btn-primary">
            {p.row ? 'Save changes' : `Add ${p.noun}`}
          </button>
        </>
      }
    >
      <form id={formId} onSubmit={submit} className="grid grid-cols-1 sm:grid-cols-2 gap-3" noValidate>
        <div className="sm:col-span-2">
          <FormError message={error} />
        </div>
        {p.fields.map((f, idx) => {
          const val = String(draft[f.key] ?? '');
          const opts = typeof f.options === 'function' ? f.options(draft) : f.options;
          return (
            <Field key={f.key} label={f.label} required={f.required} hint={f.hint ?? (f.type === 'textarea' && f.maxLength ? `${val.length}/${f.maxLength}` : undefined)} className={f.wide || f.type === 'textarea' ? 'sm:col-span-2' : undefined}>
              {f.type === 'select' ? (
                <SelectMenu className="cc-input" aria-label={f.label} value={val} onChange={(e) => set(f.key, e.target.value, f.resets)}>
                  <option value="">{`Select ${f.label.toLowerCase()}`}</option>
                  {(opts ?? []).map((o) => (
                    <option key={o} value={o}>
                      {o}
                    </option>
                  ))}
                </SelectMenu>
              ) : f.type === 'textarea' ? (
                <textarea className="cc-input !h-24 !py-2 resize-none" aria-label={f.label} value={val} maxLength={f.maxLength} placeholder={f.placeholder} onChange={(e) => set(f.key, e.target.value)} />
              ) : (
                <input className="cc-input" aria-label={f.label} type={f.type ?? 'text'} value={val} maxLength={f.maxLength ?? 120} placeholder={f.placeholder} autoFocus={idx === 0} onChange={(e) => set(f.key, e.target.value)} />
              )}
            </Field>
          );
        })}
        <Field label="Status">
          <SelectMenu className="cc-input" aria-label="Status" value={String(draft.status ?? 'Active')} onChange={(e) => set('status' as keyof T & string, e.target.value)}>
            <option value="Active">Active</option>
            <option value="Inactive">Inactive</option>
          </SelectMenu>
        </Field>
      </form>
    </Modal>
  );
}
