import { useSyncExternalStore } from 'react';
import { ACTORS } from '../../../context/RoleContext';
import { EXIT_CASES, EXIT_TYPES, type ExitCase, type ExitStatus, type ExitType } from '../../../data/mockExitData';
import { EMPLOYEE_CATEGORIES, type EmployeeCategory } from '../../../data/mockInsuranceData';
import { MOCK_CANDIDATES } from '../../../data/mockOnboardingData';
import { safeGetItem, safeSetItem } from '../../../utils/storage';
import { addDaysIso, todayIso } from '../../../utils/today';
import { accessFor, type AppRole } from '../../hr-ops/hrOps.config';
import { getClientData } from '../../clients/clientStore';
import { assetService, getAssetData } from '../../assets-insurance/assets/assetStore';
import { buildEmployees, type Employee } from '../../assets-insurance/employees';
import { getExitState, updateExitCase } from './exitStore';

/**
 * Exit workflow (UI-17): notice and buyout, approvals, department clearance, final settlement, cooling-off and
 * rejoining, redeployment and transfer. Frontend only and API-ready: screens read through `useExitWorkflow()` and write
 * through `exitWorkflow`. All business numbers come from `ExitRules`, which an Admin can change. Persisted to localStorage.
 */

/* ------------------------------------------------------------------ */
/* Configurable rules                                                   */
/* ------------------------------------------------------------------ */

export type ApproverRole = 'HR' | 'Admin';
export const APPROVER_ROLES: ApproverRole[] = ['HR', 'Admin'];
export type NoticeDirection = 'employee' | 'employer' | 'none';

export interface NoticeRule {
  applies: boolean;
  days: Record<EmployeeCategory, number>;
  /** Who owes the other party when notice is short: the employee (recovery) or the employer (pay in lieu). */
  direction: NoticeDirection;
  /** Whether a shortfall may be bought out instead of served. */
  buyoutAllowed: boolean;
}

export type DeptId = 'it' | 'assets' | 'hr' | 'finance' | 'client' | 'compliance';
export interface ClearanceDeptRule {
  id: DeptId;
  label: string;
  hint: string;
  required: boolean;
  /** Assets & Admin is driven by the Assets & Insurance records, not set by hand. */
  auto?: boolean;
}

export interface SettlementRules {
  /** Basic pay as a share of gross, used for gratuity. */
  basicPct: number;
  gratuityMinYears: number;
  gratuityCap: number;
  leaveEncashCapDays: number;
  gratuityExcluded: ExitType[];
}

export interface ExitRules {
  notice: Record<ExitType, NoticeRule>;
  /** Multiplier on the daily rate for buyout or pay in lieu (1 = one day of pay per day). */
  buyoutMultiplier: number;
  /** Days in a month used to turn monthly gross into a daily rate. */
  dailyRateDivisor: number;
  approvalChain: Record<ExitType, ApproverRole[]>;
  /** Days before a former employee may rejoin. null = not eligible to rejoin. */
  coolingOffDays: Record<ExitType, number | null>;
  clearance: ClearanceDeptRule[];
  settlement: SettlementRules;
}

const days = (p: number, c: number, n: number): Record<EmployeeCategory, number> => ({ Permanent: p, Contract: c, 'NAPS Apprentice': n });

export const DEFAULT_EXIT_RULES: ExitRules = {
  notice: {
    Resignation: { applies: true, days: days(60, 30, 15), direction: 'employee', buyoutAllowed: true },
    Termination: { applies: true, days: days(30, 15, 15), direction: 'employer', buyoutAllowed: false },
    'Contract end': { applies: false, days: days(0, 0, 0), direction: 'none', buyoutAllowed: false },
    Absconded: { applies: true, days: days(60, 30, 15), direction: 'employee', buyoutAllowed: false },
    'Offer Not Rolled Out': { applies: false, days: days(0, 0, 0), direction: 'none', buyoutAllowed: false },
  },
  buyoutMultiplier: 1,
  dailyRateDivisor: 30,
  approvalChain: { Resignation: ['HR'], Termination: ['HR', 'Admin'], 'Contract end': ['HR'], Absconded: ['HR', 'Admin'], 'Offer Not Rolled Out': [] },
  coolingOffDays: { Resignation: 90, Termination: 365, 'Contract end': 30, Absconded: null, 'Offer Not Rolled Out': 0 },
  clearance: [
    { id: 'it', label: 'IT & Systems', hint: 'Email, VPN and application access removed', required: true },
    { id: 'assets', label: 'Assets & Admin', hint: 'Taken from Assets & Insurance: every issued asset returned', required: true, auto: true },
    { id: 'hr', label: 'HR & Benefits', hint: 'ID card, insurance endorsement and benefits closed', required: true },
    { id: 'finance', label: 'Finance & Payroll', hint: 'Advances, loans and reimbursements settled', required: true },
    { id: 'client', label: 'Client / Operations', hint: 'Handover done and client access card collected', required: true },
    { id: 'compliance', label: 'Compliance', hint: 'PF, ESIC and UAN exit formalities raised', required: true },
  ],
  settlement: { basicPct: 50, gratuityMinYears: 5, gratuityCap: 2000000, leaveEncashCapDays: 30, gratuityExcluded: ['Absconded'] },
};

/* ------------------------------------------------------------------ */
/* Per-case records                                                     */
/* ------------------------------------------------------------------ */

export interface ApprovalStep {
  level: number;
  role: ApproverRole;
  status: 'Pending' | 'Approved' | 'Rejected';
  by: string;
  at: string;
  note: string;
}

