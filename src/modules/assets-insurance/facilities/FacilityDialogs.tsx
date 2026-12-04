import React, { useState } from 'react';
import { ClipboardCheck, Gift, UserPlus, Activity } from 'lucide-react';
import { SelectMenu } from '../../../components/ui/SelectMenu';
import { useRole } from '../../../context/RoleContext';
import { WORK_MODES, type WorkMode } from '../../../data/mockClientData';
import { EMPLOYEE_CATEGORIES, type EmployeeCategory } from '../../../data/mockInsuranceData';
import type { Candidate } from '../../../types/onboarding';
import { cn } from '../../../utils/cn';
import { todayIso } from '../../../utils/today';
import { useClientData } from '../../clients/clientStore';
import { Field, FormError, Modal, Switch, formatDate } from '../../clients/ClientUi';
import { useEmployees } from '../employees';
import {
  APPROVERS,
  FACILITY_TYPES,
  FREQUENCIES,
  LIMIT_UNITS,
  TYPE_DEFAULTS,
  type Approver,
  type FacilityAllocation,
  type FacilityPolicy,
  type FacilityType,
  type Frequency,
  type LimitUnit,
} from './facilityData';
import { facilityService, ineligibleFor, periodStart, useFacilityData, usedInPeriod } from './facilityStore';

export const limitText = (p: Pick<FacilityPolicy, 'limitValue' | 'limitUnit' | 'frequency'>) =>
  `${p.limitUnit === 'INR' ? `₹${p.limitValue.toLocaleString('en-IN')}` : `${p.limitValue.toLocaleString('en-IN')} ${p.limitUnit.toLowerCase()}`} ${p.frequency === 'One-time' ? 'one-time' : p.frequency.toLowerCase()}`;

const Toggle: React.FC<{ on: boolean; label: string; onClick: () => void }> = ({ on, label, onClick }) => (
  <button type="button" aria-pressed={on} onClick={onClick} className={cn('cc-btn cc-btn-secondary !h-8 !px-3 !text-[11px]', on && '!border-[var(--cc-accent)] !text-[var(--cc-accent)] font-bold')}>
    {label}
  </button>
);

/* ------------------------------------------------------------------ */
/* Add / edit facility                                                  */
/* ------------------------------------------------------------------ */

