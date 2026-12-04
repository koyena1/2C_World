import React, { useMemo, useState } from 'react';
import { BadgeCheck, CheckCircle2, ClipboardCheck, Download, Eye, FileText, Hourglass, Settings2, ShieldAlert, XCircle } from 'lucide-react';
import { KpiCard } from '../../components/page/KpiCard';
import { SectionCard } from '../../components/page/SectionCard';
import { SelectMenu } from '../../components/ui/SelectMenu';
import { Toast } from '../../components/ui/Toast';
import { useToast } from '../../hooks/useToast';
import { useRole } from '../../context/RoleContext';
import { employeeCategoryOf } from '../../data/mockInsuranceData';
import type { Candidate } from '../../types/onboarding';
import { Chip } from '../dashboard/command-center/shared';
import { ActionBtn, EmptyRow, exportRowsCsv, Field, FilterBar, FormError, KpiGrid, Modal, PagerBar, SearchBox, SidePanel, Switch, formatDate, usePaging } from '../clients/ClientUi';
import { ActionCell, ReadOnlyNote, SortTh, useSort } from '../assets-insurance/ui';
import { STATUS_TONE as FORM_TONE } from './forms/statusTone';
import { BgvCasePanel, APPROVAL_TONE, OVERALL_TONE } from './BgvTab';
import { PACK_JOINING, bgvOverall, canManageBgv, complianceService, packReadiness, useComplianceData, type DocStatus, type PackStatus, type Readiness } from './complianceStore';

const nameOf = (c: Candidate) => `${c.firstName} ${c.lastName}`.trim();
const PACK_TONE: Record<PackStatus, 'muted' | 'info' | 'violet' | 'good' | 'bad'> = { 'Not started': 'muted', 'In progress': 'info', 'Ready for approval': 'violet', Approved: 'good', Rejected: 'bad' };
const DOC_TONE: Record<DocStatus, 'good' | 'warn' | 'bad'> = { Verified: 'good', 'Pending Review': 'warn', Rejected: 'bad' };

/* ------------------------------------------------------------------ */
/* Pack rules                                                           */
/* ------------------------------------------------------------------ */

const PackRulesDialog: React.FC<{ onClose: () => void; onSaved: (m: string) => void }> = ({ onClose, onSaved }) => {
  const { packRules } = useComplianceData();
  const { role } = useRole();
  const [rules, setRules] = useState(packRules);
  const [error, setError] = useState<string | null>(null);
  const readOnly = role !== 'admin';
  return (
    <Modal
      title="Onboarding pack rules"
      subtitle="What must be complete before a pack can be approved"
      icon={<Settings2 className="w-4 h-4" />}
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
                const res = complianceService.savePackRules(rules, role);
                if (!res.ok) return setError(res.error);
                onSaved('Pack rules saved.');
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
      <p className="cc-muted text-[11px]">Statutory forms (PF, ESIC, CLRA, NAPS and the rest that apply to the employee) must always be verified.</p>
      {(
        [
          ['requireDocuments', 'Every uploaded document verified', 'Identity, education, experience and statutory documents'],
          ['requireBgv', 'BGV approved', 'Approved, or approved with exceptions by an Admin'],
        ] as const
      ).map(([k, label, hint]) => (
        <div key={k} className="flex items-center justify-between gap-3">
          <div>
            <p className="cc-title text-xs font-semibold">{label}</p>
            <p className="cc-muted text-[11px]">{hint}</p>
          </div>
          <Switch checked={rules[k]} disabled={readOnly} onChange={(v) => setRules((r) => ({ ...r, [k]: v }))} label={label} />
        </div>
      ))}
    </Modal>
  );
};

/* ------------------------------------------------------------------ */
/* Decision                                                             */
/* ------------------------------------------------------------------ */