export type NoticeDecisionStatus = 'None' | 'Approved' | 'Waived';
export interface NoticeDecision {
  status: NoticeDecisionStatus;
  amount: number;
  note: string;
  by: string;
  at: string;
}

export type ClearanceStatus = 'Pending' | 'Cleared' | 'Cleared with dues';
export interface ClearanceEntry {
  status: ClearanceStatus;
  dues: number;
  remarks: string;
  by: string;
  at: string;
}

export interface SettlementLineInput {
  id: string;
  label: string;
  amount: number;
  kind: 'earning' | 'deduction';
}

export type SettlementStatus = 'Draft' | 'Approved' | 'Paid';
export interface SettlementRecord {
  joiningDate: string;
  leaveBalanceDays: number;
  extras: SettlementLineInput[];
  status: SettlementStatus;
  approvedBy: string;
  approvedOn: string;
  paidOn: string;
  paymentRef: string;
}

export interface RejoinFlags {
  /** Admin exception that lets the person rejoin before the cooling-off ends (or despite a permanent bar). */
  override?: { by: string; at: string; reason: string };
  /** Admin block that makes the person ineligible regardless of the rule. */
  blocked?: { by: string; at: string; reason: string };
}

export interface ExitWork {
  caseId: string;
  approvals: ApprovalStep[];
  notice: NoticeDecision;
  clearance: Partial<Record<DeptId, ClearanceEntry>>;
  settlement: SettlementRecord;
  rejoin: RejoinFlags;
}

export type TransferType = 'Redeployment (exit cancelled)' | 'Inter-location transfer' | 'Inter-client transfer';
export const TRANSFER_TYPES: TransferType[] = ['Redeployment (exit cancelled)', 'Inter-location transfer', 'Inter-client transfer'];
export type TransferStatus = 'Requested' | 'Approved' | 'Completed' | 'Rejected' | 'Cancelled';

export interface Transfer {
  id: string;
  empCode: string;
  employeeName: string;
  fromClientId: string;
  fromLocationId: string;
  toClientId: string;
  toLocationId: string;
  type: TransferType;
  effectiveDate: string;
  reason: string;
  /** Exit case this transfer relates to (required for a redeployment). */
  exitCaseId: string;
  status: TransferStatus;
  requestedBy: string;
  requestedOn: string;
  decidedBy: string;
  decidedOn: string;
  decisionNote: string;
  completedOn: string;
}

interface WorkflowState {
  rules: ExitRules;
  work: Record<string, ExitWork>;
  transfers: Transfer[];
}

/* ------------------------------------------------------------------ */
/* Employee lookup (no stored copy: built from candidates + exit cases) */
/* ------------------------------------------------------------------ */

export const employeeFor = (ec: ExitCase): Employee => {
  const list = buildEmployees(MOCK_CANDIDATES, [ec], getClientData().clients);
  return list.find((e) => e.empCode === ec.empCode) ?? list[0];
};

const caseNo = (ec: ExitCase) => Number(ec.empCode.replace(/\D/g, '')) || 0;
const fallbackJoining = (ec: ExitCase) => addDaysIso(todayIso(), -365 * (1 + (caseNo(ec) % 6)) - 40);
const fallbackLeave = (ec: ExitCase) => 8 + (caseNo(ec) % 14);

export const hasWorkflow = (ec: ExitCase) => ec.exitType !== 'Offer Not Rolled Out';

/* ------------------------------------------------------------------ */
/* Default / seed records                                               */
/* ------------------------------------------------------------------ */

const blankSettlement = (ec: ExitCase, emp?: Employee): SettlementRecord => ({
  joiningDate: emp?.joinedOn ?? fallbackJoining(ec),
  leaveBalanceDays: fallbackLeave(ec),
  extras: [],
  status: 'Draft',
  approvedBy: '',
  approvedOn: '',
  paidOn: '',
  paymentRef: '',
});

const chainFor = (ec: ExitCase, rules: ExitRules): ApprovalStep[] => rules.approvalChain[ec.exitType].map((role, i) => ({ level: i + 1, role, status: 'Pending', by: '', at: '', note: '' }));

const defaultWork = (ec: ExitCase, rules: ExitRules, emp?: Employee): ExitWork => ({
  caseId: ec.id,
  approvals: chainFor(ec, rules),
  notice: { status: 'None', amount: 0, note: '', by: '', at: '' },
  clearance: {},
  settlement: blankSettlement(ec, emp),
  rejoin: {},
});

/** Starting records that match each seeded case's stage, so the demo data is internally consistent. */
const seedWork = (): Record<string, ExitWork> => {
  const rules = DEFAULT_EXIT_RULES;
  const out: Record<string, ExitWork> = {};
  EXIT_CASES.forEach((ec) => {
    const w = defaultWork(ec, rules, employeeFor(ec));
    const stage = ['Initiated', 'Notice period', 'Clearance', 'F&F', 'Closed'].indexOf(ec.status);
    const when = addDaysIso(todayIso(), -10);
    if (stage >= 1) w.approvals = w.approvals.map((a) => ({ ...a, status: 'Approved', by: a.role === 'Admin' ? 'Ananya (Ops Lead)' : 'Priya Nair', at: when, note: '' }));
    else if (ec.id === 'EX-1010' && w.approvals.length) w.approvals = w.approvals.map((a, i) => (i === 0 ? { ...a, status: 'Approved', by: 'Priya Nair', at: when } : a)); // half-way through the chain
    const clearAll = stage >= 3;
    if (stage >= 2) {
      const who = 'Priya Nair';
      (['it', 'hr', 'client'] as DeptId[]).forEach((d) => (w.clearance[d] = { status: 'Cleared', dues: 0, remarks: '', by: who, at: when }));
      if (clearAll) (['finance', 'compliance'] as DeptId[]).forEach((d) => (w.clearance[d] = { status: 'Cleared', dues: 0, remarks: '', by: who, at: when }));
    }
    if (stage === 4) w.settlement = { ...w.settlement, status: 'Paid', approvedBy: 'Ananya (Ops Lead)', approvedOn: addDaysIso(when, 1), paidOn: addDaysIso(when, 3), paymentRef: `NEFT${900000 + caseNo(ec)}` };
    if (ec.exitType === 'Termination' && stage >= 1) w.notice = { status: 'Approved', amount: 0, note: 'Notice served in full', by: 'Priya Nair', at: when };
    out[ec.id] = w;
  });
  return out;
};

