import React, { useState } from 'react';
import { RefreshCw, ShieldCheck, ShieldHalf } from 'lucide-react';
import { SelectMenu } from '../../../components/ui/SelectMenu';
import { useRole } from '../../../context/RoleContext';
import {
  EMPLOYEE_CATEGORIES,
  ESIC_RULES,
  INSURERS,
  PLAN_TYPE_LABEL,
  RENEWAL_STATUSES,
  RISK_CATEGORIES,
  TPAS,
  premiumSplit,
  type EmployeeCategory,
  type EsicRule,
  type InsurancePlan,
  type PlanType,
  type RenewalStatus,
  type RiskCategory,
} from '../../../data/mockInsuranceData';
import { addDaysIso, todayIso } from '../../../utils/today';
import { useClientData } from '../../clients/clientStore';
import { useLegalData } from '../../legal/legalStore';
import { Field, FormError, Modal, formatDate } from '../../clients/ClientUi';
import { cn } from '../../../utils/cn';
import { formatInr } from '../ui';
import { ESIC_WAGE_LIMIT } from '../employees';
import { getEsicLimit, insuranceService, planEligibility, type PlanInput } from './insuranceStore';

const ESIC_HINT: Record<EsicRule, string> = {
  Any: 'Covers employees whether or not they are under ESIC.',
  'Only ESIC-covered': 'Only employees covered by ESIC (gross within the ESIC limit, not NAPS apprentices).',
  'Only non-ESIC': 'Only employees outside ESIC: gross above the ESIC limit, and NAPS apprentices.',
};

/* ------------------------------------------------------------------ */
/* Add / edit policy                                                    */
/* ------------------------------------------------------------------ */

