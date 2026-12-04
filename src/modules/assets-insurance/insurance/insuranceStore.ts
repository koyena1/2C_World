import { useSyncExternalStore, type Dispatch, type SetStateAction } from 'react';
import { ACTORS } from '../../../context/RoleContext';
import { MOCK_CANDIDATES } from '../../../data/mockOnboardingData';
import {
  EMPLOYEE_CATEGORIES,
  ESIC_RULES,
  INITIAL_PLANS,
  RENEWAL_STATUSES,
  RISK_CATEGORIES,
  buildInitialEnrolments,
  policyHealth,
  type EnrolStatus,
  type Enrolment,
  type InsurancePlan,
  type PlanEligibility,
  type PlanRenewal,
  type PolicyDocKind,
  type PolicyDocument,
  type RenewalStatus,
  type PlanType,
} from '../../../data/mockInsuranceData';
import { safeGetItem, safeSetItem } from '../../../utils/storage';
import { addDaysIso, shiftIso, todayIso } from '../../../utils/today';
import type { AppRole } from '../../hr-ops/hrOps.config';
import { getClientData } from '../../clients/clientStore';
import { canManageInsurance, VIEW_ONLY_MESSAGE } from '../access';
import { ESIC_WAGE_LIMIT, isEsicCovered, type Employee } from '../employees';

/**
 * Shared Insurance data layer (frontend only, API-ready). Compliance -> Insurance and Assets & Insurance -> Insurance Cover
 * both read and write here, so there is a single set of plans and enrolments. Persisted to localStorage.
 */

interface InsuranceState {
  plans: InsurancePlan[];
  enrolments: Enrolment[];
  /** Gross-per-month ceiling used to decide whether an employee is covered by ESIC. Missing means the default. */
  esicWageLimit?: number;
}

const STORAGE_KEY = '2coms_insurance_v1';

/* ---------------- demo data: extras layered over the existing plans ---------------- */

const defaultEligibility = (_type: PlanType): PlanEligibility => ({ categories: [...EMPLOYEE_CATEGORIES], esicRule: 'Any' });

const EXTRAS: Record<string, Partial<InsurancePlan>> = {
  'PLN-01': { legalEntityId: 'le-consulting', documents: [{ id: 'doc-1', name: 'TCS_GMC_Policy_Schedule_2026.pdf', kind: 'Policy schedule', sizeKb: 842, uploadedBy: 'Priya Nair', at: '2026-04-02T10:00:00.000Z' }] },
  'PLN-02': { eligibility: { categories: [...EMPLOYEE_CATEGORIES], esicRule: 'Any' }, legalEntityId: 'le-consulting' },
  'PLN-03': {
    eligibility: { categories: [...EMPLOYEE_CATEGORIES], esicRule: 'Only non-ESIC' },
    renewal: { status: 'In progress', notes: 'Renewal quote received from Star Health, awaiting client approval.', updatedOn: shiftIso('2026-11-20') },
    legalEntityId: 'le-staffing',
  },
  'PLN-04': { eligibility: { categories: [...EMPLOYEE_CATEGORIES], esicRule: 'Only non-ESIC' } },
  'PLN-06': { renewal: { status: 'Not started', notes: '', updatedOn: shiftIso('2026-10-01') } },
  'PLN-07': {
    riskCategory: 'High',
    eligibility: { categories: [...EMPLOYEE_CATEGORIES], esicRule: 'Any' },
    renewal: { status: 'In progress', notes: 'Broker sharing revised premium for warehouse headcount.', updatedOn: shiftIso('2026-11-28') },
  },
  'PLN-08': { riskCategory: 'High', eligibility: { categories: [...EMPLOYEE_CATEGORIES], esicRule: 'Only non-ESIC' } },
  'PLN-10': { eligibility: { categories: [...EMPLOYEE_CATEGORIES], esicRule: 'Only non-ESIC' } },
  'PLN-12': { riskCategory: 'Medium', eligibility: { categories: [...EMPLOYEE_CATEGORIES], esicRule: 'Only non-ESIC' } },
};

