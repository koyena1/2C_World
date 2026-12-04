import { useSyncExternalStore, type Dispatch, type SetStateAction } from 'react';
import { industryBgvFor } from '../clients/industryBgv';
import { ACTORS } from '../../context/RoleContext';
import { FORM_DEFS, buildInitialSubmissions, submissionKey, type FormDef, type FormStatus, type FormSubmission } from '../../data/mockComplianceFormsData';
import { MOCK_CANDIDATES } from '../../data/mockOnboardingData';
import type { Candidate } from '../../types/onboarding';
import { safeGetItem, safeSetItem } from '../../utils/storage';
import { addDaysIso, todayIso } from '../../utils/today';
import { accessFor, type AppRole } from '../hr-ops/hrOps.config';

/**
 * Compliance data layer for BGV Management and the Onboarding Compliance Pack (frontend only, API-ready).
 * Also holds the statutory form submissions so Forms, BGV and the Pack agree. Persisted to localStorage.
 */

/* ------------------------------------------------------------------ */
/* Types                                                                */
/* ------------------------------------------------------------------ */

export const BGV_CHECK_TYPES = ['Identity', 'Address', 'Education', 'Employment', 'Criminal', 'Reference'] as const;
export type BgvCheckType = (typeof BGV_CHECK_TYPES)[number];
export const BGV_CHECK_LABEL: Record<BgvCheckType, string> = {
  Identity: 'Identity (Aadhaar and PAN)',
  Address: 'Address verification',
  Education: 'Education',
  Employment: 'Employment history',
  Criminal: 'Criminal record',
  Reference: 'Reference check',
};
export const BGV_VENDORS = ['AuthBridge', 'First Advantage', 'IDfy', 'Onfido India'];

export type BgvCheckStatus = 'Not initiated' | 'In progress' | 'Clear' | 'Discrepancy' | 'Unable to verify';
export const BGV_CHECK_STATUSES: BgvCheckStatus[] = ['Not initiated', 'In progress', 'Clear', 'Discrepancy', 'Unable to verify'];
export const isDone = (s: BgvCheckStatus) => s === 'Clear' || s === 'Discrepancy' || s === 'Unable to verify';

export interface BgvCheck {
  type: BgvCheckType;
  status: BgvCheckStatus;
  vendor: string;
  initiatedOn: string;
  dueOn: string;
  completedOn: string;
  remarks: string;
  /** Name of the verification report attached (file content is not stored in this demo). */
  report: string;
  updatedBy: string;
}

export type BgvApprovalStatus = 'Not submitted' | 'Pending approval' | 'Approved' | 'Approved with exceptions' | 'Rejected';
export interface BgvApproval {
  status: BgvApprovalStatus;
  by: string;
  at: string;
  note: string;
}

export interface BgvCase {
  id: string;
  candidateId: string;
  client: string;
  /** Turnaround in days that applied when the case was opened. */
  tatDays: number;
  checks: BgvCheck[];
  approval: BgvApproval;
  createdOn: string;
  createdBy: string;
}

/** Configurable business rule: which checks a client's BGV package contains and how long each may take. client '*' is the default. */
export interface BgvRule {
  client: string;
  checks: BgvCheckType[];
  tatDays: number;
}

export interface PackRules {
  /** The onboarding pack can be approved only after BGV is approved. */
  requireBgv: boolean;
  /** ...and only after every uploaded document is verified. */
  requireDocuments: boolean;
}

export type DocStatus = 'Verified' | 'Pending Review' | 'Rejected';
export interface DocOverlay {
  status: DocStatus;
  by: string;
  at: string;
  remarks: string;
}

export interface PackApproval {
  status: 'Approved' | 'Rejected';
  by: string;
  at: string;
  note: string;
}

interface ComplianceState {
  bgvCases: Record<string, BgvCase>;
  bgvRules: BgvRule[];
  packRules: PackRules;
  docs: Record<string, DocOverlay>;
  pack: Record<string, PackApproval>;
  forms: Record<string, FormSubmission>;
}

export const NO_BGV_STATUSES = ['Dropout', 'Offer Dropped'];

/* ------------------------------------------------------------------ */
/* Demo data                                                            */
/* ------------------------------------------------------------------ */

const DEFAULT_RULES: BgvRule[] = [
  { client: '*', checks: ['Identity', 'Address', 'Education', 'Employment'], tatDays: 7 },
  { client: 'HDFC Bank Ltd', checks: ['Identity', 'Address', 'Education', 'Employment', 'Criminal', 'Reference'], tatDays: 10 },
  { client: 'Larsen & Toubro Ltd', checks: ['Identity', 'Address', 'Criminal'], tatDays: 5 },
  { client: 'Flipkart Internet Pvt Ltd', checks: ['Identity', 'Address', 'Criminal'], tatDays: 5 },
];

