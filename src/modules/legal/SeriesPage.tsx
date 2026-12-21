import React, { useMemo, useState } from 'react';
import { CheckCircle2, Download, Hash, Pencil, Plus, Power, PowerOff, ReceiptText } from 'lucide-react';
import { PageHeader } from '../../components/page/PageHeader';
import { PageBody } from '../../components/page/PageBody';
import { KpiCard } from '../../components/page/KpiCard';
import { SectionCard } from '../../components/page/SectionCard';
import { SelectMenu } from '../../components/ui/SelectMenu';
import { Toast } from '../../components/ui/Toast';
import { useToast } from '../../hooks/useToast';
import { AccessSection } from '../../access/sectionAccess';
import { useRole } from '../../context/RoleContext';
import { ActionBtn, ConfirmDialog, EmptyRow, exportRowsCsv, Field, FilterBar, FormError, KpiGrid, Modal, PagerBar, RowActions, SearchBox, usePaging } from '../clients/ClientUi';
import {
  INVOICE_CATEGORIES,
  MAX_INVOICE_NO_LENGTH,
  NUMBER_FORMATS,
  SERIES_KINDS,
  currentFinancialYear,
  financialYearOf,
  financialYearOptions,
  formatInvoiceNo,
  type InvoiceCategory,
  type InvoiceSeries,
  type Lifecycle,
  type NumberFormat,
  type SeriesKind,
} from './legalData';
import { entityName, gstinLabel, legalService, suggestPrefix, useLegalData } from './legalStore';
import { LifecycleChip, num } from './LegalUi';
import { Chip } from '../dashboard/command-center/shared';
import { todayIso } from '../../utils/today';

const KindBadge: React.FC<{ kind: SeriesKind }> = ({ kind }) => <Chip tone={kind === 'NAPS' ? 'violet' : 'info'}>{kind}</Chip>;

/* ------------------------------------------------------------------ */
/* Add / edit                                                           */
/* ------------------------------------------------------------------ */

