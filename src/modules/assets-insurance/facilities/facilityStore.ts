import { useSyncExternalStore } from 'react';
import { ACTORS } from '../../../context/RoleContext';
import { safeGetItem, safeSetItem } from '../../../utils/storage';
import { addDaysIso, todayIso } from '../../../utils/today';
import type { AppRole } from '../../hr-ops/hrOps.config';
import { getClientData } from '../../clients/clientStore';
import { canApproveFacility, canManageFacilities, VIEW_ONLY_MESSAGE } from '../access';
import type { Employee } from '../employees';
import {
  APPROVERS,
  FACILITY_TYPES,
  FREQUENCIES,
  LIMIT_UNITS,
  buildSeedFacilities,
  type FacilityAllocation,
  type FacilityPolicy,
  type FacilityState,
  type Frequency,
} from './facilityData';

/** Facilities data layer (frontend only, API-ready). Same pattern as the other stores: read via hook, write via service. */

const STORAGE_KEY = '2coms_facilities_v1';

export type Result<T = undefined> = { ok: true; data?: T } | { ok: false; error: string };
const ok = <T,>(data?: T): Result<T> => ({ ok: true, data });
const fail = (error: string): Result<never> => ({ ok: false, error });

const load = (): FacilityState => {
  const raw = safeGetItem(STORAGE_KEY);
  if (raw) {
    try {
      const p = JSON.parse(raw) as FacilityState;
      if (p && Array.isArray(p.policies) && Array.isArray(p.allocations)) return p;
    } catch {
      // fall back to demo data
    }
  }
  return buildSeedFacilities();
};

let state: FacilityState = load();
const listeners = new Set<() => void>();
const commit = (next: FacilityState) => {
  state = next;
  safeSetItem(STORAGE_KEY, JSON.stringify(next));
  listeners.forEach((l) => l());
};
const subscribe = (l: () => void) => {
  listeners.add(l);
  return () => listeners.delete(l);
};
export const useFacilityData = (): FacilityState => useSyncExternalStore(subscribe, () => state);
export const getFacilityData = (): FacilityState => state;

let seq = 0;
const newId = (p: string) => `${p}-${Date.now().toString(36)}${(seq++).toString(36)}`;
const same = (a: string, b: string) => a.trim().toLowerCase() === b.trim().toLowerCase();
const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;
const TIME_RE = /^([01]\d|2[0-3]):[0-5]\d$/;
const guard = (role: AppRole): Result<never> | null => (canManageFacilities(role) ? null : fail(VIEW_ONLY_MESSAGE));

/* ------------------------------------------------------------------ */
/* Usage period                                                         */
/* ------------------------------------------------------------------ */

/** First day of the period that `date` falls in. Yearly uses the Indian financial year (from 1 April). */
export const periodStart = (frequency: Frequency, date = todayIso()): string => {
  const [y, m, d] = date.split('-').map(Number);
  const p2 = (n: number) => String(n).padStart(2, '0');
  switch (frequency) {
    case 'Daily':
      return date;
    case 'Weekly': {
      const dow = (new Date(`${date}T00:00:00Z`).getUTCDay() + 6) % 7; // Monday = 0
      return addDaysIso(date, -dow);
    }
    case 'Monthly':
      return `${y}-${p2(m)}-01`;
    case 'Quarterly':
      return `${y}-${p2(Math.floor((m - 1) / 3) * 3 + 1)}-01`;
    case 'Yearly':
      return m >= 4 ? `${y}-04-01` : `${y - 1}-04-01`;
    default:
      void d;
      return '0000-01-01';
  }
};

export const usedInPeriod = (a: FacilityAllocation, p: Pick<FacilityPolicy, 'frequency'>, ref = todayIso()): number => {
  const start = periodStart(p.frequency, ref);
  return a.usage.filter((u) => u.date >= start && u.date <= ref).reduce((s, u) => s + u.amount, 0);
};

/* ------------------------------------------------------------------ */
/* Policies                                                             */
/* ------------------------------------------------------------------ */

export type PolicyInput = Omit<FacilityPolicy, 'id' | 'createdOn'>;

