import { ACTORS } from '../../context/RoleContext';
import type { Vacancy, VacancyEvent } from '../../data/mockClientData';
import { todayIso } from '../../utils/today';
import type { AppRole } from '../hr-ops/hrOps.config';
import { getInsuranceData, useInsuranceData } from '../assets-insurance/insurance/insuranceStore';
import { getBilling, useBilling } from '../contracts/billingStore';
import { getContracts, useContracts } from '../contracts/contractsStore';
import { getLegalData, useLegalData } from '../legal/legalStore';
import { getComplianceRules, useComplianceRules } from '../compliance/complianceRuleStore';
import { getClientData, patchVacancies, useClientData } from './clientStore';
import { draftOf, evaluateJob, type JobContext, type JobDraft, type JobEvaluation } from './jobCompliance';
import { getJobRules, useJobRules } from './vacancyRules';

/** Job-opening services. Every function re-checks the role (Admin and HR manage, only Admin approves, HRBP views). */

export type Result<T = undefined> = { ok: true; data?: T } | { ok: false; error: string };
const ok = <T,>(data?: T): Result<T> => ({ ok: true, data });
const fail = (error: string): Result<never> => ({ ok: false, error });

export const canManageVacancies = (role: AppRole) => role === 'admin' || role === 'hr';
export const canApproveVacancies = (role: AppRole) => role === 'admin';
const NO_MANAGE = 'Your role can view job openings but not change them.';

/** Fresh context from every master. The hook re-renders the caller when any of them changes. */
export const getJobContext = (): JobContext => {
  const c = getClientData();
  const r = getComplianceRules();
  return { clients: c.clients, locations: c.locations, legal: getLegalData(), contracts: getContracts(), billing: getBilling(), esicRules: r.esicRules, pfRules: r.pfRules, pfClients: r.pfClients, plans: getInsuranceData().plans, rules: getJobRules(), today: todayIso() };
};
export const useJobContext = (): JobContext => {
  const c = useClientData();
  const legal = useLegalData();
  const contracts = useContracts();
  const billing = useBilling();
  const r = useComplianceRules();
  const ins = useInsuranceData();
  const rules = useJobRules();
  return { clients: c.clients, locations: c.locations, legal, contracts, billing, esicRules: r.esicRules, pfRules: r.pfRules, pfClients: r.pfClients, plans: ins.plans, rules, today: todayIso() };
};
export const evaluateVacancy = (d: JobDraft): JobEvaluation => evaluateJob(d, getJobContext());


export interface VacancyForm {
  clientId: string;
  locationId: string;
  name: string;
  code: string;
  designation: string;
  department: string;
  description: string;
  skills: string[];
  employmentType: JobDraft['employmentType'];
  legalEntityId: string;
  openings: number;
  filled: number;
  ctcAnnual: number;
  salaryMin: number;
  salaryMax: number;
  stipend: number;
  wageStructure: string;
  skillCategory: string;
}

const event = (by: string, action: string, note = ''): VacancyEvent => ({ id: `ev-${Date.now().toString(36)}${Math.random().toString(36).slice(2, 5)}`, at: new Date().toISOString(), by, action, note });
const find = (id: string) => getClientData().vacancies.find((v) => v.id === id);
const patch = (id: string, fn: (v: Vacancy) => Vacancy) => patchVacancies((list) => list.map((v) => (v.id === id ? fn(v) : v)));
const draftOfForm = (f: VacancyForm): JobDraft => ({ clientId: f.clientId, locationId: f.locationId, name: f.name, openings: f.openings, filled: f.filled, employmentType: f.employmentType, legalEntityId: f.legalEntityId, ctcAnnual: f.ctcAnnual, salaryMin: f.salaryMin, salaryMax: f.salaryMax, stipend: f.stipend, wageStructure: f.wageStructure, skillCategory: f.skillCategory });

