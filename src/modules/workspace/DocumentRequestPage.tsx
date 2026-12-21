import React, { useMemo, useState } from 'react';
import { CheckCircle2, Download, FileStack, Info, Send, X, XCircle } from 'lucide-react';
import { PageHeader } from '../../components/page/PageHeader';
import { PageBody } from '../../components/page/PageBody';
import { CategoryTabs } from '../../components/page/CategoryTabs';
import { SectionCard } from '../../components/page/SectionCard';
import { SelectMenu } from '../../components/ui/SelectMenu';
import { Toast } from '../../components/ui/Toast';
import { useToast } from '../../hooks/useToast';
import { useVisibleTabs } from '../../access/sectionAccess';
import { Chip } from '../dashboard/command-center/shared';
import type { Candidate } from '../../types/onboarding';
import { ActionBtn, EmptyRow, exportRowsCsv, Field, FilterBar, FormError, Modal, PagerBar, RowActions, usePaging, formatDate } from '../clients/ClientUi';
import { createListStore, today } from './listStore';

export const DOC_TYPES = ['Aadhaar card', 'PAN card', 'Bank passbook / cancelled cheque', 'Passport size photo', 'Educational certificates', 'Experience letters', 'Form 11', 'PF Form 2', 'Offer letter acknowledgement', 'Previous payslips'];
type ReqStatus = 'Pending approval' | 'Approved' | 'Rejected';
export interface DocRequest { id: string; name: string; description: string; docs: string[]; candidateIds: string[]; client: string; requestedBy: string; requestedOn: string; decidedBy: string; decidedOn: string; status: ReqStatus }

const ME = 'Ananya (Ops Lead)';
export const docRequestStore = createListStore<DocRequest>([
  { id: 'DR-0003', name: 'PF audit: ID proofs', description: 'Identity documents for the annual PF audit.', docs: ['Aadhaar card', 'PAN card'], candidateIds: [], client: 'Tata Consultancy Services', requestedBy: 'Vikram (Client HR)', requestedOn: '2026-12-02', decidedBy: ME, decidedOn: '2026-12-03', status: 'Approved' },
  { id: 'DR-0002', name: 'Bank proofs for payroll migration', description: '', docs: ['Bank passbook / cancelled cheque'], candidateIds: [], client: 'Flipkart Internet Pvt Ltd', requestedBy: 'Meera Nair (HRBP)', requestedOn: '2026-12-08', decidedBy: '', decidedOn: '', status: 'Pending approval' },
]);

const REQUESTERS = ['Ananya (Ops Lead)', 'Vikram (Client HR)', 'Meera Nair (HRBP)'];