const EXTRA_PLANS: InsurancePlan[] = [
  {
    id: 'PLN-13',
    client: 'Tata Consultancy Services',
    type: 'WC',
    name: 'TCS NAPS Apprentice Compensation',
    insurer: 'HDFC Ergo',
    tpa: 'Direct (no TPA)',
    policyNo: 'WC/6150/2026/0207',
    sumInsured: 500000,
    premium: 1200,
    employerSharePct: 100,
    spouseCovered: false,
    childrenCovered: 0,
    parentsCovered: false,
    policyStart: '2026-04-01',
    policyEnd: '2027-03-31',
    riskCategory: 'Low',
    eligibility: { categories: ['NAPS Apprentice'], esicRule: 'Any' },
    legalEntityId: 'le-academy',
  },
  {
    id: 'PLN-14',
    client: 'Infosys Technologies',
    type: 'GPA',
    name: 'Infosys Accident Cover',
    insurer: 'Bajaj Allianz',
    tpa: 'Direct (no TPA)',
    policyNo: 'GPA/7715/2026/0330',
    sumInsured: 1000000,
    premium: 1300,
    employerSharePct: 100,
    spouseCovered: false,
    childrenCovered: 0,
    parentsCovered: false,
    policyStart: '2026-04-01',
    policyEnd: '2027-03-31',
    eligibility: { categories: [...EMPLOYEE_CATEGORIES], esicRule: 'Any' },
  },
  {
    id: 'PLN-15',
    client: 'Wipro Digital',
    type: 'GPA',
    name: 'Wipro Legacy Accident Cover',
    insurer: 'Tata AIG',
    tpa: 'Direct (no TPA)',
    policyNo: 'GPA/1021/2025/0118',
    sumInsured: 800000,
    premium: 1100,
    employerSharePct: 100,
    spouseCovered: false,
    childrenCovered: 0,
    parentsCovered: false,
    policyStart: '2025-03-01',
    policyEnd: '2026-02-28',
    active: false,
    eligibility: { categories: ['Permanent', 'Contract'], esicRule: 'Any' },
    renewal: { status: 'Lapsed', notes: 'Replaced by the Wipro Digital health plan; accident cover not renewed.', updatedOn: '2026-03-05' },
  },
];

const buildSeedPlans = (): InsurancePlan[] =>
  [...INITIAL_PLANS, ...EXTRA_PLANS].map((p) => ({ ...p, eligibility: p.eligibility ?? defaultEligibility(p.type), ...(EXTRAS[p.id] ?? {}) }));

const seed = (): InsuranceState => ({ plans: buildSeedPlans(), enrolments: buildInitialEnrolments(MOCK_CANDIDATES) });

const load = (): InsuranceState => {
  const raw = safeGetItem(STORAGE_KEY);
  if (raw) {
    try {
      const p = JSON.parse(raw) as InsuranceState;
      if (p && Array.isArray(p.plans) && Array.isArray(p.enrolments)) return p;
    } catch {
      // fall back to demo data
    }
  }
  return seed();
};

let state: InsuranceState = load();
const listeners = new Set<() => void>();
const commit = (next: InsuranceState) => {
  state = next;
  safeSetItem(STORAGE_KEY, JSON.stringify(next));
  listeners.forEach((l) => l());
};
const subscribe = (l: () => void) => {
  listeners.add(l);
  return () => listeners.delete(l);
};
export const useInsuranceData = (): InsuranceState => useSyncExternalStore(subscribe, () => state);
export const getInsuranceData = (): InsuranceState => state;

/**
 * Same shape as two `useState` hooks, for the existing Compliance -> Insurance tab. When that tab replaces a plan with its
 * own (older, smaller) shape, the Assets & Insurance fields of that plan are kept.
 */
export const useInsuranceStateCompat = (): {
  plans: InsurancePlan[];
  enrolments: Enrolment[];
  setPlans: Dispatch<SetStateAction<InsurancePlan[]>>;
  setEnrolments: Dispatch<SetStateAction<Enrolment[]>>;
} => {
  const s = useInsuranceData();
  return {
    plans: s.plans,
    enrolments: s.enrolments,
    setPlans: (v) => {
      const next = typeof v === 'function' ? v(state.plans) : v;
      const prev = new Map(state.plans.map((p) => [p.id, p]));
      commit({ ...state, plans: next.map((p) => ({ ...prev.get(p.id), ...p })) });
    },
    setEnrolments: (v) => commit({ ...state, enrolments: typeof v === 'function' ? v(state.enrolments) : v }),
  };
};

/* ------------------------------------------------------------------ */
/* Eligibility, health, coverage                                        */
/* ------------------------------------------------------------------ */

export const getEsicLimit = (): number => state.esicWageLimit ?? ESIC_WAGE_LIMIT;
export const esicLimitOf = (s: InsuranceState): number => s.esicWageLimit ?? ESIC_WAGE_LIMIT;