const STORAGE_KEY = '2coms_exit_workflow_v1';

const load = (): WorkflowState => {
  const raw = safeGetItem(STORAGE_KEY);
  if (raw) {
    try {
      const p = JSON.parse(raw) as WorkflowState;
      if (p && p.rules && p.work && Array.isArray(p.transfers)) return p;
    } catch {
      // fall back to demo data
    }
  }
  return { rules: DEFAULT_EXIT_RULES, work: seedWork(), transfers: seedTransfers() };
};

function seedTransfers(): Transfer[] {
  const clients = getClientData();
  const to = clients.locations.find((l) => l.clientId === 'cli-wipro');
  const ec = EXIT_CASES.find((c) => c.id === 'EX-1015');
  if (!to || !ec) return [];
  const emp = employeeFor(ec);
  return [
    {
      id: 'TRF-1001',
      empCode: ec.empCode,
      employeeName: ec.employee,
      fromClientId: emp.clientId,
      fromLocationId: '',
      toClientId: 'cli-wipro',
      toLocationId: to.id,
      type: 'Redeployment (exit cancelled)',
      effectiveDate: addDaysIso(todayIso(), 10),
      reason: 'Employee prefers to stay with 2COMS; Wipro Digital has an opening for a supervisor.',
      exitCaseId: ec.id,
      status: 'Requested',
      requestedBy: 'Vikram (Client HR)',
      requestedOn: addDaysIso(todayIso(), -2),
      decidedBy: '',
      decidedOn: '',
      decisionNote: '',
      completedOn: '',
    },
  ];
}

let state: WorkflowState = load();
const listeners = new Set<() => void>();
const commit = (next: WorkflowState) => {
  state = next;
  safeSetItem(STORAGE_KEY, JSON.stringify(next));
  listeners.forEach((l) => l());
};
const subscribe = (l: () => void) => {
  listeners.add(l);
  return () => listeners.delete(l);
};
export const useExitWorkflow = (): WorkflowState => useSyncExternalStore(subscribe, () => state);
export const getExitWorkflow = (): WorkflowState => state;

/** The record for a case (a default one is used until the first change is saved). */
export const workOf = (s: WorkflowState, ec: ExitCase): ExitWork => s.work[ec.id] ?? defaultWork(ec, s.rules, employeeFor(ec));

/* ------------------------------------------------------------------ */
/* Calculations                                                         */
/* ------------------------------------------------------------------ */

export const daysBetween = (from: string, to: string) => Math.round((Date.parse(to) - Date.parse(from)) / 86400000);
const inr = (n: number) => `₹${Math.round(n).toLocaleString('en-IN')}`;

export interface NoticeCalc {
  applies: boolean;
  required: number;
  served: number;
  shortfall: number;
  dailyRate: number;
  amount: number;
  direction: NoticeDirection;
  buyoutAllowed: boolean;
  /** Last working day the full notice would have required. */
  fullNoticeLwd: string;
}

export const noticeCalc = (ec: ExitCase, emp: Pick<Employee, 'category' | 'grossMonthly'>, rules: ExitRules): NoticeCalc => {
  const r = rules.notice[ec.exitType];
  const required = r.applies ? r.days[emp.category] : 0;
  const served = ec.lwd ? Math.max(0, daysBetween(ec.noticeDate, ec.lwd)) : 0;
  const shortfall = Math.max(0, required - served);
  const dailyRate = emp.grossMonthly / rules.dailyRateDivisor;
  return {
    applies: r.applies,
    required,
    served,
    shortfall,
    dailyRate,
    amount: r.direction === 'none' ? 0 : Math.round(shortfall * dailyRate * rules.buyoutMultiplier),
    direction: r.direction,
    buyoutAllowed: r.buyoutAllowed,
    fullNoticeLwd: required ? addDaysIso(ec.noticeDate, required) : ec.noticeDate,
  };
};

const sameEmployee = (a: { empCode: string; employeeName: string }, ec: ExitCase) => a.empCode === ec.empCode || a.employeeName.trim().toLowerCase() === ec.employee.trim().toLowerCase();

export interface AssetPosition {
  total: number;
  pending: number;
  returned: number;
  recoveryPending: number;
  recoveryPendingCount: number;
}

export const assetPosition = (ec: ExitCase): AssetPosition => {
  const list = getAssetData().assignments.filter((a) => sameEmployee(a, ec));
  const rec = list.filter((a) => a.recoveryStatus === 'Pending');
  return { total: list.length, pending: list.filter((a) => a.status === 'Active').length, returned: list.filter((a) => a.status === 'Returned').length, recoveryPending: rec.reduce((s, a) => s + a.recoveryAmount, 0), recoveryPendingCount: rec.length };
};

