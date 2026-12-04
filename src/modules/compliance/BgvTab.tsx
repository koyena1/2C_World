import React, { useMemo, useRef, useState } from 'react';
import { AlertTriangle, BadgeCheck, CheckCircle2, ClipboardCheck, Download, Eye, FileCheck2, Hourglass, Paperclip, Pencil, Play, Plus, Settings2, ShieldCheck, Trash2 } from 'lucide-react';
import { KpiCard } from '../../components/page/KpiCard';
import { SectionCard } from '../../components/page/SectionCard';
import { SelectMenu } from '../../components/ui/SelectMenu';
import { Toast } from '../../components/ui/Toast';
import { useToast } from '../../hooks/useToast';
import { useRole } from '../../context/RoleContext';
import type { Candidate } from '../../types/onboarding';
import { cn } from '../../utils/cn';
import { todayIso } from '../../utils/today';
import { Chip } from '../dashboard/command-center/shared';
import { useClientData } from '../clients/clientStore';
import { ActionBtn, ConfirmDialog, EmptyRow, exportRowsCsv, Field, FilterBar, FormError, KpiGrid, Modal, PagerBar, SearchBox, SidePanel, formatDate, usePaging } from '../clients/ClientUi';
import { ActionCell, ReadOnlyNote, SortTh, useSort } from '../assets-insurance/ui';
import {
  BGV_CHECK_LABEL,
  BGV_CHECK_STATUSES,
  BGV_CHECK_TYPES,
  BGV_VENDORS,
  NO_BGV_STATUSES,
  PACK_JOINING,
  bgvOverall,
  bgvProgress,
  bgvTatBreached,
  canManageBgv,
  complianceService,
  ruleFor,
  useComplianceData,
  type BgvApprovalStatus,
  type BgvCase,
  type BgvCheck,
  type BgvCheckStatus,
  type BgvCheckType,
  type BgvOverall,
  type BgvRule,
} from './complianceStore';

export const OVERALL_TONE: Record<BgvOverall, 'muted' | 'info' | 'bad' | 'good'> = { 'Not started': 'muted', 'In progress': 'info', Discrepancy: 'bad', Clear: 'good' };
export const APPROVAL_TONE: Record<BgvApprovalStatus, 'muted' | 'warn' | 'good' | 'bad' | 'violet'> = {
  'Not submitted': 'muted',
  'Pending approval': 'warn',
  Approved: 'good',
  'Approved with exceptions': 'violet',
  Rejected: 'bad',
};
const CHECK_TONE: Record<BgvCheckStatus, 'muted' | 'info' | 'good' | 'bad' | 'warn'> = { 'Not initiated': 'muted', 'In progress': 'info', Clear: 'good', Discrepancy: 'bad', 'Unable to verify': 'warn' };
const nameOf = (c: Candidate) => `${c.firstName} ${c.lastName}`.trim();

/* ------------------------------------------------------------------ */
/* Rules (configurable business rules)                                  */
/* ------------------------------------------------------------------ */