const SeriesDialog: React.FC<{ series: InvoiceSeries | null; onClose: () => void; onSaved: (m: string) => void }> = ({ series, onClose, onSaved }) => {
  const data = useLegalData();
  const isNew = !series;
  const issued = !!series && series.currentSeq > series.startNumber;
  const [error, setError] = useState<string | null>(null);
  const [f, setF] = useState({
    entityId: series?.entityId ?? '',
    gstinId: series?.gstinId ?? '',
    kind: (series?.kind ?? 'Taxable') as SeriesKind,
    category: (series?.category ?? 'Tax Invoice') as InvoiceCategory,
    prefix: series?.prefix ?? '',
    format: (series?.format ?? 'PREFIX/FY/SEQ') as NumberFormat,
    padding: String(series?.padding ?? 5),
    startNumber: String(series?.startNumber ?? 1),
    currentSeq: String(series?.currentSeq ?? 1),
    financialYear: series?.financialYear ?? currentFinancialYear(),
    status: (series?.status ?? 'Active') as Lifecycle,
  });
  const set = (p: Partial<typeof f>) => setF((c) => ({ ...c, ...p }));

  const entity = data.entities.find((e) => e.id === f.entityId);
  const gstins = (entity?.gstins ?? []).filter((g) => g.status === 'Active' || g.id === series?.gstinId);
  const entities = data.entities.filter((e) => e.status === 'Active' || e.id === series?.entityId);
  const fyChoices = Array.from(new Set([...financialYearOptions(), f.financialYear]));
  const lock = issued; // numbers have been issued: identity of the series is frozen

  const pickGstin = (gstinId: string) => {
    const g = entity?.gstins.find((x) => x.id === gstinId);
    set({ gstinId, ...(g && !f.prefix ? { prefix: suggestPrefix(f.kind, g.state) } : {}) });
  };

  const padding = num(f.padding);
  const current = num(f.currentSeq);
  const previewOk = Number.isFinite(padding) && Number.isFinite(current) && f.prefix.trim() !== '' && current >= 1;
  const preview = previewOk ? formatInvoiceNo({ prefix: f.prefix, format: f.format, padding, financialYear: f.financialYear }, current) : '';

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    const input = { ...f, padding: num(f.padding), startNumber: num(f.startNumber), currentSeq: num(f.currentSeq) };
    const res = series ? legalService.updateSeries(series.id, input) : legalService.addSeries(input);
    if (!res.ok) return setError(res.error);
    onSaved(`${f.kind} series ${f.prefix.trim().toUpperCase()} for ${f.financialYear} ${series ? 'updated' : 'created'}.`);
    onClose();
  };

  return (
    <Modal
      title={isNew ? 'Add Invoice Series' : 'Edit Invoice Series'}
      subtitle="A numbering sequence for one GSTIN, kind of invoice and financial year"
      icon={<ReceiptText className="w-4 h-4" />}
      size="xl"
      onClose={onClose}
      footer={
        <>
          <button type="button" className="cc-btn cc-btn-secondary" onClick={onClose}>
            Cancel
          </button>
          <button type="submit" form="series-form" className="cc-btn cc-btn-primary">
            {isNew ? 'Save series' : 'Save changes'}
          </button>
        </>
      }
    >
      <form id="series-form" onSubmit={submit} className="space-y-3" noValidate>
        <FormError message={error} />
        {lock && <p className="tone-info tone-chip rounded-lg px-3 py-2 text-xs">Invoices have been issued from this series, so only the status and a higher current number can change.</p>}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <Field label="Applicable legal entity" required>
            <SelectMenu className="cc-input" value={f.entityId} onChange={(e) => set({ entityId: e.target.value, gstinId: '' })} disabled={!isNew}>
              <option value="">Select legal entity</option>
              {entities.map((e) => (
                <option key={e.id} value={e.id}>
                  {e.name}
                </option>
              ))}
            </SelectMenu>
          </Field>
          <Field label="GSTIN" required hint={entity ? undefined : 'Choose the legal entity first'}>
            <SelectMenu className="cc-input" value={f.gstinId} onChange={(e) => pickGstin(e.target.value)} disabled={!entity || lock}>
              <option value="">{entity ? 'Select GSTIN' : 'Select a legal entity first'}</option>
              {gstins.map((g) => (
                <option key={g.id} value={g.id}>
                  {g.state} · {g.gstin}
                </option>
              ))}
            </SelectMenu>
          </Field>
          <Field label="Series kind" required hint="Taxable and NAPS invoices are numbered separately">
            <SelectMenu className="cc-input" value={f.kind} onChange={(e) => set({ kind: e.target.value as SeriesKind })} disabled={lock}>
              {SERIES_KINDS.map((k) => (
                <option key={k} value={k}>
                  {k}
                </option>
              ))}
            </SelectMenu>
          </Field>
          <Field label="Invoice category" required>
            <SelectMenu className="cc-input" value={f.category} onChange={(e) => set({ category: e.target.value as InvoiceCategory })}>
              {INVOICE_CATEGORIES.map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </SelectMenu>
          </Field>
          <Field label="Financial year" required hint="April to March">
            <SelectMenu className="cc-input" value={f.financialYear} onChange={(e) => set({ financialYear: e.target.value })} disabled={lock}>
              {fyChoices.map((y) => (
                <option key={y} value={y}>
                  {y}
                </option>
              ))}
            </SelectMenu>
          </Field>
          <Field label="Invoice prefix" required hint="2 to 6 letters or digits, unique per entity and financial year">
            <input className="cc-input font-mono uppercase" value={f.prefix} onChange={(e) => set({ prefix: e.target.value.toUpperCase().replace(/[^A-Z0-9]/g, '') })} maxLength={6} placeholder="e.g. MUM" disabled={lock} />
          </Field>
          <Field label="Numbering format" required>
            <SelectMenu className="cc-input" value={f.format} onChange={(e) => set({ format: e.target.value as NumberFormat })} disabled={lock}>
              {NUMBER_FORMATS.map((n) => (
                <option key={n} value={n}>
                  {n}
                </option>
              ))}
            </SelectMenu>
          </Field>
          <Field label="Number length (digits)" required hint="Zero padded, 3 to 8">
            <input type="number" min={3} max={8} className="cc-input" value={f.padding} onChange={(e) => set({ padding: e.target.value })} disabled={lock} />
          </Field>
          <Field label="Starting number" required>
            <input type="number" min={1} className="cc-input" value={f.startNumber} onChange={(e) => set({ startNumber: e.target.value, ...(isNew ? { currentSeq: e.target.value } : {}) })} disabled={lock} />
          </Field>
          <Field label="Current sequence number" required hint="The next number to be issued">
            <input type="number" min={1} className="cc-input" value={f.currentSeq} onChange={(e) => set({ currentSeq: e.target.value })} />
          </Field>
          <Field label="Status">
            <SelectMenu className="cc-input" value={f.status} onChange={(e) => set({ status: e.target.value as Lifecycle })}>
              <option value="Active">Active</option>
              <option value="Inactive">Inactive</option>
            </SelectMenu>
          </Field>
        </div>

        <div className="cc-card p-3 flex flex-wrap items-center justify-between gap-2" aria-live="polite">
          <div>
            <p className="cc-muted text-[10px] font-bold uppercase tracking-wider">Next invoice number</p>
            <p className="cc-title text-sm font-mono font-bold mt-0.5">{preview || '-'}</p>
          </div>
          {preview && (
            <span className={`text-[11px] font-semibold ${preview.length > MAX_INVOICE_NO_LENGTH ? 'text-rose-500' : 'cc-muted'}`}>
              {preview.length} of {MAX_INVOICE_NO_LENGTH} characters
            </span>
          )}
        </div>
      </form>
    </Modal>
  );
};

