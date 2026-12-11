import React, { useMemo, useState } from 'react';
import { CheckCircle2, Clock, Download, Plus, UserPlus, XCircle } from 'lucide-react';
import { KpiCard } from '../../../components/page/KpiCard';
import { SectionCard } from '../../../components/page/SectionCard';
import { SelectMenu } from '../../../components/ui/SelectMenu';
import { Toast } from '../../../components/ui/Toast';
import { useToast } from '../../../hooks/useToast';
import { useRole } from '../../../context/RoleContext';
import { Chip } from '../../dashboard/command-center/shared';
import { ActionBtn, EmptyRow, exportRowsCsv, Field, FilterBar, FormError, KpiGrid, Modal, PagerBar, RowActions, SearchBox, formatDate, usePaging } from '../../clients/ClientUi';
import { ReadOnlyNote } from '../../assets-insurance/ui';
import { createListStore } from '../../workspace/listStore';
import { useExitStore } from './exitStore';
import { canManageExits, rejoinInfo, useExitWorkflow, workOf } from './exitWorkflow';

type ReqStatus = 'Pending' | 'Approved' | 'Rejected';
export interface RejoinRequest { id: string; caseId: string; requestedBy: string; requestedOn: string; status: ReqStatus; note: string; decidedBy: string }

export const rejoinRequestStore = createListStore<RejoinRequest>([]);
const TONE: Record<ReqStatus, 'warn' | 'good' | 'bad'> = { Pending: 'warn', Approved: 'good', Rejected: 'bad' };