/**
 * The package for a client: its own rule first, then (only when `useIndustry` is set, i.e. for a NEW case) the Active industry template
 * from Clients Industry, then the default. A client's own rule always wins, and saved cases keep the checks they were opened with.
 */
export const ruleFor = (rules: BgvRule[], client: string, useIndustry = false): BgvRule => {
  const own = rules.find((r) => r.client === client);
  if (own) return own;
  if (useIndustry) {
    const ind = industryBgvFor(client);
    const checks = ind ? BGV_CHECK_TYPES.filter((t) => ind.checks.includes(t)) : [];
    if (ind && checks.length) return { client, checks, tatDays: ind.tatDays };
  }
  return rules.find((r) => r.client === '*') ?? DEFAULT_RULES[0];
};

const blankCheck = (type: BgvCheckType): BgvCheck => ({ type, status: 'Not initiated', vendor: BGV_VENDORS[BGV_CHECK_TYPES.indexOf(type) % BGV_VENDORS.length], initiatedOn: '', dueOn: '', completedOn: '', remarks: '', report: '', updatedBy: '' });

const buildSeed = (): ComplianceState => {
  const today = todayIso();
  const rules = DEFAULT_RULES;
  const bgvCases: Record<string, BgvCase> = {};
  const joined = MOCK_CANDIDATES.filter((c) => c.joiningStatus === 'Joined');
  joined.forEach((c, i) => {
    if (i % 5 === 4) return; // some employees have no BGV case yet
    const rule = ruleFor(rules, c.clientName);
    const pattern = i % 5; // 0 approved, 1 in progress, 2 discrepancy, 3 pending approval, (4 none)
    const opened = addDaysIso(today, -(4 + (i % 6)));
    const checks = rule.checks.map((type, ti): BgvCheck => {
      const base = { ...blankCheck(type), initiatedOn: opened, dueOn: addDaysIso(opened, rule.tatDays), updatedBy: 'Priya Nair' };
      const done = (status: BgvCheckStatus, remarks = ''): BgvCheck => ({ ...base, status, completedOn: addDaysIso(opened, 2 + ti), remarks, report: `${type}_report_${c.id}.pdf` });
      if (pattern === 0 || pattern === 3) return done('Clear');
      if (pattern === 2) return type === 'Education' || ti === 1 ? done('Discrepancy', 'Degree certificate year does not match the university record.') : done('Clear');
      // pattern 1: in progress, the later checks still running (one case breaches TAT)
      return ti < 2 ? done('Clear') : { ...base, status: 'In progress', dueOn: i % 10 === 1 ? addDaysIso(today, -2) : addDaysIso(today, 3) };
    });
    bgvCases[c.id] = {
      id: `BGV-${1000 + i}`,
      candidateId: c.id,
      client: c.clientName,
      tatDays: rule.tatDays,
      checks,
      approval:
        pattern === 0
          ? { status: 'Approved', by: 'Ananya (Ops Lead)', at: addDaysIso(opened, 6), note: '' }
          : pattern === 3
            ? { status: 'Pending approval', by: 'Priya Nair', at: addDaysIso(today, -1), note: '' }
            : { status: 'Not submitted', by: '', at: '', note: '' },
      createdOn: opened,
      createdBy: 'Priya Nair',
    };
  });
  return { bgvCases, bgvRules: rules, packRules: { requireBgv: true, requireDocuments: true }, docs: {}, pack: {}, forms: buildInitialSubmissions(MOCK_CANDIDATES) };
};

const STORAGE_KEY = '2coms_compliance_v1';

const load = (): ComplianceState => {
  const raw = safeGetItem(STORAGE_KEY);
  if (raw) {
    try {
      const p = JSON.parse(raw) as ComplianceState;
      if (p && p.bgvCases && Array.isArray(p.bgvRules) && p.forms) {
        // Forms added after this data was saved (e.g. CLRA, NAPS) get their starting rows.
        return { ...p, forms: { ...buildInitialSubmissions(MOCK_CANDIDATES), ...p.forms } };
      }
    } catch {
      // fall back to demo data
    }
  }
  return buildSeed();
};

let state: ComplianceState = load();
const listeners = new Set<() => void>();
const commit = (next: ComplianceState) => {
  state = next;
  safeSetItem(STORAGE_KEY, JSON.stringify(next));
  listeners.forEach((l) => l());
};
const subscribe = (l: () => void) => {
  listeners.add(l);
  return () => listeners.delete(l);
};
export const useComplianceData = (): ComplianceState => useSyncExternalStore(subscribe, () => state);
export const getComplianceData = (): ComplianceState => state;