export const BgvRulesDialog: React.FC<{ onClose: () => void; onSaved: (m: string) => void }> = ({ onClose, onSaved }) => {
  const { bgvRules } = useComplianceData();
  const { role } = useRole();
  const { clients } = useClientData();
  const readOnly = role !== 'admin';
  const [rules, setRules] = useState<BgvRule[]>(bgvRules.map((r) => ({ ...r, checks: [...r.checks] })));
  const [error, setError] = useState<string | null>(null);
  const patch = (i: number, p: Partial<BgvRule>) => setRules((l) => l.map((r, idx) => (idx === i ? { ...r, ...p } : r)));
  const free = clients.filter((c) => !rules.some((r) => r.client === c.name));

  return (
    <Modal
      title="BGV package rules"
      subtitle="Which checks each client needs and how many days they may take"
      icon={<Settings2 className="w-4 h-4" />}
      size="xl"
      onClose={onClose}
      footer={
        <>
          <button type="button" className="cc-btn cc-btn-secondary" onClick={onClose}>
            {readOnly ? 'Close' : 'Cancel'}
          </button>
          {!readOnly && (
            <button
              type="button"
              className="cc-btn cc-btn-primary"
              onClick={() => {
                const res = complianceService.saveBgvRules(rules, role);
                if (!res.ok) return setError(res.error);
                onSaved('BGV rules saved. They apply to cases started from now on.');
                onClose();
              }}
            >
              Save rules
            </button>
          )}
        </>
      }
    >
      {readOnly && <ReadOnlyNote />}
      <FormError message={error} />
      <p className="cc-muted text-[11px]">A client without its own rule uses the default package. Changes apply to cases started afterwards; open cases keep the package they began with.</p>
      <div className="space-y-2">
        {rules.map((r, i) => (
          <div key={r.client} className="cc-card p-3 space-y-2">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <p className="cc-title text-xs font-bold">{r.client === '*' ? 'Default package' : r.client}</p>
              {!readOnly && r.client !== '*' && (
                <button type="button" className="cc-btn cc-btn-tone tone-bad !h-7 !px-2" aria-label={`Remove rule for ${r.client}`} onClick={() => setRules((l) => l.filter((_, idx) => idx !== i))}>
                  <Trash2 className="w-3 h-3" />
                </button>
              )}
            </div>
            <div className="flex flex-wrap gap-1.5" role="group" aria-label={`Checks for ${r.client === '*' ? 'default' : r.client}`}>
              {BGV_CHECK_TYPES.map((t) => {
                const on = r.checks.includes(t);
                return (
                  <button
                    key={t}
                    type="button"
                    disabled={readOnly}
                    aria-pressed={on}
                    onClick={() => patch(i, { checks: on ? r.checks.filter((x) => x !== t) : [...r.checks, t] })}
                    className={cn('cc-btn cc-btn-secondary !h-8 !px-3 !text-[11px] disabled:opacity-70', on && '!border-[var(--cc-accent)] !text-[var(--cc-accent)] font-bold')}
                  >
                    {t}
                  </button>
                );
              })}
            </div>
            <Field label="Turnaround (days)" className="max-w-[160px]">
              <input className="cc-input" inputMode="numeric" disabled={readOnly} value={r.tatDays} onChange={(e) => patch(i, { tatDays: Number(e.target.value.replace(/\D/g, '').slice(0, 2)) })} aria-label={`Turnaround days for ${r.client === '*' ? 'default' : r.client}`} />
            </Field>
          </div>
        ))}
      </div>
      {!readOnly && free.length > 0 && (
        <div className="flex flex-wrap items-end gap-2">
          <Field label="Add a client rule" className="min-w-[220px]">
            <SelectMenu className="cc-input" value="" onChange={(e) => e.target.value && setRules((l) => [...l, { client: e.target.value, checks: ['Identity', 'Address'], tatDays: 7 }])} aria-label="Add a client rule">
              <option value="">Select client</option>
              {free.map((c) => (
                <option key={c.id} value={c.name}>
                  {c.name}
                </option>
              ))}
            </SelectMenu>
          </Field>
        </div>
      )}
    </Modal>
  );
};

/* ------------------------------------------------------------------ */
/* Update one check                                                     */
/* ------------------------------------------------------------------ */

