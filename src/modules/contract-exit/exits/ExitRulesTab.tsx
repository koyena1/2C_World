import React, { useState } from 'react';
import { Save } from 'lucide-react';
import { SelectMenu } from '../../../components/ui/SelectMenu';
import { Toast } from '../../../components/ui/Toast';
import { useToast } from '../../../hooks/useToast';
import { useRole } from '../../../context/RoleContext';
import { EXIT_TYPES } from '../../../data/mockExitData';
import { EMPLOYEE_CATEGORIES } from '../../../data/mockInsuranceData';
import { SectionCard } from '../../../components/page/SectionCard';
import { Field, FormError, Switch } from '../../clients/ClientUi';
import { ReadOnlyNote } from '../../assets-insurance/ui';
import { APPROVER_ROLES, DEFAULT_EXIT_RULES, exitWorkflow, useExitWorkflow, type ApproverRole, type ExitRules, type NoticeDirection } from './exitWorkflow';

const clone = (r: ExitRules): ExitRules => JSON.parse(JSON.stringify(r));
const num = (v: string, max = 9999) => Number(v.replace(/\D/g, '').slice(0, String(max).length));

/** Business rules behind notice, approvals, cooling-off, clearance and settlement. Admin edits; HR and HRBP read. */
export const ExitRulesTab: React.FC = () => {
  const { rules: saved } = useExitWorkflow();
  const { role } = useRole();
  const readOnly = role !== 'admin';
  const { message, showToast, hideToast } = useToast(3500);
  const [d, setD] = useState<ExitRules>(() => clone(saved));
  const [error, setError] = useState<string | null>(null);
  const dirty = JSON.stringify(d) !== JSON.stringify(saved);

  const save = () => {
    const res = exitWorkflow.saveRules(d, role);
    if (!res.ok) return setError(res.error);
    setError(null);
    showToast('Exit rules saved. New calculations use them straight away.');
  };

  return (
    <div className="space-y-4">
      {readOnly && <ReadOnlyNote />}
      <FormError message={error} />

      <SectionCard title="Notice period and buyout" subtitle="Days of notice by employee category, and who owes whom when it is short">
        <div className="cc-table-wrap">
          <table className="cc-table min-w-[820px]">
            <thead>
              <tr>
                <th>Exit type</th>
                <th>Notice applies</th>
                {EMPLOYEE_CATEGORIES.map((c) => (
                  <th key={c}>{c} (days)</th>
                ))}
                <th>Shortfall</th>
                <th>Buyout allowed</th>
              </tr>
            </thead>
            <tbody>
              {EXIT_TYPES.map((t) => {
                const n = d.notice[t];
                const set = (p: Partial<typeof n>) => setD((x) => ({ ...x, notice: { ...x.notice, [t]: { ...x.notice[t], ...p } } }));
                return (
                  <tr key={t}>
                    <td className="cc-title font-semibold whitespace-nowrap">{t}</td>
                    <td>
                      <Switch checked={n.applies} disabled={readOnly} onChange={(v) => set({ applies: v, direction: v ? (n.direction === 'none' ? 'employee' : n.direction) : 'none' })} label={`Notice applies to ${t}`} />
                    </td>
                    {EMPLOYEE_CATEGORIES.map((c) => (
                      <td key={c}>
                        <input className="cc-input !w-20" inputMode="numeric" disabled={readOnly || !n.applies} value={n.days[c]} onChange={(e) => set({ days: { ...n.days, [c]: num(e.target.value, 180) } })} aria-label={`${t} notice days for ${c}`} />
                      </td>
                    ))}
                    <td className="min-w-[170px]">
                      <SelectMenu className="cc-input" disabled={readOnly || !n.applies} value={n.direction} onChange={(e) => set({ direction: e.target.value as NoticeDirection })} aria-label={`${t} shortfall direction`}>
                        <option value="employee">Employee owes (recovery)</option>
                        <option value="employer">Employer owes (pay in lieu)</option>
                        <option value="none">Ignore shortfall</option>
                      </SelectMenu>
                    </td>
                    <td>
                      <Switch checked={n.buyoutAllowed} disabled={readOnly || !n.applies || n.direction !== 'employee'} onChange={(v) => set({ buyoutAllowed: v })} label={`Buyout allowed for ${t}`} />
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 mt-3 max-w-xl">
          <Field label="Buyout multiplier" hint="Times the daily rate for each short day (1 = one day's pay)">
            <input className="cc-input" inputMode="decimal" disabled={readOnly} value={d.buyoutMultiplier} onChange={(e) => setD((x) => ({ ...x, buyoutMultiplier: Number(e.target.value.replace(/[^\d.]/g, '')) }))} aria-label="Buyout multiplier" />
          </Field>
          <Field label="Days in a month" hint="Gross divided by this gives the daily rate">
            <input className="cc-input" inputMode="numeric" disabled={readOnly} value={d.dailyRateDivisor} onChange={(e) => setD((x) => ({ ...x, dailyRateDivisor: num(e.target.value, 31) }))} aria-label="Days in a month" />
          </Field>
        </div>
      </SectionCard>

      <SectionCard title="Exit approvals" subtitle="Who must approve an exit before it can start notice">
        <div className="cc-table-wrap">
          <table className="cc-table min-w-[560px]">
            <thead>
              <tr>
                <th>Exit type</th>
                <th>Level 1</th>
                <th>Level 2</th>
              </tr>
            </thead>
            <tbody>
              {EXIT_TYPES.map((t) => {
                const chain = d.approvalChain[t];
                const setLevel = (i: number, v: string) =>
                  setD((x) => {
                    const cur = [...x.approvalChain[t]];
                    if (v === 'none') cur.splice(i);
                    else cur[i] = v as ApproverRole;
                    return { ...x, approvalChain: { ...x.approvalChain, [t]: cur.filter(Boolean) } };
                  });
                return (
                  <tr key={t}>
                    <td className="cc-title font-semibold whitespace-nowrap">{t}</td>
                    {[0, 1].map((i) => (
                      <td key={i} className="min-w-[160px]">
                        <SelectMenu className="cc-input" disabled={readOnly || (i === 1 && chain.length < 1)} value={chain[i] ?? 'none'} onChange={(e) => setLevel(i, e.target.value)} aria-label={`${t} approval level ${i + 1}`}>
                          <option value="none">{i === 0 ? 'No approval' : 'None'}</option>
                          {APPROVER_ROLES.map((r) => (
                            <option key={r} value={r}>
                              {r}
                            </option>
                          ))}
                        </SelectMenu>
                      </td>
                    ))}
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
        <p className="cc-muted text-[11px] mt-2">Changes apply to exits that have no approval record yet. An exit already in progress keeps its chain.</p>
      </SectionCard>

      <SectionCard title="Cooling-off before rejoining" subtitle="Days after the last working day before a former employee can be taken back">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
          {EXIT_TYPES.map((t) => {
            const v = d.coolingOffDays[t];
            return (
              <div key={t} className="cc-card p-3 space-y-2">
                <p className="cc-title text-xs font-bold">{t}</p>
                <div className="flex items-center justify-between gap-2">
                  <span className="cc-text text-[11px]">Rejoining allowed</span>
                  <Switch checked={v !== null} disabled={readOnly} onChange={(on) => setD((x) => ({ ...x, coolingOffDays: { ...x.coolingOffDays, [t]: on ? DEFAULT_EXIT_RULES.coolingOffDays[t] ?? 90 : null } }))} label={`Rejoining allowed after ${t}`} />
                </div>
                <Field label="Cooling-off (days)">
                  <input className="cc-input" inputMode="numeric" disabled={readOnly || v === null} value={v ?? ''} onChange={(e) => setD((x) => ({ ...x, coolingOffDays: { ...x.coolingOffDays, [t]: num(e.target.value, 1095) } }))} aria-label={`${t} cooling-off days`} />
                </Field>
              </div>
            );
          })}
        </div>
      </SectionCard>

      <SectionCard title="Department clearance" subtitle="Which departments must clear before Full & Final">
        <ul className="cc-divide">
          {d.clearance.map((c, i) => (
            <li key={c.id} className="py-2 flex items-center justify-between gap-3">
              <div className="min-w-0">
                <p className="cc-title text-xs font-semibold">{c.label}</p>
                <p className="cc-muted text-[11px]">{c.hint}</p>
              </div>
              <Switch checked={c.required} disabled={readOnly || c.auto} onChange={(v) => setD((x) => ({ ...x, clearance: x.clearance.map((y, j) => (j === i ? { ...y, required: v } : y)) }))} label={`${c.label} clearance required`} />
            </li>
          ))}
        </ul>
        <p className="cc-muted text-[11px] mt-2">Assets & Admin always follows the Assets & Insurance records and cannot be switched off.</p>
      </SectionCard>

      <SectionCard title="Final settlement" subtitle="Inputs for gratuity and leave encashment">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
          <Field label="Basic pay (% of gross)">
            <input className="cc-input" inputMode="numeric" disabled={readOnly} value={d.settlement.basicPct} onChange={(e) => setD((x) => ({ ...x, settlement: { ...x.settlement, basicPct: num(e.target.value, 100) } }))} aria-label="Basic pay percent" />
          </Field>
          <Field label="Gratuity after (years)">
            <input className="cc-input" inputMode="numeric" disabled={readOnly} value={d.settlement.gratuityMinYears} onChange={(e) => setD((x) => ({ ...x, settlement: { ...x.settlement, gratuityMinYears: num(e.target.value, 10) } }))} aria-label="Gratuity minimum years" />
          </Field>
          <Field label="Gratuity cap (₹)">
            <input className="cc-input" inputMode="numeric" disabled={readOnly} value={d.settlement.gratuityCap} onChange={(e) => setD((x) => ({ ...x, settlement: { ...x.settlement, gratuityCap: num(e.target.value, 99999999) } }))} aria-label="Gratuity cap" />
          </Field>
          <Field label="Leave encashment cap (days)">
            <input className="cc-input" inputMode="numeric" disabled={readOnly} value={d.settlement.leaveEncashCapDays} onChange={(e) => setD((x) => ({ ...x, settlement: { ...x.settlement, leaveEncashCapDays: num(e.target.value, 90) } }))} aria-label="Leave encashment cap" />
          </Field>
        </div>
        <Field label="No gratuity for" className="mt-3" hint="Gratuity is not paid for these exit types">
          <div className="flex flex-wrap gap-1.5">
            {EXIT_TYPES.map((t) => {
              const on = d.settlement.gratuityExcluded.includes(t);
              return (
                <button
                  key={t}
                  type="button"
                  disabled={readOnly}
                  aria-pressed={on}
                  onClick={() => setD((x) => ({ ...x, settlement: { ...x.settlement, gratuityExcluded: on ? x.settlement.gratuityExcluded.filter((y) => y !== t) : [...x.settlement.gratuityExcluded, t] } }))}
                  className={`cc-btn cc-btn-secondary !h-8 !px-3 !text-[11px] disabled:opacity-70 ${on ? '!border-[var(--cc-accent)] !text-[var(--cc-accent)] font-bold' : ''}`}
                >
                  {t}
                </button>
              );
            })}
          </div>
        </Field>
      </SectionCard>

      {!readOnly && (
        <div className="flex flex-wrap justify-end gap-2">
          <button type="button" className="cc-btn cc-btn-secondary" disabled={!dirty} onClick={() => { setD(clone(saved)); setError(null); }}>
            Discard changes
          </button>
          <button type="button" className="cc-btn cc-btn-secondary" onClick={() => { setD(clone(DEFAULT_EXIT_RULES)); setError(null); }}>
            Load standard rules
          </button>
          <button type="button" className="cc-btn cc-btn-primary" disabled={!dirty} onClick={save}>
            <Save className="w-3.5 h-3.5" /> Save rules
          </button>
        </div>
      )}
      <Toast message={message} onClose={hideToast} />
    </div>
  );
};
