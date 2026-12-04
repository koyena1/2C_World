import React, { useMemo, useState } from 'react';
import { AlertTriangle, Briefcase, CheckCircle2, HelpCircle, ShieldCheck, XCircle } from 'lucide-react';
import { SelectMenu } from '../../components/ui/SelectMenu';
import { useRole } from '../../context/RoleContext';
import { EMPLOYMENT_TYPES, JOB_DEPARTMENTS, SKILL_CATEGORIES, WAGE_STRUCTURES, type Vacancy } from '../../data/mockClientData';
import { fmtInr } from '../contracts/billingLogic';
import { clientName, locationName, useClientData } from './clientStore';
import { Field, FormError, Modal, SidePanel, StatusChip, Switch, formatDate } from './ClientUi';
import { draftOf, evaluateJob, isStipendRole, type ComplianceCheck, type JobDraft, type JobEvaluation } from './jobCompliance';
import { canManageVacancies, useJobContext, vacancyService, type VacancyForm } from './vacancyWorkflow';
import { DEFAULT_JOB_RULES, saveJobRules, useJobRules, type JobRules } from './vacancyRules';

const OUTCOME_TONE: Record<ComplianceCheck['outcome'], string> = { Applicable: 'tone-good', 'Not applicable': 'tone-muted', Unverified: 'tone-warn' };
const OUTCOME_ICON = { Applicable: CheckCircle2, 'Not applicable': XCircle, Unverified: HelpCircle } as const;
const STATE_TONE = { ok: 'tone-good', warn: 'tone-warn', missing: 'tone-bad' } as const;

/** PF / ESIC / GMC cards, with anything that could not be verified clearly flagged. */
export const CheckCards: React.FC<{ checks: ComplianceCheck[] }> = ({ checks }) => (
  <div className="grid grid-cols-1 sm:grid-cols-3 gap-2" data-testid="compliance-checks">
    {checks.map((c) => {
      const Icon = OUTCOME_ICON[c.outcome];
      return (
        <div key={c.key} className="cc-card p-3 space-y-1.5" data-check={c.key} data-outcome={c.outcome}>
          <div className="flex items-center justify-between gap-2">
            <span className="cc-title text-xs font-bold">{c.key}</span>
            <span className={`${OUTCOME_TONE[c.outcome]} tone-chip rounded-full px-2 py-0.5 text-[10px] font-semibold flex items-center gap-1`}>
              <Icon className="w-3 h-3" />
              {c.outcome === 'Unverified' ? 'Unverified' : c.outcome}
            </span>
          </div>
          <p className="cc-title text-[11px] font-semibold">{c.result}</p>
          <p className="cc-muted text-[11px] leading-relaxed">{c.detail}</p>
          {c.unverified.length > 0 && (
            <ul className="text-[11px] list-disc pl-4 space-y-0.5" style={{ color: 'var(--cc-warn, #b45309)' }}>
              {c.unverified.map((u) => (
                <li key={u}>To confirm: {u}</li>
              ))}
            </ul>
          )}
        </div>
      );
    })}
  </div>
);

const Issues: React.FC<{ title: string; items: string[]; tone: 'bad' | 'warn' | 'info'; id: string }> = ({ title, items, tone, id }) =>
  items.length === 0 ? null : (
    <div className={`tone-${tone} tone-chip rounded-lg px-3 py-2 text-[11px]`} data-testid={id}>
      <p className="font-bold flex items-center gap-1.5">
        <AlertTriangle className="w-3.5 h-3.5" /> {title} ({items.length})
      </p>
      <ul className="list-disc pl-5 mt-1 space-y-0.5">
        {items.map((m) => (
          <li key={m}>{m}</li>
        ))}
      </ul>
    </div>
  );