const CheckDialog: React.FC<{ candidateId: string; check: BgvCheck; onClose: () => void; onSaved: (m: string) => void }> = ({ candidateId, check, onClose, onSaved }) => {
  const { role } = useRole();
  const [status, setStatus] = useState<BgvCheckStatus>(check.status);
  const [vendor, setVendor] = useState(check.vendor);
  const [remarks, setRemarks] = useState(check.remarks);
  const [report, setReport] = useState(check.report);
  const [error, setError] = useState<string | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);
  const needsRemarks = status === 'Discrepancy' || status === 'Unable to verify';

  return (
    <Modal
      title={`Update: ${BGV_CHECK_LABEL[check.type]}`}
      subtitle="Record the verification result and attach the vendor report"
      icon={<FileCheck2 className="w-4 h-4" />}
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
              const res = complianceService.updateCheck(candidateId, check.type, { status, vendor, remarks, report }, role);
              if (!res.ok) return setError(res.error);
              onSaved(`${check.type} check set to ${status}.`);
              onClose();
            }}
          >
            Save check
          </button>
        </>
      }
    >
      <FormError message={error} />
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        <Field label="Result" required>
          <SelectMenu className="cc-input" value={status} onChange={(e) => setStatus(e.target.value as BgvCheckStatus)} aria-label="Check result">
            {BGV_CHECK_STATUSES.map((s) => (
              <option key={s}>{s}</option>
            ))}
          </SelectMenu>
        </Field>
        <Field label="Verification vendor" required>
          <SelectMenu className="cc-input" value={vendor} onChange={(e) => setVendor(e.target.value)} aria-label="Verification vendor">
            {BGV_VENDORS.map((v) => (
              <option key={v}>{v}</option>
            ))}
          </SelectMenu>
        </Field>
        <Field label="Verification report" required={status === 'Clear'} className="sm:col-span-2" hint="Attach the PDF or image from the vendor. Only the file name is kept in this demo.">
          <div className="flex flex-wrap items-center gap-2">
            <input
              ref={fileRef}
              type="file"
              accept=".pdf,.png,.jpg,.jpeg"
              className="sr-only"
              aria-label="Attach verification report"
              onChange={(e) => {
                const f = e.target.files?.[0];
                if (!f) return;
                if (!/\.(pdf|png|jpe?g)$/i.test(f.name)) return setError('Attach a PDF, PNG or JPG report.');
                if (f.size > 5 * 1024 * 1024) return setError('The report is larger than 5 MB.');
                setError(null);
                setReport(f.name);
              }}
            />
            <button type="button" className="cc-btn cc-btn-secondary" onClick={() => fileRef.current?.click()}>
              <Paperclip className="w-3.5 h-3.5" /> {report ? 'Replace report' : 'Attach report'}
            </button>
            {report && <span className="cc-text text-[11px] break-all">{report}</span>}
          </div>
        </Field>
        <Field label="Remarks" required={needsRemarks} className="sm:col-span-2" hint={`${remarks.length}/300`}>
          <textarea className="cc-input !h-20 !py-2 resize-none" value={remarks} onChange={(e) => setRemarks(e.target.value.slice(0, 300))} />
        </Field>
      </div>
    </Modal>
  );
};

/* ------------------------------------------------------------------ */
/* Approval decision                                                    */
/* ------------------------------------------------------------------ */

type Decision = 'approve' | 'exceptions' | 'reject';
const DecisionDialog: React.FC<{ candidateId: string; decision: Decision; onClose: () => void; onDone: (m: string) => void }> = ({ candidateId, decision, onClose, onDone }) => {
  const { role } = useRole();
  const [note, setNote] = useState('');
  const [error, setError] = useState<string | null>(null);
  const title = decision === 'approve' ? 'Approve BGV' : decision === 'exceptions' ? 'Approve with exceptions' : 'Reject BGV';
  return (
    <Modal
      title={title}
      icon={<ClipboardCheck className="w-4 h-4" />}
      onClose={onClose}
      footer={
        <>
          <button type="button" className="cc-btn cc-btn-secondary" onClick={onClose}>
            Cancel
          </button>
          <button
            type="button"
            className={cn('cc-btn', decision === 'reject' ? 'cc-btn-danger' : 'cc-btn-primary')}
            onClick={() => {
              const res = complianceService.decideBgv(candidateId, decision, note, role);
              if (!res.ok) return setError(res.error);
              onDone(decision === 'reject' ? 'BGV rejected and sent back.' : decision === 'exceptions' ? 'BGV approved with exceptions.' : 'BGV approved.');
              onClose();
            }}
          >
            {title}
          </button>
        </>
      }
    >
      <FormError message={error} />
      <Field label={decision === 'reject' ? 'Reason for rejection' : decision === 'exceptions' ? 'Why the discrepancies are acceptable' : 'Note (optional)'} required={decision !== 'approve'} hint={decision === 'reject' ? 'The case goes back to HR to correct and resubmit.' : undefined}>
        <textarea className="cc-input !h-24 !py-2 resize-none" value={note} onChange={(e) => setNote(e.target.value.slice(0, 300))} autoFocus />
      </Field>
    </Modal>
  );
};

/* ------------------------------------------------------------------ */
/* Case panel                                                           */
/* ------------------------------------------------------------------ */

