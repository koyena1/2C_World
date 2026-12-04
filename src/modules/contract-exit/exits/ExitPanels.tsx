import React, { useState } from 'react';
import { CheckCircle2, Plus, Trash2, XCircle } from 'lucide-react';
import { SelectMenu } from '../../../components/ui/SelectMenu';
import { useRole } from '../../../context/RoleContext';
import type { ExitCase } from '../../../data/mockExitData';
import { cn } from '../../../utils/cn';
import { Chip } from '../../dashboard/command-center/shared';
import { ConfirmDialog, Field, FormError, Modal, exportRowsCsv, formatDate } from '../../clients/ClientUi';
import { useInsuranceData } from '../../assets-insurance/insurance/insuranceStore';
import { ExitAssetPanel } from '../../assets-insurance/assets/ExitAssetPanel';
import { employeeFor } from './exitWorkflow';
import { useComplianceData, packReadiness } from '../../compliance/complianceStore';
import { MOCK_CANDIDATES } from '../../../data/mockOnboardingData';
import {
  approvalsRejected,
  clearanceRows,
  computeSettlement,
  exitWorkflow,
  formatInr,
  noticeCalc,
  type ClearanceRow,
  type DeptId,
  type ExitRules,
  type ExitWork,
  type SettlementLineInput,
} from './exitWorkflow';

type Tone = 'good' | 'warn' | 'bad' | 'info' | 'violet' | 'teal' | 'muted';
const STEP_TONE: Record<string, Tone> = { Pending: 'warn', Approved: 'good', Rejected: 'bad' };
const CLEAR_TONE: Record<string, Tone> = { Pending: 'warn', Cleared: 'good', 'Cleared with dues': 'violet' };
const SETTLE_TONE: Record<string, Tone> = { Draft: 'warn', Approved: 'info', Paid: 'good' };

interface PanelProps {
  ec: ExitCase;
  work: ExitWork;
  rules: ExitRules;
  canManage: boolean;
  onToast: (m: string) => void;
  /** Opens Assets & Insurance on the exit-return tracking screen. */
  onOpenAssets?: () => void;
}

/* ------------------------------------------------------------------ */
/* Approvals                                                            */
/* ------------------------------------------------------------------ */

const NoteDialog: React.FC<{ title: string; label: string; confirmLabel: string; danger?: boolean; required?: boolean; onSubmit: (note: string) => string | null; onClose: () => void }> = ({ title, label, confirmLabel, danger, required = true, onSubmit, onClose }) => {
  const [note, setNote] = useState('');
  const [error, setError] = useState<string | null>(null);
  return (
    <Modal
      title={title}
      onClose={onClose}
      footer={
        <>
          <button type="button" className="cc-btn cc-btn-secondary" onClick={onClose}>
            Cancel
          </button>
          <button
            type="button"
            className={cn('cc-btn', danger ? 'cc-btn-danger' : 'cc-btn-primary')}
            onClick={() => {
              const err = onSubmit(note);
              if (err) return setError(err);
              onClose();
            }}
          >
            {confirmLabel}
          </button>
        </>
      }
    >
      <FormError message={error} />
      <Field label={label} required={required}>
        <textarea className="cc-input !h-20 !py-2 resize-none" value={note} onChange={(e) => setNote(e.target.value.slice(0, 300))} autoFocus />
      </Field>
    </Modal>
  );
};

