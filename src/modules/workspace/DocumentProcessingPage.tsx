import React, { useMemo, useState } from 'react';
import { FileCheck2, Search } from 'lucide-react';
import { PageHeader } from '../../components/page/PageHeader';
import { PageBody } from '../../components/page/PageBody';
import { CategoryTabs } from '../../components/page/CategoryTabs';
import { SectionCard } from '../../components/page/SectionCard';
import { SelectMenu } from '../../components/ui/SelectMenu';
import { useVisibleTabs } from '../../access/sectionAccess';
import { Chip } from '../dashboard/command-center/shared';
import type { Candidate } from '../../types/onboarding';
import { ActionBtn, EmptyRow, exportRowsCsv, FilterBar, Modal, PagerBar, RowActions, SearchBox, usePaging } from '../clients/ClientUi';
import { createListStore } from './listStore';

const MANDATORY = ['Aadhaar', 'PAN', 'Bank'] as const;
const docStats = (c: Candidate) => {
  const recs = c.kycRecords.filter((r) => (MANDATORY as readonly string[]).includes(r.documentType));
  const uploaded = recs.filter((r) => r.documentAvailability === 'Document Uploaded').length;
  const verified = recs.filter((r) => r.status === 'Verified').length + c.documents.filter((d) => d.status === 'Verified').length;
  return { all: c.documents.length + recs.length, mandatory: MANDATORY.length, uploaded, verified, byCandidate: c.documents.length + uploaded, recs };
};

interface Lead { id: string; name: string; email: string; contact: string; client: string; location: string; remarks: string; docs: string }
export const leadStore = createListStore<Lead>([
  { id: 'LD-0001', name: 'Rahul Menon', email: 'rahul.m@example.com', contact: '9811100011', client: 'Tata Consultancy Services', location: 'Bangalore - Whitefield', remarks: 'Pushed, but Aadhaar name mismatch', docs: '2 of 5 uploaded' },
  { id: 'LD-0002', name: 'Farah Siddiqui', email: 'farah.s@example.com', contact: '9811100022', client: 'Flipkart Internet Pvt Ltd', location: 'Hyderabad - HITEC City', remarks: 'Waiting for client location mapping', docs: '0 of 5 uploaded' },
  { id: 'LD-0003', name: 'Joseph D\'Souza', email: 'joseph.d@example.com', contact: '9811100033', client: 'HDFC Bank Ltd', location: 'Mumbai - BKC', remarks: 'Duplicate PAN found in portal', docs: '5 of 5 uploaded' },
  { id: 'LD-0004', name: 'Ankita Roy', email: 'ankita.r@example.com', contact: '9811100044', client: 'Infosys Technologies', location: 'Pune - Hinjewadi', remarks: 'Data push failed: missing date of joining', docs: '4 of 5 uploaded' },
]);