const basicErrors = (f: VacancyForm, id: string | null): string | null => {
  const data = getClientData();
  if (!f.clientId) return 'Select a client.';
  if (!f.locationId) return 'Select a location.';
  const loc = data.locations.find((l) => l.id === f.locationId);
  if (!loc || loc.clientId !== f.clientId) return 'The selected location does not belong to this client.';
  if (!f.name.trim()) return 'Job title is required.';
  if (!f.employmentType) return 'Select the employment type.';
  if (!Number.isInteger(f.openings) || f.openings < 1 || f.openings > 10000) return 'Approved headcount must be a whole number between 1 and 10000.';
  if (!Number.isInteger(f.filled) || f.filled < 0) return 'Filled positions must be a whole number, zero or more.';
  if (f.filled > f.openings) return 'Filled positions cannot be more than the approved headcount.';
  if (data.vacancies.some((v) => v.id !== id && v.clientId === f.clientId && v.locationId === f.locationId && v.name.trim().toLowerCase() === f.name.trim().toLowerCase() && v.status !== 'Closed' && v.status !== 'Filled')) return 'An open vacancy with this job title already exists for the selected location.';
  if (!f.stipend && f.salaryMin > f.salaryMax && f.salaryMax > 0) return 'Minimum salary cannot be more than the maximum salary.';
  const code = f.code.trim();
  if (code && data.vacancies.some((v) => v.id !== id && (v.code ?? '').toLowerCase() === code.toLowerCase())) return `Job code ${code} is already used.`;
  for (const [label, n] of [['CTC', f.ctcAnnual], ['Minimum salary', f.salaryMin], ['Maximum salary', f.salaryMax], ['Stipend', f.stipend]] as const) if (!Number.isFinite(n) || n < 0) return `${label} cannot be negative.`;
  return null;
};

const nextCode = () => {
  const max = getClientData().vacancies.reduce((m, v) => Math.max(m, Number((v.code ?? '').replace(/\D/g, '')) || 0), 1000);
  return `JO-${max + 1}`;
};

const statusAfterEdit = (v: Vacancy, ev: JobEvaluation): Pick<Vacancy, 'status' | 'approval'> | { error: string } => {
  // an opening that is live must stay valid; a change that needs approval sends it back for approval
  if (v.status === 'Open' || v.status === 'On Hold') {
    if (ev.errors.length) return { error: ev.errors[0] };
    if (ev.approvalReasons.length && v.approval?.status !== 'Approved') return { status: 'Pending Approval', approval: { status: 'Pending', reasons: ev.approvalReasons, by: '', at: '', note: '' } };
  }
  return { status: v.status, approval: v.approval };
};

const save = (form: VacancyForm, id: string | null, role: AppRole): Result<Vacancy> => {
  if (!canManageVacancies(role)) return fail(NO_MANAGE);
  const error = basicErrors(form, id);
  if (error) return fail(error);
  const actor = ACTORS[role].name;
  const common = {
    clientId: form.clientId,
    locationId: form.locationId,
    name: form.name.trim(),
    openings: form.openings,
    designation: form.designation.trim(),
    department: form.department,
    description: form.description.trim(),
    skills: form.skills.map((s) => s.trim()).filter(Boolean),
    employmentType: form.employmentType || undefined,
    legalEntityId: form.legalEntityId,
    filled: form.filled,
    ctcAnnual: form.ctcAnnual,
    salaryMin: form.salaryMin,
    salaryMax: form.salaryMax,
    stipend: form.stipend,
    wageStructure: form.wageStructure as Vacancy['wageStructure'],
    skillCategory: form.skillCategory as Vacancy['skillCategory'],
  };
  if (!id) {
    const v: Vacancy = {
      ...common,
      id: `vac-${Date.now().toString(36)}${Math.random().toString(36).slice(2, 5)}`,
      status: 'Draft',
      createdOn: todayIso(),
      code: form.code.trim() || nextCode(),
      approval: { status: 'Not submitted', reasons: [], by: '', at: '', note: '' },
      events: [event(actor, 'Created as draft')],
    };
    patchVacancies((list) => [v, ...list]);
    return ok(v);
  }
  const cur = find(id);
  if (!cur) return fail('This vacancy no longer exists.');
  if (cur.status === 'Closed' || cur.status === 'Filled') return fail(`A ${cur.status.toLowerCase()} vacancy cannot be edited. Reopen it first.`);
  const next = { ...cur, ...common, code: form.code.trim() || cur.code };
  const after = statusAfterEdit(next, evaluateJob(draftOf(next), getJobContext()));
  if ('error' in after) return fail(after.error);
  const filledNow = next.filled !== undefined && next.filled >= next.openings;
  const updated: Vacancy = { ...next, ...after, status: filledNow && after.status === 'Open' ? 'Filled' : after.status, events: [...(cur.events ?? []), event(actor, after.status !== cur.status ? `Edited, moved to ${after.status}` : 'Edited')] };
  patchVacancies((list) => list.map((v) => (v.id === id ? updated : v)));
  return ok(updated);
};