export interface ClearanceRow {
  dept: ClearanceDeptRule;
  status: ClearanceStatus;
  dues: number;
  remarks: string;
  by: string;
  at: string;
  auto: boolean;
}

export const clearanceRows = (ec: ExitCase, w: ExitWork, rules: ExitRules): ClearanceRow[] => {
  const pos = assetPosition(ec);
  return rules.clearance.map((dept) => {
    if (dept.auto) {
      const status: ClearanceStatus = pos.pending > 0 ? 'Pending' : pos.recoveryPending > 0 ? 'Cleared with dues' : 'Cleared';
      return { dept, status, dues: pos.recoveryPending, remarks: pos.total === 0 ? 'No assets were issued' : `${pos.returned} of ${pos.total} returned`, by: 'Assets & Insurance', at: '', auto: true };
    }
    const e = w.clearance[dept.id];
    return { dept, status: e?.status ?? 'Pending', dues: e?.dues ?? 0, remarks: e?.remarks ?? '', by: e?.by ?? '', at: e?.at ?? '', auto: false };
  });
};

export const clearanceDone = (rows: ClearanceRow[]) => rows.filter((r) => !r.dept.required || r.status !== 'Pending').length === rows.length;

export interface SettlementLine {
  key: string;
  label: string;
  amount: number;
  kind: 'earning' | 'deduction';
  note?: string;
}

export interface SettlementCalc {
  lines: SettlementLine[];
  earnings: number;
  deductions: number;
  net: number;
  tenureYears: number;
  pendingNotice: boolean;
}

export const completedYears = (from: string, to: string) => {
  if (!from || !to) return 0;
  const a = new Date(from);
  const b = new Date(to);
  let y = b.getFullYear() - a.getFullYear();
  if (b.getMonth() < a.getMonth() || (b.getMonth() === a.getMonth() && b.getDate() < a.getDate())) y -= 1;
  return Math.max(0, y);
};

export const computeSettlement = (ec: ExitCase, emp: Pick<Employee, 'category' | 'grossMonthly'>, w: ExitWork, rules: ExitRules): SettlementCalc => {
  const s = rules.settlement;
  const daily = emp.grossMonthly / rules.dailyRateDivisor;
  const lines: SettlementLine[] = [];
  const lwd = ec.lwd ?? ec.noticeDate;
  const dayOfMonth = Math.min(rules.dailyRateDivisor, Number(lwd.slice(8, 10)) || 0);
  lines.push({ key: 'salary', label: `Salary for the last month (${dayOfMonth} days)`, amount: Math.round(daily * dayOfMonth), kind: 'earning' });
  const encash = Math.min(Math.max(0, w.settlement.leaveBalanceDays), s.leaveEncashCapDays);
  lines.push({ key: 'leave', label: `Leave encashment (${encash} of ${w.settlement.leaveBalanceDays} days, cap ${s.leaveEncashCapDays})`, amount: Math.round(daily * encash), kind: 'earning' });
  const years = completedYears(w.settlement.joiningDate, lwd);
  const excluded = s.gratuityExcluded.includes(ec.exitType);
  if (!excluded && years >= s.gratuityMinYears) {
    const basic = (emp.grossMonthly * s.basicPct) / 100;
    lines.push({ key: 'gratuity', label: `Gratuity (${years} years, 15/26 of basic)`, amount: Math.min(s.gratuityCap, Math.round((basic * 15 * years) / 26)), kind: 'earning' });
  } else {
    lines.push({ key: 'gratuity', label: 'Gratuity', amount: 0, kind: 'earning', note: excluded ? `Not payable for ${ec.exitType.toLowerCase()}` : `Needs ${s.gratuityMinYears} completed years (has ${years})` });
  }
  const nc = noticeCalc(ec, emp, rules);
  let pendingNotice = false;
  if (nc.direction !== 'none' && nc.shortfall > 0) {
    if (w.notice.status === 'Waived') lines.push({ key: 'notice', label: `Notice shortfall of ${nc.shortfall} days`, amount: 0, kind: nc.direction === 'employer' ? 'earning' : 'deduction', note: 'Waived' });
    else {
      pendingNotice = w.notice.status !== 'Approved';
      lines.push({
        key: 'notice',
        label: nc.direction === 'employer' ? `Notice pay in lieu (${nc.shortfall} days)` : `Notice recovery (${nc.shortfall} days)`,
        amount: nc.amount,
        kind: nc.direction === 'employer' ? 'earning' : 'deduction',
        note: pendingNotice ? 'Provisional until the notice decision is recorded' : undefined,
      });
    }
  }
  const pos = assetPosition(ec);
  if (pos.recoveryPending > 0) lines.push({ key: 'assets', label: `Asset recovery (${pos.recoveryPendingCount} item${pos.recoveryPendingCount === 1 ? '' : 's'}, from Assets & Insurance)`, amount: pos.recoveryPending, kind: 'deduction' });
  clearanceRows(ec, w, rules)
    .filter((r) => !r.auto && r.dues > 0)
    .forEach((r) => lines.push({ key: `dues-${r.dept.id}`, label: `${r.dept.label} dues`, amount: r.dues, kind: 'deduction', note: r.remarks || undefined }));
  w.settlement.extras.forEach((x) => lines.push({ key: x.id, label: x.label, amount: x.amount, kind: x.kind }));
  const earnings = lines.filter((l) => l.kind === 'earning').reduce((n, l) => n + l.amount, 0);
  const deductions = lines.filter((l) => l.kind === 'deduction').reduce((n, l) => n + l.amount, 0);
  return { lines, earnings, deductions, net: earnings - deductions, tenureYears: years, pendingNotice };
};