const PackDecision: React.FC<{ candidate: Candidate; decision: 'approve' | 'reject'; onClose: () => void; onDone: (m: string) => void }> = ({ candidate, decision, onClose, onDone }) => {
  const { role } = useRole();
  const [note, setNote] = useState('');
  const [error, setError] = useState<string | null>(null);
  return (
    <Modal
      title={decision === 'approve' ? 'Approve onboarding pack' : 'Reject onboarding pack'}
      subtitle={nameOf(candidate)}
      icon={<ClipboardCheck className="w-4 h-4" />}
      onClose={onClose}
      footer={
        <>
          <button type="button" className="cc-btn cc-btn-secondary" onClick={onClose}>
            Cancel
          </button>
          <button
            type="button"
            className={decision === 'approve' ? 'cc-btn cc-btn-primary' : 'cc-btn cc-btn-danger'}
            onClick={() => {
              const res = complianceService.decidePack(candidate, decision, note, role);
              if (!res.ok) return setError(res.error);
              onDone(decision === 'approve' ? `${nameOf(candidate)}'s onboarding pack approved.` : 'Onboarding pack rejected.');
              onClose();
            }}
          >
            {decision === 'approve' ? 'Approve pack' : 'Reject pack'}
          </button>
        </>
      }
    >
      <FormError message={error} />
      <Field label={decision === 'approve' ? 'Note (optional)' : 'Reason'} required={decision === 'reject'}>
        <textarea className="cc-input !h-20 !py-2 resize-none" value={note} onChange={(e) => setNote(e.target.value.slice(0, 300))} autoFocus />
      </Field>
    </Modal>
  );
};

/* ------------------------------------------------------------------ */
/* Document verification                                                */
/* ------------------------------------------------------------------ */

const RejectDoc: React.FC<{ candidateId: string; docId: string; docName: string; onClose: () => void; onDone: (m: string) => void }> = ({ candidateId, docId, docName, onClose, onDone }) => {
  const { role } = useRole();
  const [remarks, setRemarks] = useState('');
  const [error, setError] = useState<string | null>(null);
  return (
    <Modal
      title="Reject document"
      subtitle={docName}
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
              const res = complianceService.verifyDoc(candidateId, docId, 'Rejected', remarks, role);
              if (!res.ok) return setError(res.error);
              onDone(`${docName} rejected.`);
              onClose();
            }}
          >
            Reject document
          </button>
        </>
      }
    >
      <FormError message={error} />
      <Field label="Reason" required>
        <textarea className="cc-input !h-20 !py-2 resize-none" value={remarks} onChange={(e) => setRemarks(e.target.value.slice(0, 200))} autoFocus />
      </Field>
    </Modal>
  );
};

/* ------------------------------------------------------------------ */
/* Pack panel                                                           */
/* ------------------------------------------------------------------ */

