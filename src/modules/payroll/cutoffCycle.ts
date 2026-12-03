import { useSyncExternalStore } from 'react';
import { safeGetItem, safeSetItem } from '../../utils/storage';
import { addDaysIso, todayIso } from '../../utils/today';
import { getClientData } from '../clients/clientStore';

/**
 * Payroll Cut-off & Payout Cycle (UI-06), configured per client. Frontend only; API-ready like the other stores.
 *
 * Model: each month the attendance cycle closes on the cut-off day (so a cut-off of 25 means the processing period
 * is the 26th of the previous month to the 25th). Deadlines are counted in days after the cut-off. The payout is a
 * fixed day of the month, in the month the cycle closes or the one after.
 */

export type AutoLockRule = 'Manual only' | 'After approval' | 'At approval deadline' | 'At end of grace period';
export const AUTO_LOCK_RULES: { value: AutoLockRule; hint: string }[] = [
  { value: 'Manual only', hint: 'Attendance is locked only when an Admin runs the Lock attendance step' },
  { value: 'After approval', hint: 'Locks as soon as the timesheets are approved' },
  { value: 'At end of grace period', hint: 'Locks when the late-submission grace period ends' },
  { value: 'At approval deadline', hint: 'Locks on the approval deadline, whatever is still pending' },
];

export interface CutoffConfig {
  id: string;
  clientId: string;
  /** Day of month the attendance cycle closes (1 to 31; short months use their last day). */
  cutoffDay: number;
  /** Timesheets are due this many days after the cut-off. */
  submissionDays: number;
  /** Late submissions are still accepted for this many days after the submission deadline. */
  graceDays: number;
  /** Approvers must finish this many days after the cut-off. */
  approvalDays: number;
  /** Working days Payroll needs between approval and payout. */
  processingDays: number;
  /** Day of month salaries are paid (1 to 28). */
  payoutDay: number;
  /** Payout falls in the month after the cycle closes. */
  payoutNextMonth: boolean;
  autoLock: AutoLockRule;
  /** An Admin may reopen a cycle that has been locked. */
  allowReopen: boolean;
  status: 'Active' | 'Inactive';
  updatedOn: string;
}

export type CutoffInput = Omit<CutoffConfig, 'id' | 'updatedOn'>;

/** Used for a client that has no configuration of its own. */
export const DEFAULT_CUTOFF: Omit<CutoffInput, 'clientId'> = {
  cutoffDay: 25,
  submissionDays: 2,
  graceDays: 1,
  approvalDays: 4,
  processingDays: 2,
  payoutDay: 7,
  payoutNextMonth: true,
  autoLock: 'After approval',
  allowReopen: true,
  status: 'Active',
};

/* ------------------------------------------------------------------ */
/* Date maths                                                           */
/* ------------------------------------------------------------------ */

const pad = (n: number) => String(n).padStart(2, '0');
const lastDayOf = (year: number, month0: number) => new Date(Date.UTC(year, month0 + 1, 0)).getUTCDate();
const dateOf = (year: number, month0: number, day: number) => {
  const d = new Date(Date.UTC(year, month0, 1));
  const y = d.getUTCFullYear();
  const m = d.getUTCMonth();
  return `${y}-${pad(m + 1)}-${pad(Math.min(day, lastDayOf(y, m)))}`;
};

export interface CycleDates {
  periodStart: string;
  cutoff: string;
  submission: string;
  graceEnd: string;
  approval: string;
  lock: string | null;
  payout: string;
}

/** Dates of the cycle that closes in the month of `ref` (year and 0-based month). */
export const cycleDatesFor = (c: Pick<CutoffConfig, 'cutoffDay' | 'submissionDays' | 'graceDays' | 'approvalDays' | 'payoutDay' | 'payoutNextMonth' | 'autoLock'>, year: number, month0: number): CycleDates => {
  const cutoff = dateOf(year, month0, c.cutoffDay);
  const prevCut = dateOf(year, month0 - 1, c.cutoffDay);
  const submission = addDaysIso(cutoff, c.submissionDays);
  const graceEnd = addDaysIso(submission, c.graceDays);
  const approval = addDaysIso(cutoff, c.approvalDays);
  const lock =
    c.autoLock === 'Manual only' ? null : c.autoLock === 'After approval' ? approval : c.autoLock === 'At approval deadline' ? approval : graceEnd;
  return { periodStart: addDaysIso(prevCut, 1), cutoff, submission, graceEnd, approval, lock, payout: dateOf(year, month0 + (c.payoutNextMonth ? 1 : 0), c.payoutDay) };
};

/** The cycle currently in progress: the first one whose cut-off has not passed, or today's (still being processed). */
export const currentCycle = (c: Parameters<typeof cycleDatesFor>[0], today = todayIso()): CycleDates => {
  const y = Number(today.slice(0, 4));
  const m0 = Number(today.slice(5, 7)) - 1;
  const prev = cycleDatesFor(c, y, m0 - 1);
  // Last month's cycle is still open until its payout has happened.
  if (today <= prev.payout) return prev;
  return cycleDatesFor(c, y, m0);
};

/** Count of Monday to Saturday days between two dates (exclusive start, inclusive end). */
const workingDaysBetween = (from: string, to: string) => {
  let n = 0;
  for (let d = addDaysIso(from, 1); d <= to; d = addDaysIso(d, 1)) if (new Date(`${d}T00:00:00Z`).getUTCDay() !== 0) n += 1;
  return n;
};