/** Requests to take back a former employee. Eligibility (cooling-off, blocks, exceptions) comes from the Rejoining eligibility tab; approval needs an eligible person. */
export const RejoinRequestsTab: React.FC = () => {
  const requests = rejoinRequestStore.use();
  const { cases } = useExitStore();
  const wf = useExitWorkflow();
  const { role } = useRole();
  const canManage = canManageExits(role);
  const { message, showToast, hideToast } = useToast(3500);
  const [search, setSearch] = useState('');
  const [status, setStatus] = useState('all');
  const [adding, setAdding] = useState(false);
  const [deciding, setDeciding] = useState<{ r: RejoinRequest; approve: boolean } | null>(null);

  const rows = useMemo(
    () =>
      requests
        .map((r) => {
          const c = cases.find((x) => x.id === r.caseId);
          return c ? { r, c, info: rejoinInfo(c, workOf(wf, c), wf.rules) } : null;
        })
        .filter((x): x is NonNullable<typeof x> => !!x)
        .filter((x) => (status === 'all' || x.r.status === status) && (!search.trim() || `${x.c.employee} ${x.c.empCode} ${x.r.id}`.toLowerCase().includes(search.trim().toLowerCase()))),
    [requests, cases, wf, search, status]
  );
  const { page, setPage, totalPages, pageItems } = usePaging(rows, `${search}|${status}|${requests.length}`);
  const n = (s: ReqStatus) => requests.filter((r) => r.status === s).length;

  return (
    <div className="space-y-4">
      {!canManage && <ReadOnlyNote />}
      <KpiGrid>
        <KpiCard label="Requests" value={String(requests.length)} detail="Raised so far" icon={UserPlus} tone="info" />
        <KpiCard label="Pending" value={String(n('Pending'))} detail="Awaiting a decision" icon={Clock} tone={n('Pending') ? 'warn' : 'good'} />
        <KpiCard label="Approved" value={String(n('Approved'))} detail="May rejoin" icon={CheckCircle2} tone="good" />
        <KpiCard label="Rejected" value={String(n('Rejected'))} detail="Not taken back" icon={XCircle} tone="muted" />
      </KpiGrid>
      <SectionCard
        title="Rejoin requests"
        subtitle="Raise a request for a former employee and approve or reject it"
        action={
          <div className="flex gap-2">
            <button type="button" className="cc-btn cc-btn-secondary" onClick={() => exportRowsCsv('rejoin-requests.csv', ['ID', 'Employee', 'Code', 'Client', 'Last working date', 'Requested by', 'Status'], rows.map(({ r, c }) => [r.id, c.employee, c.empCode, c.client, c.lwd ?? '', r.requestedBy, r.status]))}>
              <Download className="w-3.5 h-3.5" /> Export
            </button>
            {canManage && <button type="button" className="cc-btn cc-btn-primary" onClick={() => setAdding(true)}><Plus className="w-3.5 h-3.5" /> New request</button>}
          </div>
        }
      >
        <FilterBar className="lg:grid-cols-3">
          <SearchBox value={search} onChange={setSearch} placeholder="Search employee, code or request id" />
          <SelectMenu aria-label="Filter by status" className="cc-input" value={status} onChange={(e) => setStatus(e.target.value)}>
            <option value="all">All statuses</option>
            {(['Pending', 'Approved', 'Rejected'] as const).map((s) => <option key={s} value={s}>{s}</option>)}
          </SelectMenu>
        </FilterBar>
        <div className="cc-table-wrap">
          <table className="cc-table min-w-[900px]">
            <thead><tr><th>ID</th><th>Candidate</th><th>Client</th><th>Exit type</th><th>Last working date</th><th>Eligibility</th><th>Requested by</th><th>Status</th><th>Action</th></tr></thead>
            <tbody>
              {pageItems.length === 0 && <EmptyRow cols={9}>{requests.length ? 'No requests match these filters.' : 'No rejoin requests yet. Click New request to raise one.'}</EmptyRow>}
              {pageItems.map(({ r, c, info }) => (
                <tr key={r.id}>
                  <td className="tabular-nums">{r.id}</td>
                  <td><span className="cc-title font-semibold">{c.employee}</span><span className="cc-muted block text-[11px]">{c.empCode}</span></td>
                  <td>{c.client}</td>
                  <td>{c.exitType}</td>
                  <td className="whitespace-nowrap">{formatDate(c.lwd ?? '')}</td>
                  <td><Chip tone={info.status.startsWith('Eligible') ? 'good' : info.status === 'In cooling-off' ? 'warn' : 'bad'}>{info.status}</Chip></td>
                  <td>{r.requestedBy}<span className="cc-muted block text-[11px]">{formatDate(r.requestedOn)}</span></td>
                  <td><Chip tone={TONE[r.status]}>{r.status}</Chip>{r.note && <span className="cc-muted block text-[11px] max-w-[160px]">{r.note}</span>}</td>
                  <td>
                    {r.status === 'Pending' && canManage ? (
                      <RowActions>
                        <ActionBtn icon={<CheckCircle2 className="w-3.5 h-3.5" />} label="Approve" tone="good" onClick={() => setDeciding({ r, approve: true })} />
                        <ActionBtn icon={<XCircle className="w-3.5 h-3.5" />} label="Reject" tone="bad" onClick={() => setDeciding({ r, approve: false })} />
                      </RowActions>
                    ) : (
                      <span className="cc-muted text-[11px]">{r.decidedBy ? `by ${r.decidedBy}` : '—'}</span>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <PagerBar page={page} totalPages={totalPages} total={rows.length} label="requests" onPage={setPage} />
      </SectionCard>
      {adding && <NewRequest onClose={() => setAdding(false)} onDone={showToast} />}
      {deciding && <Decide {...deciding} onClose={() => setDeciding(null)} onDone={showToast} />}
      <Toast message={message} onClose={hideToast} />
    </div>
  );
};

const NewRequest: React.FC<{ onClose: () => void; onDone: (m: string) => void }> = ({ onClose, onDone }) => {
  const { cases } = useExitStore();
  const wf = useExitWorkflow();
  const { role } = useRole();
  const [caseId, setCaseId] = useState('');
  const [error, setError] = useState<string | null>(null);
  const open = new Set(rejoinRequestStore.get().filter((r) => r.status === 'Pending').map((r) => r.caseId));
  const options = cases.filter((c) => !open.has(c.id));
  const chosen = cases.find((c) => c.id === caseId);
  const info = chosen ? rejoinInfo(chosen, workOf(wf, chosen), wf.rules) : null;

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!chosen || !info) return setError('Choose the former employee.');
    if (info.status === 'Blocked' || info.status === 'Not eligible') return setError(`Cannot request: ${info.reason}`);
    if (info.status === 'Still employed') return setError('This employee has not left yet.');
    rejoinRequestStore.add({ id: rejoinRequestStore.nextId('RJ'), caseId: chosen.id, requestedBy: role === 'admin' ? 'Ananya (Ops Lead)' : role, requestedOn: new Date().toISOString().slice(0, 10), status: 'Pending', note: '', decidedBy: '' });
    onDone(`Rejoin request raised for ${chosen.employee}.`);
    onClose();
  };

  return (
    <Modal title="New rejoin request" subtitle="Only people who can rejoin (or are in cooling-off) can be requested" icon={<UserPlus className="w-4 h-4" />} onClose={onClose}
      footer={<><button type="button" className="cc-btn cc-btn-secondary" onClick={onClose}>Cancel</button><button type="submit" form="rj-form" className="cc-btn cc-btn-primary">Raise request</button></>}>
      <form id="rj-form" onSubmit={submit} className="space-y-3" noValidate>
        <FormError message={error} />
        <Field label="Former employee" required>
          <SelectMenu className="cc-input" aria-label="Former employee" value={caseId} onChange={(e) => { setCaseId(e.target.value); setError(null); }}>
            <option value="">Select employee</option>
            {options.map((c) => <option key={c.id} value={c.id}>{c.employee} ({c.empCode}) · {c.client}</option>)}
          </SelectMenu>
        </Field>
        {info && <p className="text-xs cc-text"><Chip tone={info.status.startsWith('Eligible') ? 'good' : info.status === 'In cooling-off' ? 'warn' : 'bad'}>{info.status}</Chip> <span className="cc-muted">{info.reason}</span></p>}
      </form>
    </Modal>
  );
};

const Decide: React.FC<{ r: RejoinRequest; approve: boolean; onClose: () => void; onDone: (m: string) => void }> = ({ r, approve, onClose, onDone }) => {
  const { cases } = useExitStore();
  const wf = useExitWorkflow();
  const c = cases.find((x) => x.id === r.caseId);
  const info = c ? rejoinInfo(c, workOf(wf, c), wf.rules) : null;
  const [note, setNote] = useState('');
  const [error, setError] = useState<string | null>(null);

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    if (approve && info && !info.status.startsWith('Eligible')) return setError(`Cannot approve: ${info.reason}. Grant an exception in Rejoining eligibility first.`);
    if (!approve && !note.trim()) return setError('Give a reason for rejecting.');
    rejoinRequestStore.update(r.id, { status: approve ? 'Approved' : 'Rejected', note: note.trim(), decidedBy: 'Ananya (Ops Lead)' });
    onDone(`Request ${r.id} ${approve ? 'approved' : 'rejected'}.`);
    onClose();
  };
  return (
    <Modal title={approve ? 'Approve rejoin request' : 'Reject rejoin request'} subtitle={c ? `${c.employee} · ${c.client}` : r.id} icon={approve ? <CheckCircle2 className="w-4 h-4" /> : <XCircle className="w-4 h-4" />} onClose={onClose}
      footer={<><button type="button" className="cc-btn cc-btn-secondary" onClick={onClose}>Cancel</button><button type="submit" form="rj-decide" className={approve ? 'cc-btn cc-btn-primary' : 'cc-btn cc-btn-danger'}>{approve ? 'Approve' : 'Reject'}</button></>}>
      <form id="rj-decide" onSubmit={submit} className="space-y-3" noValidate>
        <FormError message={error} />
        <Field label={approve ? 'Note (optional)' : 'Reason'} required={!approve}><textarea className="cc-input !h-20 !py-2 resize-none" aria-label="Note" value={note} maxLength={200} onChange={(e) => setNote(e.target.value)} autoFocus /></Field>
      </form>
    </Modal>
  );
};