export const PolicyDialog: React.FC<{ plan: InsurancePlan | null; presetClient?: string; onClose: () => void; onSaved: (m: string) => void }> = ({ plan, presetClient, onClose, onSaved }) => {
  const { role } = useRole();
  const { clients } = useClientData();
  const legal = useLegalData();
  const el = plan ? planEligibility(plan) : { categories: ['Permanent', 'Contract'] as EmployeeCategory[], esicRule: 'Any' as EsicRule };
  const [f, setF] = useState({
    client: plan?.client ?? presetClient ?? '',
    type: (plan?.type ?? 'GMC') as PlanType,
    name: plan?.name ?? '',
    insurer: plan?.insurer ?? INSURERS[0],
    tpa: plan?.tpa ?? TPAS[0],
    policyNo: plan?.policyNo ?? '',
    sumInsured: plan ? String(plan.sumInsured) : '',
    premium: plan ? String(plan.premium) : '',
    employerSharePct: plan ? String(plan.employerSharePct) : '100',
    spouseCovered: plan?.spouseCovered ?? false,
    childrenCovered: plan ? String(plan.childrenCovered) : '0',
    parentsCovered: plan?.parentsCovered ?? false,
    policyStart: plan?.policyStart ?? todayIso(),
    policyEnd: plan?.policyEnd ?? addDaysIso(todayIso(), 364),
    categories: el.categories,
    esicRule: el.esicRule,
    riskCategory: (plan?.riskCategory ?? 'Medium') as RiskCategory,
    legalEntityId: plan?.legalEntityId ?? '',
  });
  const [error, setError] = useState<string | null>(null);
  const set = <K extends keyof typeof f>(k: K, v: (typeof f)[K]) => setF((x) => ({ ...x, [k]: v }));
  const toggleCat = (c: EmployeeCategory) => set('categories', f.categories.includes(c) ? f.categories.filter((x) => x !== c) : [...f.categories, c]);
  const share = premiumSplit({ premium: Number(f.premium) || 0, employerSharePct: Number(f.employerSharePct) || 0 });

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    const input: PlanInput = {
      client: f.client,
      type: f.type,
      name: f.name,
      insurer: f.insurer,
      tpa: f.tpa,
      policyNo: f.policyNo,
      sumInsured: Number(f.sumInsured),
      premium: Number(f.premium === '' ? 0 : f.premium),
      employerSharePct: Number(f.employerSharePct),
      spouseCovered: f.spouseCovered,
      childrenCovered: Number(f.childrenCovered) || 0,
      parentsCovered: f.parentsCovered,
      policyStart: f.policyStart,
      policyEnd: f.policyEnd,
      eligibility: { categories: f.categories, esicRule: f.esicRule },
      riskCategory: f.type === 'WC' ? f.riskCategory : undefined,
      legalEntityId: f.legalEntityId,
    };
    const res = insuranceService.savePlan(input, role, plan?.id);
    if (!res.ok) return setError(res.error);
    onSaved(plan ? `${f.name.trim()} updated.` : `${f.name.trim()} added for ${f.client}.`);
    onClose();
  };

  return (
    <Modal
      title={plan ? 'Edit Policy' : 'Add Policy'}
      subtitle="GPA, Workmen's Compensation or Group Medical cover for a client"
      icon={<ShieldCheck className="w-4 h-4" />}
      size="xl"
      onClose={onClose}
      footer={
        <>
          <button type="button" className="cc-btn cc-btn-secondary" onClick={onClose}>
            Cancel
          </button>
          <button type="submit" form="policy-form" className="cc-btn cc-btn-primary">
            {plan ? 'Save changes' : 'Add policy'}
          </button>
        </>
      }
    >
      <form id="policy-form" onSubmit={submit} className="space-y-3" noValidate>
        <FormError message={error} />
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <Field label="Client" required>
            <SelectMenu className="cc-input" value={f.client} onChange={(e) => set('client', e.target.value)}>
              <option value="">Select client</option>
              {clients.map((c) => (
                <option key={c.id} value={c.name}>
                  {c.name}
                </option>
              ))}
            </SelectMenu>
          </Field>
          <Field label="Policy type" required>
            <SelectMenu className="cc-input" value={f.type} onChange={(e) => set('type', e.target.value as PlanType)}>
              {(Object.keys(PLAN_TYPE_LABEL) as PlanType[]).map((t) => (
                <option key={t} value={t}>
                  {PLAN_TYPE_LABEL[t]}
                </option>
              ))}
            </SelectMenu>
          </Field>
          <Field label="Plan name" required>
            <input className="cc-input" value={f.name} maxLength={80} onChange={(e) => set('name', e.target.value)} placeholder="e.g. TCS Associate Medical Cover" />
          </Field>
          <Field label="Policy number" required>
            <input className="cc-input uppercase" value={f.policyNo} maxLength={40} onChange={(e) => set('policyNo', e.target.value)} placeholder="e.g. GMC/4012/2026/0418" />
          </Field>
          <Field label="Insurer" required>
            <SelectMenu className="cc-input" value={f.insurer} onChange={(e) => set('insurer', e.target.value)}>
              {INSURERS.map((i) => (
                <option key={i}>{i}</option>
              ))}
            </SelectMenu>
          </Field>
          {f.type === 'GMC' ? (
            <Field label="TPA">
              <SelectMenu className="cc-input" value={f.tpa} onChange={(e) => set('tpa', e.target.value)}>
                {TPAS.map((t) => (
                  <option key={t}>{t}</option>
                ))}
              </SelectMenu>
            </Field>
          ) : (
            <Field label="Policyholder legal entity" hint="From Legal & Tax Entities">
              <SelectMenu className="cc-input" value={f.legalEntityId} onChange={(e) => set('legalEntityId', e.target.value)}>
                <option value="">Not specified</option>
                {legal.entities.map((x) => (
                  <option key={x.id} value={x.id}>
                    {x.name}
                  </option>
                ))}
              </SelectMenu>
            </Field>
          )}
          <Field label="Coverage amount per employee (₹)" required>
            <input className="cc-input" inputMode="numeric" value={f.sumInsured} onChange={(e) => set('sumInsured', e.target.value.replace(/\D/g, ''))} placeholder="e.g. 500000" />
          </Field>
          <Field label="Annual premium per employee (₹)">
            <input className="cc-input" inputMode="decimal" value={f.premium} onChange={(e) => set('premium', e.target.value.replace(/[^\d.]/g, ''))} />
          </Field>
          <Field label="Employer share of premium (%)" hint={`Employer ${formatInr(share.employer)} · employee ${formatInr(share.employee)} per year`}>
            <input className="cc-input" inputMode="numeric" value={f.employerSharePct} onChange={(e) => set('employerSharePct', e.target.value.replace(/\D/g, '').slice(0, 3))} />
          </Field>
          {f.type === 'WC' && (
            <Field label="Risk category" required>
              <SelectMenu className="cc-input" value={f.riskCategory} onChange={(e) => set('riskCategory', e.target.value as RiskCategory)}>
                {RISK_CATEGORIES.map((r) => (
                  <option key={r}>{r}</option>
                ))}
              </SelectMenu>
            </Field>
          )}
          <Field label="Policy start date" required>
            <input className="cc-input" type="date" value={f.policyStart} onChange={(e) => set('policyStart', e.target.value)} />
          </Field>
          <Field label="Policy end date" required>
            <input className="cc-input" type="date" min={f.policyStart} value={f.policyEnd} onChange={(e) => set('policyEnd', e.target.value)} />
          </Field>
        </div>

        {f.type === 'GMC' && (
          <div className="cc-card p-3 grid grid-cols-1 sm:grid-cols-3 gap-3">
            <label className="flex items-center gap-2 text-xs cc-text cursor-pointer">
              <input type="checkbox" checked={f.spouseCovered} onChange={(e) => set('spouseCovered', e.target.checked)} /> Spouse covered
            </label>
            <label className="flex items-center gap-2 text-xs cc-text cursor-pointer">
              <input type="checkbox" checked={f.parentsCovered} onChange={(e) => set('parentsCovered', e.target.checked)} /> Parents covered
            </label>
            <Field label="Children covered">
              <input className="cc-input" inputMode="numeric" value={f.childrenCovered} onChange={(e) => set('childrenCovered', e.target.value.replace(/\D/g, '').slice(0, 1))} />
            </Field>
          </div>
        )}

        <section className="cc-card p-3 space-y-3">
          <h4 className="cc-title text-xs font-bold flex items-center gap-1.5">
            <ShieldHalf className="w-3.5 h-3.5" /> Employee eligibility
          </h4>
          <Field label="Employee categories covered" required>
            <div className="flex flex-wrap gap-1.5">
              {EMPLOYEE_CATEGORIES.map((c) => {
                const on = f.categories.includes(c);
                return (
                  <button key={c} type="button" aria-pressed={on} onClick={() => toggleCat(c)} className={cn('cc-btn cc-btn-secondary !h-8 !px-3 !text-[11px]', on && '!border-[var(--cc-accent)] !text-[var(--cc-accent)] font-bold')}>
                    {c}
                  </button>
                );
              })}
            </div>
          </Field>
          <Field label="ESIC applicability" hint={`${ESIC_HINT[f.esicRule]} ESIC wage limit now ${formatInr(getEsicLimit())} per month${getEsicLimit() === ESIC_WAGE_LIMIT ? '' : ' (changed from the default)'}.`}>
            <SelectMenu className="cc-input" value={f.esicRule} onChange={(e) => set('esicRule', e.target.value as EsicRule)}>
              {ESIC_RULES.map((r) => (
                <option key={r}>{r}</option>
              ))}
            </SelectMenu>
          </Field>
        </section>
      </form>
    </Modal>
  );
};

