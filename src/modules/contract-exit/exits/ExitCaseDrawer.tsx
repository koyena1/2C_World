import React, { useState } from 'react';
import { Lock, Repeat } from 'lucide-react';
import { SelectMenu } from '../../../components/ui/SelectMenu';
import { StepProgress } from '../../../components/page/StepProgress';
import { CategoryTabs } from '../../../components/page/CategoryTabs';
import { useRole } from '../../../context/RoleContext';
import { EXIT_STATUSES, SEED_EXIT_HISTORY, TRANSFER_STATES, formatExitDate, type ExitStatus, type TransferClearance } from '../../../data/mockExitData';
import type { Candidate } from '../../../types/onboarding';
import { Chip } from '../../dashboard/command-center/shared';
import { formatAuditTime, logAudit, useAuditLog } from '../../hr-ops/auditStore';
import { updateExitCase, useExitStore } from './exitStore';
import { Overlay, STATUS_TONE, TRANSFER_TONE } from './ExitUi';
import { ApprovalsPanel, ClearancePanel, NoticePanel, SettlementPanel } from './ExitPanels';
import { TransferDialog } from './RedeploymentTab';
import { setAssetsFocus } from '../../assets-insurance/assets/assetStore';
import { advanceBlockers, approvalsDone, approvalsRejected, clearanceRows, formatInr, computeSettlement, employeeFor, hasWorkflow, rejoinInfo, useExitWorkflow, workOf } from './exitWorkflow';

interface Props {
  caseId: string;
  canManage: boolean;
  onClose: () => void;
  onToast: (m: string) => void;
  /** Kept for callers that link out of the drawer. */
  onNavigate?: (view: string) => void;
  candidates?: Candidate[];
}

type DrawerTab = 'overview' | 'approvals' | 'notice' | 'clearance' | 'settlement' | 'history';
const WORKFLOW_TABS: { value: DrawerTab; label: string }[] = [
  { value: 'overview', label: 'Overview' },
  { value: 'approvals', label: 'Approvals' },
  { value: 'notice', label: 'Notice & buyout' },
  { value: 'clearance', label: 'Clearance' },
  { value: 'settlement', label: 'Settlement' },
  { value: 'history', label: 'History' },
];

