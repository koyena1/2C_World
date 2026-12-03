import React, { useMemo, useState } from 'react';
import { Download, Layers, Pencil, Plus, ShieldCheck } from 'lucide-react';
import { SectionCard } from '../../components/page/SectionCard';
import { SelectMenu } from '../../components/ui/SelectMenu';
import { useRole } from '../../context/RoleContext';
import { todayIso } from '../../utils/today';
import { Chip } from '../dashboard/command-center/shared';
import { clientName, useClientData } from '../clients/clientStore';
import { ActionBtn, EmptyRow, exportRowsCsv, Field, FilterBar, FormError, Modal, PagerBar, RowActions, SearchBox, StatusChip, Switch, usePaging } from '../clients/ClientUi';
import { PASS_COMPONENTS, PASS_MODES, PASS_TIMINGS, RULE_STATES, type ActiveStatus, type PassComponent, type PassMode, type PassThroughRule, type PassTiming, type RateSlab, type ValueType } from './billingData';
import { ctcBandText, fmtInr, fmtPct, ruleState } from './billingLogic';
import { billingService, useBilling } from './billingStore';
import { ClientCell, ClientFilter, ClientSelect, Dates, num, StateBadge, ToggleAction, ToggleField, useStatusToggle } from './BillingUi';

export interface TabProps {
  canManage: boolean;
  showToast: (msg: string) => void;
}

const StatusSelect: React.FC<{ value: ActiveStatus; onChange: (v: ActiveStatus) => void }> = ({ value, onChange }) => (
  <Field label="Status">
    <SelectMenu className="cc-input" value={value} onChange={(e) => onChange(e.target.value as ActiveStatus)}>
      <option value="Active">Active</option>
      <option value="Inactive">Inactive</option>
    </SelectMenu>
  </Field>
);

const Footer: React.FC<{ formId: string; onClose: () => void; label: string }> = ({ formId, onClose, label }) => (
  <>
    <button type="button" className="cc-btn cc-btn-secondary" onClick={onClose}>
      Cancel
    </button>
    <button type="submit" form={formId} className="cc-btn cc-btn-primary">
      {label}
    </button>
  </>
);

/* ================================================================== */
/* Rate slabs                                                           */
/* ================================================================== */