export const BgvCasePanel: React.FC<{ candidate: Candidate; onClose: () => void; onToast: (m: string) => void }> = ({ candidate, onClose, onToast }) => {
  const data = useComplianceData();
  const { role } = useRole();
  const canManage = canManageBgv(role);
  const c = data.bgvCases[candidate.id];
  const [editing, setEditing] = useState<BgvCheck | null>(null);
  const [decision, setDecision] = useState<Decision | null>(null);
  const [reopen, setReopen] = useState(false);
  const rule = ruleFor(data.bgvRules, candidate.clientName);
  if (!c) return null;
  const overall = bgvOverall(c);
  const prog = bgvProgress(c);
  const approved = c.approval.status === 'Approved' || c.approval.status === 'Approved with exceptions';
  const locked = approved || c.approval.status === 'Pending approval';

  const submit = () => {
    const res = complianceService.submitBgv(candidate.id, role);
    onToast(res.ok ? 'BGV sent for approval.' : res.error);
  };

  return (
    <SidePanel title={nameOf(candidate)} subtitle={`${c.id} · ${candidate.clientName} · package of ${c.checks.length} checks`} onClose={onClose} wide>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap gap-1.5">
          <Chip tone={OVERALL_TONE[overall]}>{overall}</Chip>
          <Chip tone={APPROVAL_TONE[c.approval.status]}>{c.approval.status}</Chip>
          {bgvTatBreached(c) && <Chip tone="bad">TAT breached</Chip>}
        </div>
        <div className="flex flex-wrap gap-1.5">
          {canManage && !locked && (
            <button type="button" className="cc-btn cc-btn-primary !h-8" onClick={submit}>
              <ClipboardCheck className="w-3.5 h-3.5" /> Send for approval
            </button>
          )}
          {role === 'admin' && c.approval.status === 'Pending approval' && (
            <>
              <button type="button" className="cc-btn cc-btn-primary !h-8" onClick={() => setDecision('approve')}>
                <CheckCircle2 className="w-3.5 h-3.5" /> Approve
              </button>
              <button type="button" className="cc-btn cc-btn-secondary !h-8" onClick={() => setDecision('exceptions')}>
                Approve with exceptions
              </button>
              <button type="button" className="cc-btn cc-btn-tone tone-bad !h-8" onClick={() => setDecision('reject')}>
                Reject
              </button>
            </>
          )}
          {role === 'admin' && approved && (
            <button type="button" className="cc-btn cc-btn-secondary !h-8" onClick={() => setReopen(true)}>
              Reopen
            </button>
          )}
        </div>
      </div>

      <div className="grid grid-cols-2 gap-3 text-xs">
        {[
          ['Progress', `${prog.done} of ${prog.total} checks done`],
          ['Turnaround', `${c.tatDays} days per check (package rule: ${rule.tatDays})`],
          ['Opened', `${formatDate(c.createdOn)} by ${c.createdBy}`],
          ['Approval', c.approval.at ? `${c.approval.status} · ${c.approval.by} · ${formatDate(c.approval.at)}` : c.approval.status],
        ].map(([l, v]) => (
          <div key={l} className="min-w-0">
            <p className="cc-muted text-[10px] font-bold uppercase tracking-wider">{l}</p>
            <p className="cc-title font-semibold mt-0.5 break-words">{v}</p>
          </div>
        ))}
      </div>
      {c.approval.note && (
        <p className={cn('tone-chip rounded-lg px-3 py-2 text-xs', c.approval.status === 'Rejected' ? 'tone-bad' : 'tone-info')}>
          <strong>{c.approval.status === 'Rejected' ? 'Rejected:' : 'Approver note:'}</strong> {c.approval.note}
        </p>
      )}
      {locked && canManage && <p className="cc-muted text-[11px]">Checks are locked while the case is {approved ? 'approved' : 'waiting for approval'}.</p>}

      <ul className="space-y-2">
        {c.checks.map((k) => (
          <li key={k.type} className="cc-card p-3 text-xs space-y-1.5">
            <div className="flex flex-wrap items-start justify-between gap-2">
              <div className="min-w-0">
                <p className="cc-title font-bold">{BGV_CHECK_LABEL[k.type]}</p>
                <p className="cc-muted text-[11px]">
                  {k.vendor}
                  {k.initiatedOn ? ` · started ${formatDate(k.initiatedOn)}` : ''}
                  {k.dueOn ? ` · due ${formatDate(k.dueOn)}` : ''}
                  {k.completedOn ? ` · done ${formatDate(k.completedOn)}` : ''}
                </p>
              </div>
              <div className="flex items-center gap-1.5">
                {k.status === 'In progress' && k.dueOn && k.dueOn < todayIso() && <Chip tone="bad">Overdue</Chip>}
                <Chip tone={CHECK_TONE[k.status]}>{k.status}</Chip>
              </div>
            </div>
            {k.remarks && <p className="cc-text">“{k.remarks}”</p>}
            {k.report && (
              <p className="cc-muted text-[11px] flex items-center gap-1">
                <Paperclip className="w-3 h-3" /> {k.report}
              </p>
            )}
            {canManage && !locked && (
              <button type="button" className="cc-btn cc-btn-secondary !h-8" onClick={() => setEditing(k)} aria-label={`Update ${k.type} check`}>
                <Pencil className="w-3.5 h-3.5" /> Update
              </button>
            )}
          </li>
        ))}
      </ul>

      {editing && <CheckDialog candidateId={candidate.id} check={editing} onClose={() => setEditing(null)} onSaved={onToast} />}
      {decision && <DecisionDialog candidateId={candidate.id} decision={decision} onClose={() => setDecision(null)} onDone={onToast} />}
      {reopen && (
        <ConfirmDialog
          title="Reopen approved BGV?"
          confirmLabel="Reopen"
          message={<>The approval is withdrawn and checks become editable again. The case must be resubmitted for approval.</>}
          onConfirm={() => {
            const res = complianceService.reopenBgv(candidate.id, role);
            onToast(res.ok ? 'BGV reopened.' : res.error);
          }}
          onClose={() => setReopen(false)}
        />
      )}
    </SidePanel>
  );
};