const CreateRequest: React.FC<{ candidates: Candidate[]; onCreated: (m: string) => void }> = ({ candidates, onCreated }) => {
  const clients = useMemo(() => [...new Set(candidates.map((c) => c.clientName))].sort(), [candidates]);
  const [client, setClient] = useState('');
  const [from, setFrom] = useState('');
  const [to, setTo] = useState('');
  const [emp, setEmp] = useState('');
  const [docs, setDocs] = useState<string[]>([]);
  const [listed, setListed] = useState<Candidate[] | null>(null);
  const [picked, setPicked] = useState<string[]>([]);
  const [naming, setNaming] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const create = () => {
    if (!client) return setError('Select a client.');
    if (docs.length === 0) return setError('Select at least one document.');
    if (from && to && to < from) return setError('Date of joining "to" cannot be before "from".');
    const q = emp.trim().toLowerCase();
    const rows = candidates.filter((c) => c.clientName === client && (!from || c.dateOfJoining >= from) && (!to || c.dateOfJoining <= to) && (!q || c.userId.toLowerCase().includes(q)));
    setError(rows.length ? null : 'No candidates match these filters.');
    setListed(rows);
    setPicked(rows.map((r) => r.id));
  };
  const allSelected = !!listed?.length && picked.length === listed.length;
  const { page, setPage, totalPages, pageItems } = usePaging(listed ?? [], String(listed?.length));

  return (
    <SectionCard title="Create document request" subtitle="Pick candidates and the documents you need from them">
      <FormError message={error} />
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 mt-2">
        <Field label="Select clients" required>
          <SelectMenu className="cc-input" aria-label="Select clients" value={client} onChange={(e) => { setClient(e.target.value); setListed(null); }}>
            <option value="">Select Fields</option>
            {clients.map((c) => <option key={c} value={c}>{c}</option>)}
          </SelectMenu>
        </Field>
        <Field label="Date of joining from"><input type="date" className="cc-input" aria-label="Date of joining from" value={from} onChange={(e) => setFrom(e.target.value)} /></Field>
        <Field label="Date of joining to"><input type="date" className="cc-input" aria-label="Date of joining to" value={to} onChange={(e) => setTo(e.target.value)} /></Field>
        <Field label="By emp code"><input className="cc-input" aria-label="By emp code" value={emp} onChange={(e) => setEmp(e.target.value)} placeholder="Employee code" /></Field>
        <div className="sm:col-span-2 lg:col-span-4">
          <label className="cc-label">Document list <span className="text-rose-500">*</span></label>
          <div className="flex flex-wrap gap-2">
            {DOC_TYPES.map((d) => {
              const on = docs.includes(d);
              return <button key={d} type="button" aria-pressed={on} onClick={() => setDocs((x) => (on ? x.filter((y) => y !== d) : [...x, d]))} className={`rounded-full border px-2.5 py-1 text-[11px] font-semibold ${on ? 'cc-accent-chip border-transparent' : 'cc-text [border-color:var(--cc-divider)]'}`}>{d}</button>;
            })}
          </div>
        </div>
      </div>
      <div className="mt-3"><button type="button" className="cc-btn cc-btn-primary" onClick={create}>Create Request</button></div>

      {listed && (
        <div className="mt-4">
          <div className="cc-table-wrap">
            <table className="cc-table min-w-[800px]">
              <thead>
                <tr>
                  <th><input type="checkbox" aria-label="Select All" checked={allSelected} onChange={(e) => setPicked(e.target.checked ? listed.map((c) => c.id) : [])} /></th>
                  <th>Sr. No</th><th>Candidate name</th><th>Client name</th><th>DOJ</th><th>Email</th><th>Contact</th><th>Candidate status</th>
                </tr>
              </thead>
              <tbody>
                {pageItems.length === 0 && <EmptyRow cols={8}>No candidates.</EmptyRow>}
                {pageItems.map((c, i) => (
                  <tr key={c.id}>
                    <td><input type="checkbox" aria-label={`Select ${c.firstName}`} checked={picked.includes(c.id)} onChange={() => setPicked((p) => (p.includes(c.id) ? p.filter((x) => x !== c.id) : [...p, c.id]))} /></td>
                    <td className="tabular-nums cc-muted">{(page - 1) * 10 + i + 1}</td>
                    <td className="cc-title font-semibold">{c.firstName} {c.lastName}</td>
                    <td>{c.clientName}</td><td className="whitespace-nowrap">{formatDate(c.dateOfJoining)}</td><td>{c.email}</td><td>{c.phone}</td><td>{c.candidateStatus ?? c.joiningStatus}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <PagerBar page={page} totalPages={totalPages} total={listed.length} label="candidates" onPage={setPage} />
          <div className="mt-3 flex items-center gap-3">
            <button type="button" className="cc-btn cc-btn-primary" disabled={picked.length === 0} onClick={() => setNaming(true)}><Send className="w-3.5 h-3.5" /> Submit ({picked.length})</button>
            <span className="cc-muted text-xs">{picked.length} of {listed.length} selected</span>
          </div>
        </div>
      )}
      {naming && (
        <NameDialog
          onClose={() => setNaming(false)}
          onSubmit={(name, description) => {
            docRequestStore.add({ id: docRequestStore.nextId('DR'), name, description, docs, candidateIds: picked, client, requestedBy: ME, requestedOn: today(), decidedBy: '', decidedOn: '', status: 'Pending approval' });
            setNaming(false); setListed(null); setDocs([]); setPicked([]);
            onCreated(`Document request "${name}" submitted for approval.`);
          }}
        />
      )}
    </SectionCard>
  );
};

const NameDialog: React.FC<{ onClose: () => void; onSubmit: (name: string, description: string) => void }> = ({ onClose, onSubmit }) => {
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [error, setError] = useState<string | null>(null);
  return (
    <Modal title="Submit document request" subtitle="Give the request a name for approvers" icon={<Send className="w-4 h-4" />} onClose={onClose}
      footer={<><button type="button" className="cc-btn cc-btn-secondary" onClick={onClose}>Cancel</button><button type="submit" form="docreq-name" className="cc-btn cc-btn-primary">Submit</button></>}>
      <form id="docreq-name" noValidate className="space-y-3" onSubmit={(e) => { e.preventDefault(); if (!name.trim()) return setError('Request name is required.'); onSubmit(name.trim(), description.trim()); }}>
        <FormError message={error} />
        <Field label="Request name" required><input className="cc-input" aria-label="Request name" value={name} maxLength={100} onChange={(e) => setName(e.target.value)} autoFocus /></Field>
        <Field label="Description"><textarea className="cc-input !h-20 !py-2 resize-none" aria-label="Description" value={description} maxLength={250} onChange={(e) => setDescription(e.target.value)} /></Field>
      </form>
    </Modal>
  );
};

const CreatedRequests: React.FC<{ candidates: Candidate[]; onToast: (m: string) => void }> = ({ candidates, onToast }) => {
  const rows = docRequestStore.use();
  const [by, setBy] = useState('all');
  const [info, setInfo] = useState<DocRequest | null>(null);
  const shown = rows.filter((r) => by === 'all' || r.requestedBy === by);
  const { page, setPage, totalPages, pageItems } = usePaging(shown, by);
  const decide = (r: DocRequest, ok: boolean) => { docRequestStore.update(r.id, { status: ok ? 'Approved' : 'Rejected', decidedBy: ME, decidedOn: today() }); onToast(`${r.name} ${ok ? 'approved' : 'rejected'}.`); };
  const tone = { 'Pending approval': 'warn', Approved: 'good', Rejected: 'bad' } as const;
  return (
    <SectionCard title="Created requests" subtitle="Approve a request to release the document download">
      <FilterBar className="lg:grid-cols-3">
        <SelectMenu aria-label="Document requested by" className="cc-input" value={by} onChange={(e) => setBy(e.target.value)}>
          <option value="all">Document requested by</option>
          {REQUESTERS.map((u) => <option key={u} value={u}>{u}</option>)}
        </SelectMenu>
      </FilterBar>
      <div className="cc-table-wrap">
        <table className="cc-table min-w-[1000px]">
          <thead><tr><th>Sr. No.</th><th>Request name</th><th>Description</th><th>Requested docs</th><th>Requested by / on</th><th>Approved by / on</th><th>Status</th><th>Action</th></tr></thead>
          <tbody>
            {pageItems.length === 0 && <EmptyRow cols={8}>No requests.</EmptyRow>}
            {pageItems.map((r, i) => (
              <tr key={r.id}>
                <td className="tabular-nums cc-muted">{(page - 1) * 10 + i + 1}</td>
                <td className="cc-title font-semibold">{r.name}<span className="cc-muted block text-[11px]">{r.client}</span></td>
                <td className="max-w-[200px]">{r.description || <span className="cc-muted">—</span>}</td>
                <td className="max-w-[220px]">{r.docs.join(', ')}</td>
                <td>{r.requestedBy}<span className="cc-muted block text-[11px]">{formatDate(r.requestedOn)}</span></td>
                <td>{r.decidedBy ? <>{r.decidedBy}<span className="cc-muted block text-[11px]">{formatDate(r.decidedOn)}</span></> : <span className="cc-muted">—</span>}</td>
                <td><Chip tone={tone[r.status]}>{r.status}</Chip></td>
                <td>
                  <RowActions>
                    <ActionBtn icon={<Info className="w-3.5 h-3.5" />} label="Info" tone="info" onClick={() => setInfo(r)} />
                    {r.status === 'Pending approval' && <ActionBtn icon={<CheckCircle2 className="w-3.5 h-3.5" />} label="Approve" tone="good" onClick={() => decide(r, true)} />}
                    {r.status === 'Pending approval' && <ActionBtn icon={<XCircle className="w-3.5 h-3.5" />} label="Reject" tone="bad" onClick={() => decide(r, false)} />}
                    {r.status === 'Approved' && <ActionBtn icon={<Download className="w-3.5 h-3.5" />} label="Download" onClick={() => exportRowsCsv(`${r.name}.csv`, ['Employee code', 'Candidate', 'Client', 'Document'], candidates.filter((c) => r.candidateIds.includes(c.id)).flatMap((c) => r.docs.map((d) => [c.userId, `${c.firstName} ${c.lastName}`, c.clientName, d])))} />}
                  </RowActions>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <PagerBar page={page} totalPages={totalPages} total={shown.length} label="requests" onPage={setPage} />
      {info && (
        <Modal title={info.name} subtitle={`${info.id} · ${info.client}`} icon={<Info className="w-4 h-4" />} onClose={() => setInfo(null)} footer={<button type="button" className="cc-btn cc-btn-secondary" onClick={() => setInfo(null)}><X className="w-3.5 h-3.5" /> Close</button>}>
          <p className="cc-text text-xs mb-2"><strong className="cc-title">Documents:</strong> {info.docs.join(', ')}</p>
          <p className="cc-text text-xs mb-2"><strong className="cc-title">Candidates ({info.candidateIds.length}):</strong></p>
          <ul className="cc-divide text-xs max-h-56 overflow-auto">
            {candidates.filter((c) => info.candidateIds.includes(c.id)).map((c) => <li key={c.id} className="py-1.5">{c.firstName} {c.lastName} <span className="cc-muted">· {c.userId}</span></li>)}
            {info.candidateIds.length === 0 && <li className="py-1.5 cc-muted">Candidate list is not stored for this older request.</li>}
          </ul>
        </Modal>
      )}
    </SectionCard>
  );
};

const DOC_REQUEST_TABS = [{ value: 'create', label: 'Create Request' }, { value: 'created', label: 'Created Request' }];

export const DocumentRequestPage: React.FC<{ candidates: Candidate[] }> = ({ candidates }) => {
  const [tab, setTab] = useState('create');
  const tabs = useVisibleTabs('doc-requests', DOC_REQUEST_TABS);
  const activeTab = tabs.some((t) => t.value === tab) ? tab : tabs[0]?.value ?? '';
  const { message, showToast, hideToast } = useToast(3500);
  return (
    <div className="flex-1 flex flex-col">
      <PageHeader icon={FileStack} title="Bulk Doc Download" subtitle="Ask for candidate documents in bulk, get approval, then download" />
      <PageBody>
        {tabs.length > 0 && <CategoryTabs tabs={tabs} value={activeTab} onChange={setTab} />}
        {activeTab === 'create' ? <CreateRequest candidates={candidates} onCreated={(m) => { showToast(m); setTab('created'); }} /> : activeTab === 'created' ? <CreatedRequests candidates={candidates} onToast={showToast} /> : null}
      </PageBody>
      <Toast message={message} onClose={hideToast} />
    </div>
  );
};