const SlabDialog: React.FC<{ slab: RateSlab | null; onClose: () => void; onSaved: (m: string) => void }> = ({ slab, onClose, onSaved }) => {
  const { actor } = useRole();
  const { slabs } = useBilling();
  const [error, setError] = useState<string | null>(null);
  const [f, setF] = useState({
    clientId: slab?.clientId ?? '',
    rateCardName: slab?.rateCardName ?? '',
    grade: slab?.grade ?? '',
    ctcFrom: String(slab?.ctcFrom ?? 0),
    ctcTo: String(slab?.ctcTo ?? 0),
    feeType: (slab?.feeType ?? 'Percentage') as ValueType,
    feeValue: slab ? String(slab.feeValue) : '',
    effectiveFrom: slab?.effectiveFrom ?? todayIso(),
    effectiveTo: slab?.effectiveTo ?? '',
    status: (slab?.status ?? 'Active') as ActiveStatus,
  });
  const set = <K extends keyof typeof f>(k: K, v: (typeof f)[K]) => setF((c) => ({ ...c, [k]: v }));
  const cardNames = [...new Set(slabs.filter((s) => s.clientId === f.clientId).map((s) => s.rateCardName))];

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    const input = { clientId: f.clientId, rateCardName: f.rateCardName.trim(), grade: f.grade.trim(), ctcFrom: num(f.ctcFrom), ctcTo: num(f.ctcTo), feeType: f.feeType, feeValue: num(f.feeValue), effectiveFrom: f.effectiveFrom, effectiveTo: f.effectiveTo, status: f.status };
    const res = slab ? billingService.update('slabs', slab.id, input, actor.name) : billingService.add('slabs', input, actor.name);
    if (!res.ok) return setError(res.error);
    onSaved(slab ? 'Rate slab updated.' : 'Rate slab added.');
    onClose();
  };

  return (
    <Modal title={slab ? 'Edit Rate Slab' : 'Add Rate Slab'} subtitle="Service fee for a CTC band within a client's rate card" icon={<Layers className="w-4 h-4" />} size="lg" onClose={onClose} footer={<Footer formId="slab-form" onClose={onClose} label={slab ? 'Save changes' : 'Save slab'} />}>
      <form id="slab-form" onSubmit={submit} className="space-y-3" noValidate>
        <FormError message={error} />
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <Field label="Client" required>
            <ClientSelect value={f.clientId} onChange={(id) => set('clientId', id)} disabled={!!slab} />
          </Field>
          <Field label="Rate card name" required hint="Slabs with the same name form one rate card">
            <input className="cc-input" list="rate-card-names" value={f.rateCardName} onChange={(e) => set('rateCardName', e.target.value)} maxLength={60} placeholder="e.g. TCS Staffing FY27" />
            <datalist id="rate-card-names">
              {cardNames.map((n) => (
                <option key={n} value={n} />
              ))}
            </datalist>
          </Field>
          <Field label="Role / grade" required className="sm:col-span-2">
            <input className="cc-input" value={f.grade} onChange={(e) => set('grade', e.target.value)} maxLength={50} placeholder="e.g. Executive (L2)" />
          </Field>
          <Field label="Monthly CTC from (₹)" required>
            <input className="cc-input" type="number" min={0} value={f.ctcFrom} onChange={(e) => set('ctcFrom', e.target.value)} />
          </Field>
          <Field label="Monthly CTC to (₹)" required hint="0 means no upper limit">
            <input className="cc-input" type="number" min={0} value={f.ctcTo} onChange={(e) => set('ctcTo', e.target.value)} />
          </Field>
          <Field label="Fee type" required>
            <SelectMenu className="cc-input" value={f.feeType} onChange={(e) => set('feeType', e.target.value as ValueType)}>
              <option value="Percentage">Percentage of CTC</option>
              <option value="Fixed">Fixed per employee / month</option>
            </SelectMenu>
          </Field>
          <Field label={f.feeType === 'Percentage' ? 'Fee (%)' : 'Fee (₹)'} required>
            <input className="cc-input" type="number" min={0} step="any" value={f.feeValue} onChange={(e) => set('feeValue', e.target.value)} />
          </Field>
          <Field label="Effective from" required>
            <input type="date" className="cc-input" value={f.effectiveFrom} onChange={(e) => set('effectiveFrom', e.target.value)} />
          </Field>
          <Field label="Effective to" hint="Leave empty for open-ended">
            <input type="date" className="cc-input" value={f.effectiveTo} min={f.effectiveFrom} onChange={(e) => set('effectiveTo', e.target.value)} />
          </Field>
          <StatusSelect value={f.status} onChange={(v) => set('status', v)} />
        </div>
      </form>
    </Modal>
  );
};