const PackPanel: React.FC<{ candidate: Candidate; onClose: () => void; onToast: (m: string) => void }> = ({ candidate, onClose, onToast }) => {
  const data = useComplianceData();
  const { role } = useRole();
  const canManage = canManageBgv(role);
  const r: Readiness = packReadiness(candidate, data);
  const approval = data.pack[candidate.id];
  const [deciding, setDeciding] = useState<'approve' | 'reject' | null>(null);
  const [rejectDoc, setRejectDoc] = useState<{ id: string; name: string } | null>(null);
  const [bgvOpen, setBgvOpen] = useState(false);

  return (
    <SidePanel title={nameOf(candidate)} subtitle={`${candidate.clientName} · ${employeeCategoryOf(candidate)}`} onClose={onClose} wide>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <Chip tone={PACK_TONE[r.status]}>{r.status}</Chip>
        {canManage && (
          <div className="flex flex-wrap gap-1.5">
            {r.status !== 'Approved' && (
              <button type="button" className="cc-btn cc-btn-primary !h-8" onClick={() => setDeciding('approve')}>
                <CheckCircle2 className="w-3.5 h-3.5" /> Approve pack
              </button>
            )}
            {r.status !== 'Rejected' && r.status !== 'Approved' && (
              <button type="button" className="cc-btn cc-btn-tone tone-bad !h-8" onClick={() => setDeciding('reject')}>
                <XCircle className="w-3.5 h-3.5" /> Reject
              </button>
            )}
            {(approval || r.status === 'Approved') && (
              <button
                type="button"
                className="cc-btn cc-btn-secondary !h-8"
                onClick={() => {
                  const res = complianceService.resetPack(candidate.id, role);
                  onToast(res.ok ? 'Decision cleared.' : res.error);
                }}
              >
                Clear decision
              </button>
            )}
          </div>
        )}
      </div>

      {r.blockers.length > 0 ? (
        <div role="alert" className="tone-warn tone-chip rounded-lg px-3 py-2 text-xs">
          <p className="font-semibold flex items-center gap-1.5">
            <ShieldAlert className="w-3.5 h-3.5" /> Cannot be approved yet
          </p>
          <ul className="list-disc pl-5 mt-1">
            {r.blockers.map((b) => (
              <li key={b}>{b}</li>
            ))}
          </ul>
        </div>
      ) : (
        r.status !== 'Approved' && (
          <p className="tone-good tone-chip rounded-lg px-3 py-2 text-xs">Everything required is complete. The pack can be approved.</p>
        )
      )}
      {approval && (
        <p className={`tone-chip rounded-lg px-3 py-2 text-xs ${approval.status === 'Approved' ? 'tone-good' : 'tone-bad'}`}>
          {approval.status} by {approval.by} on {formatDate(approval.at)}
          {approval.note ? `: ${approval.note}` : ''}
        </p>
      )}

      <section className="cc-card p-3">
        <h4 className="cc-title text-xs font-bold mb-2">Statutory forms ({r.forms.filter((f) => f.status === 'Verified').length} of {r.forms.length} verified)</h4>
        <ul className="cc-divide">
          {r.forms.map((f) => (
            <li key={f.def.id} className="py-1.5 flex items-center justify-between gap-2 text-[11px] cc-text">
              <span className="min-w-0">
                <strong className="cc-title">{f.def.name}</strong>
                <span className="cc-muted block">{f.def.authority}</span>
              </span>
              <Chip tone={FORM_TONE[f.status]}>{f.status}</Chip>
            </li>
          ))}
        </ul>
        <p className="cc-muted text-[11px] mt-2">Fill, review and verify these in the Forms tab.</p>
      </section>

      <section className="cc-card p-3">
        <h4 className="cc-title text-xs font-bold mb-2">Documents ({r.docs.filter((d) => d.status === 'Verified').length} of {r.docs.length} verified)</h4>
        {r.docs.length === 0 ? (
          <p className="cc-muted text-[11px]">No documents uploaded.</p>
        ) : (
          <ul className="cc-divide">
            {r.docs.map((d) => {
              const ov = data.docs[`${candidate.id}:${d.id}`];
              return (
                <li key={d.id} className="py-2 flex flex-wrap items-center justify-between gap-2 text-[11px] cc-text">
                  <span className="min-w-0">
                    <strong className="cc-title">{d.name}</strong>
                    <span className="cc-muted block">
                      {d.category}
                      {ov ? ` · ${d.status.toLowerCase()} by ${ov.by} on ${formatDate(ov.at)}` : ''}
                      {ov?.remarks ? ` · “${ov.remarks}”` : ''}
                    </span>
                  </span>
                  <span className="flex items-center gap-1.5">
                    <Chip tone={DOC_TONE[d.status]}>{d.status}</Chip>
                    {canManage && d.status !== 'Verified' && (
                      <button
                        type="button"
                        className="cc-btn cc-btn-secondary !h-7 !px-2"
                        onClick={() => {
                          const res = complianceService.verifyDoc(candidate.id, d.id, 'Verified', '', role);
                          onToast(res.ok ? `${d.name} verified.` : res.error);
                        }}
                        aria-label={`Verify ${d.name}`}
                      >
                        Verify
                      </button>
                    )}
                    {canManage && d.status !== 'Rejected' && (
                      <button type="button" className="cc-btn cc-btn-tone tone-bad !h-7 !px-2" onClick={() => setRejectDoc({ id: d.id, name: d.name })} aria-label={`Reject ${d.name}`}>
                        Reject
                      </button>
                    )}
                  </span>
                </li>
              );
            })}
          </ul>
        )}
      </section>

      <section className="cc-card p-3">
        <h4 className="cc-title text-xs font-bold mb-2">Background verification</h4>
        {r.bgv ? (
          <div className="flex flex-wrap items-center justify-between gap-2 text-[11px]">
            <span className="flex flex-wrap gap-1.5">
              <Chip tone={OVERALL_TONE[bgvOverall(r.bgv)]}>{bgvOverall(r.bgv)}</Chip>
              <Chip tone={APPROVAL_TONE[r.bgv.approval.status]}>{r.bgv.approval.status}</Chip>
            </span>
            <button type="button" className="cc-btn cc-btn-secondary !h-8" onClick={() => setBgvOpen(true)}>
              Open BGV case
            </button>
          </div>
        ) : (
          <p className="cc-muted text-[11px]">BGV has not been started. Start it from the BGV tab.</p>
        )}
      </section>

      {deciding && <PackDecision candidate={candidate} decision={deciding} onClose={() => setDeciding(null)} onDone={onToast} />}
      {rejectDoc && <RejectDoc candidateId={candidate.id} docId={rejectDoc.id} docName={rejectDoc.name} onClose={() => setRejectDoc(null)} onDone={onToast} />}
      {bgvOpen && <BgvCasePanel candidate={candidate} onClose={() => setBgvOpen(false)} onToast={onToast} />}
    </SidePanel>
  );
};