export const ExitCaseDrawer: React.FC<Props> = ({ caseId, canManage, onClose, onToast, onNavigate, candidates = [] }) => {
  const { actor } = useRole();
  const { cases } = useExitStore();
  const wf = useExitWorkflow();
  const live = useAuditLog({ area: 'exit-module' }).filter((a) => a.subjectId === caseId);
  const ec = cases.find((c) => c.id === caseId);
  const [tab, setTab] = useState<DrawerTab>('overview');
  const [redeploy, setRedeploy] = useState(false);
  if (!ec) return null;

  const work = workOf(wf, ec);
  const flow = hasWorkflow(ec);
  const tabs = flow ? WORKFLOW_TABS : WORKFLOW_TABS.filter((t) => t.value === 'overview' || t.value === 'history');
  const idx = EXIT_STATUSES.indexOf(ec.status);
  const next: ExitStatus | undefined = EXIT_STATUSES[idx + 1];
  const transferBlocks = next === 'F&F' && ec.transfer === 'Pending transfer closure';
  const blockers = next ? advanceBlockers(ec, next, work, wf.rules) : [];
  const audit = (action: string) => logAudit({ area: 'exit-module', action, subjectId: ec.id, actorId: actor.id, actorName: actor.name });

  const advance = () => {
    if (!next || transferBlocks || blockers.length) return;
    updateExitCase(ec.id, { status: next });
    audit(`Moved to ${next}`);
    onToast(`${ec.employee} moved to ${next}`);
  };
  const setTransfer = (t: TransferClearance) => {
    updateExitCase(ec.id, { transfer: t });
    audit(`Transfer clearance set to ${t}`);
    onToast(`Transfer clearance: ${t}`);
  };
  const setLwd = (v: string) => {
    if (!v) return;
    if (v < ec.noticeDate) return onToast('LWD cannot be before the notice date');
    updateExitCase(ec.id, { lwd: v });
    audit(`LWD set to ${v}`);
    onToast('Last working day updated');
  };

  const history = [
    ...live.map((a) => ({ id: a.id, action: a.action, who: a.actorName, at: a.at })),
    ...SEED_EXIT_HISTORY.filter((h) => h.caseId === caseId).map((h) => ({ id: h.id, action: h.action, who: h.actorName, at: h.at })),
  ];

  const emp = employeeFor(ec);
  const clear = clearanceRows(ec, work, wf.rules);
  const doneDepts = clear.filter((r) => r.status !== 'Pending').length;
  const settle = computeSettlement(ec, emp, work, wf.rules);
  const rejoin = rejoinInfo(ec, work, wf.rules);
  const panelProps = {
    ec,
    work,
    rules: wf.rules,
    canManage,
    onToast,
    onOpenAssets: onNavigate
      ? () => {
          setAssetsFocus({ tab: 'assets', section: 'exit' });
          onNavigate('assets-insurance');
        }
      : undefined,
  };

  return (
    <Overlay
      variant="drawer"
      title={ec.employee}
      subtitle={`${ec.id} · ${ec.empCode} · ${ec.client}`}
      onClose={onClose}
      footer={
        <>
          <button type="button" className="cc-btn cc-btn-secondary" onClick={onClose}>Close</button>
          {canManage && next && (
            <button type="button" className="cc-btn cc-btn-primary" disabled={transferBlocks || blockers.length > 0} onClick={advance}>
              {next === 'Closed' ? 'Close case' : `Move to ${next}`}
            </button>
          )}
        </>
      }
    >
      <StepProgress
        steps={EXIT_STATUSES.map((s, i) => ({ label: s, status: i < idx || ec.status === 'Closed' ? 'done' : i === idx ? 'current' : 'todo' }))}
      />
      <CategoryTabs tabs={tabs} value={tab} onChange={(v) => setTab(v as DrawerTab)} className="!flex-wrap !overflow-visible" />

      {tab === 'overview' && (
        <>
          <dl className="grid grid-cols-2 gap-x-3 gap-y-3 text-xs">
            <div><dt className="cc-muted">Exit type</dt><dd className="cc-title font-semibold">{ec.exitType}</dd></div>
            <div><dt className="cc-muted">Status</dt><dd><Chip tone={STATUS_TONE[ec.status]}>{ec.status}</Chip></dd></div>
            <div><dt className="cc-muted">Designation</dt><dd className="cc-title">{ec.designation}</dd></div>
            <div><dt className="cc-muted">Case owner</dt><dd className="cc-title">{ec.owner}</dd></div>
            <div><dt className="cc-muted">Notice date</dt><dd className="cc-title">{formatExitDate(ec.noticeDate)}</dd></div>
            <div>
              <dt className="cc-muted">Last working day</dt>
              <dd>
                {canManage && ec.status !== 'Closed' ? (
                  <input type="date" className="cc-input" value={ec.lwd ?? ''} onChange={(e) => setLwd(e.target.value)} aria-label="Last working day" />
                ) : (
                  <span className="cc-title">{formatExitDate(ec.lwd)}</span>
                )}
              </dd>
            </div>
            <div className="col-span-2"><dt className="cc-muted">Reason</dt><dd className="cc-title">{ec.reason}</dd></div>
          </dl>

          {flow && (
            <div className="cc-card p-3 space-y-2">
              <h4 className="cc-title text-xs font-bold">Exit progress</h4>
              <div className="grid grid-cols-2 gap-2 text-[11px]">
                <button type="button" className="text-left cc-card p-2" onClick={() => setTab('approvals')} aria-label="Open approvals">
                  <span className="cc-muted block">Approval</span>
                  <Chip tone={work.approvals.length === 0 ? 'muted' : approvalsRejected(work) ? 'bad' : approvalsDone(work) ? 'good' : 'warn'}>{work.approvals.length === 0 ? 'Not needed' : approvalsRejected(work) ? 'Rejected' : approvalsDone(work) ? 'Approved' : `${work.approvals.filter((a) => a.status === 'Approved').length} of ${work.approvals.length} levels`}</Chip>
                </button>
                <button type="button" className="text-left cc-card p-2" onClick={() => setTab('clearance')} aria-label="Open clearance">
                  <span className="cc-muted block">Clearance</span>
                  <Chip tone={doneDepts === clear.length ? 'good' : 'warn'}>{doneDepts} of {clear.length} departments</Chip>
                </button>
                <button type="button" className="text-left cc-card p-2" onClick={() => setTab('settlement')} aria-label="Open settlement">
                  <span className="cc-muted block">Settlement</span>
                  <Chip tone={work.settlement.status === 'Paid' ? 'good' : work.settlement.status === 'Approved' ? 'info' : 'warn'}>{work.settlement.status} · {formatInr(Math.abs(settle.net))}{settle.net < 0 ? ' recoverable' : ''}</Chip>
                </button>
                <div className="cc-card p-2">
                  <span className="cc-muted block">Rejoining</span>
                  <Chip tone={rejoin.status === 'Eligible' || rejoin.status === 'Eligible (exception)' ? 'good' : rejoin.status === 'In cooling-off' ? 'warn' : rejoin.status === 'Still employed' ? 'muted' : 'bad'}>{rejoin.status}</Chip>
                </div>
              </div>
              {next && (transferBlocks || blockers.length > 0) && (
                <div className="cc-callout tone-warn" role="alert">
                  <Lock className="w-4 h-4 shrink-0" />
                  <span>
                    Cannot move to {next} yet:
                    <ul className="list-disc pl-4 mt-1">
                      {blockers.map((b) => (
                        <li key={b}>{b}</li>
                      ))}
                      {transferBlocks && <li>Transfer clearance is pending</li>}
                    </ul>
                  </span>
                </div>
              )}
            </div>
          )}

          <div className="cc-card p-3 space-y-2">
            <div className="flex items-center justify-between gap-2">
              <h4 className="cc-title text-xs font-bold">Transfer clearance</h4>
              <Chip tone={TRANSFER_TONE[ec.transfer]}>{ec.transfer}</Chip>
            </div>
            {canManage && ec.status !== 'Closed' && (
              <SelectMenu value={ec.transfer} onChange={(e) => setTransfer(e.target.value as TransferClearance)} className="cc-input" aria-label="Transfer clearance">
                {TRANSFER_STATES.map((t) => <option key={t} value={t}>{t}</option>)}
              </SelectMenu>
            )}
            <p className="cc-hint">A case with a pending transfer cannot move to F&amp;F until this is Cleared. It is cleared automatically when a redeployment or transfer for this employee is completed, or you can set it by hand.</p>
            {canManage && ec.status !== 'Closed' && flow && (
              <button type="button" className="cc-btn cc-btn-secondary" onClick={() => setRedeploy(true)}>
                <Repeat className="w-3.5 h-3.5" /> Redeploy instead of exit
              </button>
            )}
          </div>
        </>
      )}

      {tab === 'approvals' && <ApprovalsPanel {...panelProps} />}
      {tab === 'notice' && <NoticePanel {...panelProps} />}
      {tab === 'clearance' && <ClearancePanel {...panelProps} />}
      {tab === 'settlement' && <SettlementPanel {...panelProps} />}

      {tab === 'history' && (
        <div>
          <h4 className="cc-title text-xs font-bold mb-2">History</h4>
          {history.length === 0 ? (
            <p className="cc-muted text-xs">No changes recorded yet.</p>
          ) : (
            <ul className="cc-divide text-xs">
              {history.map((h) => (
                <li key={h.id} className="py-2">
                  <p className="cc-title">{h.action}</p>
                  <p className="cc-muted">{h.who} · {formatAuditTime(h.at)}</p>
                </li>
              ))}
            </ul>
          )}
        </div>
      )}

      {redeploy && <TransferDialog candidates={candidates} presetCase={ec} onClose={() => setRedeploy(false)} onDone={onToast} />}
    </Overlay>
  );
};