export const ApprovalsPanel: React.FC<PanelProps> = ({ ec, work, canManage, onToast }) => {
  const { role } = useRole();
  const [reject, setReject] = useState<number | null>(null);
  const rejected = approvalsRejected(work);
  if (work.approvals.length === 0)
    return <p className="cc-muted text-xs">This exit type does not need approval. It can move straight through the stages.</p>;
  return (
    <div className="space-y-3">
      <p className="cc-muted text-[11px]">The chain comes from the exit rules for {ec.exitType.toLowerCase()}. Each level must be approved in order before the case can leave the Initiated stage.</p>
      <ol className="space-y-2">
        {work.approvals.map((a) => {
          const earlierOk = work.approvals.every((x) => x.level >= a.level || x.status === 'Approved');
          const mine = role === 'admin' || (role === 'hr' && a.role === 'HR');
          return (
            <li key={a.level} className="cc-card p-3 text-xs space-y-1.5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <p className="cc-title font-bold">
                  Level {a.level}: {a.role === 'Admin' ? 'Admin approval' : 'HR approval'}
                </p>
                <Chip tone={STEP_TONE[a.status]}>{a.status}</Chip>
              </div>
              {a.at && (
                <p className="cc-muted text-[11px]">
                  {a.status} by {a.by} on {formatDate(a.at)}
                  {a.note ? `: ${a.note}` : ''}
                </p>
              )}
              {canManage && a.status === 'Pending' && (
                <div className="flex flex-wrap gap-1.5">
                  <button
                    type="button"
                    className="cc-btn cc-btn-primary !h-8"
                    disabled={!earlierOk || !mine}
                    title={!earlierOk ? 'Approve the earlier level first' : !mine ? `Needs ${a.role === 'Admin' ? 'an Admin' : 'HR or an Admin'}` : undefined}
                    onClick={() => {
                      const res = exitWorkflow.approveStep(ec.id, a.level, '', role);
                      onToast(res.ok ? `Level ${a.level} approved.` : res.error);
                    }}
                  >
                    <CheckCircle2 className="w-3.5 h-3.5" /> Approve
                  </button>
                  <button type="button" className="cc-btn cc-btn-tone tone-bad !h-8" disabled={!earlierOk || !mine} onClick={() => setReject(a.level)}>
                    <XCircle className="w-3.5 h-3.5" /> Reject
                  </button>
                </div>
              )}
            </li>
          );
        })}
      </ol>
      {rejected && canManage && (
        <button
          type="button"
          className="cc-btn cc-btn-secondary"
          onClick={() => {
            const res = exitWorkflow.reopenApprovals(ec.id, role);
            onToast(res.ok ? 'Approval reopened.' : res.error);
          }}
        >
          Reopen for approval
        </button>
      )}
      {reject !== null && (
        <NoteDialog
          title={`Reject level ${reject}`}
          label="Reason for rejection"
          confirmLabel="Reject"
          danger
          onSubmit={(note) => {
            const res = exitWorkflow.rejectStep(ec.id, reject, note, role);
            if (!res.ok) return res.error;
            onToast('Approval rejected.');
            return null;
          }}
          onClose={() => setReject(null)}
        />
      )}
    </div>
  );
};

/* ------------------------------------------------------------------ */
/* Notice and buyout                                                    */
/* ------------------------------------------------------------------ */

