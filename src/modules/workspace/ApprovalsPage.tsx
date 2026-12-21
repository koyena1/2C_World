import React, { useEffect, useMemo, useState } from 'react';
import { CalendarClock, CheckCircle2, Clock, Eye, UserCheck, XCircle } from 'lucide-react';
import { PageHeader } from '../../components/page/PageHeader';
import { PageBody } from '../../components/page/PageBody';
import { CategoryTabs } from '../../components/page/CategoryTabs';
import { KpiCard } from '../../components/page/KpiCard';
import { SectionCard } from '../../components/page/SectionCard';
import { SelectMenu } from '../../components/ui/SelectMenu';
import { Toast } from '../../components/ui/Toast';
import { useToast } from '../../hooks/useToast';
import { useVisibleTabs } from '../../access/sectionAccess';
import { Chip } from '../dashboard/command-center/shared';
import type { Candidate } from '../../types/onboarding';
import { ActionBtn, EmptyRow, Field, FilterBar, FormError, KpiGrid, Modal, PagerBar, RowActions, SearchBox, usePaging, formatDate } from '../clients/ClientUi';
import { createListStore } from './listStore';
import { DailyFlashTab } from './DailyFlashTab';

type Status = 'Pending' | 'Approved' | 'Rejected';
export interface LeaveReq { id: string; candidateId: string; kind: 'Leave' | 'Comp-Off'; leaveType: string; from: string; to: string; days: number; reason: string; status: Status; myTeam: boolean; note: string }

const seed = (): LeaveReq[] => [
  { id: 'LV-0001', candidateId: '', kind: 'Leave', leaveType: 'Casual Leave', from: '2026-12-14', to: '2026-12-15', days: 2, reason: 'Family function', status: 'Pending', myTeam: true, note: '' },
  { id: 'LV-0002', candidateId: '', kind: 'Leave', leaveType: 'Sick Leave', from: '2026-12-09', to: '2026-12-09', days: 1, reason: 'Fever', status: 'Approved', myTeam: true, note: '' },
  { id: 'LV-0003', candidateId: '', kind: 'Leave', leaveType: 'Earned Leave', from: '2026-12-22', to: '2026-12-26', days: 5, reason: 'Travel', status: 'Pending', myTeam: false, note: '' },
  { id: 'LV-0004', candidateId: '', kind: 'Comp-Off', leaveType: 'Comp-Off', from: '2026-12-12', to: '2026-12-12', days: 1, reason: 'Worked on Sunday 6 Dec', status: 'Pending', myTeam: true, note: '' },
  { id: 'LV-0005', candidateId: '', kind: 'Comp-Off', leaveType: 'Comp-Off', from: '2026-12-03', to: '2026-12-03', days: 1, reason: 'Worked on a public holiday', status: 'Rejected', myTeam: false, note: 'No holiday work approval on record' },
];
/** Requests are linked to joined candidates on first load (the seed has no candidate ids). */
export const leaveStore = createListStore<LeaveReq>(seed());

const tone = { Pending: 'warn', Approved: 'good', Rejected: 'bad' } as const;