const ApprovalRequired: React.FC<{ people: Candidate[] }> = ({ people }) => {
  const [search, setSearch] = useState('');
  const [client, setClient] = useState('all');
  const [open, setOpen] = useState<Candidate | null>(null);
  const clients = useMemo(() => [...new Set(people.map((c) => c.clientName))].sort(), [people]);
  const rows = people.filter((c) => {
    const s = docStats(c);
    const needs = s.uploaded > 0 && s.verified < s.uploaded; // documents are in but not all verified
    return needs && (client === 'all' || c.clientName === client) && (!search.trim() || `${c.firstName} ${c.lastName} ${c.userId} ${c.email}`.toLowerCase().includes(search.trim().toLowerCase()));
  });
  const { page, setPage, totalPages, pageItems } = usePaging(rows, `${search}|${client}`);
  return (
    <SectionCard title="Approval required" subtitle="Candidates whose uploaded documents are waiting to be verified" action={<button type="button" className="cc-btn cc-btn-secondary" onClick={() => exportRowsCsv('approval-required.csv', ['Name', 'Employee code', 'Email', 'Status', 'Client', 'All documents', 'Mandatory', 'Mandatory uploaded', 'Verified', 'Uploaded by candidate'], rows.map((c) => { const s = docStats(c); return [`${c.firstName} ${c.lastName}`, c.userId, c.email, c.candidateStatus ?? c.joiningStatus, c.clientName, s.all, s.mandatory, s.uploaded, s.verified, s.byCandidate]; }))}>Export</button>}>
      <FilterBar className="lg:grid-cols-3">
        <SearchBox value={search} onChange={setSearch} placeholder="Search name, code or email" />
        <SelectMenu aria-label="Client" className="cc-input" value={client} onChange={(e) => setClient(e.target.value)}><option value="all">All clients</option>{clients.map((c) => <option key={c} value={c}>{c}</option>)}</SelectMenu>
      </FilterBar>
      <div className="cc-table-wrap">
        <table className="cc-table min-w-[1100px]">
          <thead><tr><th>S.No.</th><th>Name</th><th>Employee code</th><th>Email</th><th>Status</th><th>Client name</th><th>All documents</th><th>Mandatory documents</th><th>Mandatory uploaded</th><th>Verified document</th><th>Uploaded by candidate</th><th>View details</th></tr></thead>
          <tbody>
            {pageItems.length === 0 && <EmptyRow cols={12}>Nothing is waiting for approval.</EmptyRow>}
            {pageItems.map((c, i) => { const s = docStats(c); return (
              <tr key={c.id}>
                <td className="tabular-nums cc-muted">{(page - 1) * 10 + i + 1}</td><td className="cc-title font-semibold">{c.firstName} {c.lastName}</td><td className="tabular-nums">{c.userId}</td><td>{c.email}</td><td>{c.candidateStatus ?? c.joiningStatus}</td><td>{c.clientName}</td>
                <td className="tabular-nums">{s.all}</td><td className="tabular-nums">{s.mandatory}</td><td className="tabular-nums">{s.uploaded}</td><td className="tabular-nums">{s.verified}</td><td className="tabular-nums">{s.byCandidate}</td>
                <td><RowActions><ActionBtn icon={<Search className="w-3.5 h-3.5" />} label="View" tone="info" onClick={() => setOpen(c)} /></RowActions></td>
              </tr>); })}
          </tbody>
        </table>
      </div>
      <PagerBar page={page} totalPages={totalPages} total={rows.length} label="candidates" onPage={setPage} />
      {open && (
        <Modal title={`${open.firstName} ${open.lastName}`} subtitle={`${open.userId} · ${open.clientName}`} icon={<FileCheck2 className="w-4 h-4" />} size="lg" onClose={() => setOpen(null)} footer={<button type="button" className="cc-btn cc-btn-secondary" onClick={() => setOpen(null)}>Close</button>}>
          <div className="cc-table-wrap"><table className="cc-table"><thead><tr><th>Document</th><th>Category</th><th>Status</th></tr></thead><tbody>
            {docStats(open).recs.map((r) => <tr key={r.id}><td>{r.documentType}</td><td>Identity / KYC</td><td><Chip tone={r.status === 'Verified' ? 'good' : r.documentAvailability === 'Document Uploaded' ? 'warn' : 'muted'}>{r.status === 'Verified' ? 'Verified' : r.documentAvailability ?? 'Not uploaded'}</Chip></td></tr>)}
            {open.documents.map((d) => <tr key={d.id}><td>{d.name}</td><td>{d.category}</td><td><Chip tone={d.status === 'Verified' ? 'good' : d.status === 'Rejected' ? 'bad' : 'warn'}>{d.status}</Chip></td></tr>)}
          </tbody></table></div>
        </Modal>
      )}
    </SectionCard>
  );
};