const overlaps = (a: Pick<FacilityPolicy, 'effectiveFrom' | 'effectiveTo'>, b: Pick<FacilityPolicy, 'effectiveFrom' | 'effectiveTo'>) =>
  a.effectiveFrom <= (b.effectiveTo || '9999-12-31') && b.effectiveFrom <= (a.effectiveTo || '9999-12-31');

const validatePolicy = (i: PolicyInput, id?: string): string | null => {
  if (!i.name.trim()) return 'Facility name is required.';
  if (i.name.trim().length > 80) return 'Facility name must be 80 characters or fewer.';
  if (!FACILITY_TYPES.includes(i.type)) return 'Select the facility type.';
  const data = getClientData();
  if (!i.clientId || !data.clients.some((c) => c.id === i.clientId)) return 'Select the client.';
  if (i.locationId) {
    const loc = data.locations.find((l) => l.id === i.locationId);
    if (!loc || loc.clientId !== i.clientId) return 'The selected location does not belong to this client.';
  }
  if (i.categories.length === 0) return 'Select at least one eligible employee category.';
  if (i.workModes.length === 0) return 'Select at least one eligible work mode.';
  if (!Number.isFinite(i.limitValue) || i.limitValue <= 0 || i.limitValue > 10_000_000) return 'The limit must be greater than 0.';
  if (i.limitUnit !== 'INR' && !Number.isInteger(i.limitValue)) return 'A quantity limit must be a whole number.';
  if (!LIMIT_UNITS.includes(i.limitUnit)) return 'Select the limit unit.';
  if (!FREQUENCIES.includes(i.frequency)) return 'Select the frequency.';
  if (!DATE_RE.test(i.effectiveFrom)) return 'Enter the effective-from date.';
  if (i.effectiveTo && (!DATE_RE.test(i.effectiveTo) || i.effectiveTo < i.effectiveFrom)) return 'Effective-to cannot be before effective-from.';
  if (i.approvalRequired && !APPROVERS.includes(i.approver)) return 'Select who approves requests.';
  if (i.type === 'Night-shift Transport & Escort' && i.shiftWindow.trim()) {
    const m = i.shiftWindow.trim().match(/^(\d{2}:\d{2}) to (\d{2}:\d{2})$/);
    if (!m || !TIME_RE.test(m[1]) || !TIME_RE.test(m[2])) return 'Enter the night window like "22:00 to 06:00".';
  }
  if (i.notes.length > 300) return 'Notes must be 300 characters or fewer.';
  const siblings = state.policies.filter((p) => p.id !== id && p.clientId === i.clientId && p.type === i.type);
  if (siblings.some((p) => p.locationId === i.locationId && same(p.name, i.name))) return 'This client already has a facility with this name for the same location.';
  if (i.status === 'Active') {
    const clash = siblings.find(
      (p) => p.status === 'Active' && overlaps(p, i) && (p.locationId === '' || i.locationId === '' || p.locationId === i.locationId) && p.categories.some((c) => i.categories.includes(c))
    );
    if (clash) return `"${clash.name}" is an active ${i.type} facility that already covers these employees and dates. Close or deactivate it first.`;
  }
  return null;
};

const clean = (i: PolicyInput): PolicyInput => {
  const night = i.type === 'Night-shift Transport & Escort';
  return { ...i, name: i.name.trim(), notes: i.notes.trim(), escortRequired: night ? i.escortRequired : false, shiftWindow: night ? i.shiftWindow.trim() : '', approver: i.approvalRequired ? i.approver : 'HR' };
};

const nextPolicyId = () => `FAC-${Math.max(100, ...state.policies.map((p) => Number(p.id.replace(/\D/g, '')) || 0)) + 1}`;

const savePolicy = (input: PolicyInput, role: AppRole, id?: string): Result<FacilityPolicy> => {
  const g = guard(role);
  if (g) return g;
  const error = validatePolicy(input, id);
  if (error) return fail(error);
  const base = clean(input);
  if (id) {
    const cur = state.policies.find((p) => p.id === id);
    if (!cur) return fail('Facility not found.');
    const next = { ...cur, ...base };
    commit({ ...state, policies: state.policies.map((p) => (p.id === id ? next : p)) });
    return ok(next);
  }
  const item: FacilityPolicy = { ...base, id: nextPolicyId(), createdOn: todayIso() };
  commit({ ...state, policies: [item, ...state.policies] });
  return ok(item);
};

