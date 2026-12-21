import React, { useMemo, useState } from 'react';
import { BarChart3, Check, Download, X } from 'lucide-react';
import { PageHeader } from '../../components/page/PageHeader';
import { PageBody } from '../../components/page/PageBody';
import { CategoryTabs } from '../../components/page/CategoryTabs';
import { SectionCard } from '../../components/page/SectionCard';
import { SelectMenu } from '../../components/ui/SelectMenu';
import { Toast } from '../../components/ui/Toast';
import { useToast } from '../../hooks/useToast';
import { useVisibleTabs } from '../../access/sectionAccess';
import { Chip } from '../dashboard/command-center/shared';
import type { Candidate, KycRecord } from '../../types/onboarding';
import { ActionBtn, EmptyRow, exportRowsCsv, Field, FilterBar, FormError, Modal, PagerBar, RowActions, SearchBox, usePaging, formatDate } from '../clients/ClientUi';
import { DASHBOARD_REFERENCE_DATE } from '../dashboard/dashboard.metrics';

const rec = (c: Candidate, t: KycRecord['documentType']) => c.kycRecords.find((r) => r.documentType === t);
const yes = (b: boolean) => (b ? <Check className="w-3.5 h-3.5 text-emerald-500" aria-label="Yes" /> : <X className="w-3.5 h-3.5 text-rose-500" aria-label="No" />);
const daysBetween = (a: string, b: string) => Math.max(0, Math.round((new Date(b).getTime() - new Date(a).getTime()) / 86400000));

/** Filters shared by the report tabs. */
const useReportFilters = (people: Candidate[]) => {
  const [client, setClient] = useState('all');
  const [search, setSearch] = useState('');
  const clients = useMemo(() => [...new Set(people.map((c) => c.clientName))].sort(), [people]);
  const rows = people.filter((c) => (client === 'all' || c.clientName === client) && (!search.trim() || `${c.firstName} ${c.lastName} ${c.email} ${c.phone} ${c.userId} ${c.clientCandidateCode ?? ''}`.toLowerCase().includes(search.trim().toLowerCase())));
  const bar = (
    <FilterBar className="lg:grid-cols-3">
      <SelectMenu aria-label="Client name" className="cc-input" value={client} onChange={(e) => setClient(e.target.value)}><option value="all">All clients</option>{clients.map((c) => <option key={c} value={c}>{c}</option>)}</SelectMenu>
      <SearchBox value={search} onChange={setSearch} placeholder="By name, email, contact, code" />
    </FilterBar>
  );
  return { rows, bar, key: `${client}|${search}` };
};