/** Check everything and either open the vacancy or send it for approval. */
const submit = (id: string, role: AppRole): Result<Vacancy['status']> => {
  if (!canManageVacancies(role)) return fail(NO_MANAGE);
  const v = find(id);
  if (!v) return fail('This vacancy no longer exists.');
  if (v.status !== 'Draft') return fail(`Only a draft can be published. This vacancy is ${v.status}.`);
  const ev = evaluateJob(draftOf(v), getJobContext());
  if (ev.errors.length) return fail(`Fix before publishing: ${ev.errors[0]}${ev.errors.length > 1 ? ` (+${ev.errors.length - 1} more)` : ''}`);
  const actor = ACTORS[role].name;
  const at = new Date().toISOString();
  if (ev.approvalReasons.length) {
    patch(id, (x) => ({ ...x, status: 'Pending Approval', approval: { status: 'Pending', reasons: ev.approvalReasons, by: actor, at, note: '' }, events: [...(x.events ?? []), event(actor, 'Submitted for approval', ev.approvalReasons.join(' '))] }));
    return ok('Pending Approval');
  }
  patch(id, (x) => ({ ...x, status: 'Open', approval: { status: 'Auto-approved', reasons: [], by: actor, at, note: '' }, events: [...(x.events ?? []), event(actor, 'Published', 'No approval needed; all checks passed')] }));
  return ok('Open');
};

const approve = (id: string, note: string, role: AppRole): Result => {
  if (!canApproveVacancies(role)) return fail('Only an Admin can approve a vacancy.');
  const v = find(id);
  if (!v || v.status !== 'Pending Approval') return fail('This vacancy is not waiting for approval.');
  const ev = evaluateJob(draftOf(v), getJobContext());
  if (ev.errors.length) return fail(`Cannot approve while configuration is missing: ${ev.errors[0]}`);
  const actor = ACTORS[role].name;
  patch(id, (x) => ({ ...x, status: 'Open', approval: { status: 'Approved', reasons: x.approval?.reasons ?? [], by: actor, at: new Date().toISOString(), note: note.trim() }, events: [...(x.events ?? []), event(actor, 'Approved and opened', note.trim())] }));
  return ok();
};

const reject = (id: string, reason: string, role: AppRole): Result => {
  if (!canApproveVacancies(role)) return fail('Only an Admin can reject a vacancy.');
  if (!reason.trim()) return fail('Enter the reason for rejecting.');
  const v = find(id);
  if (!v || v.status !== 'Pending Approval') return fail('This vacancy is not waiting for approval.');
  const actor = ACTORS[role].name;
  patch(id, (x) => ({ ...x, status: 'Draft', approval: { status: 'Rejected', reasons: x.approval?.reasons ?? [], by: actor, at: new Date().toISOString(), note: reason.trim() }, events: [...(x.events ?? []), event(actor, 'Approval rejected', reason.trim())] }));
  return ok();
};