const setPolicyStatus = (id: string, status: 'Active' | 'Inactive', role: AppRole): Result => {
  const g = guard(role);
  if (g) return g;
  const cur = state.policies.find((p) => p.id === id);
  if (!cur) return fail('Facility not found.');
  if (status === 'Active') {
    const error = validatePolicy({ ...cur, status }, id);
    if (error) return fail(error);
  }
  commit({ ...state, policies: state.policies.map((p) => (p.id === id ? { ...p, status } : p)) });
  return ok();
};

/* ------------------------------------------------------------------ */
/* Allocations                                                          */
/* ------------------------------------------------------------------ */

export const ineligibleFor = (policy: FacilityPolicy, emp: Pick<Employee, 'clientId' | 'category'>, locationId: string): string[] => {
  const out: string[] = [];
  if (emp.clientId !== policy.clientId) out.push('Employee belongs to a different client');
  if (!policy.categories.includes(emp.category)) out.push(`${emp.category} employees are not eligible`);
  const loc = locationId ? getClientData().locations.find((l) => l.id === locationId) : undefined;
  const mode = loc?.workMode ?? 'On-site';
  if (!policy.workModes.includes(mode)) out.push(`${mode} work mode is not eligible`);
  return out;
};

export interface AllocateInput {
  policyId: string;
  locationId: string;
  allocatedOn: string;
  validTill: string;
  remarks: string;
}

const allocate = (input: AllocateInput, emp: Employee, role: AppRole): Result<FacilityAllocation> => {
  const g = guard(role);
  if (g) return g;
  const policy = state.policies.find((p) => p.id === input.policyId);
  if (!policy) return fail('Select a facility.');
  if (policy.status !== 'Active') return fail('This facility is inactive and cannot be allocated.');
  if (!emp.empCode) return fail('Select the employee.');
  const locationId = policy.locationId || input.locationId;
  if (!policy.locationId && locationId) {
    const loc = getClientData().locations.find((l) => l.id === locationId);
    if (!loc || loc.clientId !== policy.clientId) return fail('The selected location does not belong to this client.');
  }
  const reasons = ineligibleFor(policy, emp, locationId);
  if (reasons.length) return fail(`${emp.name} is not eligible: ${reasons.join('; ')}.`);
  if (!DATE_RE.test(input.allocatedOn)) return fail('Enter the allocation date.');
  if (input.allocatedOn < policy.effectiveFrom) return fail('The allocation date is before the facility becomes effective.');
  if (policy.effectiveTo && input.allocatedOn > policy.effectiveTo) return fail('The facility is no longer effective on this date.');
  if (input.allocatedOn > addDaysIso(todayIso(), 30)) return fail('The allocation date cannot be more than 30 days ahead.');
  if (input.validTill && (!DATE_RE.test(input.validTill) || input.validTill < input.allocatedOn)) return fail('Valid-till cannot be before the allocation date.');
  if (input.remarks.length > 300) return fail('Remarks must be 300 characters or fewer.');
  const dup = state.allocations.find((a) => a.empCode === emp.empCode && (a.status === 'Active' || a.status === 'Requested') && state.policies.find((p) => p.id === a.policyId)?.type === policy.type);
  if (dup) return fail(`${emp.name} already has an ${dup.status.toLowerCase()} ${policy.type} allocation (${state.policies.find((p) => p.id === dup.policyId)?.name}).`);
  const item: FacilityAllocation = {
    id: newId('ALC'),
    policyId: policy.id,
    empCode: emp.empCode,
    employeeName: emp.name,
    category: emp.category,
    clientId: policy.clientId,
    locationId,
    allocatedOn: input.allocatedOn,
    validTill: input.validTill,
    status: policy.approvalRequired ? 'Requested' : 'Active',
    decidedBy: '',
    decidedOn: '',
    decisionNote: '',
    endedOn: '',
    remarks: input.remarks.trim(),
    usage: [],
  };
  commit({ ...state, allocations: [item, ...state.allocations] });
  return ok(item);
};

