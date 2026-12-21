import React, { useMemo, useState } from 'react';
import { BadgePercent, CalendarClock, CheckCircle2, Download, Pencil, Plus, Users } from 'lucide-react';
import { PageHeader } from '../../components/page/PageHeader';
import { PageBody } from '../../components/page/PageBody';
import { KpiCard } from '../../components/page/KpiCard';
import { SectionCard } from '../../components/page/SectionCard';
import { SelectMenu } from '../../components/ui/SelectMenu';
import { Toast } from '../../components/ui/Toast';
import { useToast } from '../../hooks/useToast';
import { AccessSection } from '../../access/sectionAccess';
import { useRole } from '../../context/RoleContext';
import { todayIso } from '../../utils/today';
import { clientName, useClientData } from '../clients/clientStore';
import { ActionBtn, EmptyRow, exportRowsCsv, Field, FilterBar, FormError, KpiGrid, Modal, PagerBar, RowActions, SearchBox, usePaging } from '../clients/ClientUi';
import { COLLARS, EMPLOYEE_CATEGORIES, PAYMENT_RESPONSIBILITIES, RULE_INFO, RULE_STATES, RULE_TYPES, type Collar, type EmployeeCategory, type Frequency, type PaymentResponsibility, type PricingRule, type PricingRuleType, type ValueType } from './billingData';
import { fmtInr, fmtPct, ruleState, ruleValueText } from './billingLogic';
import { billingService, useBilling } from './billingStore';
import { ClientCell, ClientFilter, ClientSelect, Dates, num, StateBadge, ToggleAction, useStatusToggle } from './BillingUi';

const FREQUENCIES: Frequency[] = ['Monthly', 'Per hire', 'One-time', 'Annual'];

/** Live example of what the DBT settings mean per apprentice per month. */
const DbtEstimate: React.FC<{ stipend: number; pct: number; cap: number; share: number }> = ({ stipend, pct, cap, share }) => {
  if (!(stipend > 0) || !(pct > 0)) return null;
  const gross = (stipend * pct) / 100;
  const dbt = cap > 0 ? Math.min(gross, cap) : gross;
  const toClient = Number.isFinite(share) ? (dbt * share) / 100 : 0;
  return (
    <p className="tone-info tone-chip rounded-lg px-3 py-2 text-[11px]">
      Per apprentice per month: DBT reimbursement <strong>{fmtInr(dbt)}</strong>{cap > 0 && gross > cap ? ' (capped)' : ''}, of which <strong>{fmtInr(toClient)}</strong> goes to the client and <strong>{fmtInr(dbt - toClient)}</strong> stays with 2COMS.
    </p>
  );
};

/* ------------------------------------------------------------------ */
/* Add / edit dialog                                                    */
/* ------------------------------------------------------------------ */

