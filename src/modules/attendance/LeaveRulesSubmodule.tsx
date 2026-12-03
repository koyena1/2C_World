import React, { useMemo, useState } from 'react';
import { CalendarOff, Download, Pencil, Plus, Power, PowerOff, Search } from 'lucide-react';
import { AnimatedValue } from '../../components/page/AnimatedValue';
import { SelectMenu } from '../../components/ui/SelectMenu';
import { useRole } from '../../context/RoleContext';
import { cn } from '../../utils/cn';
import { ALL_CLIENTS, LEAVE_ACCRUALS, LEAVE_APPROVALS, LEAVE_CATEGORIES, type LeaveAccrual, type LeaveApproval, type LeaveCategory, type LeaveType } from '../../data/mockAttendanceData';
import { ConfirmDialog, exportRowsCsv, Field, FormError, Modal, PagerBar, Switch, usePaging } from '../clients/ClientUi';
import { ApplicabilityPicker, applicabilityText } from './ApplicabilityPicker';
import { leaveService, useLeaveTypes } from './leaveStore';

const num = (s: string) => (s.trim() === '' ? NaN : Number(s));

const Pill: React.FC<{ tone: 'good' | 'info' | 'muted' | 'warn'; children: React.ReactNode }> = ({ tone, children }) => (
  <span
    className={cn(
      'inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-semibold border whitespace-nowrap',
      tone === 'good' && 'bg-emerald-50 dark:bg-emerald-950/50 text-emerald-700 dark:text-emerald-300 border-emerald-200 dark:border-emerald-800',
      tone === 'info' && 'bg-sky-50 dark:bg-sky-950/50 text-sky-700 dark:text-sky-300 border-sky-200 dark:border-sky-800',
      tone === 'warn' && 'bg-amber-50 dark:bg-amber-950/50 text-amber-700 dark:text-amber-300 border-amber-200 dark:border-amber-800',
      tone === 'muted' && 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-400 border-slate-200 dark:border-slate-700'
    )}
  >
    {children}
  </span>
);

/* ------------------------------------------------------------------ */
/* Add / edit dialog                                                    */
/* ------------------------------------------------------------------ */

