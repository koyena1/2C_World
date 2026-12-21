import React, { useState } from 'react';
import { CheckCircle2, Clock, Download, RotateCcw, XCircle } from 'lucide-react';
import { PageHeader } from '../../components/page/PageHeader';
import { PageBody } from '../../components/page/PageBody';
import { KpiCard } from '../../components/page/KpiCard';
import { SectionCard } from '../../components/page/SectionCard';
import { SelectMenu } from '../../components/ui/SelectMenu';
import { Toast } from '../../components/ui/Toast';
import { useToast } from '../../hooks/useToast';
import { Chip } from '../dashboard/command-center/shared';
import { ActionBtn, EmptyRow, exportRowsCsv, Field, FilterBar, FormError, KpiGrid, Modal, PagerBar, RowActions, SearchBox, usePaging, formatDate } from '../clients/ClientUi';
import { createListStore } from '../workspace/listStore';
import { AccessSection } from '../../access/sectionAccess';

type RejoinStatus = 'Pending' | 'Approved' | 'Rejected';
export interface RejoinRequest {
  id: string;
  name: string;
  oldEmployeeCode: string;
  client: string;
  designation: string;
  lastWorkingDate: string;
  requestedRejoinDate: string;
  exitType: string;
  reason: string;
  requestedBy: string;
  status: RejoinStatus;
  note: string;
}

export const rejoinRequestStore = createListStore<RejoinRequest>([
  { id: 'RJ-0001', name: 'Karan Mehta', oldEmployeeCode: 'ED2210', client: 'Flipkart Internet Pvt Ltd', designation: 'Warehouse Associate', lastWorkingDate: '2026-06-30', requestedRejoinDate: '2026-12-21', exitType: 'Resignation', reason: 'Relocated back to the city and wants his old role.', requestedBy: 'Neha Verma (Recruiter)', status: 'Pending', note: '' },
  { id: 'RJ-0002', name: 'Sunita Rao', oldEmployeeCode: 'ED1874', client: 'Tata Consultancy Services', designation: 'Process Executive', lastWorkingDate: '2026-04-15', requestedRejoinDate: '2026-12-16', exitType: 'End of contract', reason: 'Client has a new project and asked for the same team.', requestedBy: 'Ananya (Ops Lead)', status: 'Pending', note: '' },
  { id: 'RJ-0003', name: 'Mohit Arora', oldEmployeeCode: 'ED0932', client: 'Tech Mahindra', designation: 'Support Engineer', lastWorkingDate: '2026-09-30', requestedRejoinDate: '2026-11-15', exitType: 'Resignation', reason: 'Returning after higher studies.', requestedBy: 'Vikram (Client HR)', status: 'Approved', note: 'Cooling-off is over.' },
  { id: 'RJ-0004', name: 'Divya Nair', oldEmployeeCode: 'ED1459', client: 'HDFC Bank Ltd', designation: 'Branch Associate', lastWorkingDate: '2026-11-20', requestedRejoinDate: '2026-12-05', exitType: 'Absconding', reason: 'Candidate asked to be taken back.', requestedBy: 'Neha Verma (Recruiter)', status: 'Rejected', note: 'Rejoining is not allowed after absconding.' },
]);

const tone = { Pending: 'warn', Approved: 'good', Rejected: 'bad' } as const;

const Decide: React.FC<{ r: RejoinRequest; approve: boolean; onClose: () => void; onDone: (m: string) => void }> = ({ r, approve, onClose, onDone }) => {
  const [note, setNote] = useState('');
  const [error, setError] = useState<string | null>(null);
  return (
    <Modal
      title={`${approve ? 'Approve' : 'Reject'} rejoin request`}
      subtitle={`${r.name} · ${r.oldEmployeeCode}`}
      icon={approve ? <CheckCircle2 className="w-4 h-4" /> : <XCircle className="w-4 h-4" />}
      onClose={onClose}
      footer={
        <>
          <button type="button" className="cc-btn cc-btn-secondary" onClick={onClose}>Cancel</button>
          <button type="submit" form="rejoin-decide" className={approve ? 'cc-btn cc-btn-primary' : 'cc-btn cc-btn-danger'}>{approve ? 'Approve' : 'Reject'}</button>
        </>
      }
    >
      <form
        id="rejoin-decide"
        noValidate
        className="space-y-3"
        onSubmit={(e) => {
          e.preventDefault();
          if (!approve && !note.trim()) return setError('Give a reason for rejecting.');
          rejoinRequestStore.update(r.id, { status: approve ? 'Approved' : 'Rejected', note: note.trim() });
          onDone(`Rejoin request ${approve ? 'approved' : 'rejected'}.`);
          onClose();
        }}
      >
        <FormError message={error} />
        <p className="cc-text text-xs">Left on {formatDate(r.lastWorkingDate)} ({r.exitType}); wants to rejoin on {formatDate(r.requestedRejoinDate)}. Reason: {r.reason}</p>
        <Field label={approve ? 'Note (optional)' : 'Reason'} required={!approve}>
          <textarea className="cc-input !h-20 !py-2 resize-none" aria-label="Note" value={note} maxLength={200} onChange={(e) => setNote(e.target.value)} />
        </Field>
      </form>
    </Modal>
  );
};