const hold = (id: string, reason: string, role: AppRole): Result => {
  if (!canManageVacancies(role)) return fail(NO_MANAGE);
  if (!reason.trim()) return fail('Enter the reason for putting this vacancy on hold.');
  const v = find(id);
  if (!v || v.status !== 'Open') return fail('Only an open vacancy can be put on hold.');
  patch(id, (x) => ({ ...x, status: 'On Hold', holdReason: reason.trim(), events: [...(x.events ?? []), event(ACTORS[role].name, 'Put on hold', reason.trim())] }));
  return ok();
};

const resume = (id: string, role: AppRole): Result => {
  if (!canManageVacancies(role)) return fail(NO_MANAGE);
  const v = find(id);
  if (!v || v.status !== 'On Hold') return fail('Only a vacancy on hold can be resumed.');
  const ev = evaluateJob(draftOf(v), getJobContext());
  if (ev.errors.length) return fail(`Cannot resume: ${ev.errors[0]}`);
  patch(id, (x) => ({ ...x, status: 'Open', holdReason: '', events: [...(x.events ?? []), event(ACTORS[role].name, 'Resumed')] }));
  return ok();
};

const close = (id: string, reason: string, role: AppRole): Result => {
  if (!canManageVacancies(role)) return fail(NO_MANAGE);
  if (!reason.trim()) return fail('Enter the reason for closing this vacancy.');
  const v = find(id);
  if (!v || v.status === 'Closed') return fail('This vacancy is already closed.');
  patch(id, (x) => ({ ...x, status: 'Closed', closeReason: reason.trim(), events: [...(x.events ?? []), event(ACTORS[role].name, 'Closed', reason.trim())] }));
  return ok();
};

/** A closed or filled vacancy goes back to Draft and must be published (and re-checked) again. */
const reopen = (id: string, role: AppRole): Result => {
  if (!canManageVacancies(role)) return fail(NO_MANAGE);
  const v = find(id);
  if (!v || (v.status !== 'Closed' && v.status !== 'Filled')) return fail('Only a closed or filled vacancy can be reopened.');
  patch(id, (x) => ({ ...x, status: 'Draft', closeReason: '', approval: { status: 'Not submitted', reasons: [], by: '', at: '', note: '' }, events: [...(x.events ?? []), event(ACTORS[role].name, 'Reopened as draft')] }));
  return ok();
};

/** Record how many positions are filled. Reaching the headcount marks it Filled; dropping below reopens it. */
const setFilled = (id: string, filled: number, role: AppRole): Result => {
  if (!canManageVacancies(role)) return fail(NO_MANAGE);
  const v = find(id);
  if (!v) return fail('This vacancy no longer exists.');
  if (v.status !== 'Open' && v.status !== 'Filled' && v.status !== 'On Hold') return fail('Filled positions can be recorded only on an open, on-hold or filled vacancy.');
  if (!Number.isInteger(filled) || filled < 0) return fail('Filled positions must be a whole number, zero or more.');
  if (filled > v.openings) return fail(`Filled positions cannot be more than the approved headcount (${v.openings}).`);
  const status = filled >= v.openings ? 'Filled' : v.status === 'Filled' ? 'Open' : v.status;
  patch(id, (x) => ({ ...x, filled, status, events: [...(x.events ?? []), event(ACTORS[role].name, status !== v.status ? `Filled updated to ${filled}, now ${status}` : `Filled updated to ${filled}`)] }));
  return ok();
};

const remove = (id: string, role: AppRole): Result => {
  if (!canManageVacancies(role)) return fail(NO_MANAGE);
  const v = find(id);
  if (!v) return fail('This vacancy no longer exists.');
  if (v.status !== 'Draft') return fail('Only a draft can be deleted. Close the vacancy instead.');
  patchVacancies((list) => list.filter((x) => x.id !== id));
  return ok();
};

export const vacancyService = { save, submit, approve, reject, hold, resume, close, reopen, setFilled, remove };