/* ------------------------------------------------------------------ */
/* Renewal                                                              */
/* ------------------------------------------------------------------ */

export const RenewDialog: React.FC<{ plan: InsurancePlan; onClose: () => void; onSaved: (m: string) => void }> = ({ plan, onClose, onSaved }) => {
  const { role } = useRole();
  const [status, setStatus] = useState<RenewalStatus>(plan.renewal?.status === 'Renewed' ? 'In progress' : plan.renewal?.status ?? 'In progress');
  const [notes, setNotes] = useState(plan.renewal?.notes ?? '');
  const [newNo, setNewNo] = useState('');
  const [newEnd, setNewEnd] = useState(addDaysIso(plan.policyEnd, 365));
  const [premium, setPremium] = useState(String(plan.premium));
  const [error, setError] = useState<string | null>(null);
  const renewed = status === 'Renewed';

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    const res = insuranceService.renewPlan(plan.id, { status, notes, newPolicyNo: newNo, newEnd, premium: premium === '' ? undefined : Number(premium) }, role);
    if (!res.ok) return setError(res.error);
    onSaved(renewed ? `${plan.name} renewed until ${formatDate(newEnd)}.` : `Renewal marked ${status.toLowerCase()}.`);
    onClose();
  };

  return (
    <Modal
      title="Policy renewal"
      subtitle={`${plan.name} · ends ${formatDate(plan.policyEnd)}`}
      icon={<RefreshCw className="w-4 h-4" />}
      onClose={onClose}
      footer={
        <>
          <button type="button" className="cc-btn cc-btn-secondary" onClick={onClose}>
            Cancel
          </button>
          <button type="submit" form="renew-form" className="cc-btn cc-btn-primary">
            {renewed ? 'Complete renewal' : 'Save status'}
          </button>
        </>
      }
    >
      <form id="renew-form" onSubmit={submit} className="space-y-3" noValidate>
        <FormError message={error} />
        <Field label="Renewal status" required hint={renewed ? 'Completing a renewal starts the next term the day after the current one ends.' : undefined}>
          <SelectMenu className="cc-input" value={status} onChange={(e) => setStatus(e.target.value as RenewalStatus)}>
            {RENEWAL_STATUSES.map((s) => (
              <option key={s}>{s}</option>
            ))}
          </SelectMenu>
        </Field>
        {renewed && (
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <Field label="Renewed policy number" required>
              <input className="cc-input uppercase" value={newNo} maxLength={40} onChange={(e) => setNewNo(e.target.value)} />
            </Field>
            <Field label="New policy end date" required>
              <input className="cc-input" type="date" min={addDaysIso(plan.policyEnd, 1)} value={newEnd} onChange={(e) => setNewEnd(e.target.value)} />
            </Field>
            <Field label="Annual premium per employee (₹)" hint={`Current ${formatInr(plan.premium)}`}>
              <input className="cc-input" inputMode="decimal" value={premium} onChange={(e) => setPremium(e.target.value.replace(/[^\d.]/g, ''))} />
            </Field>
          </div>
        )}
        <Field label="Notes" hint={`${notes.length}/300`}>
          <textarea className="cc-input !h-20 !py-2 resize-none" value={notes} onChange={(e) => setNotes(e.target.value.slice(0, 300))} placeholder="Quotes, broker follow-ups, client approvals" />
        </Field>
      </form>
    </Modal>
  );
};