export const isPlanActive = (p: InsurancePlan) => p.active !== false;
export const planEligibility = (p: InsurancePlan): PlanEligibility => p.eligibility ?? defaultEligibility(p.type);

/** Why an employee is not eligible for a plan (empty list = eligible). */
export const ineligibleReasons = (plan: InsurancePlan, emp: Pick<Employee, 'clientName' | 'category' | 'grossMonthly'>): string[] => ineligibleReasonsWith(plan, emp, isEsicCovered(emp, getEsicLimit()));

/** Same rules, with the "covered by ESIC" answer supplied (a job opening decides it from the client's ESIC rule). */
export const ineligibleReasonsWith = (plan: InsurancePlan, emp: Pick<Employee, 'clientName' | 'category'>, esic: boolean): string[] => {
  const out: string[] = [];
  const el = planEligibility(plan);
  if (emp.clientName !== plan.client) out.push(`Plan is for ${plan.client}`);
  if (!el.categories.includes(emp.category)) out.push(`${emp.category} employees are not covered`);
  if (el.esicRule === 'Only non-ESIC' && esic) out.push('Covered under ESIC (gross within the ESIC limit)');
  if (el.esicRule === 'Only ESIC-covered' && !esic) out.push('Not covered under ESIC');
  return out;
};

export const coverageStatusOf = (enrolments: Enrolment[], planId: string, candidateId?: string): EnrolStatus | 'Not enrolled' =>
  enrolments.find((e) => e.planId === planId && e.candidateId === candidateId)?.status ?? 'Not enrolled';

export const planDisplayHealth = (p: InsurancePlan): { status: 'Active' | 'Expiring soon' | 'Expired' | 'Inactive'; daysLeft: number } => {
  const h = policyHealth(p);
  return isPlanActive(p) ? h : { status: 'Inactive', daysLeft: h.daysLeft };
};

/* ------------------------------------------------------------------ */
/* Services                                                             */
/* ------------------------------------------------------------------ */

export type Result<T = undefined> = { ok: true; data?: T } | { ok: false; error: string };
const ok = <T,>(data?: T): Result<T> => ({ ok: true, data });
const fail = (error: string): Result<never> => ({ ok: false, error });
const same = (a: string, b: string) => a.trim().toLowerCase() === b.trim().toLowerCase();
const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;
const guard = (role: AppRole): Result<never> | null => (canManageInsurance(role) ? null : fail(VIEW_ONLY_MESSAGE));
let seq = 0;

export type PlanInput = Omit<InsurancePlan, 'id' | 'documents' | 'renewalHistory' | 'renewal' | 'active'> & { active?: boolean };

const validatePlan = (i: PlanInput, id?: string): string | null => {
  if (!i.client) return 'Select the client.';
  if (!getClientData().clients.some((c) => c.name === i.client)) return 'Client not found in Client Management.';
  if (!['GMC', 'GPA', 'WC'].includes(i.type)) return 'Select the plan type.';
  if (!i.name.trim()) return 'Plan name is required.';
  if (state.plans.some((p) => p.id !== id && p.client === i.client && p.type === i.type && same(p.name, i.name))) return 'This client already has a plan of this type with the same name.';
  if (!i.insurer) return 'Select the insurer.';
  if (!i.policyNo.trim()) return 'Policy number is required.';
  if (!/^[A-Za-z0-9][A-Za-z0-9\-_/ ]{3,39}$/.test(i.policyNo.trim())) return 'Policy number may use letters, digits and - _ / only (4 to 40 characters).';
  if (state.plans.some((p) => p.id !== id && same(p.policyNo, i.policyNo))) return 'This policy number is already used by another plan.';
  if (!Number.isFinite(i.sumInsured) || i.sumInsured <= 0 || i.sumInsured > 100_000_000) return 'Coverage amount must be greater than 0.';
  if (!Number.isFinite(i.premium) || i.premium < 0) return 'Premium cannot be negative.';
  if (!Number.isFinite(i.employerSharePct) || i.employerSharePct < 0 || i.employerSharePct > 100) return 'Employer share must be between 0 and 100%.';
  if (!DATE_RE.test(i.policyStart) || !DATE_RE.test(i.policyEnd)) return 'Enter the policy start and end dates.';
  if (i.policyEnd <= i.policyStart) return 'Policy end date must be after the start date.';
  const el = i.eligibility;
  if (!el || el.categories.length === 0) return 'Select at least one employee category the plan covers.';
  if (!el.categories.every((c) => EMPLOYEE_CATEGORIES.includes(c)) || !ESIC_RULES.includes(el.esicRule)) return 'Invalid eligibility settings.';
  if (i.type === 'WC' && (!i.riskCategory || !RISK_CATEGORIES.includes(i.riskCategory))) return "Select the risk category for a Workmen's Compensation plan.";
  if (i.type === 'GMC' && i.childrenCovered < 0) return 'Children covered cannot be negative.';
  return null;
};