const NewJoinerTracker: React.FC<{ people: Candidate[] }> = ({ people }) => {
  const joiners = people.filter((c) => c.joiningStatus === 'Joined' || c.joiningStatus === 'Offer Accepted');
  const { rows, bar, key } = useReportFilters(joiners);
  const { page, setPage, totalPages, pageItems } = usePaging(rows, key);
  const view = (c: Candidate) => {
    const aadhaar = rec(c, 'Aadhaar'), pan = rec(c, 'PAN'), bank = rec(c, 'Bank'), uan = rec(c, 'UAN');
    const pf = c.grossSalaryMonthly > 0, esic = c.grossSalaryMonthly > 0 && c.grossSalaryMonthly <= 21000;
    return { aadhaar, pan, bank, uan, pf, esic, offer: c.letters.some((l) => l.status === 'Accepted'), form11: c.documents.some((d) => /form.?11/i.test(d.name)) };
  };
  const cols = ['Cand detail', 'Client', 'UAN status', 'ESIC status', 'Offer letter online', 'PAN doc', 'PAN no.', 'Aadhaar no.', 'Aadhaar doc', 'Bank doc', 'Bank name', 'Account no.', 'IFSC', 'UAN no.', 'PF applicable', 'PF amount', 'ESIC applicable', 'Gross', 'Form 11', 'Created', 'Date of joining', 'Candidate status'];
  return (
    <SectionCard title="New joiner tracker" subtitle="Everything needed to put a new joiner on payroll, in one row" action={<button type="button" className="cc-btn cc-btn-secondary" onClick={() => exportRowsCsv('new-joiner-tracker.csv', cols, rows.map((c) => { const v = view(c); return [`${c.firstName} ${c.lastName} (${c.userId})`, c.clientName, v.uan?.status ?? '', v.esic ? 'Applicable' : 'Not applicable', v.offer ? 'Yes' : 'No', v.pan?.documentAvailability === 'Document Uploaded' ? 'Yes' : 'No', v.pan?.documentNumber ?? '', v.aadhaar?.documentNumber ?? '', v.aadhaar?.documentAvailability === 'Document Uploaded' ? 'Yes' : 'No', v.bank?.documentAvailability === 'Document Uploaded' ? 'Yes' : 'No', c.bankName, c.accountNumber, c.ifscCode, v.uan?.documentNumber ?? '', v.pf ? 'Yes' : 'No', v.pf ? Math.min(1800, Math.round(c.grossSalaryMonthly * 0.06)) : 0, v.esic ? 'Yes' : 'No', c.grossSalaryMonthly, v.form11 ? 'Yes' : 'No', c.registrationDate, c.dateOfJoining, c.candidateStatus ?? c.joiningStatus]; }))}><Download className="w-3.5 h-3.5" /> Data Export</button>}>
      {bar}
      <div className="cc-table-wrap">
        <table className="cc-table min-w-[2200px]">
          <thead><tr><th>Sr.no</th>{cols.map((c) => <th key={c}>{c}</th>)}</tr></thead>
          <tbody>
            {pageItems.length === 0 && <EmptyRow cols={cols.length + 1}>No new joiners match.</EmptyRow>}
            {pageItems.map((c, i) => { const v = view(c); return (
              <tr key={c.id}>
                <td className="tabular-nums cc-muted">{(page - 1) * 10 + i + 1}</td>
                <td className="cc-title font-semibold whitespace-nowrap">{c.firstName} {c.lastName}<span className="cc-muted block text-[11px]">{c.userId}</span></td><td>{c.clientName}</td>
                <td><Chip tone={v.uan?.status === 'Verified' ? 'good' : 'warn'}>{v.uan?.status ?? 'Not started'}</Chip></td><td><Chip tone={v.esic ? 'info' : 'muted'}>{v.esic ? 'Applicable' : 'Not applicable'}</Chip></td>
                <td>{yes(v.offer)}</td><td>{yes(v.pan?.documentAvailability === 'Document Uploaded')}</td><td className="tabular-nums">{v.pan?.documentNumber || '—'}</td><td className="tabular-nums">{v.aadhaar?.documentNumber || '—'}</td><td>{yes(v.aadhaar?.documentAvailability === 'Document Uploaded')}</td><td>{yes(v.bank?.documentAvailability === 'Document Uploaded')}</td>
                <td>{c.bankName || '—'}</td><td className="tabular-nums">{c.accountNumber || '—'}</td><td className="tabular-nums">{c.ifscCode || '—'}</td><td className="tabular-nums">{v.uan?.documentNumber || '—'}</td>
                <td>{yes(v.pf)}</td><td className="tabular-nums">{v.pf ? `₹${Math.min(1800, Math.round(c.grossSalaryMonthly * 0.06)).toLocaleString('en-IN')}` : '—'}</td><td>{yes(v.esic)}</td><td className="tabular-nums">₹{c.grossSalaryMonthly.toLocaleString('en-IN')}</td><td>{yes(v.form11)}</td>
                <td className="whitespace-nowrap">{formatDate(c.registrationDate)}</td><td className="whitespace-nowrap">{formatDate(c.dateOfJoining)}</td><td>{c.candidateStatus ?? c.joiningStatus}</td>
              </tr>); })}
          </tbody>
        </table>
      </div>
      <PagerBar page={page} totalPages={totalPages} total={rows.length} label="joiners" onPage={setPage} />
    </SectionCard>
  );
};