const ClientDocStatus: React.FC<{ people: Candidate[] }> = ({ people }) => {
  const rows = useMemo(() => {
    const m = new Map<string, { n: number; complete: number; pending: number; verified: number }>();
    people.forEach((c) => { const s = docStats(c); const r = m.get(c.clientName) ?? { n: 0, complete: 0, pending: 0, verified: 0 }; r.n += 1; if (s.uploaded === s.mandatory) r.complete += 1; else r.pending += 1; if (s.verified >= s.mandatory) r.verified += 1; m.set(c.clientName, r); });
    return [...m.entries()].sort((a, b) => a[0].localeCompare(b[0]));
  }, [people]);
  return (
    <SectionCard title="Document process by client" subtitle="Mandatory documents (Aadhaar, PAN, Bank) per client">
      <div className="cc-table-wrap"><table className="cc-table min-w-[700px]"><thead><tr><th>Client</th><th>Candidates</th><th>All mandatory uploaded</th><th>Pending upload</th><th>Fully verified</th><th>Completion</th></tr></thead>
        <tbody>{rows.length === 0 && <EmptyRow cols={6}>No clients.</EmptyRow>}{rows.map(([client, r]) => { const pct = Math.round((r.complete / r.n) * 100); return (
          <tr key={client}><td className="cc-title font-semibold">{client}</td><td className="tabular-nums">{r.n}</td><td className="tabular-nums">{r.complete}</td><td className="tabular-nums">{r.pending}</td><td className="tabular-nums">{r.verified}</td>
            <td className="min-w-[140px]"><div className="h-1.5 rounded-full bg-slate-200 dark:bg-slate-700 overflow-hidden" role="progressbar" aria-valuenow={pct} aria-valuemin={0} aria-valuemax={100} aria-label={`${client} completion`}><div className="h-full rounded-full bg-[var(--cc-accent)]" style={{ width: `${pct}%` }} /></div><span className="cc-muted text-[11px] tabular-nums">{pct}%</span></td></tr>); })}</tbody></table></div>
    </SectionCard>
  );
};

const Leads: React.FC = () => {
  const leads = leadStore.use();
  const [search, setSearch] = useState('');
  const rows = leads.filter((l) => !search.trim() || `${l.name} ${l.email} ${l.client}`.toLowerCase().includes(search.trim().toLowerCase()));
  const { page, setPage, totalPages, pageItems } = usePaging(rows, search);
  return (
    <SectionCard title="Candidate migration pending" subtitle="Leads whose data could not be moved into onboarding yet">
      <FilterBar className="lg:grid-cols-3"><SearchBox value={search} onChange={setSearch} placeholder="Search lead, email or client" /></FilterBar>
      <div className="cc-table-wrap"><table className="cc-table min-w-[900px]"><thead><tr><th>Lead</th><th>Name</th><th>Email</th><th>Contact</th><th>Client</th><th>Client location</th><th>Data push remarks</th><th>Documents</th><th>Action</th></tr></thead>
        <tbody>{pageItems.length === 0 && <EmptyRow cols={9}>No leads pending migration.</EmptyRow>}{pageItems.map((l) => (
          <tr key={l.id}><td className="tabular-nums">{l.id}</td><td className="cc-title font-semibold">{l.name}</td><td>{l.email}</td><td>{l.contact}</td><td>{l.client}</td><td>{l.location}</td><td className="max-w-[220px]">{l.remarks}</td><td>{l.docs}</td>
            <td><RowActions><ActionBtn icon={<FileCheck2 className="w-3.5 h-3.5" />} label="Mark migrated" tone="good" onClick={() => leadStore.remove(l.id)} /></RowActions></td></tr>))}</tbody></table></div>
      <PagerBar page={page} totalPages={totalPages} total={rows.length} label="leads" onPage={setPage} />
    </SectionCard>
  );
};

const DOC_PROCESS_TABS = [{ value: 'status', label: 'Doc Process' }, { value: 'approval', label: 'Approval Required' }, { value: 'leads', label: "Lead's & Migration Pending" }];

export const DocumentProcessingPage: React.FC<{ candidates: Candidate[] }> = ({ candidates }) => {
  const [tab, setTab] = useState('status');
  const tabs = useVisibleTabs('doc-processing', DOC_PROCESS_TABS);
  const activeTab = tabs.some((t) => t.value === tab) ? tab : tabs[0]?.value ?? '';
  return (
    <div className="flex-1 flex flex-col">
      <PageHeader icon={FileCheck2} title="Doc Manage" subtitle="Document status by client, approvals waiting for verification, and leads pending migration" />
      <PageBody>
        {tabs.length > 0 && <CategoryTabs tabs={tabs} value={activeTab} onChange={setTab} />}
        {activeTab === 'status' && <ClientDocStatus people={candidates} />}
        {activeTab === 'approval' && <ApprovalRequired people={candidates} />}
        {activeTab === 'leads' && <Leads />}
      </PageBody>
    </div>
  );
};