export const RateSlabsTab: React.FC<TabProps> = ({ canManage, showToast }) => {
  const data = useClientData();
  const { slabs } = useBilling();
  const toggle = useStatusToggle('slabs', showToast);
  const [search, setSearch] = useState('');
  const [client, setClient] = useState('all');
  const [state, setState] = useState('all');
  const [editing, setEditing] = useState<RateSlab | 'new' | null>(null);
  const today = todayIso();

  const rows = useMemo(() => {
    const q = search.trim().toLowerCase();
    return slabs
      .map((r) => ({ r, s: ruleState(r, today) }))
      .filter(({ r, s }) => (client === 'all' || r.clientId === client) && (state === 'all' || s === state) && (!q || r.grade.toLowerCase().includes(q) || r.rateCardName.toLowerCase().includes(q) || clientName(data, r.clientId).toLowerCase().includes(q)))
      .sort((a, b) => clientName(data, a.r.clientId).localeCompare(clientName(data, b.r.clientId)) || a.r.rateCardName.localeCompare(b.r.rateCardName) || a.r.ctcFrom - b.r.ctcFrom);
  }, [slabs, search, client, state, data, today]);
  const { page, setPage, totalPages, pageItems } = usePaging(rows, `${search}|${client}|${state}`);

  return (
    <SectionCard
      title="Rate slabs"
      subtitle="Service fee by monthly CTC band, per client rate card"
      action={
        <div className="flex gap-2 shrink-0">
          <button type="button" className="cc-btn cc-btn-secondary" onClick={() => exportRowsCsv('rate-slabs.csv', ['Client', 'Rate card', 'Grade', 'CTC from', 'CTC to', 'Fee type', 'Fee', 'Effective from', 'Effective to', 'Status'], rows.map(({ r, s }) => [clientName(data, r.clientId), r.rateCardName, r.grade, r.ctcFrom, r.ctcTo || 'No limit', r.feeType, r.feeValue, r.effectiveFrom, r.effectiveTo || 'Open-ended', s]))}>
            <Download className="w-3.5 h-3.5" /> <span className="hidden sm:inline">Export</span>
          </button>
          {canManage && (
            <button type="button" className="cc-btn cc-btn-primary" onClick={() => setEditing('new')}>
              <Plus className="w-3.5 h-3.5" /> Add Slab
            </button>
          )}
        </div>
      }
    >
      <FilterBar className="lg:grid-cols-3">
        <SearchBox value={search} onChange={setSearch} placeholder="Search client, rate card or grade" />
        <ClientFilter value={client} onChange={setClient} clientIds={slabs.map((r) => r.clientId)} />
        <SelectMenu aria-label="Filter by status" className="cc-input" value={state} onChange={(e) => setState(e.target.value)}>
          <option value="all">All statuses</option>
          {RULE_STATES.map((s) => (
            <option key={s} value={s}>
              {s}
            </option>
          ))}
        </SelectMenu>
      </FilterBar>
      <div className="cc-table-wrap">
        <table className="cc-table min-w-[950px]">
          <thead>
            <tr>
              <th>Client</th>
              <th>Rate card / grade</th>
              <th>Monthly CTC band</th>
              <th>Fee</th>
              <th>Effective</th>
              <th>Status</th>
              <th>Action</th>
            </tr>
          </thead>
          <tbody>
            {pageItems.length === 0 && <EmptyRow cols={7}>No rate slabs match these filters.</EmptyRow>}
            {pageItems.map(({ r, s }) => (
              <tr key={r.id}>
                <td>
                  <ClientCell clientId={r.clientId} />
                </td>
                <td>
                  <p className="cc-title text-xs font-semibold">{r.grade}</p>
                  <p className="cc-muted text-[11px]">{r.rateCardName}</p>
                </td>
                <td className="whitespace-nowrap tabular-nums">{ctcBandText(r.ctcFrom, r.ctcTo)}</td>
                <td className="whitespace-nowrap">
                  <p className="cc-title font-semibold tabular-nums">{r.feeType === 'Percentage' ? fmtPct(r.feeValue) : fmtInr(r.feeValue)}</p>
                  <p className="cc-muted text-[11px]">{r.feeType === 'Percentage' ? 'of monthly CTC' : 'per employee / month'}</p>
                </td>
                <td>
                  <Dates from={r.effectiveFrom} to={r.effectiveTo} />
                </td>
                <td>
                  <StateBadge state={s} />
                </td>
                <td>
                  <RowActions>
                    {canManage ? (
                      <>
                        <ActionBtn icon={<Pencil className="w-3.5 h-3.5" />} label="Edit" onClick={() => setEditing(r)} />
                        <ToggleAction status={r.status} onClick={() => toggle.ask(r.id, `${r.grade} slab`, r.status)} />
                      </>
                    ) : (
                      <span className="cc-muted text-[11px]">View only</span>
                    )}
                  </RowActions>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <PagerBar page={page} totalPages={totalPages} total={rows.length} label="slabs" onPage={setPage} />
      {editing && <SlabDialog slab={editing === 'new' ? null : editing} onClose={() => setEditing(null)} onSaved={showToast} />}
      {toggle.dialog}
    </SectionCard>
  );
};

/* ================================================================== */
/* Wage and increment pass-through                                      */
/* ================================================================== */

const MODE_TONE: Record<PassMode, 'good' | 'info' | 'muted'> = { Full: 'good', Partial: 'info', None: 'muted' };

const PassDialog: React.FC<{ rule: PassThroughRule | null; onClose: () => void; onSaved: (m: string) => void }> = ({ rule, onClose, onSaved }) => {
  const { actor } = useRole();
  const [error, setError] = useState<string | null>(null);
  const [f, setF] = useState({
    clientId: rule?.clientId ?? '',
    component: (rule?.component ?? 'Annual Increment') as PassComponent,
    mode: (rule?.mode ?? 'Full') as PassMode,
    partialPct: String(rule?.partialPct || 50),
    markupPct: String(rule?.markupPct ?? 0),
    timing: (rule?.timing ?? 'From next billing cycle') as PassTiming,
    requiresApproval: rule?.requiresApproval ?? false,
    effectiveFrom: rule?.effectiveFrom ?? todayIso(),
    status: (rule?.status ?? 'Active') as ActiveStatus,
  });
  const set = <K extends keyof typeof f>(k: K, v: (typeof f)[K]) => setF((c) => ({ ...c, [k]: v }));

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    const input = { clientId: f.clientId, component: f.component, mode: f.mode, partialPct: f.mode === 'Partial' ? num(f.partialPct) : 0, markupPct: f.mode === 'None' ? 0 : num(f.markupPct), timing: f.timing, requiresApproval: f.requiresApproval, effectiveFrom: f.effectiveFrom, status: f.status };
    const res = rule ? billingService.update('passThrough', rule.id, input, actor.name) : billingService.add('passThrough', input, actor.name);
    if (!res.ok) return setError(res.error);
    onSaved(rule ? 'Pass-through rule updated.' : 'Pass-through rule added.');
    onClose();
  };

  return (
    <Modal title={rule ? 'Edit Pass-through Rule' : 'Add Pass-through Rule'} subtitle="How wage and increment changes are billed to the client" icon={<Layers className="w-4 h-4" />} size="lg" onClose={onClose} footer={<Footer formId="pass-form" onClose={onClose} label={rule ? 'Save changes' : 'Save rule'} />}>
      <form id="pass-form" onSubmit={submit} className="space-y-3" noValidate>
        <FormError message={error} />
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <Field label="Client" required>
            <ClientSelect value={f.clientId} onChange={(id) => set('clientId', id)} disabled={!!rule} />
          </Field>
          <Field label="Pay component" required>
            <SelectMenu className="cc-input" value={f.component} onChange={(e) => set('component', e.target.value as PassComponent)} disabled={!!rule}>
              {PASS_COMPONENTS.map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </SelectMenu>
          </Field>
          <Field label="Pass-through" required hint="Full: billed at actuals. Partial: a share is billed. None: absorbed by 2COMS">
            <SelectMenu className="cc-input" value={f.mode} onChange={(e) => set('mode', e.target.value as PassMode)}>
              {PASS_MODES.map((m) => (
                <option key={m} value={m}>
                  {m}
                </option>
              ))}
            </SelectMenu>
          </Field>
          {f.mode === 'Partial' && (
            <Field label="Share billed to client (%)" required>
              <input className="cc-input" type="number" min={1} max={99} value={f.partialPct} onChange={(e) => set('partialPct', e.target.value)} />
            </Field>
          )}
          {f.mode !== 'None' && (
            <Field label="Markup on passed-through amount (%)" hint="0 for none">
              <input className="cc-input" type="number" min={0} max={100} step="any" value={f.markupPct} onChange={(e) => set('markupPct', e.target.value)} />
            </Field>
          )}
          <Field label="Billed" required>
            <SelectMenu className="cc-input" value={f.timing} onChange={(e) => set('timing', e.target.value as PassTiming)}>
              {PASS_TIMINGS.map((t) => (
                <option key={t} value={t}>
                  {t}
                </option>
              ))}
            </SelectMenu>
          </Field>
          <Field label="Effective from" required>
            <input type="date" className="cc-input" value={f.effectiveFrom} onChange={(e) => set('effectiveFrom', e.target.value)} />
          </Field>
          <StatusSelect value={f.status} onChange={(v) => set('status', v)} />
          <ToggleField label="Client approval needed" hint="Hold the billing until the client approves the revision">
            <Switch checked={f.requiresApproval} onChange={(v) => set('requiresApproval', v)} label="Client approval needed" />
          </ToggleField>
        </div>
      </form>
    </Modal>
  );
};

export const PassThroughTab: React.FC<TabProps> = ({ canManage, showToast }) => {
  const data = useClientData();
  const { passThrough } = useBilling();
  const toggle = useStatusToggle('passThrough', showToast);
  const [search, setSearch] = useState('');
  const [client, setClient] = useState('all');
  const [component, setComponent] = useState('all');
  const [status, setStatus] = useState('all');
  const [editing, setEditing] = useState<PassThroughRule | 'new' | null>(null);

  const rows = useMemo(() => {
    const q = search.trim().toLowerCase();
    return passThrough
      .filter((r) => (client === 'all' || r.clientId === client) && (component === 'all' || r.component === component) && (status === 'all' || r.status === status) && (!q || r.component.toLowerCase().includes(q) || clientName(data, r.clientId).toLowerCase().includes(q)))
      .sort((a, b) => clientName(data, a.clientId).localeCompare(clientName(data, b.clientId)) || PASS_COMPONENTS.indexOf(a.component) - PASS_COMPONENTS.indexOf(b.component));
  }, [passThrough, search, client, component, status, data]);
  const { page, setPage, totalPages, pageItems } = usePaging(rows, `${search}|${client}|${component}|${status}`);

  return (
    <SectionCard
      title="Wage & increment pass-through"
      subtitle="Which pay changes are billed on to each client, and at what markup"
      action={
        <div className="flex gap-2 shrink-0">
          <button type="button" className="cc-btn cc-btn-secondary" onClick={() => exportRowsCsv('pass-through-rules.csv', ['Client', 'Component', 'Pass-through', 'Share %', 'Markup %', 'Billed', 'Client approval', 'Effective from', 'Status'], rows.map((r) => [clientName(data, r.clientId), r.component, r.mode, r.partialPct || '', r.markupPct, r.timing, r.requiresApproval ? 'Yes' : 'No', r.effectiveFrom, r.status]))}>
            <Download className="w-3.5 h-3.5" /> <span className="hidden sm:inline">Export</span>
          </button>
          {canManage && (
            <button type="button" className="cc-btn cc-btn-primary" onClick={() => setEditing('new')}>
              <Plus className="w-3.5 h-3.5" /> Add Rule
            </button>
          )}
        </div>
      }
    >
      <FilterBar className="lg:grid-cols-4">
        <SearchBox value={search} onChange={setSearch} placeholder="Search client or component" />
        <ClientFilter value={client} onChange={setClient} clientIds={passThrough.map((r) => r.clientId)} />
        <SelectMenu aria-label="Filter by component" className="cc-input" value={component} onChange={(e) => setComponent(e.target.value)}>
          <option value="all">All components</option>
          {PASS_COMPONENTS.map((c) => (
            <option key={c} value={c}>
              {c}
            </option>
          ))}
        </SelectMenu>
        <SelectMenu aria-label="Filter by status" className="cc-input" value={status} onChange={(e) => setStatus(e.target.value)}>
          <option value="all">All statuses</option>
          <option value="Active">Active</option>
          <option value="Inactive">Inactive</option>
        </SelectMenu>
      </FilterBar>
      <div className="cc-table-wrap">
        <table className="cc-table min-w-[950px]">
          <thead>
            <tr>
              <th>Client</th>
              <th>Pay component</th>
              <th>Pass-through</th>
              <th>Markup</th>
              <th>Billed</th>
              <th>Effective from</th>
              <th>Status</th>
              <th>Action</th>
            </tr>
          </thead>
          <tbody>
            {pageItems.length === 0 && <EmptyRow cols={8}>No pass-through rules match these filters.</EmptyRow>}
            {pageItems.map((r) => (
              <tr key={r.id}>
                <td>
                  <ClientCell clientId={r.clientId} />
                </td>
                <td className="cc-title font-semibold">{r.component}</td>
                <td>
                  <Chip tone={MODE_TONE[r.mode]}>{r.mode === 'Partial' ? `Partial · ${r.partialPct}%` : r.mode}</Chip>
                  {r.requiresApproval && <p className="cc-muted text-[11px] mt-1 flex items-center gap-1"><ShieldCheck className="w-3 h-3" /> Client approval</p>}
                </td>
                <td className="tabular-nums">{r.mode === 'None' ? '-' : r.markupPct > 0 ? fmtPct(r.markupPct) : 'None'}</td>
                <td className="whitespace-nowrap">{r.timing}</td>
                <td>
                  <Dates from={r.effectiveFrom} />
                </td>
                <td>
                  <StatusChip status={r.status} />
                </td>
                <td>
                  <RowActions>
                    {canManage ? (
                      <>
                        <ActionBtn icon={<Pencil className="w-3.5 h-3.5" />} label="Edit" onClick={() => setEditing(r)} />
                        <ToggleAction status={r.status} onClick={() => toggle.ask(r.id, `${r.component} pass-through`, r.status)} />
                      </>
                    ) : (
                      <span className="cc-muted text-[11px]">View only</span>
                    )}
                  </RowActions>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <PagerBar page={page} totalPages={totalPages} total={rows.length} label="rules" onPage={setPage} />
      {editing && <PassDialog rule={editing === 'new' ? null : editing} onClose={() => setEditing(null)} onSaved={showToast} />}
      {toggle.dialog}
    </SectionCard>
  );
};