export const NoticePanel: React.FC<PanelProps> = ({ ec, work, rules, canManage, onToast }) => {
  const { role } = useRole();
  const emp = employeeFor(ec);
  const nc = noticeCalc(ec, emp, rules);
  const [waive, setWaive] = useState(false);
  const rule = rules.notice[ec.exitType];
  if (!nc.applies) return <p className="cc-muted text-xs">No notice period applies to {ec.exitType.toLowerCase()} under the current rules.</p>;
  const employer = nc.direction === 'employer';
  const rows: [string, string][] = [
    ['Employee category', emp.category],
    ['Notice required', `${nc.required} days`],
    ['Notice served', `${nc.served} days (${formatDate(ec.noticeDate)} to ${ec.lwd ? formatDate(ec.lwd) : 'not set'})`],
    ['Shortfall', `${nc.shortfall} days`],
    ['Daily rate', `${formatInr(nc.dailyRate)} (gross ${formatInr(emp.grossMonthly)} / ${rules.dailyRateDivisor})`],
    [employer ? 'Pay in lieu of notice' : 'Buyout / recovery', nc.shortfall ? `${formatInr(nc.amount)} (${nc.shortfall} days × daily rate × ${rules.buyoutMultiplier})` : '₹0'],
    ['Full notice would end', formatDate(nc.fullNoticeLwd)],
  ];
  return (
    <div className="space-y-3">
      <dl className="grid grid-cols-1 sm:grid-cols-2 gap-x-3 gap-y-2 text-xs">
        {rows.map(([l, v]) => (
          <div key={l} className="min-w-0">
            <dt className="cc-muted text-[10px] font-bold uppercase tracking-wider">{l}</dt>
            <dd className="cc-title font-semibold break-words">{v}</dd>
          </div>
        ))}
      </dl>
      <p className="cc-muted text-[11px]">
        Rule: {ec.exitType} needs {rule.days.Permanent} days for permanent, {rule.days.Contract} for contract and {rule.days['NAPS Apprentice']} for NAPS apprentices.{' '}
        {employer ? 'A shortfall is paid to the employee.' : rule.buyoutAllowed ? 'A shortfall can be bought out by the employee.' : 'A shortfall is recovered from the employee.'} Change the rules in the Exit rules tab.
      </p>

      {nc.shortfall === 0 ? (
        <p className="tone-good tone-chip rounded-lg px-3 py-2 text-xs">Full notice was served. Nothing to buy out or recover.</p>
      ) : (
        <div className="cc-card p-3 space-y-2">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <p className="cc-title text-xs font-bold">Shortfall decision</p>
            <Chip tone={work.notice.status === 'None' ? 'warn' : work.notice.status === 'Approved' ? 'good' : 'violet'}>{work.notice.status === 'None' ? 'Decision pending' : work.notice.status}</Chip>
          </div>
          {work.notice.status !== 'None' && (
            <p className="cc-muted text-[11px]">
              {work.notice.status === 'Approved' ? `Approved ${formatInr(work.notice.amount)}` : 'Waived'} by {work.notice.by} on {formatDate(work.notice.at)}
              {work.notice.note ? `: ${work.notice.note}` : ''}
            </p>
          )}
          {canManage && ec.status !== 'Closed' && (
            <div className="flex flex-wrap gap-1.5">
              {work.notice.status === 'None' ? (
                <>
                  <button
                    type="button"
                    className="cc-btn cc-btn-primary !h-8"
                    onClick={() => {
                      const res = exitWorkflow.decideNotice(ec.id, 'approve', employer ? 'Pay in lieu approved' : 'Buyout approved', role);
                      onToast(res.ok ? (employer ? 'Pay in lieu approved.' : 'Buyout approved.') : res.error);
                    }}
                  >
                    {employer ? 'Approve pay in lieu' : rule.buyoutAllowed ? 'Approve buyout' : 'Confirm recovery'}
                  </button>
                  <button type="button" className="cc-btn cc-btn-secondary !h-8" disabled={role !== 'admin'} title={role !== 'admin' ? 'Only an Admin can waive a shortfall' : undefined} onClick={() => setWaive(true)}>
                    Waive shortfall
                  </button>
                </>
              ) : (
                <button
                  type="button"
                  className="cc-btn cc-btn-secondary !h-8"
                  onClick={() => {
                    const res = exitWorkflow.clearNoticeDecision(ec.id, role);
                    onToast(res.ok ? 'Decision cleared.' : res.error);
                  }}
                >
                  Clear decision
                </button>
              )}
            </div>
          )}
        </div>
      )}
      {waive && (
        <NoteDialog
          title="Waive notice shortfall"
          label="Reason for the waiver"
          confirmLabel="Waive"
          onSubmit={(note) => {
            const res = exitWorkflow.decideNotice(ec.id, 'waive', note, role);
            if (!res.ok) return res.error;
            onToast('Shortfall waived.');
            return null;
          }}
          onClose={() => setWaive(false)}
        />
      )}
    </div>
  );
};

/* ------------------------------------------------------------------ */
/* Clearance                                                            */
/* ------------------------------------------------------------------ */

const DuesDialog: React.FC<{ ec: ExitCase; row: ClearanceRow; onClose: () => void; onDone: (m: string) => void }> = ({ ec, row, onClose, onDone }) => {
  const { role } = useRole();
  const [amount, setAmount] = useState(row.dues ? String(row.dues) : '');
  const [remarks, setRemarks] = useState(row.remarks);
  const [error, setError] = useState<string | null>(null);
  return (
    <Modal
      title={`${row.dept.label}: cleared with dues`}
      subtitle={ec.employee}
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
              const res = exitWorkflow.setClearance(ec.id, row.dept.id, 'Cleared with dues', Number(amount), remarks, role);
              if (!res.ok) return setError(res.error);
              onDone(`${row.dept.label} cleared with dues of ${formatInr(Number(amount))}.`);
              onClose();
            }}
          >
            Save
          </button>
        </>
      }
    >
      <FormError message={error} />
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        <Field label="Amount due (₹)" required>
          <input className="cc-input" inputMode="decimal" value={amount} onChange={(e) => setAmount(e.target.value.replace(/[^\d.]/g, ''))} aria-label="Amount due" />
        </Field>
        <Field label="What is it for" required className="sm:col-span-2">
          <input className="cc-input" value={remarks} maxLength={200} onChange={(e) => setRemarks(e.target.value)} aria-label="Dues description" />
        </Field>
      </div>
      <p className="cc-muted text-[11px]">The amount is deducted in the final settlement.</p>
    </Modal>
  );
};