const clean = (i: PlanInput): PlanInput => ({
  ...i,
  name: i.name.trim(),
  policyNo: i.policyNo.trim().toUpperCase(),
  spouseCovered: i.type === 'GMC' ? i.spouseCovered : false,
  childrenCovered: i.type === 'GMC' ? i.childrenCovered : 0,
  parentsCovered: i.type === 'GMC' ? i.parentsCovered : false,
  tpa: i.type === 'GMC' ? i.tpa : 'Direct (no TPA)',
  riskCategory: i.type === 'WC' ? i.riskCategory : undefined,
});

const nextPlanId = () => `PLN-${String(Math.max(0, ...state.plans.map((p) => Number(p.id.replace(/\D/g, '')) || 0)) + 1).padStart(2, '0')}`;

const savePlan = (input: PlanInput, role: AppRole, id?: string): Result<InsurancePlan> => {
  const g = guard(role);
  if (g) return g;
  const error = validatePlan(input, id);
  if (error) return fail(error);
  const base = clean(input);
  if (id) {
    const cur = state.plans.find((p) => p.id === id);
    if (!cur) return fail('Plan not found.');
    const next = { ...cur, ...base, id } as InsurancePlan;
    commit({ ...state, plans: state.plans.map((p) => (p.id === id ? next : p)) });
    return ok(next);
  }
  const item = { ...base, id: nextPlanId(), active: true, documents: [], renewalHistory: [], renewal: { status: 'Not started', notes: '', updatedOn: todayIso() } } as InsurancePlan;
  commit({ ...state, plans: [...state.plans, item] });
  return ok(item);
};

const setPlanActive = (id: string, active: boolean, role: AppRole): Result => {
  const g = guard(role);
  if (g) return g;
  const cur = state.plans.find((p) => p.id === id);
  if (!cur) return fail('Plan not found.');
  commit({ ...state, plans: state.plans.map((p) => (p.id === id ? { ...p, active } : p)) });
  return ok();
};

export interface RenewalInput {
  status: RenewalStatus;
  notes: string;
  newPolicyNo?: string;
  newEnd?: string;
  premium?: number;
}

const renewPlan = (id: string, input: RenewalInput, role: AppRole): Result => {
  const g = guard(role);
  if (g) return g;
  const cur = state.plans.find((p) => p.id === id);
  if (!cur) return fail('Plan not found.');
  if (!RENEWAL_STATUSES.includes(input.status)) return fail('Select the renewal status.');
  if (input.notes.length > 300) return fail('Notes must be 300 characters or fewer.');
  const renewal: PlanRenewal = { status: input.status, notes: input.notes.trim(), updatedOn: todayIso() };
  if (input.status !== 'Renewed') {
    commit({ ...state, plans: state.plans.map((p) => (p.id === id ? { ...p, renewal } : p)) });
    return ok();
  }
  const newNo = (input.newPolicyNo ?? '').trim().toUpperCase();
  if (!newNo) return fail('Enter the renewed policy number.');
  if (state.plans.some((p) => p.id !== id && same(p.policyNo, newNo))) return fail('This policy number is already used by another plan.');
  if (!input.newEnd || !DATE_RE.test(input.newEnd)) return fail('Enter the new policy end date.');
  if (input.newEnd <= cur.policyEnd) return fail('The new end date must be after the current end date.');
  if (input.newEnd > addDaysIso(cur.policyEnd, 366 * 3)) return fail('The renewed term cannot be longer than 3 years.');
  if (input.premium !== undefined && (!Number.isFinite(input.premium) || input.premium < 0)) return fail('Premium cannot be negative.');
  const record = { on: todayIso(), by: ACTORS[role].name, previousPolicyNo: cur.policyNo, previousStart: cur.policyStart, previousEnd: cur.policyEnd, newPolicyNo: newNo, newEnd: input.newEnd };
  commit({
    ...state,
    plans: state.plans.map((p) =>
      p.id === id
        ? { ...p, policyNo: newNo, policyStart: addDaysIso(cur.policyEnd, 1), policyEnd: input.newEnd!, premium: input.premium ?? p.premium, active: true, renewal, renewalHistory: [record, ...(p.renewalHistory ?? [])] }
        : p
    ),
  });
  return ok();
};