/** Form submissions behave like the `useState` the Forms tab used before, but are shared and persisted. */
export const useFormSubmissionsCompat = (): [Record<string, FormSubmission>, Dispatch<SetStateAction<Record<string, FormSubmission>>>] => {
  const s = useComplianceData();
  return [s.forms, (v) => commit({ ...state, forms: typeof v === 'function' ? v(state.forms) : v })];
};

/* ------------------------------------------------------------------ */
/* Derived: BGV and onboarding pack                                     */
/* ------------------------------------------------------------------ */

export type BgvOverall = 'Not started' | 'In progress' | 'Discrepancy' | 'Clear';

export const bgvOverall = (c?: BgvCase): BgvOverall => {
  if (!c) return 'Not started';
  if (c.checks.some((k) => k.status === 'Discrepancy' || k.status === 'Unable to verify')) return c.checks.every((k) => isDone(k.status)) ? 'Discrepancy' : 'In progress';
  return c.checks.every((k) => k.status === 'Clear') ? 'Clear' : 'In progress';
};

export const bgvTatBreached = (c: BgvCase, today = todayIso()) => c.checks.some((k) => !isDone(k.status) && k.status === 'In progress' && k.dueOn && k.dueOn < today);
export const bgvProgress = (c: BgvCase) => ({ done: c.checks.filter((k) => isDone(k.status)).length, total: c.checks.length });

export const PACK_JOINING = ['Joined', 'Verification In Progress', 'Offer Accepted'];

export type PackStatus = 'Not started' | 'In progress' | 'Ready for approval' | 'Approved' | 'Rejected';

export interface Readiness {
  forms: { def: FormDef; status: FormStatus }[];
  docs: { id: string; name: string; category: string; status: DocStatus }[];
  bgv?: BgvCase;
  formsOk: boolean;
  docsOk: boolean;
  bgvOk: boolean;
  blockers: string[];
  ready: boolean;
  status: PackStatus;
}

export const packReadiness = (c: Candidate, s: ComplianceState): Readiness => {
  const forms = FORM_DEFS.filter((f) => f.appliesTo(c)).map((def) => ({ def, status: (s.forms[submissionKey(c.id, def.id)]?.status ?? 'Not started') as FormStatus }));
  const docs = c.documents.map((d) => ({ id: d.id, name: d.name, category: d.category, status: s.docs[`${c.id}:${d.id}`]?.status ?? d.status }));
  const bgv = s.bgvCases[c.id];
  const formsOk = forms.every((f) => f.status === 'Verified');
  const docsOk = docs.every((d) => d.status === 'Verified');
  const bgvOk = !!bgv && (bgv.approval.status === 'Approved' || bgv.approval.status === 'Approved with exceptions');
  const blockers: string[] = [];
  const pendingForms = forms.filter((f) => f.status !== 'Verified').length;
  if (pendingForms) blockers.push(`${pendingForms} statutory form${pendingForms === 1 ? '' : 's'} not verified`);
  if (s.packRules.requireDocuments) {
    const pendingDocs = docs.filter((d) => d.status !== 'Verified').length;
    if (pendingDocs) blockers.push(`${pendingDocs} document${pendingDocs === 1 ? '' : 's'} not verified`);
  }
  if (s.packRules.requireBgv && !bgvOk) blockers.push(!bgv ? 'BGV has not been started' : `BGV is ${bgv.approval.status.toLowerCase()}`);
  const ready = blockers.length === 0;
  const approval = s.pack[c.id];
  const started = forms.some((f) => f.status !== 'Not started') || docs.some((d) => d.status === 'Verified') || !!bgv;
  const status: PackStatus = approval?.status === 'Approved' && ready ? 'Approved' : approval?.status === 'Rejected' ? 'Rejected' : ready ? 'Ready for approval' : started ? 'In progress' : 'Not started';
  return { forms, docs, bgv, formsOk, docsOk, bgvOk, blockers, ready, status };
};

/* ------------------------------------------------------------------ */
/* Services                                                             */
/* ------------------------------------------------------------------ */

export type Result<T = undefined> = { ok: true; data?: T } | { ok: false; error: string };
const ok = <T,>(data?: T): Result<T> => ({ ok: true, data });
const fail = (error: string): Result<never> => ({ ok: false, error });
const VIEW_ONLY = 'Your role has view-only access to BGV and onboarding compliance.';
const canManage = (role: AppRole) => accessFor('bgv', role) === 'manage';
const who = (role: AppRole) => ACTORS[role].name;
let seq = 0;