const RuleDialog: React.FC<{ rule: PricingRule | null; onClose: () => void; onSaved: (msg: string) => void }> = ({ rule, onClose, onSaved }) => {
  const { actor } = useRole();
  const [error, setError] = useState<string | null>(null);
  const [f, setF] = useState(() => ({
    clientId: rule?.clientId ?? '',
    ruleType: (rule?.ruleType ?? 'Off-role Markup') as PricingRuleType,
    name: rule?.name ?? '',
    valueType: (rule?.valueType ?? 'Percentage') as ValueType,
    value: rule ? String(rule.value) : '',
    cap: String(rule?.cap ?? 0),
    frequency: (rule?.frequency ?? 'Monthly') as Frequency,
    collar: (rule?.collar ?? 'All') as Collar,
    employeeCategory: (rule?.employeeCategory ?? 'Contract') as EmployeeCategory,
    minHeadcount: String(rule?.minHeadcount ?? 0),
    guaranteeMonths: String(rule?.guaranteeMonths ?? 0),
    dbtClientSharePct: String(rule?.dbtClientSharePct ?? 100),
    stipendAmount: String(rule?.stipendAmount || 9000),
    paymentResponsibility: (rule?.paymentResponsibility ?? 'Client') as PaymentResponsibility,
    condition: rule?.condition ?? '',
    effectiveFrom: rule?.effectiveFrom ?? todayIso(),
    effectiveTo: rule?.effectiveTo ?? '',
    status: (rule?.status ?? 'Active') as 'Active' | 'Inactive',
  }));
  const set = <K extends keyof typeof f>(k: K, v: (typeof f)[K]) => setF((c) => ({ ...c, [k]: v }));
  const info = RULE_INFO[f.ruleType];

  /** Changing the rule type resets the value type, frequency and employee group to that type's usual setup. */
  const changeType = (t: PricingRuleType) => {
    const i = RULE_INFO[t];
    setF((c) => ({ ...c, ruleType: t, valueType: i.valueTypes.includes(c.valueType) ? c.valueType : i.valueTypes[0], frequency: i.frequency, employeeCategory: i.category }));
  };

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    const input = {
      clientId: f.clientId,
      ruleType: f.ruleType,
      name: f.name.trim(),
      valueType: f.valueType,
      value: num(f.value),
      cap: num(f.cap),
      frequency: f.frequency,
      collar: f.collar,
      employeeCategory: f.employeeCategory,
      minHeadcount: num(f.minHeadcount),
      guaranteeMonths: f.ruleType === 'Replacement Fee' ? num(f.guaranteeMonths) : 0,
      dbtClientSharePct: f.ruleType === 'DBT Rule' ? num(f.dbtClientSharePct) : 0,
      stipendAmount: f.ruleType === 'DBT Rule' ? num(f.stipendAmount) : 0,
      paymentResponsibility: f.paymentResponsibility,
      condition: f.condition.trim(),
      effectiveFrom: f.effectiveFrom,
      effectiveTo: f.effectiveTo,
      status: f.status,
      updatedBy: actor.name,
    };
    const res = rule ? billingService.update('pricing', rule.id, input, actor.name) : billingService.add('pricing', input, actor.name);
    if (!res.ok) return setError(res.error);
    onSaved(rule ? `"${input.name}" updated.` : `"${input.name}" added.`);
    onClose();
  };

  return (
    <Modal
      title={rule ? 'Edit Pricing Rule' : 'Add Pricing Rule'}
      subtitle={`${f.ruleType}: ${info.hint}`}
      icon={<BadgePercent className="w-4 h-4" />}
      size="xl"
      onClose={onClose}
      footer={
        <>
          <button type="button" className="cc-btn cc-btn-secondary" onClick={onClose}>
            Cancel
          </button>
          <button type="submit" form="pricing-form" className="cc-btn cc-btn-primary">
            {rule ? 'Save changes' : 'Save rule'}
          </button>
        </>
      }
    >
      <form id="pricing-form" onSubmit={submit} className="space-y-4" noValidate>
        <FormError message={error} />

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <Field label="Client" required>
            <ClientSelect value={f.clientId} onChange={(id) => set('clientId', id)} disabled={!!rule} />
          </Field>
          <Field label="Rule type" required>
            <SelectMenu className="cc-input" value={f.ruleType} onChange={(e) => changeType(e.target.value as PricingRuleType)}>
              {RULE_TYPES.map((t) => (
                <option key={t} value={t}>
                  {t}
                </option>
              ))}
            </SelectMenu>
          </Field>
          <Field label="Rule name" required className="sm:col-span-2">
            <input className="cc-input" value={f.name} onChange={(e) => set('name', e.target.value)} maxLength={80} placeholder="e.g. TCS contract staffing markup" />
          </Field>
        </div>

        <fieldset className="space-y-3 min-w-0">
          <legend className="cc-title text-xs font-bold mb-2">Pricing value</legend>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <Field label="Value type" required>
              <SelectMenu className="cc-input" value={f.valueType} onChange={(e) => set('valueType', e.target.value as ValueType)} disabled={info.valueTypes.length === 1}>
                {info.valueTypes.map((v) => (
                  <option key={v} value={v}>
                    {v === 'Percentage' ? 'Percentage (%)' : 'Fixed amount (₹)'}
                  </option>
                ))}
              </SelectMenu>
            </Field>
            <Field label={f.ruleType === 'DBT Rule' ? 'Reimbursement (% of stipend)' : f.valueType === 'Percentage' ? 'Percentage (%)' : 'Amount (₹)'} required hint={info.basis[f.valueType]}>
              <div className="relative">
                <span className="cc-muted absolute left-3 top-1/2 -translate-y-1/2 text-xs pointer-events-none">{f.valueType === 'Percentage' ? '%' : '₹'}</span>
                <input className="cc-input !pl-7" type="number" min={0} max={f.valueType === 'Percentage' ? 100 : undefined} step="0.01" inputMode="decimal" value={f.value} onChange={(e) => set('value', e.target.value)} />
              </div>
            </Field>
            <Field label="Cap (₹)" hint={`${info.capLabel}; 0 for no cap`}>
              <input className="cc-input" type="number" min={0} value={f.cap} onChange={(e) => set('cap', e.target.value)} />
            </Field>
            <Field label="Billed" required>
              <SelectMenu className="cc-input" value={f.frequency} onChange={(e) => set('frequency', e.target.value as Frequency)}>
                {FREQUENCIES.map((x) => (
                  <option key={x} value={x}>
                    {x}
                  </option>
                ))}
              </SelectMenu>
            </Field>
            {f.ruleType === 'Replacement Fee' && (
              <Field label="Free replacement period (months)" hint="No fee inside this period">
                <input className="cc-input" type="number" min={0} max={24} value={f.guaranteeMonths} onChange={(e) => set('guaranteeMonths', e.target.value)} />
              </Field>
            )}
            {f.ruleType === 'DBT Rule' && (
              <>
                <Field label="Monthly stipend (₹)" required hint="Stipend the DBT is calculated on">
                  <input className="cc-input" type="number" min={0} inputMode="decimal" value={f.stipendAmount} onChange={(e) => set('stipendAmount', e.target.value)} />
                </Field>
                <Field label="Stipend paid by" required className="sm:col-span-2">
                  <SelectMenu className="cc-input" value={f.paymentResponsibility} onChange={(e) => set('paymentResponsibility', e.target.value as PaymentResponsibility)}>
                    {PAYMENT_RESPONSIBILITIES.map((p) => (
                      <option key={p.value} value={p.value}>
                        {p.label}
                      </option>
                    ))}
                  </SelectMenu>
                </Field>
                <Field label="Share passed to client (%)" hint="The rest is retained by 2COMS">
                  <input className="cc-input" type="number" min={0} max={100} value={f.dbtClientSharePct} onChange={(e) => set('dbtClientSharePct', e.target.value)} />
                </Field>
              </>
            )}
          </div>
          {f.ruleType === 'DBT Rule' && <DbtEstimate stipend={num(f.stipendAmount)} pct={num(f.value)} cap={num(f.cap)} share={num(f.dbtClientSharePct)} />}
        </fieldset>

        <fieldset className="space-y-3 min-w-0">
          <legend className="cc-title text-xs font-bold mb-2">Applicable conditions</legend>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <Field label="Collar type">
              <SelectMenu className="cc-input" value={f.collar} onChange={(e) => set('collar', e.target.value as Collar)}>
                {COLLARS.map((c) => (
                  <option key={c} value={c}>
                    {c === 'All' ? 'All collar types' : c}
                  </option>
                ))}
              </SelectMenu>
            </Field>
            <Field label="Employee category">
              <SelectMenu className="cc-input" value={f.employeeCategory} onChange={(e) => set('employeeCategory', e.target.value as EmployeeCategory)}>
                {EMPLOYEE_CATEGORIES.map((c) => (
                  <option key={c} value={c}>
                    {c === 'All' ? 'All categories' : c}
                  </option>
                ))}
              </SelectMenu>
            </Field>
            <Field label="Minimum headcount" hint="Applies from this many employees; 0 for always">
              <input className="cc-input" type="number" min={0} value={f.minHeadcount} onChange={(e) => set('minHeadcount', e.target.value)} />
            </Field>
          </div>
          <Field label="Additional condition" hint={`${f.condition.length}/200`}>
            <textarea className="cc-input !h-16 !py-2 resize-none" value={f.condition} onChange={(e) => set('condition', e.target.value.slice(0, 200))} placeholder="Optional, e.g. Excludes sales incentive from the base" />
          </Field>
        </fieldset>

        <fieldset className="min-w-0">
          <legend className="cc-title text-xs font-bold mb-2">Validity</legend>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <Field label="Effective from" required>
              <input type="date" className="cc-input" value={f.effectiveFrom} onChange={(e) => set('effectiveFrom', e.target.value)} />
            </Field>
            <Field label="Effective to" hint="Leave empty for open-ended">
              <input type="date" className="cc-input" value={f.effectiveTo} min={f.effectiveFrom} onChange={(e) => set('effectiveTo', e.target.value)} />
            </Field>
            <Field label="Status">
              <SelectMenu className="cc-input" value={f.status} onChange={(e) => set('status', e.target.value as 'Active' | 'Inactive')}>
                <option value="Active">Active</option>
                <option value="Inactive">Inactive</option>
              </SelectMenu>
            </Field>
          </div>
        </fieldset>
      </form>
    </Modal>
  );
};