export const FacilityDialog: React.FC<{ policy: FacilityPolicy | null; presetClient?: string; onClose: () => void; onSaved: (m: string) => void }> = ({ policy, presetClient, onClose, onSaved }) => {
  const { role } = useRole();
  const { clients, locations } = useClientData();
  const [f, setF] = useState({
    name: policy?.name ?? '',
    type: (policy?.type ?? 'Cab / Transport') as FacilityType,
    clientId: policy?.clientId ?? presetClient ?? '',
    locationId: policy?.locationId ?? '',
    categories: (policy?.categories ?? ['Permanent', 'Contract']) as EmployeeCategory[],
    workModes: (policy?.workModes ?? ['On-site', 'Hybrid']) as WorkMode[],
    limitValue: policy ? String(policy.limitValue) : '',
    limitUnit: (policy?.limitUnit ?? 'INR') as LimitUnit,
    frequency: (policy?.frequency ?? 'Monthly') as Frequency,
    effectiveFrom: policy?.effectiveFrom ?? todayIso(),
    effectiveTo: policy?.effectiveTo ?? '',
    approvalRequired: policy?.approvalRequired ?? false,
    approver: (policy?.approver ?? 'HR') as Approver,
    escortRequired: policy?.escortRequired ?? false,
    shiftWindow: policy?.shiftWindow ?? '',
    notes: policy?.notes ?? '',
  });
  const [error, setError] = useState<string | null>(null);
  const set = <K extends keyof typeof f>(k: K, v: (typeof f)[K]) => setF((x) => ({ ...x, [k]: v }));
  const toggleIn = <T,>(list: T[], v: T) => (list.includes(v) ? list.filter((x) => x !== v) : [...list, v]);
  const night = f.type === 'Night-shift Transport & Escort';
  const clientLocations = locations.filter((l) => l.clientId === f.clientId && l.status !== 'Dead');

  const pickType = (t: FacilityType) => {
    const d = TYPE_DEFAULTS[t];
    setF((x) => ({ ...x, type: t, ...(policy ? {} : { limitUnit: d.unit, frequency: d.frequency }) }));
  };

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    const res = facilityService.savePolicy(
      {
        name: f.name,
        type: f.type,
        clientId: f.clientId,
        locationId: f.locationId,
        categories: f.categories,
        workModes: f.workModes,
        limitValue: Number(f.limitValue),
        limitUnit: f.limitUnit,
        frequency: f.frequency,
        effectiveFrom: f.effectiveFrom,
        effectiveTo: f.effectiveTo,
        approvalRequired: f.approvalRequired,
        approver: f.approver,
        escortRequired: f.escortRequired,
        shiftWindow: f.shiftWindow,
        notes: f.notes,
        status: policy?.status ?? 'Active',
      },
      role,
      policy?.id
    );
    if (!res.ok) return setError(res.error);
    onSaved(policy ? `${f.name.trim()} updated.` : `${f.name.trim()} added.`);
    onClose();
  };

  return (
    <Modal
      title={policy ? 'Edit Facility' : 'Add Facility'}
      subtitle="Who gets it, how much, how often and who approves"
      icon={<Gift className="w-4 h-4" />}
      size="xl"
      onClose={onClose}
      footer={
        <>
          <button type="button" className="cc-btn cc-btn-secondary" onClick={onClose}>
            Cancel
          </button>
          <button type="submit" form="facility-form" className="cc-btn cc-btn-primary">
            {policy ? 'Save changes' : 'Add facility'}
          </button>
        </>
      }
    >
      <form id="facility-form" onSubmit={submit} className="space-y-3" noValidate>
        <FormError message={error} />
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <Field label="Facility type" required>
            <SelectMenu className="cc-input" value={f.type} onChange={(e) => pickType(e.target.value as FacilityType)}>
              {FACILITY_TYPES.map((t) => (
                <option key={t}>{t}</option>
              ))}
            </SelectMenu>
          </Field>
          <Field label="Facility name" required>
            <input className="cc-input" value={f.name} maxLength={80} onChange={(e) => set('name', e.target.value)} placeholder="e.g. TCS Powai shuttle cab" />
          </Field>
          <Field label="Client" required>
            <SelectMenu
              className="cc-input"
              value={f.clientId}
              onChange={(e) => {
                set('clientId', e.target.value);
                set('locationId', '');
              }}
            >
              <option value="">Select client</option>
              {clients.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </SelectMenu>
          </Field>
          <Field label="Location" hint="“All locations” applies to the whole client.">
            <SelectMenu className="cc-input" value={f.locationId} disabled={!f.clientId} onChange={(e) => set('locationId', e.target.value)}>
              <option value="">All locations</option>
              {clientLocations.map((l) => (
                <option key={l.id} value={l.id}>
                  {l.name} ({l.city})
                </option>
              ))}
            </SelectMenu>
          </Field>
        </div>

        <section className="cc-card p-3 space-y-3">
          <h4 className="cc-title text-xs font-bold">Eligibility</h4>
          <Field label="Employee categories" required>
            <div className="flex flex-wrap gap-1.5">
              {EMPLOYEE_CATEGORIES.map((c) => (
                <Toggle key={c} on={f.categories.includes(c)} label={c} onClick={() => set('categories', toggleIn(f.categories, c))} />
              ))}
            </div>
          </Field>
          <Field label="Work modes" required hint="Taken from the work mode set on the employee's client location">
            <div className="flex flex-wrap gap-1.5">
              {WORK_MODES.map((m) => (
                <Toggle key={m} on={f.workModes.includes(m)} label={m} onClick={() => set('workModes', toggleIn(f.workModes, m))} />
              ))}
            </div>
          </Field>
        </section>

        <section className="cc-card p-3 space-y-3">
          <h4 className="cc-title text-xs font-bold">Limit, frequency and dates</h4>
          <p className="cc-muted text-[11px]">{TYPE_DEFAULTS[f.type].hint}</p>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <Field label="Limit" required>
              <input className="cc-input" inputMode="decimal" value={f.limitValue} onChange={(e) => set('limitValue', e.target.value.replace(/[^\d.]/g, ''))} />
            </Field>
            <Field label="Unit">
              <SelectMenu className="cc-input" value={f.limitUnit} onChange={(e) => set('limitUnit', e.target.value as LimitUnit)}>
                {LIMIT_UNITS.map((u) => (
                  <option key={u} value={u}>
                    {u === 'INR' ? '₹ (rupees)' : u}
                  </option>
                ))}
              </SelectMenu>
            </Field>
            <Field label="Frequency" hint={f.frequency === 'Yearly' ? 'Per financial year (from 1 April)' : undefined}>
              <SelectMenu className="cc-input" value={f.frequency} onChange={(e) => set('frequency', e.target.value as Frequency)}>
                {FREQUENCIES.map((x) => (
                  <option key={x}>{x}</option>
                ))}
              </SelectMenu>
            </Field>
            <Field label="Effective from" required>
              <input className="cc-input" type="date" value={f.effectiveFrom} onChange={(e) => set('effectiveFrom', e.target.value)} />
            </Field>
            <Field label="Effective to" hint="Leave blank if open ended">
              <input className="cc-input" type="date" min={f.effectiveFrom} value={f.effectiveTo} onChange={(e) => set('effectiveTo', e.target.value)} />
            </Field>
          </div>
        </section>

        <section className="cc-card p-3 space-y-3">
          <h4 className="cc-title text-xs font-bold">Approval and arrangements</h4>
          <div className="flex items-center justify-between gap-3">
            <div>
              <p className="cc-title text-xs font-semibold">Approval required for each request</p>
              <p className="cc-muted text-[11px]">New allocations wait for approval before they become active.</p>
            </div>
            <Switch checked={f.approvalRequired} onChange={(v) => set('approvalRequired', v)} label="Approval required" />
          </div>
          {f.approvalRequired && (
            <Field label="Approved by" hint="Admin can always approve. HR can approve only when HR is the approver.">
              <SelectMenu className="cc-input" value={f.approver} onChange={(e) => set('approver', e.target.value as Approver)}>
                {APPROVERS.map((a) => (
                  <option key={a}>{a}</option>
                ))}
              </SelectMenu>
            </Field>
          )}
          {night && (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="flex items-center justify-between gap-3">
                <p className="cc-title text-xs font-semibold">Escort mandatory</p>
                <Switch checked={f.escortRequired} onChange={(v) => set('escortRequired', v)} label="Escort mandatory" />
              </div>
              <Field label="Night shift window" hint='Like "22:00 to 06:00"'>
                <input className="cc-input" value={f.shiftWindow} maxLength={14} onChange={(e) => set('shiftWindow', e.target.value)} placeholder="22:00 to 06:00" />
              </Field>
            </div>
          )}
          <Field label="Notes" hint={`${f.notes.length}/300`}>
            <textarea className="cc-input !h-16 !py-2 resize-none" value={f.notes} onChange={(e) => set('notes', e.target.value.slice(0, 300))} />
          </Field>
        </section>
      </form>
    </Modal>
  );
};