/** Validation summary + live checks + inherited rules for one evaluation. */
export const EvaluationView: React.FC<{ ev: JobEvaluation }> = ({ ev }) => {
  const groups = Array.from(new Set(ev.inherited.map((i) => i.group)));
  return (
    <div className="space-y-3">
      <Issues id="issues-errors" title="Missing or invalid: must be fixed before publishing" items={ev.errors} tone="bad" />
      <Issues id="issues-approval" title="Approval needed before this can open" items={ev.approvalReasons} tone="info" />
      <Issues id="issues-warnings" title="Compliance mismatches and warnings" items={ev.warnings} tone="warn" />
      {ev.errors.length === 0 && ev.approvalReasons.length === 0 && ev.warnings.length === 0 && (
        <div className="tone-good tone-chip rounded-lg px-3 py-2 text-[11px] font-semibold flex items-center gap-1.5" data-testid="issues-clear">
          <ShieldCheck className="w-3.5 h-3.5" /> All checks passed. No approval is needed.
        </div>
      )}
      <div>
        <h4 className="cc-title text-xs font-bold mb-1.5">Live compliance check</h4>
        <CheckCards checks={ev.checks} />
      </div>
      <div>
        <h4 className="cc-title text-xs font-bold mb-1.5">Inherited rules (read-only)</h4>
        <p className="cc-muted text-[11px] mb-2">Fetched from Client Management, Legal &amp; Tax Entities, Contracts &amp; Billing and Compliance. Change them there, not here.</p>
        {ev.inherited.length === 0 ? (
          <p className="cc-muted text-[11px]">Select a client and location to see the rules that apply.</p>
        ) : (
          <div className="space-y-2" data-testid="inherited-rules">
            {groups.map((g) => (
              <div key={g}>
                <p className="cc-muted text-[10px] uppercase tracking-wide font-bold mb-1">{g}</p>
                <div className="space-y-1">
                  {ev.inherited
                    .filter((i) => i.group === g)
                    .map((i) => (
                      <div key={`${g}-${i.label}`} className="flex items-start justify-between gap-3 text-[11px]">
                        <span className="cc-title font-medium min-w-0">{i.label}</span>
                        <span className={`${STATE_TONE[i.state]} tone-chip rounded px-1.5 py-0.5 text-right`}>{i.value}</span>
                      </div>
                    ))}
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
};

/* ---------------------------------------------------------------- */

const num = (s: string) => (s.trim() === '' ? 0 : Number(s));
const toForm = (v: Vacancy | null, presetClient?: string) => ({
  clientId: v?.clientId ?? presetClient ?? '',
  locationId: v?.locationId ?? '',
  name: v?.name ?? '',
  code: v?.code ?? '',
  designation: v?.designation ?? '',
  department: v?.department ?? '',
  description: v?.description ?? '',
  skills: (v?.skills ?? []).join(', '),
  employmentType: (v?.employmentType ?? '') as JobDraft['employmentType'],
  legalEntityId: v?.legalEntityId ?? '',
  openings: String(v?.openings ?? 1),
  filled: String(v?.filled ?? 0),
  ctcAnnual: v?.ctcAnnual ? String(v.ctcAnnual) : '',
  salaryMin: v?.salaryMin ? String(v.salaryMin) : '',
  salaryMax: v?.salaryMax ? String(v.salaryMax) : '',
  stipend: v?.stipend ? String(v.stipend) : '',
  wageStructure: v?.wageStructure ?? '',
  skillCategory: v?.skillCategory ?? '',
});

export const VacancyDialog: React.FC<{ vacancy: Vacancy | null; presetClient?: string; onClose: () => void; onSaved: (msg: string) => void }> = ({ vacancy, presetClient, onClose, onSaved }) => {
  const { role } = useRole();
  const data = useClientData();
  const ctx = useJobContext();
  const [f, setF] = useState(() => toForm(vacancy, presetClient));
  const [error, setError] = useState<string | null>(null);
  const set = <K extends keyof typeof f>(k: K, v: (typeof f)[K]) => setF((p) => ({ ...p, [k]: v }));

  const clients = data.clients.filter((c) => c.status === 'Active' || c.id === vacancy?.clientId);
  const locations = data.locations.filter((l) => l.clientId === f.clientId && (l.status === 'Active' || l.id === vacancy?.locationId));
  const stipend = isStipendRole(f.employmentType);

  const draft: JobDraft = useMemo(
    () => ({ clientId: f.clientId, locationId: f.locationId, name: f.name, openings: num(f.openings), filled: num(f.filled), employmentType: f.employmentType, legalEntityId: f.legalEntityId, ctcAnnual: num(f.ctcAnnual), salaryMin: num(f.salaryMin), salaryMax: num(f.salaryMax), stipend: num(f.stipend), wageStructure: f.wageStructure, skillCategory: f.skillCategory }),
    [f],
  );
  const ev = useMemo(() => evaluateJob(draft, ctx), [draft, ctx]);
  const entityDefault = ev.entityInherited ? ev.entityName : '';
  const remaining = Math.max(0, draft.openings - draft.filled);
  const editable = !vacancy || vacancy.status === 'Draft' || vacancy.status === 'Open' || vacancy.status === 'On Hold' || vacancy.status === 'Pending Approval';

  const form = (): VacancyForm => ({ ...f, openings: num(f.openings), filled: num(f.filled), ctcAnnual: stipend ? 0 : num(f.ctcAnnual), salaryMin: stipend ? 0 : num(f.salaryMin), salaryMax: stipend ? 0 : num(f.salaryMax), stipend: stipend ? num(f.stipend) : 0, skills: f.skills.split(',') });

  const doSave = (publish: boolean) => {
    setError(null);
    const res = vacancyService.save(form(), vacancy?.id ?? null, role);
    if (!res.ok) return setError(res.error);
    const id = res.data?.id ?? vacancy?.id ?? '';
    if (publish) {
      const pub = vacancyService.submit(id, role);
      if (!pub.ok) {
        setError(`Saved as draft, but it could not be published. ${pub.error}`);
        return;
      }
      onSaved(pub.data === 'Open' ? `"${f.name.trim()}" is open for hiring.` : `"${f.name.trim()}" sent for approval.`);
    } else onSaved(vacancy ? `Job opening "${f.name.trim()}" updated.` : `Job opening "${f.name.trim()}" saved as a draft.`);
    onClose();
  };

  return (
    <Modal
      title={vacancy ? `Edit Job Opening${vacancy.code ? ` · ${vacancy.code}` : ''}` : 'Add Job Opening'}
      subtitle="Role, headcount and pay, checked live against PF, ESIC and GMC rules"
      icon={<Briefcase className="w-4 h-4" />}
      size="xl"
      onClose={onClose}
      footer={
        <>
          <button type="button" className="cc-btn cc-btn-secondary" onClick={onClose}>
            Cancel
          </button>
          {(!vacancy || vacancy.status === 'Draft') && (
            <>
              <button type="button" className="cc-btn cc-btn-secondary" onClick={() => doSave(false)}>
                Save as draft
              </button>
              <button type="button" className="cc-btn cc-btn-primary" onClick={() => doSave(true)}>
                {ev.approvalReasons.length && !ev.errors.length ? 'Save & submit for approval' : 'Save & publish'}
              </button>
            </>
          )}
          {vacancy && vacancy.status !== 'Draft' && editable && (
            <button type="button" className="cc-btn cc-btn-primary" onClick={() => doSave(false)}>
              Save changes
            </button>
          )}
        </>
      }
    >
      <FormError message={error} />
      <h4 className="cc-title text-xs font-bold">Role &amp; vacancy details</h4>
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        <Field label="Client" required>
          <SelectMenu className="cc-input" aria-label="Client" value={f.clientId} onChange={(e) => setF((p) => ({ ...p, clientId: e.target.value, locationId: '', legalEntityId: '' }))}>
            <option value="">Select client</option>
            {clients.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
              </option>
            ))}
          </SelectMenu>
        </Field>
        <Field label="Location" required hint={f.clientId && locations.length === 0 ? 'This client has no active locations. Add one first.' : undefined}>
          <SelectMenu className="cc-input" aria-label="Location" value={f.locationId} onChange={(e) => set('locationId', e.target.value)} disabled={!f.clientId}>
            <option value="">{f.clientId ? 'Select location' : 'Select a client first'}</option>
            {locations.map((l) => (
              <option key={l.id} value={l.id}>
                {l.name} ({l.city}, {l.state})
              </option>
            ))}
          </SelectMenu>
        </Field>
        <Field label="Job title" required>
          <input className="cc-input" aria-label="Job title" value={f.name} onChange={(e) => set('name', e.target.value)} maxLength={80} placeholder="e.g. Delivery Executive" />
        </Field>
        <Field label="Job code" hint={vacancy ? undefined : 'Leave blank to generate one'}>
          <input className="cc-input" aria-label="Job code" value={f.code} onChange={(e) => set('code', e.target.value)} maxLength={20} placeholder="JO-1001" />
        </Field>
        <Field label="Designation">
          <input className="cc-input" aria-label="Designation" value={f.designation} onChange={(e) => set('designation', e.target.value)} maxLength={60} />
        </Field>
        <Field label="Department">
          <SelectMenu className="cc-input" aria-label="Department" value={f.department} onChange={(e) => set('department', e.target.value)}>
            <option value="">Select department</option>
            {JOB_DEPARTMENTS.map((d) => (
              <option key={d} value={d}>
                {d}
              </option>
            ))}
          </SelectMenu>
        </Field>
        <Field label="Employment type" required>
          <SelectMenu className="cc-input" aria-label="Employment type" value={f.employmentType} onChange={(e) => set('employmentType', e.target.value as JobDraft['employmentType'])}>
            <option value="">Select employment type</option>
            {EMPLOYMENT_TYPES.map((t) => (
              <option key={t} value={t}>
                {t}
              </option>
            ))}
          </SelectMenu>
        </Field>
        <Field label="Hiring legal entity" hint={ev.entityName ? `Default: ${entityDefault || ev.entityName}` : undefined}>
          <SelectMenu className="cc-input" aria-label="Hiring legal entity" value={f.legalEntityId} onChange={(e) => set('legalEntityId', e.target.value)} disabled={!f.clientId}>
            <option value="">Inherit from client / location</option>
            {ctx.legal.entities
              .filter((e) => e.status === 'Active')
              .map((e) => (
                <option key={e.id} value={e.id}>
                  {e.name}
                </option>
              ))}
          </SelectMenu>
        </Field>
      </div>
      <Field label="Job description">
        <textarea className="cc-input !h-20 py-2" aria-label="Job description" value={f.description} onChange={(e) => set('description', e.target.value)} maxLength={600} />
      </Field>
      <Field label="Required skills" hint="Separate with commas">
        <input className="cc-input" aria-label="Required skills" value={f.skills} onChange={(e) => set('skills', e.target.value)} placeholder="e.g. Communication, MS Excel" />
      </Field>

      <h4 className="cc-title text-xs font-bold pt-1">Headcount</h4>
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        <Field label="Approved headcount" required>
          <input className="cc-input" type="number" min={1} max={10000} aria-label="Approved headcount" value={f.openings} onChange={(e) => set('openings', e.target.value)} />
        </Field>
        <Field label="Filled">
          <input className="cc-input" type="number" min={0} aria-label="Filled" value={f.filled} onChange={(e) => set('filled', e.target.value)} />
        </Field>
        <Field label="Remaining vacancies">
          <input className="cc-input" aria-label="Remaining vacancies" value={remaining} readOnly />
        </Field>
        <Field label="Hiring status">
          <input className="cc-input" aria-label="Hiring status" value={vacancy?.status ?? 'Draft'} readOnly />
        </Field>
      </div>

      <h4 className="cc-title text-xs font-bold pt-1">Compensation</h4>
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        {stipend ? (
          <Field label="Monthly stipend (₹)" required>
            <input className="cc-input" type="number" min={0} aria-label="Monthly stipend" value={f.stipend} onChange={(e) => set('stipend', e.target.value)} />
          </Field>
        ) : (
          <>
            <Field label="Annual CTC (₹)" required>
              <input className="cc-input" type="number" min={0} aria-label="Annual CTC" value={f.ctcAnnual} onChange={(e) => set('ctcAnnual', e.target.value)} />
            </Field>
            <Field label="Skill category" hint="Used for the minimum wage check">
              <SelectMenu className="cc-input" aria-label="Skill category" value={f.skillCategory} onChange={(e) => set('skillCategory', e.target.value as typeof f.skillCategory)}>
                {SKILL_CATEGORIES.map((s) => (
                  <option key={s} value={s}>
                    {s || 'Not applicable'}
                  </option>
                ))}
              </SelectMenu>
            </Field>
            <Field label="Monthly salary from (₹)" required>
              <input className="cc-input" type="number" min={0} aria-label="Minimum salary" value={f.salaryMin} onChange={(e) => set('salaryMin', e.target.value)} />
            </Field>
            <Field label="Monthly salary to (₹)" required>
              <input className="cc-input" type="number" min={0} aria-label="Maximum salary" value={f.salaryMax} onChange={(e) => set('salaryMax', e.target.value)} />
            </Field>
          </>
        )}
        <Field label="Wage structure" required>
          <SelectMenu className="cc-input" aria-label="Wage structure" value={f.wageStructure} onChange={(e) => set('wageStructure', e.target.value)}>
            <option value="">Select wage structure</option>
            {WAGE_STRUCTURES.map((w) => (
              <option key={w} value={w}>
                {w}
              </option>
            ))}
          </SelectMenu>
        </Field>
      </div>

      <div className="border-t pt-3" style={{ borderColor: 'var(--cc-divider)' }}>
        <EvaluationView ev={ev} />
      </div>
    </Modal>
  );
};

/* ---------------------------------------------------------------- */

export const VacancyPanel: React.FC<{ vacancy: Vacancy; onClose: () => void }> = ({ vacancy: v, onClose }) => {
  const data = useClientData();
  const ctx = useJobContext();
  const ev = useMemo(() => evaluateJob(draftOf(v), ctx), [v, ctx]);
  const filled = v.filled ?? 0;
  const row = (k: string, val: React.ReactNode) => (
    <div className="flex justify-between gap-3 text-[11px]">
      <span className="cc-muted">{k}</span>
      <span className="cc-title font-medium text-right">{val || '—'}</span>
    </div>
  );
  return (
    <SidePanel title={`${v.name}${v.code ? ` · ${v.code}` : ''}`} subtitle={`${clientName(data, v.clientId)} · ${locationName(data, v.locationId)}`} onClose={onClose} wide>
      <div className="flex flex-wrap items-center gap-2">
        <StatusChip status={v.status} />
        {v.approval && v.approval.status !== 'Not submitted' && <StatusChip status={v.approval.status} />}
      </div>
      {v.status === 'On Hold' && v.holdReason && <p className="tone-warn tone-chip rounded-lg px-3 py-2 text-[11px]">On hold: {v.holdReason}</p>}
      {v.status === 'Closed' && v.closeReason && <p className="tone-muted tone-chip rounded-lg px-3 py-2 text-[11px]">Closed: {v.closeReason}</p>}
      {v.approval?.status === 'Rejected' && <p className="tone-bad tone-chip rounded-lg px-3 py-2 text-[11px]">Approval rejected by {v.approval.by}: {v.approval.note}</p>}
      <div className="space-y-1.5">
        {row('Designation', v.designation)}
        {row('Department', v.department)}
        {row('Employment type', v.employmentType)}
        {row('Hiring legal entity', ev.entityName ? `${ev.entityName}${ev.entityInherited ? ' (inherited)' : ''}` : '')}
        {row('Headcount', `${v.openings} approved · ${filled} filled · ${Math.max(0, v.openings - filled)} remaining`)}
        {isStipendRole(v.employmentType ?? '') ? row('Stipend', v.stipend ? `${fmtInr(v.stipend)} per month` : '') : (
          <>
            {row('Annual CTC', v.ctcAnnual ? fmtInr(v.ctcAnnual) : '')}
            {row('Salary range', v.salaryMax ? `${fmtInr(v.salaryMin ?? 0)} to ${fmtInr(v.salaryMax)} per month` : '')}
          </>
        )}
        {row('Wage structure', v.wageStructure)}
        {row('Skill category', v.skillCategory)}
        {row('Required skills', (v.skills ?? []).join(', '))}
        {row('Created', formatDate(v.createdOn))}
      </div>
      {v.description && <p className="cc-muted text-[11px] leading-relaxed">{v.description}</p>}
      <EvaluationView ev={ev} />
      <div>
        <h4 className="cc-title text-xs font-bold mb-1.5">History</h4>
        <ol className="space-y-1.5" data-testid="vacancy-history">
          {[...(v.events ?? [])].reverse().map((e) => (
            <li key={e.id} className="text-[11px]">
              <span className="cc-title font-semibold">{e.action}</span> <span className="cc-muted">· {e.by} · {formatDate(e.at)}</span>
              {e.note && <p className="cc-muted">{e.note}</p>}
            </li>
          ))}
        </ol>
      </div>
    </SidePanel>
  );
};

/* ---------------------------------------------------------------- */

/** Asks for a reason or a number before an action (hold, close, reject, approve note, filled count). */
export const PromptDialog: React.FC<{ title: string; label: string; initial?: string; required?: boolean; type?: 'text' | 'number'; confirmLabel: string; danger?: boolean; onConfirm: (value: string) => string | null; onClose: () => void }> = ({ title, label, initial = '', required = true, type = 'text', confirmLabel, danger, onConfirm, onClose }) => {
  const [value, setValue] = useState(initial);
  const [error, setError] = useState<string | null>(null);
  const go = () => {
    if (required && !value.trim()) return setError(`${label} is required.`);
    const err = onConfirm(value);
    if (err) setError(err);
    else onClose();
  };
  return (
    <Modal
      title={title}
      onClose={onClose}
      footer={
        <>
          <button type="button" className="cc-btn cc-btn-secondary" onClick={onClose}>
            Cancel
          </button>
          <button type="button" className={danger ? 'cc-btn cc-btn-danger' : 'cc-btn cc-btn-primary'} onClick={go}>
            {confirmLabel}
          </button>
        </>
      }
    >
      <FormError message={error} />
      <Field label={label} required={required}>
        {type === 'number' ? <input className="cc-input" type="number" min={0} aria-label={label} value={value} onChange={(e) => setValue(e.target.value)} /> : <textarea className="cc-input !h-20 py-2" aria-label={label} value={value} onChange={(e) => setValue(e.target.value)} />}
      </Field>
    </Modal>
  );
};

export const HiringRulesDialog: React.FC<{ onClose: () => void; onSaved: (msg: string) => void }> = ({ onClose, onSaved }) => {
  const { role } = useRole();
  const current = useJobRules();
  const [r, setR] = useState<JobRules>(current);
  const [hc, setHc] = useState(String(current.headcountApproval));
  const [ctc, setCtc] = useState(String(current.ctcApproval));
  const [error, setError] = useState<string | null>(null);
  const admin = role === 'admin';
  const save = () => {
    const res = saveJobRules({ ...r, headcountApproval: Number(hc), ctcApproval: Number(ctc) }, role);
    if (!res.ok) return setError(res.error);
    onSaved('Hiring rules saved.');
    onClose();
  };
  const toggle = (k: keyof JobRules, label: string, hint: string) => (
    <div className="flex items-center justify-between gap-3 py-1.5">
      <div className="min-w-0">
        <p className="cc-title text-xs font-semibold">{label}</p>
        <p className="cc-muted text-[11px]">{hint}</p>
      </div>
      <Switch checked={Boolean(r[k])} onChange={(v) => setR((p) => ({ ...p, [k]: v }))} label={label} disabled={!admin} />
    </div>
  );
  return (
    <Modal
      title="Hiring rules"
      subtitle="When a job opening needs approval or is blocked"
      icon={<ShieldCheck className="w-4 h-4" />}
      onClose={onClose}
      footer={
        <>
          <button type="button" className="cc-btn cc-btn-secondary" onClick={onClose}>
            {admin ? 'Cancel' : 'Close'}
          </button>
          {admin && (
            <>
              <button type="button" className="cc-btn cc-btn-secondary" onClick={() => { setR(DEFAULT_JOB_RULES); setHc(String(DEFAULT_JOB_RULES.headcountApproval)); setCtc(String(DEFAULT_JOB_RULES.ctcApproval)); }}>
                Restore defaults
              </button>
              <button type="button" className="cc-btn cc-btn-primary" onClick={save}>
                Save rules
              </button>
            </>
          )}
        </>
      }
    >
      <FormError message={error} />
      {!admin && <p className="tone-info tone-chip rounded-lg px-3 py-2 text-[11px]">Only an Admin can change these rules.</p>}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        <Field label="Approval above headcount" hint="More approved positions than this need approval">
          <input className="cc-input" type="number" min={1} aria-label="Approval above headcount" value={hc} onChange={(e) => setHc(e.target.value)} disabled={!admin} />
        </Field>
        <Field label="Approval above annual CTC (₹)" hint="Per employee">
          <input className="cc-input" type="number" min={0} aria-label="Approval above annual CTC" value={ctc} onChange={(e) => setCtc(e.target.value)} disabled={!admin} />
        </Field>
      </div>
      {toggle('approvalWhenUnverified', 'Approval when a compliance check is unverified', 'PF, ESIC or GMC could not be decided from the rules')}
      {toggle('approvalOnEntityChange', 'Approval when the legal entity is changed', 'A different entity from the client / location')}
      {toggle('requireActiveAgreement', 'Require an active MSA or SOW', 'Block publishing when the client has none')}
      {toggle('blockBelowMinWage', 'Block salary below the minimum wage', 'Otherwise it is only a warning')}
    </Modal>
  );
};

export { canManageVacancies };