export const ClearancePanel: React.FC<PanelProps> = ({ ec, work, rules, canManage, onToast, onOpenAssets }) => {
  const { role } = useRole();
  const rows = clearanceRows(ec, work, rules);
  const emp = employeeFor(ec);
  const ins = useInsuranceData();
  const comp = useComplianceData();
  const [dues, setDues] = useState<ClearanceRow | null>(null);
  const enrolled = emp.candidateId ? ins.enrolments.filter((e) => e.candidateId === emp.candidateId && e.status === 'Enrolled') : [];
  const cand = emp.candidateId ? MOCK_CANDIDATES.find((c) => c.id === emp.candidateId) : undefined;
  const ready = cand ? packReadiness(cand, comp) : undefined;
  const approved = work.approvals.every((a) => a.status === 'Approved');
  const done = rows.filter((r) => r.status !== 'Pending').length;
  const totalDues = rows.reduce((s, r) => s + r.dues, 0);

  const set = (dept: DeptId, status: 'Cleared' | 'Pending') => {
    const res = exitWorkflow.setClearance(ec.id, dept, status, 0, '', role);
    onToast(res.ok ? (status === 'Pending' ? 'Clearance reset.' : 'Marked cleared.') : res.error);
  };

  return (
    <div className="space-y-3">
      {!approved && <p className="tone-warn tone-chip rounded-lg px-3 py-2 text-xs">Clearance starts once the exit is approved.</p>}
      <p className="cc-muted text-[11px]">
        {done} of {rows.length} departments done{totalDues ? ` · dues ${formatInr(totalDues)} go into the settlement` : ''}.
      </p>
      <ul className="space-y-2">
        {rows.map((r) => (
          <li key={r.dept.id} className="cc-card p-3 text-xs space-y-1.5">
            <div className="flex flex-wrap items-start justify-between gap-2">
              <div className="min-w-0">
                <p className="cc-title font-bold">{r.dept.label}</p>
                <p className="cc-muted text-[11px]">{r.dept.hint}</p>
              </div>
              <div className="flex items-center gap-1.5">
                {!r.dept.required && <Chip tone="muted">Optional</Chip>}
                <Chip tone={CLEAR_TONE[r.status]}>{r.status}</Chip>
              </div>
            </div>
            {(r.remarks || r.at) && (
              <p className="cc-muted text-[11px]">
                {r.dues > 0 ? `Dues ${formatInr(r.dues)} · ` : ''}
                {r.remarks}
                {r.at ? ` · ${r.by}, ${formatDate(r.at)}` : ''}
              </p>
            )}
            {r.dept.id === 'hr' && (
              <p className="cc-muted text-[11px]">{enrolled.length ? `Insured under ${enrolled.length} polic${enrolled.length === 1 ? 'y' : 'ies'} (${enrolled.map((e) => ins.plans.find((p) => p.id === e.planId)?.type).join(', ')}). Raise the endorsement so cover ends on the last working day.` : 'No active insurance enrolment for this employee.'}</p>
            )}
            {r.dept.id === 'compliance' && (
              <p className="cc-muted text-[11px]">{ready ? `Onboarding records: ${ready.forms.filter((f) => f.status === 'Verified').length} of ${ready.forms.length} statutory forms verified. Raise PF, ESIC and UAN exit.` : 'Raise PF, ESIC and UAN exit for this employee.'}</p>
            )}
            {canManage && !r.auto && ec.status !== 'Closed' && (
              <div className="flex flex-wrap gap-1.5">
                {r.status === 'Pending' ? (
                  <>
                    <button type="button" className="cc-btn cc-btn-primary !h-8" disabled={!approved} onClick={() => set(r.dept.id, 'Cleared')} aria-label={`Mark ${r.dept.label} cleared`}>
                      Mark cleared
                    </button>
                    <button type="button" className="cc-btn cc-btn-secondary !h-8" disabled={!approved} onClick={() => setDues(r)} aria-label={`Clear ${r.dept.label} with dues`}>
                      Cleared with dues
                    </button>
                  </>
                ) : (
                  <button type="button" className="cc-btn cc-btn-secondary !h-8" onClick={() => set(r.dept.id, 'Pending')} aria-label={`Reset ${r.dept.label}`}>
                    Reset
                  </button>
                )}
              </div>
            )}
          </li>
        ))}
      </ul>
      <section className="cc-card p-3 space-y-2">
        <h4 className="cc-title text-xs font-bold">Asset return (from Assets & Insurance)</h4>
        <ExitAssetPanel who={{ empCode: ec.empCode, name: ec.employee }} onToast={onToast} onOpenModule={onOpenAssets} />
      </section>
      {dues && <DuesDialog ec={ec} row={dues} onClose={() => setDues(null)} onDone={onToast} />}
    </div>
  );
};

