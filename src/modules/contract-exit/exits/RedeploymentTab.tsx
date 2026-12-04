import React, { useMemo, useState } from 'react';
import { ArrowRight, CheckCircle2, Download, Hourglass, Plus, Repeat, ThumbsDown, ThumbsUp, XCircle } from 'lucide-react';
import { KpiCard } from '../../../components/page/KpiCard';
import { SectionCard } from '../../../components/page/SectionCard';
import { SelectMenu } from '../../../components/ui/SelectMenu';
import { Toast } from '../../../components/ui/Toast';
import { useToast } from '../../../hooks/useToast';
import { useRole } from '../../../context/RoleContext';
import type { ExitCase } from '../../../data/mockExitData';
import type { Candidate } from '../../../types/onboarding';
import { todayIso } from '../../../utils/today';
import { Chip } from '../../dashboard/command-center/shared';
import { clientName, locationName, useClientData } from '../../clients/clientStore';
import { ActionBtn, ConfirmDialog, EmptyRow, exportRowsCsv, Field, FilterBar, FormError, KpiGrid, Modal, PagerBar, SearchBox, formatDate, usePaging } from '../../clients/ClientUi';
import { ActionCell, ReadOnlyNote, SortTh, useSort } from '../../assets-insurance/ui';
import { useEmployees } from '../../assets-insurance/employees';
import { useAssetData } from '../../assets-insurance/assets/assetStore';
import { TRANSFER_TYPES, canManageExits, exitWorkflow, useExitWorkflow, type Transfer, type TransferType } from './exitWorkflow';
import { useExitStore } from './exitStore';

const STATUS_TONE: Record<string, 'warn' | 'info' | 'good' | 'bad' | 'muted'> = { Requested: 'warn', Approved: 'info', Completed: 'good', Rejected: 'bad', Cancelled: 'muted' };

/* ------------------------------------------------------------------ */
/* Request a move                                                       */
/* ------------------------------------------------------------------ */