/* ------------------------------------------------------------------ */
/* Tab                                                                  */
/* ------------------------------------------------------------------ */

export const OnboardingPackTab: React.FC<{ candidates: Candidate[] }> = ({ candidates }) => {
  const data = useComplianceData();
  const { role } = useRole();
  const canManage = canManageBgv(role);
  const { message, showToast, hideToast } = useToast(3500);
  const [search, setSearch] = useState('');
  const [client, setClient] = useState('all');
  const [status, setStatus] = useState('all');
  const [category, setCategory] = useState('all');
  const [viewing, setViewing] = useState<string | null>(null);
  const [rules, setRules] = useState(false);

  const all = useMemo(
    () => candidates.filter((c) => PACK_JOINING.includes(c.joiningStatus)).map((cand) => ({ cand, r: packReadiness(cand, data), cat: employeeCategoryOf(cand) })),
    [candidates, data]
  );
  const clients = useMemo(() => [...new Set(all.map((x) => x.cand.clientName))].sort(), [all]);
  type Row = (typeof all)[number];

  const filtered = all.filter((x) => {
    const q = search.trim().toLowerCase();
    return (client === 'all' || x.cand.clientName === client) && (status === 'all' || x.r.status === status) && (category === 'all' || x.cat === category) && (!q || [nameOf(x.cand), x.cand.id].some((s) => s.toLowerCase().includes(q)));
  });
  const { sort, toggle, apply } = useSort<Row>(
    { key: 'status', dir: 'asc' },
    {
      employee: (x) => nameOf(x.cand),
      client: (x) => x.cand.clientName,
      forms: (x) => x.r.forms.filter((f) => f.status === 'Verified').length / Math.max(1, x.r.forms.length),
      docs: (x) => x.r.docs.filter((d) => d.status === 'Verified').length / Math.max(1, x.r.docs.length),
      status: (x) => ['Rejected', 'In progress', 'Not started', 'Ready for approval', 'Approved'].indexOf(x.r.status),
    }
  );
  const rows = apply(filtered);
  const { page, setPage, totalPages, pageItems } = usePaging(rows, `${search}|${client}|${status}|${category}|${sort.key}|${sort.dir}`);

  const count = (s: PackStatus) => all.filter((x) => x.r.status === s).length;
  const viewCand = candidates.find((c) => c.id === viewing);

  return (
    <div className="space-y-4">
      {!canManage && <ReadOnlyNote />}
      <KpiGrid>
        <KpiCard label="Employees in scope" value={String(all.length)} detail="Joined or joining" icon={FileText} tone="info" />
        <KpiCard label="Approved packs" value={String(count('Approved'))} detail="Forms, documents and BGV complete" icon={BadgeCheck} tone="good" />
        <KpiCard label="Ready for approval" value={String(count('Ready for approval'))} detail={count('Ready for approval') ? 'Waiting for a decision' : 'None waiting'} icon={Hourglass} tone={count('Ready for approval') ? 'violet' : 'good'} />
        <KpiCard label="Blocked or rejected" value={String(count('In progress') + count('Rejected'))} detail="Something is still open" icon={ShieldAlert} tone="warn" />
      </KpiGrid>

      <SectionCard
        title="Onboarding compliance pack"
        subtitle="Statutory forms (PF, ESIC, CLRA, NAPS), document verification and BGV in one approval"
        action={
          <div className="flex flex-wrap gap-2 justify-end">
            <button type="button" className="cc-btn cc-btn-secondary" onClick={() => setRules(true)}>
              <Settings2 className="w-3.5 h-3.5" /> {role === 'admin' ? 'Pack rules' : 'View rules'}
            </button>
            <button
              type="button"
              className="cc-btn cc-btn-secondary"
              onClick={() =>
                exportRowsCsv(
                  'onboarding-compliance-pack.csv',
                  ['Employee', 'Client', 'Category', 'Forms Verified', 'Forms Required', 'Documents Verified', 'Documents', 'BGV', 'BGV Approval', 'Pack Status', 'Blockers'],
                  rows.map((x) => [nameOf(x.cand), x.cand.clientName, x.cat, x.r.forms.filter((f) => f.status === 'Verified').length, x.r.forms.length, x.r.docs.filter((d) => d.status === 'Verified').length, x.r.docs.length, bgvOverall(x.r.bgv), x.r.bgv?.approval.status ?? 'Not started', x.r.status, x.r.blockers.join('; ')])
                )
              }
            >
              <Download className="w-3.5 h-3.5" /> Export
            </button>
          </div>
        }
      >
        <FilterBar className="lg:grid-cols-4">
          <SearchBox value={search} onChange={setSearch} placeholder="Search employee" />
          <SelectMenu aria-label="Filter by client" className="cc-input" value={client} onChange={(e) => setClient(e.target.value)}>
            <option value="all">All clients</option>
            {clients.map((c) => (
              <option key={c}>{c}</option>
            ))}
          </SelectMenu>
          <SelectMenu aria-label="Filter by employee category" className="cc-input" value={category} onChange={(e) => setCategory(e.target.value)}>
            <option value="all">All categories</option>
            <option>Permanent</option>
            <option>Contract</option>
            <option>NAPS Apprentice</option>
          </SelectMenu>
          <SelectMenu aria-label="Filter by pack status" className="cc-input" value={status} onChange={(e) => setStatus(e.target.value)}>
            <option value="all">All pack statuses</option>
            <option>Not started</option>
            <option>In progress</option>
            <option>Ready for approval</option>
            <option>Approved</option>
            <option>Rejected</option>
          </SelectMenu>
        </FilterBar>

        <div className="cc-table-wrap">
          <table className="cc-table min-w-[980px]">
            <thead>
              <tr>
                <SortTh label="Employee" k="employee" sort={sort} onSort={toggle} />
                <SortTh label="Client" k="client" sort={sort} onSort={toggle} />
                <SortTh label="Forms" k="forms" sort={sort} onSort={toggle} />
                <SortTh label="Documents" k="docs" sort={sort} onSort={toggle} />
                <th>BGV</th>
                <SortTh label="Pack status" k="status" sort={sort} onSort={toggle} />
                <th>Action</th>
              </tr>
            </thead>
            <tbody>
              {pageItems.length === 0 && <EmptyRow cols={7}>No employees match these filters.</EmptyRow>}
              {pageItems.map((x) => (
                <tr key={x.cand.id}>
                  <td>
                    <p className="cc-title font-semibold whitespace-nowrap">{nameOf(x.cand)}</p>
                    <p className="cc-muted text-[11px]">{x.cat}</p>
                  </td>
                  <td>{x.cand.clientName}</td>
                  <td className="tabular-nums whitespace-nowrap">
                    {x.r.forms.filter((f) => f.status === 'Verified').length} / {x.r.forms.length}
                  </td>
                  <td className="tabular-nums whitespace-nowrap">
                    {x.r.docs.filter((d) => d.status === 'Verified').length} / {x.r.docs.length}
                  </td>
                  <td>
                    <Chip tone={OVERALL_TONE[bgvOverall(x.r.bgv)]}>{bgvOverall(x.r.bgv)}</Chip>
                  </td>
                  <td>
                    <Chip tone={PACK_TONE[x.r.status]}>{x.r.status}</Chip>
                  </td>
                  <td>
                    <ActionCell>
                      <ActionBtn icon={<Eye className="w-3.5 h-3.5" />} label="View" onClick={() => setViewing(x.cand.id)} />
                    </ActionCell>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <PagerBar page={page} totalPages={totalPages} total={rows.length} label="employees" onPage={setPage} />
      </SectionCard>

      {viewCand && <PackPanel candidate={viewCand} onClose={() => setViewing(null)} onToast={showToast} />}
      {rules && <PackRulesDialog onClose={() => setRules(false)} onSaved={showToast} />}
      <Toast message={message} onClose={hideToast} />
    </div>
  );
};