export const validateCutoff = (i: CutoffInput, otherClientIds: string[]): string | null => {
  if (!getClientData().clients.some((c) => c.id === i.clientId)) return 'Select a client.';
  if (otherClientIds.includes(i.clientId)) return 'This client already has a cut-off configuration. Edit it instead.';
  const int = (n: number, lo: number, hi: number) => Number.isInteger(n) && n >= lo && n <= hi;
  if (!int(i.cutoffDay, 1, 31)) return 'Attendance cut-off day must be a whole number from 1 to 31.';
  if (!int(i.submissionDays, 0, 10)) return 'Timesheet submission deadline must be 0 to 10 days after the cut-off.';
  if (!int(i.graceDays, 0, 5)) return 'Grace period must be 0 to 5 days.';
  if (!int(i.approvalDays, 0, 15)) return 'Timesheet approval deadline must be 0 to 15 days after the cut-off.';
  if (!int(i.processingDays, 0, 10)) return 'Processing time must be 0 to 10 working days.';
  if (!int(i.payoutDay, 1, 28)) return 'Payout day must be a whole number from 1 to 28.';
  if (i.approvalDays < i.submissionDays) return 'The approval deadline cannot be before the submission deadline.';
  if (i.submissionDays + i.graceDays > i.approvalDays) return 'The grace period must end on or before the approval deadline. Shorten the grace period or extend approval.';
  // Check against a long month (31 days) and a short one (Feb) so the rule holds all year.
  for (const month0 of [0, 1]) {
    const d = cycleDatesFor(i, 2027, month0);
    if (d.payout <= d.approval) return `The payout date must fall after the approval deadline (in ${month0 === 0 ? 'January' : 'February'} it would be ${d.payout}, before ${d.approval}).`;
    if (workingDaysBetween(d.approval, d.payout) < i.processingDays) return `Payroll needs ${i.processingDays} working day(s) between approval and payout, but ${month0 === 0 ? 'January' : 'February'} leaves ${workingDaysBetween(d.approval, d.payout)}. Move the payout date later or reduce the processing time.`;
  }
  return null;
};

/* ------------------------------------------------------------------ */
/* Store                                                                */
/* ------------------------------------------------------------------ */

const STORAGE_KEY = '2coms_payroll_cutoff_v1';
type State = { configs: CutoffConfig[] };

const seed = (): State => {
  const u = addDaysIso(todayIso(), -14);
  const c = (clientId: string, o: Partial<CutoffInput>, i: number): CutoffConfig => ({ id: `cut-${i}`, clientId, ...DEFAULT_CUTOFF, ...o, updatedOn: u });
  return {
    configs: [
      c('cli-tcs', { cutoffDay: 25, submissionDays: 2, graceDays: 1, approvalDays: 4, payoutDay: 7, autoLock: 'After approval' }, 1),
      c('cli-infy', { cutoffDay: 20, submissionDays: 3, graceDays: 2, approvalDays: 6, processingDays: 3, payoutDay: 4, autoLock: 'At end of grace period' }, 2),
      c('cli-hdfc', { cutoffDay: 31, submissionDays: 2, graceDays: 0, approvalDays: 5, payoutDay: 10, autoLock: 'At approval deadline', allowReopen: false }, 3),
      c('cli-flip', { cutoffDay: 15, submissionDays: 1, graceDays: 1, approvalDays: 3, processingDays: 2, payoutDay: 25, payoutNextMonth: false, autoLock: 'After approval' }, 4),
      c('cli-lnt', { cutoffDay: 25, submissionDays: 3, graceDays: 2, approvalDays: 7, payoutDay: 10, autoLock: 'Manual only' }, 5),
      c('cli-rel', { cutoffDay: 28, submissionDays: 1, graceDays: 1, approvalDays: 3, payoutDay: 5, autoLock: 'After approval' }, 6),
      c('cli-wipro', { cutoffDay: 25, payoutDay: 7, status: 'Inactive' }, 7),
    ],
  };
};

const load = (): State => {
  const raw = safeGetItem(STORAGE_KEY);
  if (raw) {
    try {
      const p = JSON.parse(raw) as State;
      if (p && Array.isArray(p.configs)) return p;
    } catch {
      // fall back to the demo data
    }
  }
  return seed();
};

let state: State = load();
const listeners = new Set<() => void>();
const commit = (next: State) => {
  state = next;
  safeSetItem(STORAGE_KEY, JSON.stringify(next));
  listeners.forEach((l) => l());
};
const subscribe = (l: () => void) => {
  listeners.add(l);
  return () => listeners.delete(l);
};
export const useCutoffConfigs = (): CutoffConfig[] => useSyncExternalStore(subscribe, () => state).configs;

let seq = 0;
export type CutoffResult = { ok: true } | { ok: false; error: string };

export const cutoffService = {
  add(input: CutoffInput): CutoffResult {
    const error = validateCutoff(input, state.configs.map((c) => c.clientId));
    if (error) return { ok: false, error };
    commit({ configs: [{ ...input, id: `cut-${Date.now().toString(36)}${seq++}`, updatedOn: todayIso() }, ...state.configs] });
    return { ok: true };
  },
  update(id: string, input: CutoffInput): CutoffResult {
    const error = validateCutoff(input, state.configs.filter((c) => c.id !== id).map((c) => c.clientId));
    if (error) return { ok: false, error };
    commit({ configs: state.configs.map((c) => (c.id === id ? { ...c, ...input, id, updatedOn: todayIso() } : c)) });
    return { ok: true };
  },
  setStatus(id: string, status: 'Active' | 'Inactive'): CutoffResult {
    commit({ configs: state.configs.map((c) => (c.id === id ? { ...c, status, updatedOn: todayIso() } : c)) });
    return { ok: true };
  },
};