/* ------------------------------------------------------------------ */
/* Page                                                                 */
/* ------------------------------------------------------------------ */

export const PricingRulesPage: React.FC = () => {
  const data = useClientData();
  const { pricing } = useBilling();
  const { role } = useRole();
  const canManage = role !== 'hrbp';
  const { message, showToast, hideToast } = useToast(4000);
  const toggle = useStatusToggle('pricing', showToast);

  const [search, setSearch] = useState('');
  const [client, setClient] = useState('all');
  const [type, setType] = useState('all');
  const [state, setState] = useState('all');
  const [editing, setEditing] = useState<PricingRule | 'new' | null>(null);

  const today = todayIso();
  const all = useMemo(() => pricing.map((r) => ({ r, s: ruleState(r, today) })), [pricing, today]);
  const rows = useMemo(() => {
    const q = search.trim().toLowerCase();
    return all
      .filter(({ r, s }) => (client === 'all' || r.clientId === client) && (type === 'all' || r.ruleType === type) && (state === 'all' || s === state) && (!q || r.name.toLowerCase().includes(q) || r.condition.toLowerCase().includes(q) || clientName(data, r.clientId).toLowerCase().includes(q)))
      .sort((a, b) => clientName(data, a.r.clientId).localeCompare(clientName(data, b.r.clientId)) || RULE_TYPES.indexOf(a.r.ruleType) - RULE_TYPES.indexOf(b.r.ruleType));
  }, [all, search, client, type, state, data]);
  const { page, setPage, totalPages, pageItems } = usePaging(rows, `${search}|${client}|${type}|${state}`);

  const count = (s: string) => all.filter((x) => x.s === s).length;
  const clientsConfigured = new Set(pricing.map((r) => r.clientId)).size;

  return (
    <div className="flex-1 flex flex-col">
      <PageHeader
        icon={BadgePercent}
        title="Contracts & Billing"
        subtitle="Pricing & Subsidy Rules: client-wise fees, markups, NAPS stipend and DBT rules"
        actions={
          <>
            <AccessSection view="contracts" id="pricing-export">
            <button
              type="button"
              className="cc-btn cc-btn-secondary"
              onClick={() =>
                exportRowsCsv(
                  'pricing-rules.csv',
                  ['Client', 'Rule type', 'Rule name', 'Value', 'Cap', 'Billed', 'Collar', 'Employee category', 'Min headcount', 'Effective from', 'Effective to', 'Status'],
                  rows.map(({ r, s }) => [clientName(data, r.clientId), r.ruleType, r.name, ruleValueText(r), r.cap || '', r.frequency, r.collar, r.employeeCategory, r.minHeadcount, r.effectiveFrom, r.effectiveTo || 'Open-ended', s])
                )
              }
            >
              <Download className="w-3.5 h-3.5" /> Export
            </button>
            </AccessSection>
            {canManage && (
              <AccessSection view="contracts" id="pricing-add">
              <button type="button" className="cc-btn cc-btn-primary" onClick={() => setEditing('new')}>
                <Plus className="w-3.5 h-3.5" /> Add Rule
              </button>
              </AccessSection>
            )}
          </>
        }
      />
      <PageBody>
        <AccessSection view="contracts" id="pricing-kpis">
        <KpiGrid>
          <KpiCard label="Total rules" value={String(pricing.length)} detail={`${RULE_TYPES.length} rule types`} icon={BadgePercent} tone="info" />
          <KpiCard label="Active now" value={String(count('Active'))} detail={`${count('Inactive')} inactive`} icon={CheckCircle2} tone="good" onClick={() => setState('Active')} active={state === 'Active'} />
          <KpiCard label="Scheduled / expired" value={String(count('Scheduled') + count('Expired'))} detail={`${count('Scheduled')} scheduled · ${count('Expired')} expired`} icon={CalendarClock} tone="warn" onClick={() => setState(count('Scheduled') ? 'Scheduled' : 'Expired')} />
          <KpiCard label="Clients configured" value={String(clientsConfigured)} detail={`of ${data.clients.filter((c) => c.status === 'Active').length} active clients`} icon={Users} tone="violet" />
        </KpiGrid>
        </AccessSection>

        <AccessSection view="contracts" id="pricing-table">
        <SectionCard title="Pricing & Subsidy Rules" subtitle="Off-role markup, per-employee and replacement fees, NAPS stipend and admin fee, and DBT rules">
          <FilterBar className="lg:grid-cols-4">
            <SearchBox value={search} onChange={setSearch} placeholder="Search client, rule or condition" />
            <ClientFilter value={client} onChange={setClient} clientIds={pricing.map((r) => r.clientId)} />
            <SelectMenu aria-label="Filter by rule type" className="cc-input" value={type} onChange={(e) => setType(e.target.value)}>
              <option value="all">All rule types</option>
              {RULE_TYPES.map((t) => (
                <option key={t} value={t}>
                  {t}
                </option>
              ))}
            </SelectMenu>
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
            <table className="cc-table min-w-[1050px]">
              <thead>
                <tr>
                  <th>Client</th>
                  <th>Rule</th>
                  <th>Value</th>
                  <th>Applies to</th>
                  <th>Effective</th>
                  <th>Status</th>
                  <th>Action</th>
                </tr>
              </thead>
              <tbody>
                {pageItems.length === 0 && <EmptyRow cols={7}>No pricing rules match these filters.</EmptyRow>}
                {pageItems.map(({ r, s }) => (
                  <tr key={r.id}>
                    <td>
                      <ClientCell clientId={r.clientId} />
                    </td>
                    <td>
                      <div className="lg:min-w-[210px]">
                        <span className="cc-accent-chip rounded-md px-2 py-0.5 text-[10px] font-bold whitespace-nowrap">{r.ruleType}</span>
                        <p className="cc-title text-xs font-semibold mt-1">{r.name}</p>
                        {r.condition && <p className="cc-muted text-[11px] max-w-[260px]">{r.condition}</p>}
                      </div>
                    </td>
                    <td>
                      <div className="whitespace-nowrap">
                        <p className="cc-title font-semibold">{ruleValueText(r)}</p>
                        <p className="cc-muted text-[11px]">
                          {r.frequency}
                          {r.cap > 0 && ` · cap ${fmtInr(r.cap)}`}
                        </p>
                        {r.ruleType === 'Replacement Fee' && <p className="cc-muted text-[11px]">{r.guaranteeMonths > 0 ? `Free within ${r.guaranteeMonths} month${r.guaranteeMonths === 1 ? '' : 's'}` : 'No free period'}</p>}
                        {r.ruleType === 'DBT Rule' && (
                          <>
                            <p className="cc-muted text-[11px]">On stipend {fmtInr(r.stipendAmount)} · paid by {r.paymentResponsibility}</p>
                            <p className="cc-muted text-[11px]">{fmtPct(r.dbtClientSharePct)} to client · {fmtPct(100 - r.dbtClientSharePct)} retained</p>
                          </>
                        )}
                      </div>
                    </td>
                    <td>
                      <p className="cc-text text-xs whitespace-nowrap">{r.collar === 'All' ? 'All collar types' : r.collar}</p>
                      <p className="cc-muted text-[11px] whitespace-nowrap">
                        {r.employeeCategory === 'All' ? 'All categories' : r.employeeCategory}
                        {r.minHeadcount > 0 && ` · ${r.minHeadcount}+ employees`}
                      </p>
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
                            <ToggleAction status={r.status} onClick={() => toggle.ask(r.id, r.name, r.status)} />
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
        </SectionCard>
        </AccessSection>
      </PageBody>

      {editing && <RuleDialog rule={editing === 'new' ? null : editing} onClose={() => setEditing(null)} onSaved={showToast} />}
      {toggle.dialog}
      <Toast message={message} onClose={hideToast} />
    </div>
  );
};