/** Joined candidates with no UAN on file. Updating one records the number for this session. */
const UanNotUpdated: React.FC<{ people: Candidate[]; onToast: (m: string) => void }> = ({ people, onToast }) => {
  const [generated, setGenerated] = useState<Record<string, { uan: string; remark: string }>>({});
  const [editing, setEditing] = useState<Candidate | null>(null);
  const pending = people.filter((c) => c.joiningStatus === 'Joined' && !rec(c, 'UAN')?.documentNumber && !generated[c.id]);
  const { rows, bar, key } = useReportFilters(pending);
  const { page, setPage, totalPages, pageItems } = usePaging(rows, `${key}|${pending.length}`);
  return (
    <SectionCard title="UAN not updated" subtitle="Joined candidates whose UAN is still missing" action={<button type="button" className="cc-btn cc-btn-secondary" onClick={() => exportRowsCsv('uan-not-updated.csv', ['Candidate', 'Code', 'Contact', 'Old UAN', 'Generated UAN', 'Client', 'Register date', 'Date of joining', 'Days since joining', 'Remark'], rows.map((c) => [`${c.firstName} ${c.lastName}`, c.userId, c.phone, '', '', c.clientName, c.registrationDate, c.dateOfJoining, daysBetween(c.dateOfJoining, DASHBOARD_REFERENCE_DATE), rec(c, 'UAN')?.remarks ?? '']))}><Download className="w-3.5 h-3.5" /> Data Export</button>}>
      {bar}
      <div className="cc-table-wrap">
        <table className="cc-table min-w-[1100px]">
          <thead><tr><th>Sr.no</th><th>Cand detail</th><th>Contact</th><th>Old UAN</th><th>Generated UAN</th><th>Client name</th><th>Register date</th><th>Date of joining</th><th>Past date</th><th>UAN remark</th><th>Action</th></tr></thead>
          <tbody>
            {pageItems.length === 0 && <EmptyRow cols={11}>Every joined candidate has a UAN.</EmptyRow>}
            {pageItems.map((c, i) => { const days = daysBetween(c.dateOfJoining, DASHBOARD_REFERENCE_DATE); return (
              <tr key={c.id}>
                <td className="tabular-nums cc-muted">{(page - 1) * 10 + i + 1}</td>
                <td className="cc-title font-semibold">{c.firstName} {c.lastName}<span className="cc-muted block text-[11px]">{c.userId} · {c.email}</span></td><td>{c.phone}</td><td className="cc-muted">—</td><td className="cc-muted">—</td><td>{c.clientName}</td>
                <td className="whitespace-nowrap">{formatDate(c.registrationDate)}</td><td className="whitespace-nowrap">{formatDate(c.dateOfJoining)}</td><td><Chip tone={days > 30 ? 'bad' : days > 15 ? 'warn' : 'info'}>{days} days</Chip></td>
                <td className="max-w-[200px]">{rec(c, 'UAN')?.remarks ?? <span className="cc-muted">—</span>}</td>
                <td><RowActions><ActionBtn icon={<Check className="w-3.5 h-3.5" />} label="Update UAN" tone="good" onClick={() => setEditing(c)} /></RowActions></td>
              </tr>); })}
          </tbody>
        </table>
      </div>
      <PagerBar page={page} totalPages={totalPages} total={rows.length} label="candidates" onPage={setPage} />
      {editing && <UanDialog c={editing} onClose={() => setEditing(null)} onSave={(uan, remark) => { setGenerated((g) => ({ ...g, [editing.id]: { uan, remark } })); onToast(`UAN recorded for ${editing.firstName} ${editing.lastName}.`); setEditing(null); }} />}
    </SectionCard>
  );
};

const UanDialog: React.FC<{ c: Candidate; onClose: () => void; onSave: (uan: string, remark: string) => void }> = ({ c, onClose, onSave }) => {
  const [uan, setUan] = useState('');
  const [remark, setRemark] = useState('');
  const [error, setError] = useState<string | null>(null);
  return (
    <Modal title="Update UAN" subtitle={`${c.firstName} ${c.lastName} · ${c.userId}`} onClose={onClose} footer={<><button type="button" className="cc-btn cc-btn-secondary" onClick={onClose}>Cancel</button><button type="submit" form="uan-form" className="cc-btn cc-btn-primary">Save UAN</button></>}>
      <form id="uan-form" noValidate className="space-y-3" onSubmit={(e) => { e.preventDefault(); if (!/^\d{12}$/.test(uan)) return setError('UAN must be exactly 12 digits.'); onSave(uan, remark.trim()); }}>
        <FormError message={error} />
        <Field label="UAN" required><input className="cc-input" aria-label="UAN" inputMode="numeric" maxLength={12} value={uan} onChange={(e) => setUan(e.target.value.replace(/\D/g, ''))} autoFocus /></Field>
        <Field label="Remark"><input className="cc-input" aria-label="Remark" value={remark} maxLength={100} onChange={(e) => setRemark(e.target.value)} /></Field>
      </form>
    </Modal>
  );
};