/* ------------------------------------------------------------------ */
/* Page                                                                 */
/* ------------------------------------------------------------------ */

export const SeriesPage: React.FC = () => {
  const data = useLegalData();
  const { role } = useRole();
  const canManage = role !== 'hrbp';
  const { message, showToast, hideToast } = useToast(3500);

  const [search, setSearch] = useState('');
  const [entity, setEntity] = useState('all');
  const [kind, setKind] = useState('all');
  const [fy, setFy] = useState('all');
  const [status, setStatus] = useState('all');
  const [editing, setEditing] = useState<InvoiceSeries | 'new' | null>(null);
  const [toggling, setToggling] = useState<InvoiceSeries | null>(null);
  const [error, setError] = useState<string | null>(null);

  const years = Array.from(new Set(data.series.map((s) => s.financialYear))).sort().reverse();

  const rows = useMemo(() => {
    const q = search.trim().toLowerCase();
    return data.series
      .filter(
        (s) =>
          (entity === 'all' || s.entityId === entity) &&
          (kind === 'all' || s.kind === kind) &&
          (fy === 'all' || s.financialYear === fy) &&
          (status === 'all' || s.status === status) &&
          (!q || s.prefix.toLowerCase().includes(q) || entityName(data, s.entityId).toLowerCase().includes(q) || gstinLabel(data, s.entityId, s.gstinId).toLowerCase().includes(q) || formatInvoiceNo(s, s.currentSeq).toLowerCase().includes(q))
      )
      .sort((a, b) => b.financialYear.localeCompare(a.financialYear) || entityName(data, a.entityId).localeCompare(entityName(data, b.entityId)) || a.prefix.localeCompare(b.prefix));
  }, [data, search, entity, kind, fy, status]);

  const { page, setPage, totalPages, pageItems } = usePaging(rows, `${search}|${entity}|${kind}|${fy}|${status}`);

  const cur = currentFinancialYear();
  const active = data.series.filter((s) => s.status === 'Active');
  const currentYear = data.series.filter((s) => s.financialYear === cur && s.status === 'Active').length;
  const issuedThisYear = data.series.filter((s) => s.financialYear === cur).reduce((n, s) => n + (s.currentSeq - s.startNumber), 0);
  // Active GSTINs with no active taxable tax-invoice series in the current year: invoices cannot be raised from them.
  const uncovered = data.entities
    .filter((e) => e.status === 'Active')
    .flatMap((e) => e.gstins.filter((g) => g.status === 'Active' && !data.series.some((s) => s.gstinId === g.id && s.status === 'Active' && s.financialYear === cur && s.category === 'Tax Invoice')));

  const flip = (s: InvoiceSeries) => {
    const res = legalService.setSeriesStatus(s.id, s.status === 'Active' ? 'Inactive' : 'Active');
    if (!res.ok) return setError(res.error);
    setError(null);
    showToast(`Series ${s.prefix} (${s.financialYear}) ${s.status === 'Active' ? 'deactivated' : 'activated'}.`);
  };

  return (
    <div className="flex-1 flex flex-col">
      <PageHeader
        icon={ReceiptText}
        title="Legal & Tax Entities"
        subtitle="Invoice Series: separate Taxable and NAPS numbering by legal entity, GSTIN and financial year"
        actions={
          <>
            <AccessSection view="legal-entities" id="series-export">
            <button
              type="button"
              className="cc-btn cc-btn-secondary"
              onClick={() =>
                exportRowsCsv(
                  'invoice-series.csv',
                  ['Legal entity', 'GSTIN', 'Kind', 'Category', 'Prefix', 'Format', 'Starting number', 'Current sequence', 'Next invoice number', 'Financial year', 'Status'],
                  rows.map((s) => [entityName(data, s.entityId), gstinLabel(data, s.entityId, s.gstinId), s.kind, s.category, s.prefix, s.format, s.startNumber, s.currentSeq, formatInvoiceNo(s, s.currentSeq), s.financialYear, s.status])
                )
              }
            >
              <Download className="w-3.5 h-3.5" /> Export
            </button>
            </AccessSection>
            {canManage && (
              <AccessSection view="legal-entities" id="series-add">
              <button type="button" className="cc-btn cc-btn-primary" onClick={() => setEditing('new')}>
                <Plus className="w-3.5 h-3.5" /> Add Series
              </button>
              </AccessSection>
            )}
          </>
        }
      />
      <PageBody>
        <AccessSection view="legal-entities" id="series-kpis">
        <KpiGrid>
          <KpiCard label="Invoice series" value={String(data.series.length)} detail={`${data.series.length - active.length} inactive`} icon={ReceiptText} tone="info" />
          <KpiCard label={`Active in ${cur}`} value={String(currentYear)} detail="Current financial year" icon={CheckCircle2} tone="good" onClick={() => setFy(cur)} active={fy === cur} />
          <KpiCard label="Taxable / NAPS" value={`${active.filter((s) => s.kind === 'Taxable').length} / ${active.filter((s) => s.kind === 'NAPS').length}`} detail="Active series" icon={Hash} tone="violet" onClick={() => setKind(kind === 'NAPS' ? 'all' : 'NAPS')} active={kind === 'NAPS'} />
          <KpiCard label="Invoices numbered" value={issuedThisYear.toLocaleString('en-IN')} detail={uncovered.length ? `${uncovered.length} active GSTIN(s) without a ${cur} series` : `All active GSTINs covered in ${cur}`} icon={ReceiptText} tone={uncovered.length ? 'warn' : 'good'} />
        </KpiGrid>
        </AccessSection>

        <AccessSection view="legal-entities" id="series-table">
        <SectionCard title="Invoice Series" subtitle="Each series numbers one kind of invoice for one GSTIN in one financial year">
          <FilterBar className="lg:grid-cols-5">
            <SearchBox value={search} onChange={setSearch} placeholder="Search prefix, entity, GSTIN or number" />
            <SelectMenu aria-label="Filter by legal entity" className="cc-input" value={entity} onChange={(e) => setEntity(e.target.value)}>
              <option value="all">All legal entities</option>
              {data.entities.map((e) => (
                <option key={e.id} value={e.id}>
                  {e.name}
                </option>
              ))}
            </SelectMenu>
            <SelectMenu aria-label="Filter by kind" className="cc-input" value={kind} onChange={(e) => setKind(e.target.value)}>
              <option value="all">Taxable and NAPS</option>
              {SERIES_KINDS.map((k) => (
                <option key={k} value={k}>
                  {k}
                </option>
              ))}
            </SelectMenu>
            <SelectMenu aria-label="Filter by financial year" className="cc-input" value={fy} onChange={(e) => setFy(e.target.value)}>
              <option value="all">All financial years</option>
              {years.map((y) => (
                <option key={y} value={y}>
                  {y}
                </option>
              ))}
            </SelectMenu>
            <SelectMenu aria-label="Filter by status" className="cc-input" value={status} onChange={(e) => setStatus(e.target.value)}>
              <option value="all">All statuses</option>
              <option value="Active">Active</option>
              <option value="Inactive">Inactive</option>
            </SelectMenu>
          </FilterBar>

          {error && (
            <p className="tone-bad tone-chip rounded-lg px-3 py-2 text-xs font-medium mb-2" role="alert">
              {error}
            </p>
          )}

          <div className="cc-table-wrap">
            <table className="cc-table min-w-[1050px]">
              <thead>
                <tr>
                  <th>Legal entity &amp; GSTIN</th>
                  <th>Series</th>
                  <th>Next invoice no.</th>
                  <th>Start / current</th>
                  <th>Financial year</th>
                  <th>Status</th>
                  <th>Action</th>
                </tr>
              </thead>
              <tbody>
                {pageItems.length === 0 && <EmptyRow cols={7}>No invoice series match these filters.</EmptyRow>}
                {pageItems.map((s) => {
                  const g = data.entities.find((e) => e.id === s.entityId)?.gstins.find((x) => x.id === s.gstinId);
                  const used = s.currentSeq - s.startNumber;
                  return (
                    <tr key={s.id}>
                      <td>
                        <div className="lg:min-w-[220px]">
                          <p className="cc-title font-semibold">{entityName(data, s.entityId)}</p>
                          <p className="cc-muted text-[11px] font-mono">
                            {g ? `${g.state} · ${g.gstin}` : '-'}
                          </p>
                        </div>
                      </td>
                      <td>
                        <div className="flex items-center gap-2">
                          <KindBadge kind={s.kind} />
                          <span className="font-mono text-xs font-bold cc-title">{s.prefix}</span>
                        </div>
                        <p className="cc-muted text-[11px] mt-1">{s.category}</p>
                      </td>
                      <td className="font-mono text-xs cc-title whitespace-nowrap">{formatInvoiceNo(s, s.currentSeq)}</td>
                      <td className="whitespace-nowrap">
                        <p className="cc-title text-xs font-semibold">
                          {s.startNumber.toLocaleString('en-IN')} / {s.currentSeq.toLocaleString('en-IN')}
                        </p>
                        <p className="cc-muted text-[11px]">{used.toLocaleString('en-IN')} issued</p>
                      </td>
                      <td className="whitespace-nowrap">
                        <p className="cc-title text-xs font-semibold">{s.financialYear}</p>
                        {s.financialYear === cur && <p className="cc-muted text-[11px]">Current year</p>}
                        {s.financialYear !== cur && financialYearOf(todayIso()) > s.financialYear && <p className="cc-muted text-[11px]">Closed year</p>}
                      </td>
                      <td>
                        <LifecycleChip status={s.status} />
                      </td>
                      <td>
                        <RowActions>
                          {canManage && <ActionBtn icon={<Pencil className="w-3.5 h-3.5" />} label="Edit" onClick={() => setEditing(s)} />}
                          {canManage && (
                            <ActionBtn
                              icon={s.status === 'Active' ? <PowerOff className="w-3.5 h-3.5" /> : <Power className="w-3.5 h-3.5" />}
                              label={s.status === 'Active' ? 'Deactivate' : 'Activate'}
                              tone={s.status === 'Active' ? 'bad' : 'good'}
                              onClick={() => (s.status === 'Active' ? setToggling(s) : flip(s))}
                            />
                          )}
                        </RowActions>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
          <PagerBar page={page} totalPages={totalPages} total={rows.length} label="invoice series" onPage={setPage} />
        </SectionCard>
        </AccessSection>
      </PageBody>

      {editing && <SeriesDialog series={editing === 'new' ? null : editing} onClose={() => setEditing(null)} onSaved={showToast} />}
      {toggling && (
        <ConfirmDialog
          title="Deactivate invoice series"
          message={
            <>
              Deactivate series <strong>{toggling.prefix}</strong> ({toggling.kind}, {toggling.financialYear})? No new invoice will be numbered from it. The next number, <span className="font-mono">{formatInvoiceNo(toggling, toggling.currentSeq)}</span>, is kept for when you activate it again.
            </>
          }
          confirmLabel="Deactivate"
          danger
          onConfirm={() => flip(toggling)}
          onClose={() => setToggling(null)}
        />
      )}
      <Toast message={message} onClose={hideToast} />
    </div>
  );
};