export const approvalsDone = (w: ExitWork) => w.approvals.every((a) => a.status === 'Approved');
export const approvalsRejected = (w: ExitWork) => w.approvals.some((a) => a.status === 'Rejected');

/** Reasons a case cannot move to the next stage yet (empty = free to move). Offers not rolled out skip the workflow. */
export const advanceBlockers = (ec: ExitCase, to: ExitStatus, w: ExitWork, rules: ExitRules): string[] => {
  if (!hasWorkflow(ec)) return [];
  const out: string[] = [];
  if ((to === 'Notice period' || to === 'Clearance' || to === 'F&F' || to === 'Closed') && !approvalsDone(w)) out.push(approvalsRejected(w) ? 'The exit approval was rejected' : 'The exit is waiting for approval');
  if (to === 'F&F') {
    const pending = clearanceRows(ec, w, rules).filter((r) => r.dept.required && r.status === 'Pending');
    if (pending.length) out.push(`Clearance pending from ${pending.map((p) => p.dept.label).join(', ')}`);
  }
  if (to === 'Closed' && w.settlement.status !== 'Paid') out.push('The final settlement has not been paid');
  return out;
};

/* ------------------------------------------------------------------ */
/* Rejoining eligibility                                                */
/* ------------------------------------------------------------------ */

export type RejoinStatus = 'Still employed' | 'In cooling-off' | 'Eligible' | 'Eligible (exception)' | 'Not eligible' | 'Blocked';
export interface RejoinInfo {
  status: RejoinStatus;
  eligibleFrom: string;
  coolingDays: number | null;
  reason: string;
}

export const rejoinInfo = (ec: ExitCase, w: ExitWork, rules: ExitRules, today = todayIso()): RejoinInfo => {
  const cool = rules.coolingOffDays[ec.exitType];
  const eligibleFrom = ec.lwd && cool !== null ? addDaysIso(ec.lwd, cool) : '';
  if (w.rejoin.blocked) return { status: 'Blocked', eligibleFrom, coolingDays: cool, reason: `Blocked by ${w.rejoin.blocked.by}: ${w.rejoin.blocked.reason}` };
  if (w.rejoin.override) return { status: 'Eligible (exception)', eligibleFrom, coolingDays: cool, reason: `Exception by ${w.rejoin.override.by}: ${w.rejoin.override.reason}` };
  if (ec.exitType === 'Offer Not Rolled Out') return { status: 'Eligible', eligibleFrom: '', coolingDays: 0, reason: 'The offer was never rolled out, so there is no cooling-off.' };
  if (ec.status !== 'Closed' && (!ec.lwd || ec.lwd >= today)) return { status: 'Still employed', eligibleFrom, coolingDays: cool, reason: 'The employee has not left yet.' };
  if (cool === null) return { status: 'Not eligible', eligibleFrom: '', coolingDays: null, reason: `Rejoining is not allowed after ${ec.exitType.toLowerCase()} under the current rules.` };
  if (today < eligibleFrom) return { status: 'In cooling-off', eligibleFrom, coolingDays: cool, reason: `${cool}-day cooling-off after ${ec.exitType.toLowerCase()}; eligible from ${eligibleFrom}.` };
  return { status: 'Eligible', eligibleFrom, coolingDays: cool, reason: `${cool}-day cooling-off is over.` };
};

/* ------------------------------------------------------------------ */
/* Services                                                             */
/* ------------------------------------------------------------------ */

export type Result<T = undefined> = { ok: true; data?: T } | { ok: false; error: string };
const ok = <T,>(data?: T): Result<T> => ({ ok: true, data });
const fail = (error: string): Result<never> => ({ ok: false, error });
const VIEW_ONLY = 'Your role has view-only access to exits.';
const canManage = (role: AppRole) => accessFor('exit-module', role) === 'manage';
const who = (role: AppRole) => ACTORS[role].name;
const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;
let seq = 0;

const findCase = (id: string) => getExitState().cases.find((c) => c.id === id);
const patchWork = (ec: ExitCase, fn: (w: ExitWork) => ExitWork) => commit({ ...state, work: { ...state.work, [ec.id]: fn(workOf(state, ec)) } });

const guardCase = (caseId: string, role: AppRole): { ec: ExitCase } | Result<never> => {
  if (!canManage(role)) return fail(VIEW_ONLY);
  const ec = findCase(caseId);
  if (!ec) return fail('Exit case not found.');
  if (ec.status === 'Closed') return fail('This exit case is closed.');
  return { ec };
};
const isFail = (x: unknown): x is Result<never> => typeof x === 'object' && x !== null && 'ok' in x;