/* ------------------------------------------------------------------ */
/* Start a case                                                         */
/* ------------------------------------------------------------------ */

const StartDialog: React.FC<{ candidates: Candidate[]; onClose: () => void; onDone: (m: string) => void }> = ({ candidates, onClose, onDone }) => {
  const data = useComplianceData();
  const { role } = useRole();
  const options = candidates.filter((c) => PACK_JOINING.includes(c.joiningStatus) && !data.bgvCases[c.id]);
  const [id, setId] = useState('');
  const [error, setError] = useState<string | null>(null);
  const cand = options.find((c) => c.id === id);
  const rule = cand ? ruleFor(data.bgvRules, cand.clientName, true) : null;
  return (
    <Modal
      title="Start BGV"
      subtitle="Open a background verification case using the client's package"
      icon={<Play className="w-4 h-4" />}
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
              if (!cand) return setError('Select the employee.');
              const res = complianceService.startBgv(cand, role);
              if (!res.ok) return setError(res.error);
              onDone(`BGV started for ${nameOf(cand)}.`);
              onClose();
            }}
          >
            Start BGV
          </button>
        </>
      }
    >
      <FormError message={error} />
      <Field label="Employee" required hint={options.length === 0 ? 'Every eligible employee already has a case.' : 'Employees without a BGV case'}>
        <SelectMenu className="cc-input" value={id} onChange={(e) => setId(e.target.value)} aria-label="Employee for BGV">
          <option value="">Select employee</option>
          {options.map((c) => (
            <option key={c.id} value={c.id}>
              {nameOf(c)} · {c.clientName}
            </option>
          ))}
        </SelectMenu>
      </Field>
      {rule && (
        <p className="cc-text text-[11px]">
          Package for {cand?.clientName}: <strong>{rule.checks.join(', ')}</strong>, {rule.tatDays} days each.
        </p>
      )}
    </Modal>
  );
};

/* ------------------------------------------------------------------ */
/* Tab                                                                  */
/* ------------------------------------------------------------------ */

interface Row {
  cand: Candidate;
  c?: BgvCase;
  overall: BgvOverall;
}