const decide = (id: string, approve: boolean, note: string, role: AppRole): Result => {
  const a = state.allocations.find((x) => x.id === id);
  if (!a) return fail('Allocation not found.');
  const policy = state.policies.find((p) => p.id === a.policyId);
  if (!policy) return fail('Facility not found.');
  if (a.status !== 'Requested') return fail('Only a pending request can be approved or rejected.');
  if (!canApproveFacility(role, policy.approver)) return fail(`Requests for this facility are approved by ${policy.approver === 'Admin' ? 'an Admin' : 'HR or an Admin'}.`);
  if (!approve && note.trim().length < 5) return fail('Enter a reason for the rejection (at least 5 characters).');
  commit({
    ...state,
    allocations: state.allocations.map((x) => (x.id === id ? { ...x, status: approve ? 'Active' : 'Rejected', decidedBy: ACTORS[role].name, decidedOn: todayIso(), decisionNote: note.trim() } : x)),
  });
  return ok();
};
const approveAllocation = (id: string, role: AppRole) => decide(id, true, '', role);
const rejectAllocation = (id: string, note: string, role: AppRole) => decide(id, false, note, role);

const endAllocation = (id: string, role: AppRole): Result => {
  const g = guard(role);
  if (g) return g;
  const a = state.allocations.find((x) => x.id === id);
  if (!a) return fail('Allocation not found.');
  if (a.status !== 'Active') return fail('Only an active allocation can be ended.');
  commit({ ...state, allocations: state.allocations.map((x) => (x.id === id ? { ...x, status: 'Ended', endedOn: todayIso() } : x)) });
  return ok();
};

export interface UsageInput {
  date: string;
  amount: number;
  note: string;
}

const recordUsage = (id: string, input: UsageInput, role: AppRole): Result => {
  const g = guard(role);
  if (g) return g;
  const a = state.allocations.find((x) => x.id === id);
  if (!a) return fail('Allocation not found.');
  const policy = state.policies.find((p) => p.id === a.policyId);
  if (!policy) return fail('Facility not found.');
  if (a.status !== 'Active') return fail('Usage can be recorded only against an active allocation.');
  if (!DATE_RE.test(input.date)) return fail('Enter the usage date.');
  if (input.date < a.allocatedOn) return fail('Usage date is before the allocation date.');
  if (input.date > todayIso()) return fail('Usage date cannot be in the future.');
  if (!Number.isFinite(input.amount) || input.amount <= 0) return fail('Enter a quantity or amount greater than 0.');
  if (policy.limitUnit !== 'INR' && !Number.isInteger(input.amount)) return fail('A quantity must be a whole number.');
  if (input.note.length > 120) return fail('Note must be 120 characters or fewer.');
  // The limit applies per period: count what is already used in the period of the usage date.
  const start = periodStart(policy.frequency, input.date);
  const usedThen = a.usage.filter((u) => u.date >= start && periodStart(policy.frequency, u.date) === start).reduce((s, u) => s + u.amount, 0);
  if (usedThen + input.amount > policy.limitValue) {
    const left = Math.max(0, policy.limitValue - usedThen);
    return fail(`This exceeds the ${policy.frequency.toLowerCase()} limit of ${policy.limitValue.toLocaleString('en-IN')} ${policy.limitUnit === 'INR' ? 'rupees' : policy.limitUnit.toLowerCase()}. ${left.toLocaleString('en-IN')} left in this period.`);
  }
  commit({ ...state, allocations: state.allocations.map((x) => (x.id === id ? { ...x, usage: [{ id: newId('USE'), date: input.date, amount: input.amount, note: input.note.trim() }, ...x.usage] } : x)) });
  return ok();
};

export const facilityService = { savePolicy, setPolicyStatus, allocate, approveAllocation, rejectAllocation, endAllocation, recordUsage };