/* ------------------------------------------------------------------ */
/* Final settlement                                                     */
/* ------------------------------------------------------------------ */

export const SettlementPanel: React.FC<PanelProps> = ({ ec, work, rules, canManage, onToast }) => {
  const { role } = useRole();
  const emp = employeeFor(ec);
  const calc = computeSettlement(ec, emp, work, rules);
  const s = work.settlement;
  const draft = s.status === 'Draft';
  const [joining, setJoining] = useState(s.joiningDate);
  const [leave, setLeave] = useState(String(s.leaveBalanceDays));
  const [extras, setExtras] = useState<SettlementLineInput[]>(s.extras);
  const [error, setError] = useState<string | null>(null);
  const [pay, setPay] = useState(false);
  const [reopen, setReopen] = useState(false);

  const save = () => {
    const res = exitWorkflow.saveSettlementInputs(ec.id, { joiningDate: joining, leaveBalanceDays: Number(leave), extras }, role);
    if (!res.ok) return setError(res.error);
    setError(null);
    onToast('Settlement inputs saved.');
  };

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-1.5">
          <Chip tone={SETTLE_TONE[s.status]}>{s.status}</Chip>
          {s.approvedBy && <span className="cc-muted text-[11px]">Approved by {s.approvedBy} on {formatDate(s.approvedOn)}</span>}
        </div>
        <button
          type="button"
          className="cc-btn cc-btn-secondary !h-8"
          onClick={() => exportRowsCsv(`final-settlement-${ec.id}.csv`, ['Item', 'Type', 'Amount (INR)', 'Note'], [...calc.lines.map((l) => [l.label, l.kind === 'earning' ? 'Earning' : 'Deduction', l.amount, l.note ?? '']), ['Net payable', '', calc.net, '']])}
        >
          Export statement
        </button>
      </div>
      {s.status === 'Paid' && (
        <p className="tone-good tone-chip rounded-lg px-3 py-2 text-xs">
          Paid on {formatDate(s.paidOn)} · reference {s.paymentRef}
        </p>
      )}

      <div className="cc-table-wrap">
        <table className="cc-table min-w-[420px]">
          <thead>
            <tr>
              <th>Item</th>
              <th className="text-right">Amount</th>
            </tr>
          </thead>
          <tbody>
            {calc.lines.map((l) => (
              <tr key={l.key}>
                <td>
                  <p className="cc-title">{l.label}</p>
                  {l.note && <p className="cc-muted text-[11px]">{l.note}</p>}
                </td>
                <td className={cn('text-right whitespace-nowrap tabular-nums font-semibold', l.kind === 'deduction' && l.amount > 0 ? 'text-rose-500' : '')}>
                  {l.kind === 'deduction' && l.amount > 0 ? '− ' : ''}
                  {formatInr(l.amount)}
                </td>
              </tr>
            ))}
            <tr>
              <td className="cc-title font-bold">{calc.net >= 0 ? 'Net payable to employee' : 'Net recoverable from employee'}</td>
              <td className={cn('text-right whitespace-nowrap tabular-nums font-bold', calc.net < 0 && 'text-rose-500')}>{formatInr(Math.abs(calc.net))}</td>
            </tr>
          </tbody>
        </table>
      </div>
      <p className="cc-muted text-[11px]">
        Daily rate = gross {formatInr(emp.grossMonthly)} / {rules.dailyRateDivisor}. Gratuity needs {rules.settlement.gratuityMinYears} completed years. Tenure used: {calc.tenureYears} {calc.tenureYears === 1 ? 'year' : 'years'}. Rules are set in the Exit rules tab.
      </p>

      <section className="cc-card p-3 space-y-3">
        <h4 className="cc-title text-xs font-bold">Inputs</h4>
        <FormError message={error} />
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <Field label="Date of joining" required>
            <input className="cc-input" type="date" disabled={!canManage || !draft} value={joining} onChange={(e) => setJoining(e.target.value)} aria-label="Date of joining" />
          </Field>
          <Field label="Leave balance (days)" required>
            <input className="cc-input" inputMode="numeric" disabled={!canManage || !draft} value={leave} onChange={(e) => setLeave(e.target.value.replace(/[^\d.]/g, ''))} aria-label="Leave balance" />
          </Field>
        </div>
        <div className="space-y-2">
          <div className="flex items-center justify-between gap-2">
            <p className="cc-label !mb-0">Additional lines</p>
            {canManage && draft && (
              <button type="button" className="cc-btn cc-btn-secondary !h-8" onClick={() => setExtras((l) => [...l, { id: `x-${Date.now().toString(36)}${l.length}`, label: '', amount: 0, kind: 'deduction' }])}>
                <Plus className="w-3.5 h-3.5" /> Add line
              </button>
            )}
          </div>
          {extras.length === 0 && <p className="cc-muted text-[11px]">No additional bonus, reimbursement or recovery lines.</p>}
          {extras.map((x, i) => (
            <div key={x.id} className="grid grid-cols-[1fr_auto] sm:grid-cols-[1fr_120px_110px_auto] gap-2 items-center">
              <input className="cc-input" placeholder="Description" disabled={!canManage || !draft} value={x.label} onChange={(e) => setExtras((l) => l.map((y, j) => (j === i ? { ...y, label: e.target.value } : y)))} aria-label={`Line ${i + 1} description`} />
              <input className="cc-input" inputMode="decimal" placeholder="Amount" disabled={!canManage || !draft} value={x.amount || ''} onChange={(e) => setExtras((l) => l.map((y, j) => (j === i ? { ...y, amount: Number(e.target.value.replace(/[^\d.]/g, '')) } : y)))} aria-label={`Line ${i + 1} amount`} />
              <SelectMenu className="cc-input" value={x.kind} disabled={!canManage || !draft} onChange={(e) => setExtras((l) => l.map((y, j) => (j === i ? { ...y, kind: e.target.value as 'earning' | 'deduction' } : y)))} aria-label={`Line ${i + 1} type`}>
                <option value="earning">Earning</option>
                <option value="deduction">Deduction</option>
              </SelectMenu>
              {canManage && draft && (
                <button type="button" className="cc-btn cc-btn-tone tone-bad !h-9 !px-2" aria-label={`Remove line ${i + 1}`} onClick={() => setExtras((l) => l.filter((_, j) => j !== i))}>
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              )}
            </div>
          ))}
        </div>
        {canManage && draft && (
          <button type="button" className="cc-btn cc-btn-secondary" onClick={save}>
            Save inputs
          </button>
        )}
      </section>

      {canManage && ec.status !== 'Closed' && (
        <div className="flex flex-wrap gap-1.5">
          {draft && (
            <button
              type="button"
              className="cc-btn cc-btn-primary"
              disabled={role !== 'admin'}
              title={role !== 'admin' ? 'Only an Admin can approve the settlement' : undefined}
              onClick={() => {
                const res = exitWorkflow.approveSettlement(ec.id, role);
                onToast(res.ok ? 'Settlement approved.' : res.error);
              }}
            >
              Approve settlement
            </button>
          )}
          {s.status === 'Approved' && (
            <>
              <button type="button" className="cc-btn cc-btn-primary" onClick={() => setPay(true)}>
                Record payment
              </button>
              {role === 'admin' && (
                <button type="button" className="cc-btn cc-btn-secondary" onClick={() => setReopen(true)}>
                  Reopen
                </button>
              )}
            </>
          )}
        </div>
      )}
      {draft && role !== 'admin' && canManage && <p className="cc-muted text-[11px]">HR prepares the settlement; an Admin approves it.</p>}

      {pay && (
        <NoteDialog
          title="Record settlement payment"
          label="Payment reference (UTR)"
          confirmLabel="Mark paid"
          onSubmit={(ref) => {
            const res = exitWorkflow.markSettlementPaid(ec.id, ref, role);
            if (!res.ok) return res.error;
            onToast('Settlement marked paid.');
            return null;
          }}
          onClose={() => setPay(false)}
        />
      )}
      {reopen && (
        <ConfirmDialog
          title="Reopen settlement?"
          confirmLabel="Reopen"
          message={<>The approval is withdrawn and the inputs become editable again.</>}
          onConfirm={() => {
            const res = exitWorkflow.reopenSettlement(ec.id, role);
            onToast(res.ok ? 'Settlement reopened.' : res.error);
          }}
          onClose={() => setReopen(false)}
        />
      )}
    </div>
  );
};