export const TransferDialog: React.FC<{ candidates: Candidate[]; presetCase?: ExitCase; onClose: () => void; onDone: (m: string) => void }> = ({ candidates, presetCase, onClose, onDone }) => {
  const { role } = useRole();
  const { clients, locations } = useClientData();
  const employees = useEmployees(candidates);
  const { cases } = useExitStore();
  const assets = useAssetData();
  const [empCode, setEmpCode] = useState(presetCase?.empCode ?? '');
  const [type, setType] = useState<TransferType>(presetCase ? 'Redeployment (exit cancelled)' : 'Inter-location transfer');
  const [toClientId, setToClientId] = useState('');
  const [toLocationId, setToLocationId] = useState('');
  const [effectiveDate, setEffectiveDate] = useState(todayIso());
  const [reason, setReason] = useState('');
  const [error, setError] = useState<string | null>(null);

  const emp = employees.find((e) => e.empCode === empCode);
  const openCase = presetCase ?? (emp ? cases.find((c) => c.status !== 'Closed' && (c.empCode === emp.empCode || c.employee === emp.name)) : undefined);
  const fromLocationId = emp ? assets.assignments.find((a) => a.empCode === emp.empCode && a.status === 'Active')?.locationId ?? '' : '';
  const sameClientOnly = type === 'Inter-location transfer';
  const destClients = clients.filter((c) => c.status === 'Active' && (sameClientOnly ? c.id === emp?.clientId : c.id !== emp?.clientId));
  const destLocations = locations.filter((l) => l.clientId === (sameClientOnly ? emp?.clientId : toClientId) && l.status !== 'Dead' && l.id !== fromLocationId);

  const submit = () => {
    if (!emp) return setError('Select the employee.');
    const res = exitWorkflow.requestTransfer(
      { empCode: emp.empCode, employeeName: emp.name, fromClientId: emp.clientId, fromLocationId, toClientId: sameClientOnly ? emp.clientId : toClientId, toLocationId, type, effectiveDate, reason, exitCaseId: openCase?.id ?? '' },
      role
    );
    if (!res.ok) return setError(res.error);
    onDone(`${type.split(' (')[0]} requested for ${emp.name}. It needs Admin approval.`);
    onClose();
  };

  return (
    <Modal
      title={presetCase ? 'Redeploy instead of exit' : 'New transfer or redeployment'}
      subtitle="Move an employee to another location or client, optionally in place of an exit"
      icon={<Repeat className="w-4 h-4" />}
      size="lg"
      onClose={onClose}
      footer={
        <>
          <button type="button" className="cc-btn cc-btn-secondary" onClick={onClose}>
            Cancel
          </button>
          <button type="button" className="cc-btn cc-btn-primary" onClick={submit}>
            Request move
          </button>
        </>
      }
    >
      <FormError message={error} />
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        <Field label="Employee" required className="sm:col-span-2">
          <SelectMenu
            className="cc-input"
            value={empCode}
            disabled={!!presetCase}
            onChange={(e) => {
              setEmpCode(e.target.value);
              setToClientId('');
              setToLocationId('');
            }}
            aria-label="Employee"
          >
            <option value="">Select employee</option>
            {employees.map((e) => (
              <option key={e.empCode} value={e.empCode}>
                {e.name} · {e.empCode} · {e.clientName}
              </option>
            ))}
          </SelectMenu>
        </Field>
        <Field label="Type of move" required>
          <SelectMenu
            className="cc-input"
            value={type}
            onChange={(e) => {
              setType(e.target.value as TransferType);
              setToClientId('');
              setToLocationId('');
            }}
            aria-label="Type of move"
          >
            {TRANSFER_TYPES.map((t) => (
              <option key={t}>{t}</option>
            ))}
          </SelectMenu>
        </Field>
        <Field label="Current client / location">
          <input className="cc-input" readOnly value={emp ? `${emp.clientName}${fromLocationId ? ' · ' + locations.find((l) => l.id === fromLocationId)?.name : ''}` : ''} placeholder="Taken from the employee" aria-label="Current client" />
        </Field>
        {!sameClientOnly && (
          <Field label="Move to client" required>
            <SelectMenu
              className="cc-input"
              value={toClientId}
              disabled={!emp}
              onChange={(e) => {
                setToClientId(e.target.value);
                setToLocationId('');
              }}
              aria-label="Destination client"
            >
              <option value="">Select client</option>
              {destClients.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </SelectMenu>
          </Field>
        )}
        <Field label="Move to location" required>
          <SelectMenu className="cc-input" value={toLocationId} disabled={!emp || (!sameClientOnly && !toClientId)} onChange={(e) => setToLocationId(e.target.value)} aria-label="Destination location">
            <option value="">Select location</option>
            {destLocations.map((l) => (
              <option key={l.id} value={l.id}>
                {l.name} ({l.city}) · {l.workMode ?? 'On-site'}
              </option>
            ))}
          </SelectMenu>
        </Field>
        <Field label="Effective date" required>
          <input className="cc-input" type="date" value={effectiveDate} onChange={(e) => setEffectiveDate(e.target.value)} aria-label="Effective date" />
        </Field>
        <Field label="Exit case" hint={type === 'Redeployment (exit cancelled)' ? 'Required: the exit this redeployment replaces' : 'Optional'}>
          <input className="cc-input" readOnly value={openCase ? `${openCase.id} · ${openCase.exitType}` : 'No open exit case'} aria-label="Exit case" />
        </Field>
        <Field label="Reason" required className="sm:col-span-2" hint={`${reason.length}/300`}>
          <textarea className="cc-input !h-20 !py-2 resize-none" value={reason} onChange={(e) => setReason(e.target.value.slice(0, 300))} aria-label="Reason" />
        </Field>
      </div>
      <p className="cc-muted text-[11px]">An Admin approves the move. Completing it re-maps the employee's issued assets to the new client and location and clears the exit case's transfer clearance.</p>
    </Modal>
  );
};

/* ------------------------------------------------------------------ */
/* Tab                                                                  */
/* ------------------------------------------------------------------ */

const RejectDialog: React.FC<{ t: Transfer; onClose: () => void; onDone: (m: string) => void }> = ({ t, onClose, onDone }) => {
  const { role } = useRole();
  const [note, setNote] = useState('');
  const [error, setError] = useState<string | null>(null);
  return (
    <Modal
      title="Reject move"
      subtitle={t.employeeName}
      onClose={onClose}
      footer={
        <>
          <button type="button" className="cc-btn cc-btn-secondary" onClick={onClose}>
            Cancel
          </button>
          <button
            type="button"
            className="cc-btn cc-btn-danger"
            onClick={() => {
              const res = exitWorkflow.decideTransfer(t.id, false, note, role);
              if (!res.ok) return setError(res.error);
              onDone('Move rejected.');
              onClose();
            }}
          >
            Reject
          </button>
        </>
      }
    >
      <FormError message={error} />
      <Field label="Reason" required>
        <textarea className="cc-input !h-20 !py-2 resize-none" value={note} onChange={(e) => setNote(e.target.value.slice(0, 200))} autoFocus />
      </Field>
    </Modal>
  );
};

export const RedeploymentTab: React.FC<{ candidates: Candidate[] }> = ({ candidates }) => {
  const { transfers } = useExitWorkflow();
  const cd = useClientData();
  const { role } = useRole();
  const canManage = canManageExits(role);
  const { message, showToast, hideToast } = useToast(3500);
  const [search, setSearch] = useState('');
  const [status, setStatus] = useState('all');
  const [type, setType] = useState('all');
  const [creating, setCreating] = useState(false);
  const [rejecting, setRejecting] = useState<Transfer | null>(null);
  const [cancelling, setCancelling] = useState<Transfer | null>(null);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return transfers.filter((t) => (status === 'all' || t.status === status) && (type === 'all' || t.type === type) && (!q || [t.employeeName, t.empCode, t.id].some((x) => x.toLowerCase().includes(q))));
  }, [transfers, search, status, type]);
  const { sort, toggle, apply } = useSort<Transfer>(
    { key: 'effective', dir: 'desc' },
    { employee: (t) => t.employeeName, type: (t) => t.type, to: (t) => clientName(cd, t.toClientId), effective: (t) => t.effectiveDate, status: (t) => t.status }
  );
  const rows = apply(filtered);
  const { page, setPage, totalPages, pageItems } = usePaging(rows, `${search}|${status}|${type}|${sort.key}|${sort.dir}`);

  const open = transfers.filter((t) => t.status === 'Requested' || t.status === 'Approved').length;
  const awaiting = transfers.filter((t) => t.status === 'Requested').length;
  const completed = transfers.filter((t) => t.status === 'Completed').length;
  const saved = transfers.filter((t) => t.status === 'Completed' && t.type === 'Redeployment (exit cancelled)').length;
  const place = (clientId: string, locationId: string) => `${clientName(cd, clientId)}${locationId ? ' · ' + locationName(cd, locationId) : ''}`;

  return (
    <div className="space-y-4">
      {!canManage && <ReadOnlyNote />}
      <KpiGrid>
        <KpiCard label="Open moves" value={String(open)} detail="Requested or approved" icon={Repeat} tone="info" />
        <KpiCard label="Awaiting approval" value={String(awaiting)} detail={awaiting ? 'Admin to decide' : 'Nothing waiting'} icon={Hourglass} tone={awaiting ? 'warn' : 'good'} />
        <KpiCard label="Completed" value={String(completed)} detail="Transfers and redeployments" icon={CheckCircle2} tone="good" />
        <KpiCard label="Exits avoided" value={String(saved)} detail="Redeployed instead of leaving" icon={ArrowRight} tone="violet" />
      </KpiGrid>

      <SectionCard
        title="Redeployment and transfer"
        subtitle="Move employees between locations and clients, or keep them by redeploying instead of exit"
        action={
          <div className="flex gap-2">
            <button
              type="button"
              className="cc-btn cc-btn-secondary"
              onClick={() =>
                exportRowsCsv(
                  'redeployment-transfers.csv',
                  ['Move', 'Employee', 'Employee ID', 'Type', 'From', 'To', 'Effective Date', 'Exit Case', 'Status', 'Requested By', 'Decided By', 'Decision Note', 'Completed On', 'Reason'],
                  rows.map((t) => [t.id, t.employeeName, t.empCode, t.type, place(t.fromClientId, t.fromLocationId), place(t.toClientId, t.toLocationId), t.effectiveDate, t.exitCaseId, t.status, t.requestedBy, t.decidedBy, t.decisionNote, t.completedOn, t.reason])
                )
              }
            >
              <Download className="w-3.5 h-3.5" /> Export
            </button>
            {canManage && (
              <button type="button" className="cc-btn cc-btn-primary" onClick={() => setCreating(true)}>
                <Plus className="w-3.5 h-3.5" /> New move
              </button>
            )}
          </div>
        }
      >
        <FilterBar className="lg:grid-cols-3">
          <SearchBox value={search} onChange={setSearch} placeholder="Search employee, code or move" />
          <SelectMenu aria-label="Filter by status" className="cc-input" value={status} onChange={(e) => setStatus(e.target.value)}>
            <option value="all">All statuses</option>
            {['Requested', 'Approved', 'Completed', 'Rejected', 'Cancelled'].map((s) => (
              <option key={s}>{s}</option>
            ))}
          </SelectMenu>
          <SelectMenu aria-label="Filter by type" className="cc-input" value={type} onChange={(e) => setType(e.target.value)}>
            <option value="all">All types</option>
            {TRANSFER_TYPES.map((t) => (
              <option key={t}>{t}</option>
            ))}
          </SelectMenu>
        </FilterBar>
        <div className="cc-table-wrap">
          <table className="cc-table min-w-[980px]">
            <thead>
              <tr>
                <SortTh label="Employee" k="employee" sort={sort} onSort={toggle} />
                <SortTh label="Type" k="type" sort={sort} onSort={toggle} />
                <SortTh label="From → To" k="to" sort={sort} onSort={toggle} />
                <SortTh label="Effective" k="effective" sort={sort} onSort={toggle} />
                <SortTh label="Status" k="status" sort={sort} onSort={toggle} />
                <th>Action</th>
              </tr>
            </thead>
            <tbody>
              {pageItems.length === 0 && <EmptyRow cols={6}>No transfers or redeployments match these filters.</EmptyRow>}
              {pageItems.map((t) => (
                <tr key={t.id}>
                  <td>
                    <p className="cc-title font-semibold whitespace-nowrap">{t.employeeName}</p>
                    <p className="cc-muted text-[11px]">
                      {t.empCode} · {t.id}
                      {t.exitCaseId ? ` · ${t.exitCaseId}` : ''}
                    </p>
                  </td>
                  <td>{t.type}</td>
                  <td className="text-[11px] max-w-[260px]">
                    <p className="cc-muted">{place(t.fromClientId, t.fromLocationId)}</p>
                    <p className="cc-title font-semibold">→ {place(t.toClientId, t.toLocationId)}</p>
                  </td>
                  <td className="whitespace-nowrap">{formatDate(t.effectiveDate)}</td>
                  <td>
                    <Chip tone={STATUS_TONE[t.status]}>{t.status}</Chip>
                    {t.decidedBy && (
                      <p className="cc-muted text-[11px]">
                        {t.decidedBy}
                        {t.decisionNote ? `: ${t.decisionNote}` : ''}
                      </p>
                    )}
                  </td>
                  <td>
                    <ActionCell>
                      {role === 'admin' && t.status === 'Requested' && <ActionBtn icon={<ThumbsUp className="w-3.5 h-3.5" />} label="Approve" tone="good" onClick={() => showToast((exitWorkflow.decideTransfer(t.id, true, '', role) as { ok: boolean; error?: string }).error ?? `${t.employeeName}'s move approved.`)} />}
                      {role === 'admin' && t.status === 'Requested' && <ActionBtn icon={<ThumbsDown className="w-3.5 h-3.5" />} label="Reject" tone="bad" onClick={() => setRejecting(t)} />}
                      {canManage && t.status === 'Approved' && (
                        <ActionBtn
                          icon={<CheckCircle2 className="w-3.5 h-3.5" />}
                          label="Complete"
                          tone="info"
                          onClick={() => {
                            const res = exitWorkflow.completeTransfer(t.id, role);
                            showToast(res.ok ? `${t.employeeName} moved to ${place(t.toClientId, t.toLocationId)}${res.data?.assetsMoved ? `; ${res.data.assetsMoved} issued asset${res.data.assetsMoved === 1 ? '' : 's'} re-mapped` : ''}.` : res.error);
                          }}
                        />
                      )}
                      {canManage && (t.status === 'Requested' || t.status === 'Approved') && <ActionBtn icon={<XCircle className="w-3.5 h-3.5" />} label="Cancel" tone="bad" onClick={() => setCancelling(t)} />}
                    </ActionCell>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <PagerBar page={page} totalPages={totalPages} total={rows.length} label="moves" onPage={setPage} />
      </SectionCard>

      {creating && <TransferDialog candidates={candidates} onClose={() => setCreating(false)} onDone={showToast} />}
      {rejecting && <RejectDialog t={rejecting} onClose={() => setRejecting(null)} onDone={showToast} />}
      {cancelling && (
        <ConfirmDialog
          title="Cancel this move?"
          danger
          confirmLabel="Cancel move"
          message={<>The {cancelling.type.toLowerCase()} for <strong>{cancelling.employeeName}</strong> will be cancelled. The exit case, if any, carries on as before.</>}
          onConfirm={() => {
            const res = exitWorkflow.cancelTransfer(cancelling.id, role);
            showToast(res.ok ? 'Move cancelled.' : res.error);
          }}
          onClose={() => setCancelling(null)}
        />
      )}
      <Toast message={message} onClose={hideToast} />
    </div>
  );
};