const Decide: React.FC<{ r: LeaveReq; name: string; approve: boolean; onClose: () => void; onDone: (m: string) => void }> = ({ r, name, approve, onClose, onDone }) => {
  const [note, setNote] = useState('');
  const [error, setError] = useState<string | null>(null);
  return (
    <Modal title={`${approve ? 'Approve' : 'Reject'} ${r.kind.toLowerCase()} request`} subtitle={`${name} · ${r.days} day${r.days === 1 ? '' : 's'}`} icon={approve ? <CheckCircle2 className="w-4 h-4" /> : <XCircle className="w-4 h-4" />} onClose={onClose}
      footer={<><button type="button" className="cc-btn cc-btn-secondary" onClick={onClose}>Cancel</button><button type="submit" form="leave-decide" className={approve ? 'cc-btn cc-btn-primary' : 'cc-btn cc-btn-danger'}>{approve ? 'Approve' : 'Reject'}</button></>}>
      <form id="leave-decide" noValidate className="space-y-3" onSubmit={(e) => { e.preventDefault(); if (!approve && !note.trim()) return setError('Give a reason for rejecting.'); leaveStore.update(r.id, { status: approve ? 'Approved' : 'Rejected', note: note.trim() }); onDone(`${r.kind} request for ${name} ${approve ? 'approved' : 'rejected'}.`); onClose(); }}>
        <FormError message={error} />
        <p className="cc-text text-xs">{r.leaveType}: {formatDate(r.from)} to {formatDate(r.to)}. Reason: {r.reason}</p>
        <Field label={approve ? 'Note (optional)' : 'Reason'} required={!approve}><textarea className="cc-input !h-20 !py-2 resize-none" aria-label="Note" value={note} maxLength={200} onChange={(e) => setNote(e.target.value)} autoFocus /></Field>
      </form>
    </Modal>
  );
};