const LeaveDialog: React.FC<{ leave: LeaveType | null; onClose: () => void; onSaved: (msg: string) => void }> = ({ leave, onClose, onSaved }) => {
  const [error, setError] = useState<string | null>(null);
  const [f, setF] = useState({
    code: leave?.code ?? '',
    name: leave?.name ?? '',
    entitlementDays: String(leave?.entitlementDays ?? 12),
    accrual: (leave?.accrual ?? 'Credited upfront') as LeaveAccrual,
    paid: leave?.paid ?? true,
    billable: leave?.billable ?? true,
    carryForward: leave?.carryForward ?? false,
    carryForwardMaxDays: String(leave?.carryForwardMaxDays || 10),
    carryForwardExpiryMonths: String(leave?.carryForwardExpiryMonths ?? 0),
    encashable: leave?.encashable ?? false,
    approval: (leave?.approval ?? 'Supervisor') as LeaveApproval,
    minNoticeDays: String(leave?.minNoticeDays ?? 0),
    maxConsecutiveDays: String(leave?.maxConsecutiveDays ?? 0),
    proofAfterDays: String(leave?.proofAfterDays ?? 0),
    applicableTo: (leave?.applicableTo ?? 'All employees') as LeaveCategory,
    applicability: leave?.applicability ?? ALL_CLIENTS,
    status: (leave?.status ?? 'Active') as 'Active' | 'Inactive',
  });
  const set = <K extends keyof typeof f>(k: K, v: (typeof f)[K]) => setF((c) => ({ ...c, [k]: v }));

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    const input = {
      code: f.code,
      name: f.name,
      entitlementDays: num(f.entitlementDays),
      accrual: f.accrual,
      paid: f.paid,
      billable: f.paid && f.billable,
      carryForward: f.carryForward,
      carryForwardMaxDays: num(f.carryForwardMaxDays),
      carryForwardExpiryMonths: num(f.carryForwardExpiryMonths),
      encashable: f.encashable,
      approval: f.approval,
      minNoticeDays: num(f.minNoticeDays),
      maxConsecutiveDays: num(f.maxConsecutiveDays),
      proofAfterDays: num(f.proofAfterDays),
      applicableTo: f.applicableTo,
      applicability: f.applicability,
      status: f.status,
    };
    const res = leave ? leaveService.update(leave.id, input) : leaveService.add(input);
    if (!res.ok) return setError(res.error);
    onSaved(leave ? `Leave type "${f.name.trim()}" updated.` : `Leave type "${f.name.trim()}" added.`);
    onClose();
  };

  return (
    <Modal
      title={leave ? 'Edit Leave Type' : 'Add Leave Type'}
      subtitle="Entitlement, pay and billing treatment, carry-forward and approval"
      icon={<CalendarOff className="w-4 h-4" />}
      size="xl"
      onClose={onClose}
      footer={
        <>
          <button type="button" className="cc-btn cc-btn-secondary" onClick={onClose}>
            Cancel
          </button>
          <button type="submit" form="leave-form" className="cc-btn cc-btn-primary">
            {leave ? 'Save changes' : 'Save leave type'}
          </button>
        </>
      }
    >
      <form id="leave-form" onSubmit={submit} className="space-y-4" noValidate>
        <FormError message={error} />

        <fieldset className="min-w-0">
          <legend className="cc-title text-xs font-bold mb-2">Leave type</legend>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <Field label="Code" required hint="2 to 5 letters">
              <input className="cc-input font-mono uppercase" value={f.code} maxLength={5} onChange={(e) => set('code', e.target.value.toUpperCase().replace(/[^A-Z]/g, ''))} />
            </Field>
            <Field label="Leave name" required className="sm:col-span-2">
              <input className="cc-input" value={f.name} maxLength={50} onChange={(e) => set('name', e.target.value)} placeholder="e.g. Casual Leave" />
            </Field>
            <Field label="Entitlement (days per year)" required hint="0 for leave earned on demand">
              <input className="cc-input" type="number" min={0} max={365} step="0.5" value={f.entitlementDays} onChange={(e) => set('entitlementDays', e.target.value)} />
            </Field>
            <Field label="Accrual" required>
              <SelectMenu className="cc-input" value={f.accrual} onChange={(e) => set('accrual', e.target.value as LeaveAccrual)}>
                {LEAVE_ACCRUALS.map((a) => (
                  <option key={a} value={a}>
                    {a}
                  </option>
                ))}
              </SelectMenu>
            </Field>
            <Field label="Employee category" required>
              <SelectMenu className="cc-input" value={f.applicableTo} onChange={(e) => set('applicableTo', e.target.value as LeaveCategory)}>
                {LEAVE_CATEGORIES.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </SelectMenu>
            </Field>
          </div>
        </fieldset>

        <fieldset className="min-w-0">
          <legend className="cc-title text-xs font-bold mb-2">Pay & billing</legend>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <Toggle label="Paid leave" hint="Salary continues while on leave" checked={f.paid} onChange={(v) => setF((c) => ({ ...c, paid: v, billable: v ? c.billable : false, encashable: v ? c.encashable : false }))} />
            <Toggle label="Billable to client" hint={f.paid ? 'Paid cost is billed on to the client' : 'Not available for unpaid leave'} checked={f.paid && f.billable} disabled={!f.paid} onChange={(v) => set('billable', v)} />
            <Toggle label="Encashable" hint={f.paid ? 'Unused days can be paid out' : 'Not available for unpaid leave'} checked={f.paid && f.encashable} disabled={!f.paid} onChange={(v) => set('encashable', v)} />
          </div>
        </fieldset>

        <fieldset className="min-w-0">
          <legend className="cc-title text-xs font-bold mb-2">Carry-forward</legend>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <Toggle label="Carry forward" hint="Unused days move to next year" checked={f.carryForward} onChange={(v) => set('carryForward', v)} />
            {f.carryForward && (
              <>
                <Field label="Maximum days carried" required>
                  <input className="cc-input" type="number" min={1} max={365} value={f.carryForwardMaxDays} onChange={(e) => set('carryForwardMaxDays', e.target.value)} />
                </Field>
                <Field label="Lapses after (months)" hint="0 for never">
                  <input className="cc-input" type="number" min={0} max={24} value={f.carryForwardExpiryMonths} onChange={(e) => set('carryForwardExpiryMonths', e.target.value)} />
                </Field>
              </>
            )}
          </div>
        </fieldset>

        <fieldset className="min-w-0">
          <legend className="cc-title text-xs font-bold mb-2">Approval & limits</legend>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <Field label="Approval" required>
              <SelectMenu className="cc-input" value={f.approval} onChange={(e) => set('approval', e.target.value as LeaveApproval)}>
                {LEAVE_APPROVALS.map((a) => (
                  <option key={a} value={a}>
                    {a === 'Not required' ? 'No approval needed' : a}
                  </option>
                ))}
              </SelectMenu>
            </Field>
            <Field label="Minimum notice (days)" hint="0 for none">
              <input className="cc-input" type="number" min={0} max={60} value={f.minNoticeDays} onChange={(e) => set('minNoticeDays', e.target.value)} />
            </Field>
            <Field label="Maximum consecutive days" hint="0 for no limit">
              <input className="cc-input" type="number" min={0} max={365} value={f.maxConsecutiveDays} onChange={(e) => set('maxConsecutiveDays', e.target.value)} />
            </Field>
            <Field label="Document needed beyond (days)" hint="e.g. medical certificate; 0 for never">
              <input className="cc-input" type="number" min={0} max={30} value={f.proofAfterDays} onChange={(e) => set('proofAfterDays', e.target.value)} />
            </Field>
          </div>
        </fieldset>

        <fieldset className="min-w-0">
          <legend className="cc-title text-xs font-bold mb-2">Applicable to</legend>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="sm:col-span-2">
              <ApplicabilityPicker value={f.applicability} onChange={(v) => set('applicability', v)} />
            </div>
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

const Toggle: React.FC<{ label: string; hint: string; checked: boolean; disabled?: boolean; onChange: (v: boolean) => void }> = ({ label, hint, checked, disabled, onChange }) => (
  <div className={cn('flex items-center justify-between gap-3 rounded-lg border px-3 py-2', disabled && 'opacity-60')} style={{ borderColor: 'var(--cc-card-border)' }}>
    <div className="min-w-0">
      <p className="cc-title text-xs font-semibold">{label}</p>
      <p className="cc-muted text-[11px]">{hint}</p>
    </div>
    <Switch checked={checked} disabled={disabled} onChange={onChange} label={label} />
  </div>
);

/* ------------------------------------------------------------------ */
/* Tab                                                                  */
/* ------------------------------------------------------------------ */

const carryText = (l: LeaveType) => (l.carryForward ? `Up to ${l.carryForwardMaxDays} days${l.carryForwardExpiryMonths ? `, lapses in ${l.carryForwardExpiryMonths} mo` : ''}` : 'No carry-forward');

export const LeaveRulesSubmodule: React.FC<{ onShowToast: (msg: string) => void }> = ({ onShowToast }) => {
  const leaves = useLeaveTypes();
  const { role } = useRole();
  const canEdit = role !== 'hrbp';
  const [search, setSearch] = useState('');
  const [pay, setPay] = useState('all');
  const [billing, setBilling] = useState('all');
  const [status, setStatus] = useState('all');
  const [editing, setEditing] = useState<LeaveType | 'new' | null>(null);
  const [confirm, setConfirm] = useState<LeaveType | null>(null);

  const rows = useMemo(() => {
    const q = search.trim().toLowerCase();
    return leaves.filter(
      (l) =>
        (pay === 'all' || (pay === 'paid') === l.paid) &&
        (billing === 'all' || (billing === 'billable') === l.billable) &&
        (status === 'all' || l.status === status) &&
        (!q || l.name.toLowerCase().includes(q) || l.code.toLowerCase().includes(q))
    );
  }, [leaves, search, pay, billing, status]);
  const { page, setPage, totalPages, pageItems } = usePaging(rows, `${search}|${pay}|${billing}|${status}`);

  const active = leaves.filter((l) => l.status === 'Active');
  const field = 'w-full bg-white dark:bg-slate-800 border border-slate-300 dark:border-slate-700 text-slate-900 dark:text-slate-100 rounded-lg px-3 py-1.5 text-xs';

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-xl font-bold text-slate-900 dark:text-white tracking-tight">Leave Rules</h1>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">Leave types and entitlements, paid and billable treatment, carry-forward and approval rules.</p>
        </div>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() =>
              exportRowsCsv(
                'leave-rules.csv',
                ['Code', 'Leave type', 'Entitlement (days/yr)', 'Accrual', 'Paid', 'Billable', 'Carry forward', 'Max carried days', 'Lapses after (months)', 'Encashable', 'Approval', 'Min notice (days)', 'Applicable to', 'Clients', 'Status'],
                rows.map((l) => [l.code, l.name, l.entitlementDays, l.accrual, l.paid ? 'Paid' : 'Unpaid', l.billable ? 'Billable' : 'Non-billable', l.carryForward ? 'Yes' : 'No', l.carryForwardMaxDays, l.carryForwardExpiryMonths, l.encashable ? 'Yes' : 'No', l.approval, l.minNoticeDays, l.applicableTo, applicabilityText(l.applicability), l.status])
              )
            }
            className="px-3.5 py-2 bg-white dark:bg-slate-800 border border-slate-300 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 text-xs font-semibold rounded-lg shadow-2xs flex items-center gap-1.5 transition-colors"
          >
            <Download className="w-3.5 h-3.5" /> Export
          </button>
          {canEdit && (
            <button type="button" onClick={() => setEditing('new')} className="px-4 py-2 bg-sky-600 hover:bg-sky-700 text-white rounded-lg text-xs font-semibold shadow-xs flex items-center gap-1.5 transition-colors">
              <Plus className="w-3.5 h-3.5" /> Add Leave Type
            </button>
          )}
        </div>
      </div>

      <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
        <div className="bg-white dark:bg-slate-900 p-4 rounded-xl border border-slate-200 dark:border-slate-800 shadow-2xs">
          <span className="text-[10px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400 block">Leave Types</span>
          <span className="text-2xl font-bold text-slate-900 dark:text-white block font-mono mt-0.5"><AnimatedValue value={leaves.length} /></span>
          <span className="text-[11px] text-slate-500 dark:text-slate-400">{active.length} active</span>
        </div>
        <div className="bg-white dark:bg-slate-900 p-4 rounded-xl border border-emerald-200 dark:border-emerald-900/60 shadow-2xs">
          <span className="text-[10px] font-bold uppercase tracking-wider text-emerald-700 dark:text-emerald-400 block">Paid Leave</span>
          <span className="text-2xl font-bold text-emerald-700 dark:text-emerald-300 block font-mono mt-0.5"><AnimatedValue value={active.filter((l) => l.paid).length} /></span>
          <span className="text-[11px] text-emerald-600 dark:text-emerald-400 font-medium">{active.filter((l) => !l.paid).length} unpaid</span>
        </div>
        <div className="bg-white dark:bg-slate-900 p-4 rounded-xl border border-sky-200 dark:border-sky-900/60 shadow-2xs">
          <span className="text-[10px] font-bold uppercase tracking-wider text-sky-700 dark:text-sky-400 block">Billable to Client</span>
          <span className="text-2xl font-bold text-sky-700 dark:text-sky-300 block font-mono mt-0.5"><AnimatedValue value={active.filter((l) => l.billable).length} /></span>
          <span className="text-[11px] text-sky-600 dark:text-sky-400 font-medium">{active.filter((l) => l.paid && !l.billable).length} paid but non-billable</span>
        </div>
        <div className="bg-white dark:bg-slate-900 p-4 rounded-xl border border-indigo-200 dark:border-indigo-900/60 shadow-2xs">
          <span className="text-[10px] font-bold uppercase tracking-wider text-indigo-700 dark:text-indigo-400 block">Carry-forward</span>
          <span className="text-2xl font-bold text-indigo-700 dark:text-indigo-300 block font-mono mt-0.5"><AnimatedValue value={active.filter((l) => l.carryForward).length} /></span>
          <span className="text-[11px] text-indigo-600 dark:text-indigo-400 font-medium">{active.filter((l) => l.encashable).length} encashable</span>
        </div>
      </div>

      <div className="bg-white dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-800 shadow-2xs overflow-hidden">
        <div className="p-4 border-b border-slate-100 dark:border-slate-800 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2">
          <div className="relative">
            <input type="search" value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search leave type or code" aria-label="Search leave types" className={cn(field, 'pl-8 placeholder:text-slate-400')} />
            <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-2.5" />
          </div>
          <SelectMenu aria-label="Filter by pay" className={field} value={pay} onChange={(e) => setPay(e.target.value)}>
            <option value="all">Paid and unpaid</option>
            <option value="paid">Paid</option>
            <option value="unpaid">Unpaid</option>
          </SelectMenu>
          <SelectMenu aria-label="Filter by billing" className={field} value={billing} onChange={(e) => setBilling(e.target.value)}>
            <option value="all">Billable and non-billable</option>
            <option value="billable">Billable</option>
            <option value="non">Non-billable</option>
          </SelectMenu>
          <SelectMenu aria-label="Filter by status" className={field} value={status} onChange={(e) => setStatus(e.target.value)}>
            <option value="all">All statuses</option>
            <option value="Active">Active</option>
            <option value="Inactive">Inactive</option>
          </SelectMenu>
        </div>

        <div className="overflow-x-auto">
          <table className="cc-table-stack w-full text-left text-xs text-slate-700 dark:text-slate-300 min-w-[1000px]">
            <thead className="bg-slate-50 dark:bg-slate-800 text-[11px] uppercase tracking-wider font-semibold text-slate-600 dark:text-slate-300 border-b border-slate-200 dark:border-slate-700">
              <tr>
                <th className="px-4 py-3">Leave Type</th>
                <th className="px-3 py-3">Entitlement</th>
                <th className="px-3 py-3">Pay &amp; Billing</th>
                <th className="px-3 py-3">Carry-forward</th>
                <th className="px-3 py-3">Approval</th>
                <th className="px-3 py-3">Applies To</th>
                <th className="px-3 py-3">Status</th>
                <th className="px-4 py-3 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
              {pageItems.length === 0 && (
                <tr>
                  <td colSpan={8} className="px-4 py-8 text-center text-slate-500 dark:text-slate-400">
                    No leave types match these filters.
                  </td>
                </tr>
              )}
              {pageItems.map((l) => (
                <tr key={l.id} className="hover:bg-slate-50/80 dark:hover:bg-slate-800/70 transition-colors">
                  <td className="px-4 py-3.5">
                    <div className="flex items-center gap-2">
                      <span className="inline-flex items-center px-2 py-0.5 rounded text-xs font-bold font-mono bg-sky-100 dark:bg-sky-950/60 text-sky-800 dark:text-sky-300 border border-sky-200 dark:border-sky-800">{l.code}</span>
                      <span className="font-bold text-slate-900 dark:text-white">{l.name}</span>
                    </div>
                  </td>
                  <td className="px-3 py-3.5 whitespace-nowrap">
                    <p className="font-mono font-semibold text-slate-900 dark:text-white">{l.entitlementDays > 0 ? `${l.entitlementDays} days / yr` : 'On demand'}</p>
                    <p className="text-[11px] text-slate-500 dark:text-slate-400">{l.accrual}</p>
                  </td>
                  <td className="px-3 py-3.5">
                    <div className="flex flex-wrap gap-1">
                      <Pill tone={l.paid ? 'good' : 'muted'}>{l.paid ? 'Paid' : 'Unpaid'}</Pill>
                      <Pill tone={l.billable ? 'info' : 'muted'}>{l.billable ? 'Billable' : 'Non-billable'}</Pill>
                      {l.encashable && <Pill tone="warn">Encashable</Pill>}
                    </div>
                  </td>
                  <td className="px-3 py-3.5 whitespace-nowrap text-slate-600 dark:text-slate-400">{carryText(l)}</td>
                  <td className="px-3 py-3.5">
                    <p className="font-semibold text-slate-800 dark:text-slate-200">{l.approval}</p>
                    <p className="text-[11px] text-slate-500 dark:text-slate-400">
                      {[l.minNoticeDays ? `${l.minNoticeDays}d notice` : '', l.maxConsecutiveDays ? `max ${l.maxConsecutiveDays}d` : '', l.proofAfterDays ? `proof after ${l.proofAfterDays}d` : ''].filter(Boolean).join(' · ') || 'No limits'}
                    </p>
                  </td>
                  <td className="px-3 py-3.5 min-w-[160px]">
                    <p className="font-semibold text-slate-800 dark:text-slate-200">{l.applicableTo}</p>
                    <p className="text-[11px] text-slate-500 dark:text-slate-400">{applicabilityText(l.applicability)}</p>
                  </td>
                  <td className="px-3 py-3.5">
                    <Pill tone={l.status === 'Active' ? 'good' : 'muted'}>{l.status}</Pill>
                  </td>
                  <td className="px-4 py-3.5 text-right">
                    {canEdit ? (
                      <div className="flex items-center justify-end gap-1.5">
                        <button type="button" onClick={() => setEditing(l)} title="Edit leave type" aria-label={`Edit ${l.name}`} className="p-1.5 hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-600 dark:text-slate-400 hover:text-sky-600 rounded transition-colors">
                          <Pencil className="w-3.5 h-3.5" />
                        </button>
                        {l.status === 'Active' ? (
                          <button type="button" onClick={() => setConfirm(l)} title="Deactivate" aria-label={`Deactivate ${l.name}`} className="p-1.5 hover:bg-rose-50 dark:hover:bg-rose-950/40 text-slate-500 hover:text-rose-600 rounded transition-colors">
                            <PowerOff className="w-3.5 h-3.5" />
                          </button>
                        ) : (
                          <button
                            type="button"
                            onClick={() => {
                              leaveService.setStatus(l.id, 'Active');
                              onShowToast(`"${l.name}" activated.`);
                            }}
                            title="Activate"
                            aria-label={`Activate ${l.name}`}
                            className="p-1.5 hover:bg-emerald-50 dark:hover:bg-emerald-950/40 text-slate-500 hover:text-emerald-600 rounded transition-colors"
                          >
                            <Power className="w-3.5 h-3.5" />
                          </button>
                        )}
                      </div>
                    ) : (
                      <span className="text-[11px] text-slate-500 dark:text-slate-400">View only</span>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <div className="px-4 pb-4">
          <PagerBar page={page} totalPages={totalPages} total={rows.length} label="leave types" onPage={setPage} />
        </div>
      </div>

      {editing && <LeaveDialog leave={editing === 'new' ? null : editing} onClose={() => setEditing(null)} onSaved={onShowToast} />}
      {confirm && (
        <ConfirmDialog
          title="Deactivate leave type?"
          danger
          confirmLabel="Deactivate"
          message={
            <>
              <strong>{confirm.name}</strong> will no longer be offered for new leave requests. Balances and past leave are not changed.
            </>
          }
          onConfirm={() => {
            leaveService.setStatus(confirm.id, 'Inactive');
            onShowToast(`"${confirm.name}" deactivated.`);
          }}
          onClose={() => setConfirm(null)}
        />
      )}
    </div>
  );
};