/* ---- rules ---- */
const saveRules = (rules: ExitRules, role: AppRole): Result => {
  if (role !== 'admin') return fail('Only an Admin can change the exit rules.');
  if (!Number.isFinite(rules.buyoutMultiplier) || rules.buyoutMultiplier < 0 || rules.buyoutMultiplier > 3) return fail('The buyout multiplier must be between 0 and 3.');
  if (!Number.isInteger(rules.dailyRateDivisor) || rules.dailyRateDivisor < 26 || rules.dailyRateDivisor > 31) return fail('Days in a month must be between 26 and 31.');
  for (const t of EXIT_TYPES) {
    const n = rules.notice[t];
    for (const c of EMPLOYEE_CATEGORIES) if (!Number.isInteger(n.days[c]) || n.days[c] < 0 || n.days[c] > 180) return fail(`Notice days for ${t} (${c}) must be between 0 and 180.`);
    const cd = rules.coolingOffDays[t];
    if (cd !== null && (!Number.isInteger(cd) || cd < 0 || cd > 1095)) return fail(`Cooling-off for ${t} must be between 0 and 1095 days, or not eligible.`);
    if (rules.approvalChain[t].length > 2) return fail(`${t} can have at most two approval levels.`);
  }
  const s = rules.settlement;
  if (!Number.isFinite(s.basicPct) || s.basicPct < 10 || s.basicPct > 100) return fail('Basic pay share must be between 10 and 100%.');
  if (!Number.isInteger(s.gratuityMinYears) || s.gratuityMinYears < 1 || s.gratuityMinYears > 10) return fail('Gratuity minimum service must be 1 to 10 years.');
  if (!Number.isFinite(s.gratuityCap) || s.gratuityCap < 0) return fail('Gratuity cap cannot be negative.');
  if (!Number.isInteger(s.leaveEncashCapDays) || s.leaveEncashCapDays < 0 || s.leaveEncashCapDays > 90) return fail('Leave encashment cap must be 0 to 90 days.');
  commit({ ...state, rules });
  return ok();
};

/* ---- approvals ---- */
const decideApproval = (caseId: string, level: number, approve: boolean, note: string, role: AppRole): Result => {
  const g = guardCase(caseId, role);
  if (isFail(g)) return g;
  const w = workOf(state, g.ec);
  const step = w.approvals.find((a) => a.level === level);
  if (!step) return fail('Approval step not found.');
  if (step.status !== 'Pending') return fail('This step has already been decided.');
  if (w.approvals.some((a) => a.level < level && a.status !== 'Approved')) return fail('The earlier approval level must be approved first.');
  if (!(role === 'admin' || (role === 'hr' && step.role === 'HR'))) return fail(`This step is approved by ${step.role === 'Admin' ? 'an Admin' : 'HR or an Admin'}.`);
  if (!approve && note.trim().length < 5) return fail('Enter the reason for rejecting (at least 5 characters).');
  patchWork(g.ec, (cur) => ({ ...cur, approvals: cur.approvals.map((a) => (a.level === level ? { ...a, status: approve ? 'Approved' : 'Rejected', by: who(role), at: todayIso(), note: note.trim() } : a)) }));
  return ok();
};
const approveStep = (caseId: string, level: number, note: string, role: AppRole) => decideApproval(caseId, level, true, note, role);
const rejectStep = (caseId: string, level: number, note: string, role: AppRole) => decideApproval(caseId, level, false, note, role);

const reopenApprovals = (caseId: string, role: AppRole): Result => {
  const g = guardCase(caseId, role);
  if (isFail(g)) return g;
  const w = workOf(state, g.ec);
  if (!approvalsRejected(w)) return fail('Only a rejected approval can be reopened.');
  patchWork(g.ec, (cur) => ({ ...cur, approvals: cur.approvals.map((a) => (a.status === 'Rejected' ? { ...a, status: 'Pending', by: '', at: '', note: '' } : a)) }));
  return ok();
};

/* ---- notice ---- */
const decideNotice = (caseId: string, decision: 'approve' | 'waive', note: string, role: AppRole): Result => {
  const g = guardCase(caseId, role);
  if (isFail(g)) return g;
  const emp = employeeFor(g.ec);
  const nc = noticeCalc(g.ec, emp, state.rules);
  if (nc.direction === 'none' || nc.shortfall === 0) return fail('There is no notice shortfall to decide.');
  if (decision === 'waive' && role !== 'admin') return fail('Only an Admin can waive a notice shortfall.');
  if (decision === 'waive' && note.trim().length < 5) return fail('Enter the reason for the waiver (at least 5 characters).');
  if (decision === 'approve' && nc.direction === 'employee' && !nc.buyoutAllowed) return fail('Buyout is not allowed for this exit type. Recovery is applied through the settlement, or an Admin can waive it.');
  patchWork(g.ec, (cur) => ({ ...cur, notice: { status: decision === 'approve' ? 'Approved' : 'Waived', amount: decision === 'approve' ? nc.amount : 0, note: note.trim(), by: who(role), at: todayIso() } }));
  return ok();
};

const clearNoticeDecision = (caseId: string, role: AppRole): Result => {
  const g = guardCase(caseId, role);
  if (isFail(g)) return g;
  patchWork(g.ec, (cur) => ({ ...cur, notice: { status: 'None', amount: 0, note: '', by: '', at: '' } }));
  return ok();
};

/* ---- clearance ---- */
const setClearance = (caseId: string, dept: DeptId, status: ClearanceStatus, dues: number, remarks: string, role: AppRole): Result => {
  const g = guardCase(caseId, role);
  if (isFail(g)) return g;
  const rule = state.rules.clearance.find((d) => d.id === dept);
  if (!rule) return fail('Department not found.');
  if (rule.auto) return fail('Assets & Admin clearance follows the Assets & Insurance records. Record the returns there.');
  if (!hasWorkflow(g.ec)) return fail('Clearance does not apply to an offer that was not rolled out.');
  if (!workOf(state, g.ec).approvals.every((a) => a.status === 'Approved')) return fail('Clearance starts after the exit is approved.');
  if (status === 'Cleared with dues') {
    if (!Number.isFinite(dues) || dues <= 0) return fail('Enter the amount due (greater than 0).');
    if (dues > 5_000_000) return fail('The dues amount looks too large. Check it.');
    if (remarks.trim().length < 3) return fail('Describe what the dues are for.');
  }
  if (remarks.length > 200) return fail('Remarks must be 200 characters or fewer.');
  patchWork(g.ec, (cur) => ({ ...cur, clearance: { ...cur.clearance, [dept]: status === 'Pending' ? undefined : { status, dues: status === 'Cleared' ? 0 : dues, remarks: remarks.trim(), by: who(role), at: todayIso() } } }));
  return ok();
};