/* ------------------------------------------------------------------ */
/* Allocate to an employee                                              */
/* ------------------------------------------------------------------ */

export const AllocateDialog: React.FC<{ presetPolicyId?: string; candidates: Candidate[]; onClose: () => void; onDone: (m: string) => void }> = ({ presetPolicyId, candidates, onClose, onDone }) => {
  const { role } = useRole();
  const { policies } = useFacilityData();
  const { locations } = useClientData();
  const employees = useEmployees(candidates);
  const active = policies.filter((p) => p.status === 'Active');
  const [policyId, setPolicyId] = useState(presetPolicyId ?? '');
  const [empCode, setEmpCode] = useState('');
  const [locationId, setLocationId] = useState('');
  const [allocatedOn, setAllocatedOn] = useState(todayIso());
  const [validTill, setValidTill] = useState('');
  const [remarks, setRemarks] = useState('');
  const [error, setError] = useState<string | null>(null);

  const policy = policies.find((p) => p.id === policyId);
  const emp = employees.find((e) => e.empCode === empCode);
  const pool = employees.filter((e) => !policy || e.clientId === policy.clientId);
  const effLocation = policy?.locationId || locationId;
  const reasons = policy && emp ? ineligibleFor(policy, emp, effLocation) : [];
  const clientLocations = locations.filter((l) => l.clientId === policy?.clientId && l.status !== 'Dead');

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!emp) return setError('Select the employee.');
    const res = facilityService.allocate({ policyId, locationId, allocatedOn, validTill, remarks }, emp, role);
    if (!res.ok) return setError(res.error);
    onDone(res.data?.status === 'Requested' ? `Request raised for ${emp.name}. It needs ${policy?.approver === 'Admin' ? 'Admin' : 'HR or Admin'} approval.` : `${policy?.name} allocated to ${emp.name}.`);
    onClose();
  };

  return (
    <Modal
      title="Allocate Facility"
      subtitle="Give an employee a facility they are eligible for"
      icon={<UserPlus className="w-4 h-4" />}
      size="lg"
      onClose={onClose}
      footer={
        <>
          <button type="button" className="cc-btn cc-btn-secondary" onClick={onClose}>
            Cancel
          </button>
          <button type="submit" form="allocate-form" className="cc-btn cc-btn-primary">
            {policy?.approvalRequired ? 'Raise request' : 'Allocate'}
          </button>
        </>
      }
    >
      <form id="allocate-form" onSubmit={submit} className="space-y-3" noValidate>
        <FormError message={error} />
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <Field label="Facility" required className="sm:col-span-2" hint={policy ? `${limitText(policy)} · ${policy.approvalRequired ? `needs ${policy.approver} approval` : 'no approval needed'}` : undefined}>
            <SelectMenu
              className="cc-input"
              value={policyId}
              onChange={(e) => {
                setPolicyId(e.target.value);
                setEmpCode('');
                setLocationId('');
              }}
            >
              <option value="">Select facility</option>
              {active.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name} ({p.type})
                </option>
              ))}
            </SelectMenu>
          </Field>
          <Field label="Employee" required className="sm:col-span-2" hint={policy ? "Employees of the facility's client" : 'Select a facility first'}>
            <SelectMenu className="cc-input" value={empCode} disabled={!policy} onChange={(e) => setEmpCode(e.target.value)}>
              <option value="">Select employee</option>
              {pool.map((e) => (
                <option key={e.empCode} value={e.empCode}>
                  {e.name} · {e.empCode} · {e.category}
                </option>
              ))}
            </SelectMenu>
          </Field>
          {policy && !policy.locationId && (
            <Field label="Location" hint="Decides the work mode checked for eligibility">
              <SelectMenu className="cc-input" value={locationId} onChange={(e) => setLocationId(e.target.value)}>
                <option value="">Not specified (on-site)</option>
                {clientLocations.map((l) => (
                  <option key={l.id} value={l.id}>
                    {l.name} · {l.workMode ?? 'On-site'}
                  </option>
                ))}
              </SelectMenu>
            </Field>
          )}
          <Field label="Allocation date" required>
            <input className="cc-input" type="date" value={allocatedOn} onChange={(e) => setAllocatedOn(e.target.value)} />
          </Field>
          <Field label="Valid till" hint="Optional">
            <input className="cc-input" type="date" min={allocatedOn} value={validTill} onChange={(e) => setValidTill(e.target.value)} />
          </Field>
          <Field label="Remarks" className="sm:col-span-2" hint={`${remarks.length}/300`}>
            <textarea className="cc-input !h-16 !py-2 resize-none" value={remarks} onChange={(e) => setRemarks(e.target.value.slice(0, 300))} />
          </Field>
        </div>
        {policy && emp && (
          <p role="status" className={cn('rounded-lg px-3 py-2 text-xs font-medium tone-chip', reasons.length ? 'tone-bad' : 'tone-good')}>
            {reasons.length ? `Not eligible: ${reasons.join('; ')}.` : `${emp.name} is eligible for this facility.`}
          </p>
        )}
      </form>
    </Modal>
  );
};