/* ------------------------------------------------------------------ */
/* ESIC wage limit                                                      */
/* ------------------------------------------------------------------ */

export const EsicLimitDialog: React.FC<{ onClose: () => void; onSaved: (m: string) => void }> = ({ onClose, onSaved }) => {
  const { role } = useRole();
  const [value, setValue] = useState(String(getEsicLimit()));
  const [error, setError] = useState<string | null>(null);
  return (
    <Modal
      title="ESIC wage limit"
      subtitle="Used to decide who is covered by ESIC, for policy eligibility"
      onClose={onClose}
      footer={
        <>
          <button type="button" className="cc-btn cc-btn-secondary" onClick={onClose}>
            Cancel
          </button>
          <button
            type="button"
            className="cc-btn cc-btn-primary"
            onClick={() => {
              const res = insuranceService.setEsicLimit(Number(value), role);
              if (!res.ok) return setError(res.error);
              onSaved(`ESIC wage limit set to ${formatInr(Number(value))}.`);
              onClose();
            }}
          >
            Save limit
          </button>
        </>
      }
    >
      <FormError message={error} />
      <Field label="Gross wage limit (₹ per month)" required hint={`The standard ESIC ceiling is ${formatInr(ESIC_WAGE_LIMIT)}. Employees above it, and NAPS apprentices, are outside ESIC. Changing it re-evaluates eligibility for every policy.`}>
        <input className="cc-input" inputMode="numeric" value={value} onChange={(e) => setValue(e.target.value.replace(/\D/g, '').slice(0, 6))} />
      </Field>
    </Modal>
  );
};