/* ---- settlement ---- */
const saveSettlementInputs = (caseId: string, input: { joiningDate: string; leaveBalanceDays: number; extras: SettlementLineInput[] }, role: AppRole): Result => {
  const g = guardCase(caseId, role);
  if (isFail(g)) return g;
  const w = workOf(state, g.ec);
  if (w.settlement.status !== 'Draft') return fail('The settlement is already approved. An Admin must reopen it to change the inputs.');
  if (!DATE_RE.test(input.joiningDate)) return fail('Enter the date of joining.');
  if (input.joiningDate > (g.ec.lwd ?? g.ec.noticeDate)) return fail('Date of joining cannot be after the last working day.');
  if (!Number.isFinite(input.leaveBalanceDays) || input.leaveBalanceDays < 0 || input.leaveBalanceDays > 365) return fail('Leave balance must be between 0 and 365 days.');
  if (input.extras.length > 10) return fail('At most 10 additional lines can be added.');
  for (const x of input.extras) {
    if (!x.label.trim()) return fail('Every additional line needs a description.');
    if (!Number.isFinite(x.amount) || x.amount <= 0 || x.amount > 5_000_000) return fail(`The amount for "${x.label || 'a line'}" must be greater than 0.`);
  }
  patchWork(g.ec, (cur) => ({ ...cur, settlement: { ...cur.settlement, joiningDate: input.joiningDate, leaveBalanceDays: input.leaveBalanceDays, extras: input.extras.map((x) => ({ ...x, label: x.label.trim() })) } }));
  return ok();
};

const approveSettlement = (caseId: string, role: AppRole): Result => {
  if (role !== 'admin') return fail('Only an Admin can approve the final settlement.');
  const g = guardCase(caseId, role);
  if (isFail(g)) return g;
  const w = workOf(state, g.ec);
  if (w.settlement.status !== 'Draft') return fail('The settlement is already approved.');
  if (!approvalsDone(w)) return fail('The exit must be approved first.');
  const rows = clearanceRows(g.ec, w, state.rules);
  const pending = rows.filter((r) => r.dept.required && r.status === 'Pending');
  if (pending.length) return fail(`Clearance is pending from ${pending.map((p) => p.dept.label).join(', ')}.`);
  const calc = computeSettlement(g.ec, employeeFor(g.ec), w, state.rules);
  if (calc.pendingNotice) return fail('Record the notice shortfall decision (buyout or waiver) before approving.');
  patchWork(g.ec, (cur) => ({ ...cur, settlement: { ...cur.settlement, status: 'Approved', approvedBy: who(role), approvedOn: todayIso() } }));
  return ok();
};

const reopenSettlement = (caseId: string, role: AppRole): Result => {
  if (role !== 'admin') return fail('Only an Admin can reopen an approved settlement.');
  const g = guardCase(caseId, role);
  if (isFail(g)) return g;
  const w = workOf(state, g.ec);
  if (w.settlement.status !== 'Approved') return fail('Only an approved, unpaid settlement can be reopened.');
  patchWork(g.ec, (cur) => ({ ...cur, settlement: { ...cur.settlement, status: 'Draft', approvedBy: '', approvedOn: '' } }));
  return ok();
};

const markSettlementPaid = (caseId: string, ref: string, role: AppRole): Result => {
  const g = guardCase(caseId, role);
  if (isFail(g)) return g;
  const w = workOf(state, g.ec);
  if (w.settlement.status !== 'Approved') return fail('Approve the settlement before recording the payment.');
  if (!/^[A-Za-z0-9\-/]{5,30}$/.test(ref.trim())) return fail('Enter the payment reference (5 to 30 letters or digits), such as the UTR number.');
  patchWork(g.ec, (cur) => ({ ...cur, settlement: { ...cur.settlement, status: 'Paid', paidOn: todayIso(), paymentRef: ref.trim().toUpperCase() } }));
  return ok();
};

/* ---- rejoining ---- */
const setRejoinFlag = (caseId: string, kind: 'override' | 'blocked' | 'clear', reason: string, role: AppRole): Result => {
  if (role !== 'admin') return fail('Only an Admin can grant a rejoining exception or block rejoining.');
  const ec = findCase(caseId);
  if (!ec) return fail('Exit case not found.');
  if (kind !== 'clear' && reason.trim().length < 10) return fail('Record the reason (at least 10 characters).');
  const flag = { by: who(role), at: todayIso(), reason: reason.trim() };
  patchWork(ec, (cur) => ({ ...cur, rejoin: kind === 'clear' ? {} : kind === 'override' ? { override: flag } : { blocked: flag } }));
  return ok();
};

/* ---- transfers ---- */
export interface TransferInput {
  empCode: string;
  employeeName: string;
  fromClientId: string;
  fromLocationId: string;
  toClientId: string;
  toLocationId: string;
  type: TransferType;
  effectiveDate: string;
  reason: string;
  exitCaseId: string;
}