/** Rejoin Request (Dev HRMS: Manage Candidate > Rejoin Request): former employees asking to come back, approved or rejected here. */
export const RejoinRequestsPage: React.FC = () => {
  const all = rejoinRequestStore.use();
  const { message, showToast, hideToast } = useToast(3500);
  const [search, setSearch] = useState('');
  const [status, setStatus] = useState('all');
  const [deciding, setDeciding] = useState<{ r: RejoinRequest; approve: boolean } | null>(null);
  const rows = all.filter((r) => (status === 'all' || r.status === status) && (!search.trim() || `${r.name} ${r.oldEmployeeCode} ${r.client}`.toLowerCase().includes(search.trim().toLowerCase())));
  const { page, setPage, totalPages, pageItems } = usePaging(rows, `${search}|${status}`);
  const n = (s: RejoinStatus) => all.filter((r) => r.status === s).length;

  return (
    <div className="flex-1 flex flex-col">
      <PageHeader icon={RotateCcw} title="Rejoin Request" subtitle="Former employees asking to rejoin; approve or reject each request" />
      <PageBody>
        <div className="space-y-4">
          <AccessSection view="rejoin-requests" id="kpi-cards">
          <KpiGrid>
            <KpiCard label="Requests" value={String(all.length)} detail="All rejoin requests" icon={RotateCcw} tone="info" />
            <KpiCard label="Pending" value={String(n('Pending'))} detail="Waiting for a decision" icon={Clock} tone="warn" />
            <KpiCard label="Approved" value={String(n('Approved'))} detail="Can be re-onboarded" icon={CheckCircle2} tone="good" />
            <KpiCard label="Rejected" value={String(n('Rejected'))} detail="Not taken back" icon={XCircle} tone="bad" />
          </KpiGrid>
          </AccessSection>
          <AccessSection view="rejoin-requests" id="requests-table">
          <SectionCard
            title="Rejoin requests"
            subtitle="Check the exit type and cooling-off in Contract & Exit before approving"
            action={
              <AccessSection view="rejoin-requests" id="export">
              <button
                type="button"
                className="cc-btn cc-btn-secondary"
                onClick={() => exportRowsCsv('rejoin-requests.csv', ['Employee', 'Old code', 'Client', 'Last working date', 'Requested rejoin date', 'Exit type', 'Status'], rows.map((r) => [r.name, r.oldEmployeeCode, r.client, r.lastWorkingDate, r.requestedRejoinDate, r.exitType, r.status]))}
              >
                <Download className="w-3.5 h-3.5" /> Export
              </button>
              </AccessSection>
            }
          >
            <FilterBar className="lg:grid-cols-3">
              <SearchBox value={search} onChange={setSearch} placeholder="Search name, code or client" />
              <SelectMenu aria-label="Filter by status" className="cc-input" value={status} onChange={(e) => setStatus(e.target.value)}>
                <option value="all">All statuses</option>
                <option value="Pending">Pending</option>
                <option value="Approved">Approved</option>
                <option value="Rejected">Rejected</option>
              </SelectMenu>
            </FilterBar>
            <div className="cc-table-wrap">
              <table className="cc-table min-w-[1000px]">
                <thead>
                  <tr><th>S.No.</th><th>Employee</th><th>Client</th><th>Last working date</th><th>Exit type</th><th>Wants to rejoin on</th><th>Requested by</th><th>Status</th><th>Action</th></tr>
                </thead>
                <tbody>
                  {pageItems.length === 0 && <EmptyRow cols={9}>No rejoin requests match.</EmptyRow>}
                  {pageItems.map((r, i) => (
                    <tr key={r.id}>
                      <td className="tabular-nums cc-muted">{(page - 1) * 10 + i + 1}</td>
                      <td className="cc-title font-semibold">{r.name}<span className="cc-muted block text-[11px]">{r.oldEmployeeCode} · {r.designation}</span></td>
                      <td>{r.client}</td>
                      <td className="whitespace-nowrap">{formatDate(r.lastWorkingDate)}</td>
                      <td>{r.exitType}</td>
                      <td className="whitespace-nowrap">{formatDate(r.requestedRejoinDate)}</td>
                      <td>{r.requestedBy}</td>
                      <td><Chip tone={tone[r.status]}>{r.status}</Chip>{r.note && <span className="cc-muted block text-[11px] mt-0.5">{r.note}</span>}</td>
                      <td>
                        {r.status === 'Pending' ? (
                          <RowActions>
                            <ActionBtn icon={<CheckCircle2 className="w-3.5 h-3.5" />} label="Approve" tone="good" onClick={() => setDeciding({ r, approve: true })} />
                            <ActionBtn icon={<XCircle className="w-3.5 h-3.5" />} label="Reject" tone="bad" onClick={() => setDeciding({ r, approve: false })} />
                          </RowActions>
                        ) : (
                          <span className="cc-muted">Decided</span>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <PagerBar page={page} totalPages={totalPages} total={rows.length} label="requests" onPage={setPage} />
          </SectionCard>
          </AccessSection>
        </div>
      </PageBody>
      {deciding && <Decide r={deciding.r} approve={deciding.approve} onClose={() => setDeciding(null)} onDone={showToast} />}
      <Toast message={message} onClose={hideToast} />
    </div>
  );
};
