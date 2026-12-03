import { useSyncExternalStore } from 'react';
import { INITIAL_LEAVE_TYPES, LEAVE_ACCRUALS, LEAVE_APPROVALS, LEAVE_CATEGORIES, type LeaveType } from '../../data/mockAttendanceData';
import { validateApplicability } from './ApplicabilityPicker';
import { safeGetItem, safeSetItem } from '../../utils/storage';

/** Leave rules data layer (frontend only, API-ready). Kept in memory and mirrored to localStorage. */

const STORAGE_KEY = '2coms_leave_rules_v1';

const load = (): LeaveType[] => {
  const raw = safeGetItem(STORAGE_KEY);
  if (raw) {
    try {
      const p = JSON.parse(raw) as LeaveType[];
      if (Array.isArray(p)) return p;
    } catch {
      // fall back to the demo data
    }
  }
  return INITIAL_LEAVE_TYPES;
};

let state: LeaveType[] = load();
const listeners = new Set<() => void>();
const commit = (next: LeaveType[]) => {
  state = next;
  safeSetItem(STORAGE_KEY, JSON.stringify(next));
  listeners.forEach((l) => l());
};
const subscribe = (l: () => void) => {
  listeners.add(l);
  return () => listeners.delete(l);
};
export const useLeaveTypes = (): LeaveType[] => useSyncExternalStore(subscribe, () => state);

export type LeaveInput = Omit<LeaveType, 'id'>;
export type LeaveResult = { ok: true } | { ok: false; error: string };

const same = (a: string, b: string) => a.trim().toLowerCase() === b.trim().toLowerCase();
const inRange = (n: number, lo: number, hi: number) => Number.isFinite(n) && n >= lo && n <= hi;

export const validateLeave = (i: LeaveInput, id?: string): string | null => {
  if (!/^[A-Z]{2,5}$/.test(i.code.trim().toUpperCase())) return 'Leave code must be 2 to 5 letters (e.g. CL).';
  if (state.some((l) => l.id !== id && same(l.code, i.code))) return `Leave code "${i.code.trim().toUpperCase()}" is already used.`;
  if (i.name.trim().length < 3) return 'Leave name is required (at least 3 characters).';
  if (state.some((l) => l.id !== id && same(l.name, i.name))) return 'A leave type with this name already exists.';
  if (!inRange(i.entitlementDays, 0, 365) || !Number.isInteger(i.entitlementDays * 2)) return 'Entitlement must be between 0 and 365 days, in steps of 0.5.';
  if (!LEAVE_ACCRUALS.includes(i.accrual)) return 'Select how the leave is accrued.';
  if (i.paid && i.entitlementDays === 0 && i.accrual !== 'Per cycle') return 'Enter the yearly entitlement for this paid leave, or set accrual to Per cycle for leave earned on demand.';
  if (!i.paid && i.billable) return 'Unpaid leave cannot be billable, because there is no cost to bill the client.';
  if (i.carryForward && !inRange(i.carryForwardMaxDays, 1, 365)) return 'Enter the maximum days that can be carried forward (1 to 365).';
  if (i.carryForward && !inRange(i.carryForwardExpiryMonths, 0, 24)) return 'Carry-forward expiry must be 0 (never) to 24 months.';
  if (i.encashable && !i.paid) return 'Only paid leave can be encashed.';
  if (!LEAVE_APPROVALS.includes(i.approval)) return 'Select who approves this leave.';
  if (!inRange(i.minNoticeDays, 0, 60)) return 'Minimum notice must be 0 to 60 days.';
  if (!inRange(i.maxConsecutiveDays, 0, 365)) return 'Maximum consecutive days must be 0 (no limit) to 365.';
  if (!inRange(i.proofAfterDays, 0, 30)) return 'Document requirement must be 0 (never) to 30 days.';
  if (!LEAVE_CATEGORIES.includes(i.applicableTo)) return 'Select the employee category.';
  return validateApplicability(i.applicability);
};

let seq = 0;
const clean = (i: LeaveInput): LeaveInput => ({
  ...i,
  code: i.code.trim().toUpperCase(),
  name: i.name.trim(),
  carryForwardMaxDays: i.carryForward ? i.carryForwardMaxDays : 0,
  carryForwardExpiryMonths: i.carryForward ? i.carryForwardExpiryMonths : 0,
  billable: i.paid ? i.billable : false,
  encashable: i.paid ? i.encashable : false,
});

export const leaveService = {
  add(input: LeaveInput): LeaveResult {
    const error = validateLeave(input);
    if (error) return { ok: false, error };
    commit([{ ...clean(input), id: `lv-${Date.now().toString(36)}${seq++}` }, ...state]);
    return { ok: true };
  },
  update(id: string, input: LeaveInput): LeaveResult {
    const error = validateLeave(input, id);
    if (error) return { ok: false, error };
    commit(state.map((l) => (l.id === id ? { ...clean(input), id } : l)));
    return { ok: true };
  },
  setStatus(id: string, status: 'Active' | 'Inactive'): LeaveResult {
    commit(state.map((l) => (l.id === id ? { ...l, status } : l)));
    return { ok: true };
  },
};