const EndOfContracts: React.FC<{ people: Candidate[] }> = ({ people }) => {
  const [window, setWindow] = useState('60');
  const withEnd = people.filter((c) => c.endOfContract && c.joiningStatus === 'Joined');
  const inWindow = withEnd.filter((c) => { const d = daysBetween(DASHBOARD_REFERENCE_DATE, c.endOfContract as string); return (c.endOfContract as string) >= DASHBOARD_REFERENCE_DATE && d <= Number(window); });
  const { rows, bar, key } = useReportFilters(inWindow);
  const { page, setPage, totalPages, pageItems } = usePaging(rows, `${key}|${window}`);
  return (
    <SectionCard title="End of contracts" subtitle="Contracts ending soon" action={<SelectMenu aria-label="Ending within" className="cc-input !h-9" value={window} onChange={(e) => setWindow(e.target.value)}>{['30', '60', '90'].map((d) => <option key={d} value={d}>Ending within {d} days</option>)}</SelectMenu>}>
      {bar}
      <div className="cc-table-wrap"><table className="cc-table min-w-[800px]"><thead><tr><th>Sr.no</th><th>Cand detail</th><th>Client name</th><th>Date of joining</th><th>End of contract</th><th>Days left</th></tr></thead>
        <tbody>{pageItems.length === 0 && <EmptyRow cols={6}>No contracts end in this window.</EmptyRow>}{pageItems.map((c, i) => { const d = daysBetween(DASHBOARD_REFERENCE_DATE, c.endOfContract as string); return (
          <tr key={c.id}><td className="tabular-nums cc-muted">{(page - 1) * 10 + i + 1}</td><td className="cc-title font-semibold">{c.firstName} {c.lastName}<span className="cc-muted block text-[11px]">{c.userId}</span></td><td>{c.clientName}</td><td className="whitespace-nowrap">{formatDate(c.dateOfJoining)}</td><td className="whitespace-nowrap">{formatDate(c.endOfContract as string)}</td><td><Chip tone={d <= 15 ? 'bad' : d <= 30 ? 'warn' : 'info'}>{d} days</Chip></td></tr>); })}</tbody></table></div>
      <PagerBar page={page} totalPages={totalPages} total={rows.length} label="contracts" onPage={setPage} />
    </SectionCard>
  );
};

const REPORT_TABS = [{ value: 'joiners', label: 'New Joiner Tracker' }, { value: 'uan', label: 'UAN Not Updated' }, { value: 'eoc', label: 'End of Contracts' }];

export const ReportsPage: React.FC<{ candidates: Candidate[] }> = ({ candidates }) => {
  const [tab, setTab] = useState('joiners');
  const tabs = useVisibleTabs('reports', REPORT_TABS);
  const activeTab = tabs.some((t) => t.value === tab) ? tab : tabs[0]?.value ?? '';
  const { message, showToast, hideToast } = useToast(3500);
  return (
    <div className="flex-1 flex flex-col">
      <PageHeader icon={BarChart3} title="Onboarding Reports" subtitle="New joiner tracker, UAN not updated and end-of-contract reports" />
      <PageBody>
        {tabs.length > 0 && <CategoryTabs tabs={tabs} value={activeTab} onChange={setTab} />}
        {activeTab === 'joiners' && <NewJoinerTracker people={candidates} />}
        {activeTab === 'uan' && <UanNotUpdated people={candidates} onToast={showToast} />}
        {activeTab === 'eoc' && <EndOfContracts people={candidates} />}
      </PageBody>
      <Toast message={message} onClose={hideToast} />
    </div>
  );
};