const patchCase = (candId: string, fn: (c: BgvCase) => BgvCase) => commit({ ...state, bgvCases: { ...state.bgvCases, [candId]: fn(state.bgvCases[candId]) } });

const startBgv = (candidate: Pick<Candidate, 'id' | 'clientName' | 'joiningStatus'>, role: AppRole): Result<BgvCase> => {
  if (!canManage(role)) return fail(VIEW_ONLY);
  if (NO_BGV_STATUSES.includes(candidate.joiningStatus)) return fail('BGV cannot be started for a candidate who dropped out.');
  if (state.bgvCases[candidate.id]) return fail('A BGV case already exists for this employee.');
  const rule = ruleFor(state.bgvRules, candidate.clientName, true);
  const today = todayIso();
  const item: BgvCase = {
    id: `BGV-${Date.now().toString(36).toUpperCase()}${seq++}`,
    candidateId: candidate.id,
    client: candidate.clientName,
    tatDays: rule.tatDays,
    checks: rule.checks.map((type) => ({ ...blankCheck(type), status: 'In progress', initiatedOn: today, dueOn: addDaysIso(today, rule.tatDays), updatedBy: who(role) })),
    approval: { status: 'Not submitted', by: '', at: '', note: '' },
    createdOn: today,
    createdBy: who(role),
  };
  commit({ ...state, bgvCases: { ...state.bgvCases, [candidate.id]: item } });
  return ok(item);
};

export interface CheckPatch {
  status: BgvCheckStatus;
  vendor: string;
  remarks: string;
  report: string;
}

const updateCheck = (candId: string, type: BgvCheckType, p: CheckPatch, role: AppRole): Result => {
  if (!canManage(role)) return fail(VIEW_ONLY);
  const c = state.bgvCases[candId];
  if (!c) return fail('BGV case not found.');
  if (c.approval.status === 'Approved' || c.approval.status === 'Approved with exceptions') return fail('This BGV is approved. An Admin must reopen it before checks can change.');
  if (c.approval.status === 'Pending approval') return fail('This BGV is waiting for approval. Ask the approver to reject it, or wait for the decision.');
  const k = c.checks.find((x) => x.type === type);
  if (!k) return fail('Check not found.');
  if (!BGV_CHECK_STATUSES.includes(p.status)) return fail('Select a valid status.');
  if (!BGV_VENDORS.includes(p.vendor)) return fail('Select the verification vendor.');
  if ((p.status === 'Discrepancy' || p.status === 'Unable to verify') && p.remarks.trim().length < 5) return fail(`Enter remarks (at least 5 characters) explaining the ${p.status === 'Discrepancy' ? 'discrepancy' : 'gap'}.`);
  if (p.remarks.length > 300) return fail('Remarks must be 300 characters or fewer.');
  if (p.status === 'Clear' && !p.report.trim()) return fail('Attach the verification report before marking a check Clear.');
  const today = todayIso();
  const started = p.status !== 'Not initiated';
  patchCase(candId, (cur) => ({
    ...cur,
    // Editing a rejected case sends it back to "not submitted" so it can be resubmitted.
    approval: cur.approval.status === 'Rejected' ? { status: 'Not submitted', by: '', at: '', note: '' } : cur.approval,
    checks: cur.checks.map((x) =>
      x.type === type
        ? {
            ...x,
            status: p.status,
            vendor: p.vendor,
            remarks: p.remarks.trim(),
            report: p.report.trim(),
            initiatedOn: started ? x.initiatedOn || today : '',
            dueOn: started ? x.dueOn || addDaysIso(x.initiatedOn || today, cur.tatDays) : '',
            completedOn: isDone(p.status) ? (isDone(x.status) ? x.completedOn || today : today) : '',
            updatedBy: who(role),
          }
        : x
    ),
  }));
  return ok();
};

const submitBgv = (candId: string, role: AppRole): Result => {
  if (!canManage(role)) return fail(VIEW_ONLY);
  const c = state.bgvCases[candId];
  if (!c) return fail('BGV case not found.');
  if (c.approval.status === 'Pending approval') return fail('This BGV is already waiting for approval.');
  if (c.approval.status === 'Approved' || c.approval.status === 'Approved with exceptions') return fail('This BGV is already approved.');
  const open = c.checks.filter((k) => !isDone(k.status)).length;
  if (open) return fail(`${open} check${open === 1 ? ' is' : 's are'} still open. Complete every check before sending for approval.`);
  patchCase(candId, (cur) => ({ ...cur, approval: { status: 'Pending approval', by: who(role), at: todayIso(), note: '' } }));
  return ok();
};