const requestTransfer = (i: TransferInput, role: AppRole): Result<Transfer> => {
  if (!canManage(role)) return fail(VIEW_ONLY);
  const data = getClientData();
  if (!i.empCode) return fail('Select the employee.');
  if (!TRANSFER_TYPES.includes(i.type)) return fail('Select the type of move.');
  const to = data.clients.find((c) => c.id === i.toClientId);
  if (!to) return fail('Select the client the employee moves to.');
  if (to.status !== 'Active') return fail('The destination client is inactive.');
  if (i.toLocationId) {
    const loc = data.locations.find((l) => l.id === i.toLocationId);
    if (!loc || loc.clientId !== i.toClientId) return fail('The selected location does not belong to the destination client.');
    if (loc.status === 'Dead') return fail('The destination location is closed.');
  }
  if (i.type === 'Inter-location transfer') {
    if (i.fromClientId && i.toClientId !== i.fromClientId) return fail('An inter-location transfer stays within the same client. Use an inter-client move instead.');
    if (!i.toLocationId) return fail('Select the destination location.');
    if (i.toLocationId === i.fromLocationId) return fail('The employee is already at this location.');
  } else {
    if (i.toClientId === i.fromClientId) return fail('The destination client is the same as the current client.');
    if (!i.toLocationId) return fail('Select the destination location.');
  }
  if (!DATE_RE.test(i.effectiveDate)) return fail('Enter the effective date.');
  if (i.effectiveDate < addDaysIso(todayIso(), -30)) return fail('The effective date cannot be more than 30 days in the past.');
  if (i.effectiveDate > addDaysIso(todayIso(), 180)) return fail('The effective date cannot be more than 180 days ahead.');
  if (i.reason.trim().length < 5) return fail('Enter the reason (at least 5 characters).');
  if (i.reason.length > 300) return fail('The reason must be 300 characters or fewer.');
  if (i.type === 'Redeployment (exit cancelled)') {
    const ec = findCase(i.exitCaseId);
    if (!ec) return fail('A redeployment needs the exit case it replaces.');
    if (ec.status === 'Closed') return fail('That exit case is already closed.');
    if (ec.empCode !== i.empCode && ec.employee !== i.employeeName) return fail('The exit case belongs to a different employee.');
  } else if (i.exitCaseId && !findCase(i.exitCaseId)) return fail('Exit case not found.');
  const busy = state.transfers.find((t) => t.empCode === i.empCode && (t.status === 'Requested' || t.status === 'Approved'));
  if (busy) return fail(`${i.employeeName} already has an open ${busy.status.toLowerCase()} move (${busy.id}). Complete or cancel it first.`);
  const item: Transfer = { ...i, reason: i.reason.trim(), id: `TRF-${Date.now().toString(36).toUpperCase()}${seq++}`, status: 'Requested', requestedBy: who(role), requestedOn: todayIso(), decidedBy: '', decidedOn: '', decisionNote: '', completedOn: '' };
  commit({ ...state, transfers: [item, ...state.transfers] });
  return ok(item);
};

const patchTransfer = (id: string, fn: (t: Transfer) => Transfer) => commit({ ...state, transfers: state.transfers.map((t) => (t.id === id ? fn(t) : t)) });

const decideTransfer = (id: string, approve: boolean, note: string, role: AppRole): Result => {
  if (role !== 'admin') return fail('Only an Admin can approve or reject a transfer or redeployment.');
  const t = state.transfers.find((x) => x.id === id);
  if (!t) return fail('Transfer not found.');
  if (t.status !== 'Requested') return fail('Only a requested move can be decided.');
  if (!approve && note.trim().length < 5) return fail('Enter the reason for rejecting (at least 5 characters).');
  patchTransfer(id, (x) => ({ ...x, status: approve ? 'Approved' : 'Rejected', decidedBy: who(role), decidedOn: todayIso(), decisionNote: note.trim() }));
  return ok();
};

const cancelTransfer = (id: string, role: AppRole): Result => {
  if (!canManage(role)) return fail(VIEW_ONLY);
  const t = state.transfers.find((x) => x.id === id);
  if (!t) return fail('Transfer not found.');
  if (t.status !== 'Requested' && t.status !== 'Approved') return fail('Only an open move can be cancelled.');
  patchTransfer(id, (x) => ({ ...x, status: 'Cancelled' }));
  return ok();
};

const completeTransfer = (id: string, role: AppRole): Result<{ assetsMoved: number }> => {
  if (!canManage(role)) return fail(VIEW_ONLY);
  const t = state.transfers.find((x) => x.id === id);
  if (!t) return fail('Transfer not found.');
  if (t.status !== 'Approved') return fail('Only an approved move can be completed.');
  if (t.effectiveDate > todayIso()) return fail(`This move takes effect on ${t.effectiveDate}. It can be completed from that date.`);
  const moved = assetService.reassignEmployee(t.empCode, t.toClientId, t.toLocationId, role);
  const assetsMoved = moved.ok ? moved.data ?? 0 : 0;
  patchTransfer(id, (x) => ({ ...x, status: 'Completed', completedOn: todayIso() }));
  const ec = t.exitCaseId ? findCase(t.exitCaseId) : undefined;
  if (ec) {
    if (t.type === 'Redeployment (exit cancelled)') updateExitCase(ec.id, { transfer: 'Cleared', status: 'Closed', reason: `${ec.reason} (redeployed, exit cancelled: ${t.id})` });
    else updateExitCase(ec.id, { transfer: 'Cleared' });
  }
  return ok({ assetsMoved });
};

export const exitWorkflow = {
  saveRules,
  approveStep,
  rejectStep,
  reopenApprovals,
  decideNotice,
  clearNoticeDecision,
  setClearance,
  saveSettlementInputs,
  approveSettlement,
  reopenSettlement,
  markSettlementPaid,
  setRejoinFlag,
  requestTransfer,
  decideTransfer,
  cancelTransfer,
  completeTransfer,
};
export { inr as formatInr };
export const canManageExits = canManage;