const Requests: React.FC<{ kind: 'Leave' | 'Comp-Off'; people: Candidate[]; onToast: (m: string) => void }> = ({ kind, people, onToast }) => {
  const all = leaveStore.use().filter((r) => r.kind === kind);
  const [search, setSearch] = useState('');
  const [status, setStatus] = useState('all');
  const [from, setFrom] = useState('');
  const [to, setTo] = useState('');
  const [mine, setMine] = useState(false);
  const [deciding, setDeciding] = useState<{ r: LeaveReq; approve: boolean } | null>(null);
  const nameOf = (r: LeaveReq) => { const c = people.find((p) => p.id === r.candidateId); return c ? `${c.firstName} ${c.lastName}` : 'Unknown'; };
  const rows = all.filter((r) => (status === 'all' || r.status === status) && (!mine || r.myTeam) && (!from || r.to >= from) && (!to || r.from <= to) && (!search.trim() || nameOf(r).toLowerCase().includes(search.trim().toLowerCase())));
  const { page, setPage, totalPages, pageItems } = usePaging(rows, `${search}|${status}|${from}|${to}|${mine}`);
  const n = (s: Status) => all.filter((r) => r.status === s).length;
  return (
    <div className="space-y-4">
      <KpiGrid>
        <KpiCard label="Pending" value={String(n('Pending'))} detail="Awaiting a decision" icon={Clock} tone={n('Pending') ? 'warn' : 'good'} />
        <KpiCard label="Approved" value={String(n('Approved'))} detail="Granted" icon={CheckCircle2} tone="good" />
        <KpiCard label="Rejected" value={String(n('Rejected'))} detail="Declined" icon={XCircle} tone="muted" />
        <KpiCard label="Total" value={String(all.length)} detail={kind === 'Leave' ? 'Leave approval requests' : 'Comp-off approval requests'} icon={CalendarClock} tone="info" />
      </KpiGrid>
      <SectionCard title={kind === 'Leave' ? 'Leave approval requests' : 'Comp-off approval requests'} subtitle="Approve or reject requests from your team">
        <FilterBar className="lg:grid-cols-5">
          <SearchBox value={search} onChange={setSearch} placeholder="Search candidate" />
          <input type="date" className="cc-input" aria-label="From date" value={from} onChange={(e) => setFrom(e.target.value)} />
          <input type="date" className="cc-input" aria-label="To date" value={to} onChange={(e) => setTo(e.target.value)} />
          <SelectMenu aria-label="Status" className="cc-input" value={status} onChange={(e) => setStatus(e.target.value)}>
            <option value="all">All statuses</option>{(['Pending', 'Approved', 'Rejected'] as const).map((s) => <option key={s} value={s}>{s}</option>)}
          </SelectMenu>
          <label className="flex items-center gap-2 text-xs cc-text"><input type="checkbox" checked={mine} onChange={(e) => setMine(e.target.checked)} /> My Team Only</label>
        </FilterBar>
        <div className="cc-table-wrap">
          <table className="cc-table min-w-[900px]">
            <thead><tr><th>Candidate</th>{kind === 'Leave' && <th>Leave type</th>}<th>From date</th><th>To date</th><th>Days</th><th>Reason</th><th>Status</th><th>Action</th></tr></thead>
            <tbody>
              {pageItems.length === 0 && <EmptyRow cols={kind === 'Leave' ? 8 : 7}>No requests match these filters.</EmptyRow>}
              {pageItems.map((r) => (
                <tr key={r.id}>
                  <td className="cc-title font-semibold">{nameOf(r)}</td>
                  {kind === 'Leave' && <td>{r.leaveType}</td>}
                  <td className="whitespace-nowrap">{formatDate(r.from)}</td><td className="whitespace-nowrap">{formatDate(r.to)}</td><td className="tabular-nums">{r.days}</td>
                  <td className="max-w-[220px]">{r.reason}{r.note && <span className="cc-muted block text-[11px]">{r.note}</span>}</td>
                  <td><Chip tone={tone[r.status]}>{r.status}</Chip></td>
                  <td>{r.status === 'Pending' ? <RowActions><ActionBtn icon={<CheckCircle2 className="w-3.5 h-3.5" />} label="Approve" tone="good" onClick={() => setDeciding({ r, approve: true })} /><ActionBtn icon={<XCircle className="w-3.5 h-3.5" />} label="Reject" tone="bad" onClick={() => setDeciding({ r, approve: false })} /></RowActions> : <span className="cc-muted">—</span>}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <PagerBar page={page} totalPages={totalPages} total={rows.length} label="requests" onPage={setPage} />
      </SectionCard>
      {deciding && <Decide r={deciding.r} approve={deciding.approve} name={nameOf(deciding.r)} onClose={() => setDeciding(null)} onDone={onToast} />}
    </div>
  );
};

/** Deterministic 14-day log for the employee (no real punch feed in the portal). */
const logsFor = (c: Candidate) => {
  let h = 0;
  for (const ch of c.id) h = (h * 31 + ch.charCodeAt(0)) >>> 0;
  return Array.from({ length: 14 }, (_, i) => {
    const d = new Date('2026-12-11T00:00:00Z'); d.setUTCDate(d.getUTCDate() - i);
    const wk = d.getUTCDay();
    const roll = (h + i * 7) % 10;
    const status = wk === 0 ? 'Weekly off' : roll === 0 ? 'Absent' : roll === 1 ? 'On leave' : roll === 2 ? 'Late' : 'Present';
    const inMin = 9 * 60 + (status === 'Late' ? 25 : (h + i) % 12);
    const outMin = inMin + 8 * 60 + ((h + i * 3) % 40);
    const t = (m: number) => `${String(Math.floor(m / 60)).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`;
    const worked = status === 'Present' || status === 'Late';
    return { date: d.toISOString().slice(0, 10), status, in: worked ? t(inMin) : '—', out: worked ? t(outMin) : '—', hours: worked ? ((outMin - inMin) / 60).toFixed(1) : '—' };
  });
};

const TeamAttendance: React.FC<{ people: Candidate[] }> = ({ people }) => {
  const [search, setSearch] = useState('');
  const [open, setOpen] = useState<Candidate | null>(null);
  const rows = people.filter((c) => !search.trim() || `${c.firstName} ${c.lastName} ${c.userId}`.toLowerCase().includes(search.trim().toLowerCase()));
  const { page, setPage, totalPages, pageItems } = usePaging(rows, search);
  return (
    <SectionCard title="Team attendance" subtitle="Open an employee to see their daily logs">
      <FilterBar className="lg:grid-cols-3"><SearchBox value={search} onChange={setSearch} placeholder="Search employee" /></FilterBar>
      <div className="cc-table-wrap">
        <table className="cc-table min-w-[600px]">
          <thead><tr><th>#</th><th>Employee</th><th>Designation</th><th>Actions</th></tr></thead>
          <tbody>
            {pageItems.length === 0 && <EmptyRow cols={4}>No employees.</EmptyRow>}
            {pageItems.map((c, i) => (
              <tr key={c.id}><td className="tabular-nums cc-muted">{(page - 1) * 10 + i + 1}</td><td className="cc-title font-semibold">{c.firstName} {c.lastName}<span className="cc-muted block text-[11px]">{c.userId}</span></td><td>{c.designation}</td><td><RowActions><ActionBtn icon={<Eye className="w-3.5 h-3.5" />} label="View Logs" tone="info" onClick={() => setOpen(c)} /></RowActions></td></tr>
            ))}
          </tbody>
        </table>
      </div>
      <PagerBar page={page} totalPages={totalPages} total={rows.length} label="employees" onPage={setPage} />
      {open && (
        <Modal title={`${open.firstName} ${open.lastName}`} subtitle="Last 14 days" icon={<UserCheck className="w-4 h-4" />} size="lg" onClose={() => setOpen(null)} footer={<button type="button" className="cc-btn cc-btn-secondary" onClick={() => setOpen(null)}>Close</button>}>
          <div className="cc-table-wrap"><table className="cc-table"><thead><tr><th>Date</th><th>Status</th><th>Check-in</th><th>Check-out</th><th>Hours</th></tr></thead>
            <tbody>{logsFor(open).map((l) => <tr key={l.date}><td className="whitespace-nowrap">{formatDate(l.date)}</td><td><Chip tone={l.status === 'Present' ? 'good' : l.status === 'Late' ? 'warn' : l.status === 'Absent' ? 'bad' : 'muted'}>{l.status}</Chip></td><td>{l.in}</td><td>{l.out}</td><td className="tabular-nums">{l.hours}</td></tr>)}</tbody></table></div>
        </Modal>
      )}
    </SectionCard>
  );
};

const APPROVAL_TABS = [{ value: 'leave', label: 'Leave Manage' }, { value: 'compoff', label: 'CO + Request' }, { value: 'team', label: 'Team Attendance' }, { value: 'flash', label: 'Daily Flash' }];

export const ApprovalsPage: React.FC<{ candidates: Candidate[] }> = ({ candidates }) => {
  const [tab, setTab] = useState('leave');
  const tabs = useVisibleTabs('approvals', APPROVAL_TABS);
  const activeTab = tabs.some((t) => t.value === tab) ? tab : tabs[0]?.value ?? '';
  const { message, showToast, hideToast } = useToast(3500);
  const people = useMemo(() => candidates.filter((c) => c.joiningStatus === 'Joined'), [candidates]);
  // Link the seeded requests to joined employees, once.
  useEffect(() => {
    if (people.length === 0) return;
    leaveStore.get().forEach((r, i) => { if (!r.candidateId) leaveStore.update(r.id, { candidateId: people[(i * 3) % people.length].id }); });
  }, [people]);
  return (
    <div className="flex-1 flex flex-col">
      <PageHeader icon={CalendarClock} title="Manager Attendance" subtitle="Approve leave and comp-off requests, review team attendance logs and the daily flash" />
      <PageBody>
        {tabs.length > 0 && <CategoryTabs tabs={tabs} value={activeTab} onChange={setTab} />}
        {activeTab === 'leave' && <Requests kind="Leave" people={people} onToast={showToast} />}
        {activeTab === 'compoff' && <Requests kind="Comp-Off" people={people} onToast={showToast} />}
        {activeTab === 'team' && <TeamAttendance people={people} />}
        {activeTab === 'flash' && <DailyFlashTab people={people} />}
      </PageBody>
      <Toast message={message} onClose={hideToast} />
    </div>
  );
};