export const BgvTab: React.FC<{ candidates: Candidate[] }> = ({ candidates }) => {
  const data = useComplianceData();
  const { role } = useRole();
  const canManage = canManageBgv(role);
  const { message, showToast, hideToast } = useToast(3500);
  const [search, setSearch] = useState('');
  const [client, setClient] = useState('all');
  const [overall, setOverall] = useState('all');
  const [approval, setApproval] = useState('all');
  const [viewing, setViewing] = useState<string | null>(null);
  const [starting, setStarting] = useState(false);
  const [rules, setRules] = useState(false);

  const all: Row[] = useMemo(
    () => candidates.filter((c) => !NO_BGV_STATUSES.includes(c.joiningStatus) && PACK_JOINING.includes(c.joiningStatus)).map((cand) => ({ cand, c: data.bgvCases[cand.id], overall: bgvOverall(data.bgvCases[cand.id]) })),
    [candidates, data.bgvCases]
  );
  const clients = useMemo(() => [...new Set(all.map((r) => r.cand.clientName))].sort(), [all]);

  const filtered = all.filter((r) => {
    const q = search.trim().toLowerCase();
    return (
      (client === 'all' || r.cand.clientName === client) &&
      (overall === 'all' || r.overall === overall || (overall === 'TAT breached' && r.c && bgvTatBreached(r.c))) &&
      (approval === 'all' || (r.c?.approval.status ?? 'Not started') === approval) &&
      (!q || [nameOf(r.cand), r.cand.id, r.cand.clientCandidateCode ?? ''].some((x) => x.toLowerCase().includes(q)))
    );
  });
  const { sort, toggle, apply } = useSort<Row>(
    { key: 'status', dir: 'asc' },
    {
      employee: (r) => nameOf(r.cand),
      client: (r) => r.cand.clientName,
      progress: (r) => (r.c ? bgvProgress(r.c).done / Math.max(1, bgvProgress(r.c).total) : -1),
      status: (r) => ['Discrepancy', 'In progress', 'Not started', 'Clear'].indexOf(r.overall),
      approval: (r) => r.c?.approval.status ?? 'Not started',
    }
  );
  const rows = apply(filtered);
  const { page, setPage, totalPages, pageItems } = usePaging(rows, `${search}|${client}|${overall}|${approval}|${sort.key}|${sort.dir}`);

  const cases = all.filter((r) => r.c);
  const inProgress = cases.filter((r) => r.overall === 'In progress').length;
  const disc = cases.filter((r) => r.overall === 'Discrepancy').length;
  const tat = cases.filter((r) => r.c && bgvTatBreached(r.c)).length;
  const pending = cases.filter((r) => r.c?.approval.status === 'Pending approval').length;
  const viewCand = candidates.find((c) => c.id === viewing);

  return (
    <div className="space-y-4">
      {!canManage && <ReadOnlyNote />}
      <KpiGrid>
        <KpiCard label="In progress" value={String(inProgress)} detail={`${cases.length} cases, ${all.length - cases.length} not started`} icon={Hourglass} tone="info" />
        <KpiCard label="Discrepancies" value={String(disc)} detail={disc ? 'Needs review' : 'None open'} icon={AlertTriangle} tone={disc ? 'bad' : 'good'} />
        <KpiCard label="TAT breached" value={String(tat)} detail="Past the due date" icon={Hourglass} tone={tat ? 'warn' : 'good'} />
        <KpiCard label="Pending approval" value={String(pending)} detail={pending ? 'Admin to decide' : 'Nothing waiting'} icon={BadgeCheck} tone={pending ? 'warn' : 'good'} />
      </KpiGrid>

      <SectionCard
        title="Background verification"
        subtitle="Identity, address, education, employment, criminal and reference checks per employee"
        action={
          <div className="flex flex-wrap gap-2 justify-end">
            <button type="button" className="cc-btn cc-btn-secondary" onClick={() => setRules(true)}>
              <Settings2 className="w-3.5 h-3.5" /> {role === 'admin' ? 'Package rules' : 'View rules'}
            </button>
            <button
              type="button"
              className="cc-btn cc-btn-secondary"
              onClick={() =>
                exportRowsCsv(
                  'bgv-cases.csv',
                  ['Employee', 'Employee Code', 'Client', 'Case', 'Checks', 'Checks Done', 'Overall', 'Approval', 'Approved By', 'TAT Breached', 'Discrepancies'],
                  rows.map((r) => [
                    nameOf(r.cand),
                    r.cand.clientCandidateCode ?? r.cand.id,
                    r.cand.clientName,
                    r.c?.id ?? '',
                    r.c ? r.c.checks.length : '',
                    r.c ? bgvProgress(r.c).done : '',
                    r.overall,
                    r.c?.approval.status ?? 'Not started',
                    r.c?.approval.by ?? '',
                    r.c && bgvTatBreached(r.c) ? 'Yes' : 'No',
                    r.c ? r.c.checks.filter((k) => k.status === 'Discrepancy' || k.status === 'Unable to verify').map((k) => k.type).join(' / ') : '',
                  ])
                )
              }
            >
              <Download className="w-3.5 h-3.5" /> Export
            </button>
            {canManage && (
              <button type="button" className="cc-btn cc-btn-primary" onClick={() => setStarting(true)}>
                <Plus className="w-3.5 h-3.5" /> Start BGV
              </button>
            )}
          </div>
        }
      >
        <FilterBar className="lg:grid-cols-4">
          <SearchBox value={search} onChange={setSearch} placeholder="Search employee or code" />
          <SelectMenu aria-label="Filter by client" className="cc-input" value={client} onChange={(e) => setClient(e.target.value)}>
            <option value="all">All clients</option>
            {clients.map((c) => (
              <option key={c}>{c}</option>
            ))}
          </SelectMenu>
          <SelectMenu aria-label="Filter by BGV status" className="cc-input" value={overall} onChange={(e) => setOverall(e.target.value)}>
            <option value="all">All BGV statuses</option>
            <option>Not started</option>
            <option>In progress</option>
            <option>Discrepancy</option>
            <option>Clear</option>
            <option>TAT breached</option>
          </SelectMenu>
          <SelectMenu aria-label="Filter by approval" className="cc-input" value={approval} onChange={(e) => setApproval(e.target.value)}>
            <option value="all">All approval states</option>
            <option>Not started</option>
            <option>Not submitted</option>
            <option>Pending approval</option>
            <option>Approved</option>
            <option>Approved with exceptions</option>
            <option>Rejected</option>
          </SelectMenu>
        </FilterBar>

        <div className="cc-table-wrap">
          <table className="cc-table min-w-[980px]">
            <thead>
              <tr>
                <SortTh label="Employee" k="employee" sort={sort} onSort={toggle} />
                <SortTh label="Client" k="client" sort={sort} onSort={toggle} />
                <SortTh label="Checks" k="progress" sort={sort} onSort={toggle} />
                <SortTh label="BGV status" k="status" sort={sort} onSort={toggle} />
                <SortTh label="Approval" k="approval" sort={sort} onSort={toggle} />
                <th>Action</th>
              </tr>
            </thead>
            <tbody>
              {pageItems.length === 0 && <EmptyRow cols={6}>No employees match these filters.</EmptyRow>}
              {pageItems.map((r) => {
                const prog = r.c ? bgvProgress(r.c) : null;
                return (
                  <tr key={r.cand.id}>
                    <td>
                      <p className="cc-title font-semibold whitespace-nowrap">{nameOf(r.cand)}</p>
                      <p className="cc-muted text-[11px]">{r.cand.clientCandidateCode ?? r.cand.id}</p>
                    </td>
                    <td>{r.cand.clientName}</td>
                    <td className="whitespace-nowrap tabular-nums">
                      {prog ? (
                        <>
                          {prog.done} / {prog.total}
                          {r.c && bgvTatBreached(r.c) && <p className="text-[11px] font-semibold text-rose-500">TAT breached</p>}
                        </>
                      ) : (
                        <span className="cc-muted">—</span>
                      )}
                    </td>
                    <td>
                      <Chip tone={OVERALL_TONE[r.overall]}>{r.overall}</Chip>
                    </td>
                    <td>{r.c ? <Chip tone={APPROVAL_TONE[r.c.approval.status]}>{r.c.approval.status}</Chip> : <span className="cc-muted text-[11px]">No case</span>}</td>
                    <td>
                      <ActionCell>
                        {r.c && <ActionBtn icon={<Eye className="w-3.5 h-3.5" />} label="View" onClick={() => setViewing(r.cand.id)} />}
                        {!r.c && canManage && (
                          <ActionBtn
                            icon={<Play className="w-3.5 h-3.5" />}
                            label="Start"
                            tone="good"
                            onClick={() => {
                              const res = complianceService.startBgv(r.cand, role);
                              showToast(res.ok ? `BGV started for ${nameOf(r.cand)}.` : res.error);
                            }}
                          />
                        )}
                        {r.c && role === 'admin' && r.c.approval.status === 'Pending approval' && <ActionBtn icon={<ShieldCheck className="w-3.5 h-3.5" />} label="Decide" tone="info" onClick={() => setViewing(r.cand.id)} />}
                      </ActionCell>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
        <PagerBar page={page} totalPages={totalPages} total={rows.length} label="employees" onPage={setPage} />
      </SectionCard>

      {viewCand && <BgvCasePanel candidate={viewCand} onClose={() => setViewing(null)} onToast={showToast} />}
      {starting && <StartDialog candidates={candidates} onClose={() => setStarting(false)} onDone={showToast} />}
      {rules && <BgvRulesDialog onClose={() => setRules(false)} onSaved={showToast} />}
      <Toast message={message} onClose={hideToast} />
    </div>
  );
};