export const DOC_EXTENSIONS = ['pdf', 'png', 'jpg', 'jpeg', 'docx', 'xlsx'];
export const DOC_MAX_KB = 5 * 1024;

const addDocument = (planId: string, file: { name: string; sizeKb: number }, kind: PolicyDocKind, role: AppRole): Result<string> => {
  const g = guard(role);
  if (g) return g;
  const cur = state.plans.find((p) => p.id === planId);
  if (!cur) return fail('Plan not found.');
  const ext = file.name.split('.').pop()?.toLowerCase() ?? '';
  if (!DOC_EXTENSIONS.includes(ext)) return fail(`Upload a ${DOC_EXTENSIONS.join(', ').toUpperCase()} file.`);
  if (file.sizeKb <= 0) return fail('The file is empty.');
  if (file.sizeKb > DOC_MAX_KB) return fail('The file is larger than 5 MB.');
  const docs = cur.documents ?? [];
  if (docs.length >= 12) return fail('A plan can hold at most 12 documents. Remove one first.');
  if (docs.some((d) => d.kind === kind && same(d.name, file.name))) return fail('A document with this name and type is already attached.');
  const doc: PolicyDocument = { id: `doc-${Date.now().toString(36)}${seq++}`, name: file.name, kind, sizeKb: file.sizeKb, uploadedBy: ACTORS[role].name, at: new Date().toISOString() };
  commit({ ...state, plans: state.plans.map((p) => (p.id === planId ? { ...p, documents: [doc, ...docs] } : p)) });
  return ok(doc.id);
};

const removeDocument = (planId: string, docId: string, role: AppRole): Result => {
  const g = guard(role);
  if (g) return g;
  commit({ ...state, plans: state.plans.map((p) => (p.id === planId ? { ...p, documents: (p.documents ?? []).filter((d) => d.id !== docId) } : p)) });
  return ok();
};

export interface EnrolInput {
  candidateId: string;
  planId: string;
  status: EnrolStatus;
  dependants: Enrolment['dependants'];
  optOutReason?: string;
}

/** Enrol / update an employee, checking plan state and eligibility (the Compliance tab enrols without these checks). */
const saveEnrolment = (input: EnrolInput, employee: Employee, role: AppRole, existingId?: string): Result => {
  const g = guard(role);
  if (g) return g;
  const plan = state.plans.find((p) => p.id === input.planId);
  if (!plan) return fail('Plan not found.');
  if (!isPlanActive(plan)) return fail('This plan is deactivated and not open for enrolment.');
  if (input.status === 'Enrolled' && policyHealth(plan).status === 'Expired') return fail('This policy has expired. Renew it before enrolling employees.');
  if (input.status !== 'Opted-out') {
    const reasons = ineligibleReasons(plan, employee);
    if (reasons.length) return fail(`${employee.name} is not eligible: ${reasons.join('; ')}.`);
  }
  if (input.status === 'Opted-out' && !(input.optOutReason ?? '').trim()) return fail('Enter the reason for opting out.');
  const dupe = state.enrolments.find((e) => e.candidateId === input.candidateId && e.planId === input.planId && e.id !== existingId);
  if (dupe) return fail('This employee already has an enrolment in this plan.');
  const next: Enrolment = {
    id: existingId ?? `ENR-${input.candidateId}-${input.planId}`,
    candidateId: input.candidateId,
    planId: input.planId,
    status: input.status,
    dependants: input.status === 'Opted-out' ? [] : input.dependants,
    enrolledOn: input.status === 'Enrolled' ? state.enrolments.find((e) => e.id === existingId)?.enrolledOn ?? todayIso() : undefined,
    optOutReason: input.status === 'Opted-out' ? input.optOutReason : undefined,
    updatedBy: ACTORS[role].name,
  };
  commit({ ...state, enrolments: existingId ? state.enrolments.map((e) => (e.id === existingId ? next : e)) : [...state.enrolments, next] });
  return ok();
};

const setEsicLimit = (limit: number, role: AppRole): Result => {
  if (role !== 'admin') return fail('Only an Admin can change the ESIC wage limit.');
  if (!Number.isInteger(limit) || limit < 10000 || limit > 100000) return fail('The ESIC wage limit must be a whole number between 10,000 and 1,00,000.');
  commit({ ...state, esicWageLimit: limit });
  return ok();
};

export const insuranceService = { setEsicLimit, savePlan, setPlanActive, renewPlan, addDocument, removeDocument, saveEnrolment };