const decideBgv = (candId: string, decision: 'approve' | 'exceptions' | 'reject', note: string, role: AppRole): Result => {
  if (role !== 'admin') return fail('Only an Admin can approve or reject a BGV case.');
  const c = state.bgvCases[candId];
  if (!c) return fail('BGV case not found.');
  if (c.approval.status !== 'Pending approval') return fail('Only a BGV case that is pending approval can be decided.');
  const clean = c.checks.every((k) => k.status === 'Clear');
  if (decision === 'approve' && !clean) return fail('Some checks are not Clear. Use "Approve with exceptions" and record why, or reject the case.');
  if (decision === 'exceptions') {
    if (clean) return fail('Every check is Clear, so no exception is needed. Approve normally.');
    if (note.trim().length < 10) return fail('Record why the discrepancies are acceptable (at least 10 characters).');
  }
  if (decision === 'reject' && note.trim().length < 5) return fail('Enter the reason for rejecting (at least 5 characters).');
  const status: BgvApprovalStatus = decision === 'approve' ? 'Approved' : decision === 'exceptions' ? 'Approved with exceptions' : 'Rejected';
  patchCase(candId, (cur) => ({ ...cur, approval: { status, by: who(role), at: todayIso(), note: note.trim() } }));
  return ok();
};

const reopenBgv = (candId: string, role: AppRole): Result => {
  if (role !== 'admin') return fail('Only an Admin can reopen an approved BGV case.');
  const c = state.bgvCases[candId];
  if (!c) return fail('BGV case not found.');
  if (c.approval.status !== 'Approved' && c.approval.status !== 'Approved with exceptions') return fail('Only an approved case can be reopened.');
  patchCase(candId, (cur) => ({ ...cur, approval: { status: 'Not submitted', by: '', at: '', note: '' } }));
  return ok();
};

const saveBgvRules = (rules: BgvRule[], role: AppRole): Result => {
  if (role !== 'admin') return fail('Only an Admin can change the BGV rules.');
  if (!rules.some((r) => r.client === '*')) return fail('Keep the default rule that applies to clients without their own package.');
  const seen = new Set<string>();
  for (const r of rules) {
    if (seen.has(r.client)) return fail(`"${r.client === '*' ? 'Default' : r.client}" appears twice.`);
    seen.add(r.client);
    if (r.checks.length === 0) return fail(`Select at least one check for ${r.client === '*' ? 'the default package' : r.client}.`);
    if (!Number.isInteger(r.tatDays) || r.tatDays < 1 || r.tatDays > 60) return fail(`Turnaround for ${r.client === '*' ? 'the default package' : r.client} must be 1 to 60 days.`);
  }
  commit({ ...state, bgvRules: rules });
  return ok();
};

const savePackRules = (rules: PackRules, role: AppRole): Result => {
  if (role !== 'admin') return fail('Only an Admin can change the onboarding pack rules.');
  commit({ ...state, packRules: rules });
  return ok();
};

const verifyDoc = (candId: string, docId: string, status: DocStatus, remarks: string, role: AppRole): Result => {
  if (!canManage(role)) return fail(VIEW_ONLY);
  if (status === 'Rejected' && remarks.trim().length < 5) return fail('Enter why the document is rejected (at least 5 characters).');
  commit({ ...state, docs: { ...state.docs, [`${candId}:${docId}`]: { status, by: who(role), at: todayIso(), remarks: remarks.trim() } } });
  return ok();
};

const decidePack = (c: Candidate, decision: 'approve' | 'reject', note: string, role: AppRole): Result => {
  if (!canManage(role)) return fail(VIEW_ONLY);
  const r = packReadiness(c, state);
  if (decision === 'approve') {
    if (!r.ready) return fail(`Cannot approve yet: ${r.blockers.join('; ')}.`);
  } else if (note.trim().length < 5) return fail('Enter the reason for rejecting (at least 5 characters).');
  commit({ ...state, pack: { ...state.pack, [c.id]: { status: decision === 'approve' ? 'Approved' : 'Rejected', by: who(role), at: todayIso(), note: note.trim() } } });
  return ok();
};

const resetPack = (candId: string, role: AppRole): Result => {
  if (!canManage(role)) return fail(VIEW_ONLY);
  const next = { ...state.pack };
  delete next[candId];
  commit({ ...state, pack: next });
  return ok();
};

export const complianceService = { startBgv, updateCheck, submitBgv, decideBgv, reopenBgv, saveBgvRules, savePackRules, verifyDoc, decidePack, resetPack };
export const canManageBgv = canManage;