/* ------------------------------------------------------------------ */
/* Usage                                                                */
/* ------------------------------------------------------------------ */

export const UsageDialog: React.FC<{ allocation: FacilityAllocation; policy: FacilityPolicy; onClose: () => void; onDone: (m: string) => void }> = ({ allocation, policy, onClose, onDone }) => {
  const { role } = useRole();
  const [date, setDate] = useState(todayIso());
  const [amount, setAmount] = useState('');
  const [note, setNote] = useState('');
  const [error, setError] = useState<string | null>(null);
  const used = usedInPeriod(allocation, policy);
  const unit = policy.limitUnit === 'INR' ? '₹' : policy.limitUnit.toLowerCase();

  return (
    <Modal
      title="Record usage"
      subtitle={`${allocation.employeeName} · ${policy.name}`}
      icon={<Activity className="w-4 h-4" />}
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
              const res = facilityService.recordUsage(allocation.id, { date, amount: Number(amount), note }, role);
              if (!res.ok) return setError(res.error);
              onDone(`Usage recorded for ${allocation.employeeName}.`);
              onClose();
            }}
          >
            Record
          </button>
        </>
      }
    >
      <FormError message={error} />
      <p className="cc-muted text-[11px]">
        Limit {limitText(policy)}. Used this period (since {formatDate(periodStart(policy.frequency))}): {used.toLocaleString('en-IN')}.
      </p>
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        <Field label="Date" required>
          <input className="cc-input" type="date" max={todayIso()} min={allocation.allocatedOn} value={date} onChange={(e) => setDate(e.target.value)} />
        </Field>
        <Field label={policy.limitUnit === 'INR' ? 'Amount (₹)' : `Quantity (${unit})`} required>
          <input className="cc-input" inputMode="decimal" value={amount} onChange={(e) => setAmount(e.target.value.replace(/[^\d.]/g, ''))} />
        </Field>
        <Field label="Note" className="sm:col-span-2" hint={`${note.length}/120`}>
          <input className="cc-input" value={note} onChange={(e) => setNote(e.target.value.slice(0, 120))} />
        </Field>
      </div>
    </Modal>
  );
};

export const RejectDialog: React.FC<{ allocation: FacilityAllocation; onClose: () => void; onDone: (m: string) => void }> = ({ allocation, onClose, onDone }) => {
  const { role } = useRole();
  const [note, setNote] = useState('');
  const [error, setError] = useState<string | null>(null);
  return (
    <Modal
      title="Reject request"
      subtitle={allocation.employeeName}
      icon={<ClipboardCheck className="w-4 h-4" />}
      onClose={onClose}
      footer={
        <>
          <button type="button" className="cc-btn cc-btn-secondary" onClick={onClose}>
            Cancel
          </button>
          <button
            type="button"
            className="cc-btn cc-btn-danger"
            onClick={() => {
              const res = facilityService.rejectAllocation(allocation.id, note, role);
              if (!res.ok) return setError(res.error);
              onDone('Request rejected.');
              onClose();
            }}
          >
            Reject
          </button>
        </>
      }
    >
      <FormError message={error} />
      <Field label="Reason" required hint="The requester sees this note.">
        <textarea className="cc-input !h-20 !py-2 resize-none" value={note} onChange={(e) => setNote(e.target.value.slice(0, 200))} autoFocus />
      </Field>
    </Modal>
  );
};
