import React, { useMemo, useState } from 'react';
import { Briefcase, CheckCircle2, Clock, Download, Eye, Lock, Pause, Pencil, Play, Plus, RotateCcw, Send, Settings2, ThumbsDown, ThumbsUp, Trash2, UserCheck, Users } from 'lucide-react';
import { PageHeader } from '../../components/page/PageHeader';
import { PageBody } from '../../components/page/PageBody';
import { KpiCard } from '../../components/page/KpiCard';
import { SectionCard } from '../../components/page/SectionCard';
import { SelectMenu } from '../../components/ui/SelectMenu';
import { Toast } from '../../components/ui/Toast';
import { useToast } from '../../hooks/useToast';
import { useRole } from '../../context/RoleContext';
import { AccessSection } from '../../access/sectionAccess';
import { EMPLOYMENT_TYPES, VACANCY_STATUSES, type Vacancy } from '../../data/mockClientData';
import { fmtInrShort } from '../contracts/billingLogic';
import { clientName, locationName, useClientData, useClientFocus } from './clientStore';
import { ActionBtn, ConfirmDialog, EmptyRow, exportRowsCsv, FilterBar, KpiGrid, PagerBar, RowActions, SearchBox, StatusChip, usePaging } from './ClientUi';
import { draftOf, evaluateJob } from './jobCompliance';
import { HiringRulesDialog, PromptDialog, VacancyDialog, VacancyPanel } from './JobOpeningParts';
import { canApproveVacancies, canManageVacancies, useJobContext, vacancyService } from './vacancyWorkflow';

type Prompt =
  | { kind: 'hold' | 'close' | 'reject' | 'approve' | 'filled'; v: Vacancy }
  | null;

const MiniChecks: React.FC<{ v: Vacancy }> = ({ v }) => {
  const ctx = useJobContext();
  const ev = useMemo(() => evaluateJob(draftOf(v), ctx), [v, ctx]);
  const tone = { Applicable: 'tone-good', 'Not applicable': 'tone-muted', Unverified: 'tone-warn' } as const;
  return (
    <div className="flex flex-wrap gap-1" aria-label="Compliance checks">
      {ev.checks.map((c) => (
        <span key={c.key} title={`${c.key}: ${c.result}`} className={`${tone[c.outcome]} tone-chip rounded px-1.5 py-0.5 text-[10px] font-semibold`}>
          {c.key} {c.outcome === 'Unverified' ? '?' : c.outcome === 'Applicable' ? '✓' : '–'}
        </span>
      ))}
      {ev.errors.length > 0 && <span title={ev.errors.join('\n')} className="tone-bad tone-chip rounded px-1.5 py-0.5 text-[10px] font-semibold">{ev.errors.length} missing</span>}
    </div>
  );
};

export const VacanciesPage: React.FC = () => {
  const focusClient = useClientFocus();
  const data = useClientData();
  const { role } = useRole();
  const manage = canManageVacancies(role);
  const approver = canApproveVacancies(role);
  const { message, showToast, hideToast } = useToast(3500);
  const [search, setSearch] = useState('');
  const [client, setClient] = useState(focusClient || 'all');
  const [location, setLocation] = useState('all');
  const [status, setStatus] = useState('all');
  const [type, setType] = useState('all');
  const [editing, setEditing] = useState<Vacancy | 'new' | null>(null);
  const [viewing, setViewing] = useState<string | null>(null);
  const [prompt, setPrompt] = useState<Prompt>(null);
  const [confirmDelete, setConfirmDelete] = useState<Vacancy | null>(null);
  const [rulesOpen, setRulesOpen] = useState(false);

  const locationOptions = data.locations.filter((l) => client === 'all' || l.clientId === client);

  const rows = useMemo(() => {
    const q = search.trim().toLowerCase();
    return data.vacancies.filter(
      (v) =>
        (client === 'all' || v.clientId === client) &&
        (location === 'all' || v.locationId === location) &&
        (status === 'all' || v.status === status) &&
        (type === 'all' || v.employmentType === type) &&
        (!q || v.name.toLowerCase().includes(q) || (v.code ?? '').toLowerCase().includes(q) || clientName(data, v.clientId).toLowerCase().includes(q) || locationName(data, v.locationId).toLowerCase().includes(q)),
    );
  }, [data, search, client, location, status, type]);

  const { page, setPage, totalPages, pageItems } = usePaging(rows, `${search}|${client}|${location}|${status}|${type}`);

  const run = (res: { ok: boolean; error?: string }, okMsg: string) => showToast(res.ok ? okMsg : (res as { error: string }).error);

  const open = data.vacancies.filter((v) => v.status === 'Open');
  const remaining = open.reduce((s, v) => s + Math.max(0, v.openings - (v.filled ?? 0)), 0);
  const pending = data.vacancies.filter((v) => v.status === 'Pending Approval').length;
  const viewingVacancy = viewing ? data.vacancies.find((v) => v.id === viewing) : undefined;

  return (
    <div className="flex-1 flex flex-col">
      <PageHeader
        icon={Briefcase}
        title="Vacancy Manage"
        subtitle="Job openings: role, headcount, pay and live PF / ESIC / GMC checks per client location"
        actions={
          <>
            <AccessSection view="client-vacancies" id="hiring-rules">
            <button type="button" className="cc-btn cc-btn-secondary" onClick={() => setRulesOpen(true)}>
              <Settings2 className="w-3.5 h-3.5" /> Hiring rules
            </button>
            </AccessSection>
            <AccessSection view="client-vacancies" id="export">
            <button
              type="button"
              className="cc-btn cc-btn-secondary"
              onClick={() =>
                exportRowsCsv(
                  'job-openings.csv',
                  ['Job code', 'Client', 'Location', 'Job title', 'Department', 'Employment type', 'Approved headcount', 'Filled', 'Remaining', 'Annual CTC', 'Salary from', 'Salary to', 'Stipend', 'Wage structure', 'Status', 'Approval', 'Created'],
                  rows.map((v) => [v.code ?? '', clientName(data, v.clientId), locationName(data, v.locationId), v.name, v.department ?? '', v.employmentType ?? '', v.openings, v.filled ?? 0, Math.max(0, v.openings - (v.filled ?? 0)), v.ctcAnnual ?? '', v.salaryMin ?? '', v.salaryMax ?? '', v.stipend ?? '', v.wageStructure ?? '', v.status, v.approval?.status ?? '', v.createdOn]),
                )
              }
            >
              <Download className="w-3.5 h-3.5" /> Export
            </button>
            </AccessSection>
            {manage && (
              <AccessSection view="client-vacancies" id="add-job-opening">
              <button type="button" className="cc-btn cc-btn-primary" onClick={() => setEditing('new')}>
                <Plus className="w-3.5 h-3.5" /> Add Job Opening
              </button>
              </AccessSection>
            )}
          </>
        }
      />
      <PageBody>
        <AccessSection view="client-vacancies" id="kpis">
        <KpiGrid>
          <KpiCard label="Total job openings" value={String(data.vacancies.length)} detail={`${new Set(data.vacancies.map((v) => v.clientId)).size} clients`} icon={Briefcase} tone="info" />
          <KpiCard label="Open for hiring" value={String(open.length)} detail="Published and approved" icon={CheckCircle2} tone="good" />
          <KpiCard label="Pending approval" value={String(pending)} detail="Waiting for an Admin" icon={Clock} tone="warn" />
          <KpiCard label="Positions to fill" value={remaining.toLocaleString('en-IN')} detail="Remaining across open jobs" icon={Users} tone="violet" />
        </KpiGrid>
        </AccessSection>

        <AccessSection view="client-vacancies" id="job-openings">
        <SectionCard title="Job openings" subtitle={manage ? 'Create, check, approve and track job openings' : 'View-only for your role'}>
          {!manage && <p className="tone-info tone-chip rounded-lg px-3 py-2 text-[11px] mb-3">Your role can view job openings and their checks but not change them.</p>}
          <FilterBar>
            <SearchBox value={search} onChange={setSearch} placeholder="Search job, code, client or location" />
            <SelectMenu aria-label="Filter by client" className="cc-input" value={client} onChange={(e) => { setClient(e.target.value); setLocation('all'); }}>
              <option value="all">All clients</option>
              {data.clients.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </SelectMenu>
            <SelectMenu aria-label="Filter by location" className="cc-input" value={location} onChange={(e) => setLocation(e.target.value)}>
              <option value="all">All locations</option>
              {locationOptions.map((l) => (
                <option key={l.id} value={l.id}>
                  {l.name}
                </option>
              ))}
            </SelectMenu>
            <SelectMenu aria-label="Filter by status" className="cc-input" value={status} onChange={(e) => setStatus(e.target.value)}>
              <option value="all">All statuses</option>
              {VACANCY_STATUSES.map((s) => (
                <option key={s} value={s}>
                  {s}
                </option>
              ))}
            </SelectMenu>
            <SelectMenu aria-label="Filter by employment type" className="cc-input" value={type} onChange={(e) => setType(e.target.value)}>
              <option value="all">All employment types</option>
              {EMPLOYMENT_TYPES.map((t) => (
                <option key={t} value={t}>
                  {t}
                </option>
              ))}
            </SelectMenu>
          </FilterBar>

          <div className="cc-table-wrap">
            <table className="cc-table min-w-[1080px]">
              <thead>
                <tr>
                  <th>Job opening</th>
                  <th>Client / Location</th>
                  <th>Employment</th>
                  <th>Headcount</th>
                  <th>Pay</th>
                  <th>PF / ESIC / GMC</th>
                  <th>Status</th>
                  <th>Action</th>
                </tr>
              </thead>
              <tbody>
                {pageItems.length === 0 && <EmptyRow cols={8}>No job openings match these filters.</EmptyRow>}
                {pageItems.map((v) => {
                  const filled = v.filled ?? 0;
                  return (
                    <tr key={v.id}>
                      <td className="cc-title">
                        <span className="font-semibold">{v.name}</span>
                        <span className="cc-muted block text-[10px]">{v.code} · {v.department}</span>
                      </td>
                      <td className="whitespace-nowrap">
                        {clientName(data, v.clientId)}
                        <span className="cc-muted block text-[10px]">{locationName(data, v.locationId)}</span>
                      </td>
                      <td>{v.employmentType ?? '—'}</td>
                      <td className="tabular-nums whitespace-nowrap">
                        {v.openings} approved
                        <span className="cc-muted block text-[10px]">{filled} filled · {Math.max(0, v.openings - filled)} left</span>
                      </td>
                      <td className="whitespace-nowrap tabular-nums">
                        {v.stipend ? `₹${v.stipend.toLocaleString('en-IN')}/mo stipend` : v.ctcAnnual ? `${fmtInrShort(v.ctcAnnual)} CTC` : '—'}
                      </td>
                      <td>
                        <MiniChecks v={v} />
                      </td>
                      <td>
                        <StatusChip status={v.status} />
                      </td>
                      <td>
                        <RowActions>
                          <ActionBtn icon={<Eye className="w-3.5 h-3.5" />} label="View" onClick={() => setViewing(v.id)} />
                          {manage && (v.status === 'Draft' || v.status === 'Open' || v.status === 'On Hold' || v.status === 'Pending Approval') && <ActionBtn icon={<Pencil className="w-3.5 h-3.5" />} label="Edit" onClick={() => setEditing(v)} />}
                          {manage && v.status === 'Draft' && <ActionBtn icon={<Send className="w-3.5 h-3.5" />} label="Publish" tone="good" onClick={() => { const r = vacancyService.submit(v.id, role); run(r, r.ok && r.data === 'Open' ? `"${v.name}" is open for hiring.` : `"${v.name}" sent for approval.`); }} />}
                          {approver && v.status === 'Pending Approval' && <ActionBtn icon={<ThumbsUp className="w-3.5 h-3.5" />} label="Approve" tone="good" onClick={() => setPrompt({ kind: 'approve', v })} />}
                          {approver && v.status === 'Pending Approval' && <ActionBtn icon={<ThumbsDown className="w-3.5 h-3.5" />} label="Reject" tone="bad" onClick={() => setPrompt({ kind: 'reject', v })} />}
                          {manage && v.status === 'Open' && <ActionBtn icon={<UserCheck className="w-3.5 h-3.5" />} label="Update filled" onClick={() => setPrompt({ kind: 'filled', v })} />}
                          {manage && v.status === 'Open' && <ActionBtn icon={<Pause className="w-3.5 h-3.5" />} label="Hold" tone="warn" onClick={() => setPrompt({ kind: 'hold', v })} />}
                          {manage && v.status === 'On Hold' && <ActionBtn icon={<Play className="w-3.5 h-3.5" />} label="Resume" tone="good" onClick={() => run(vacancyService.resume(v.id, role), `"${v.name}" resumed.`)} />}
                          {manage && v.status !== 'Closed' && v.status !== 'Filled' && <ActionBtn icon={<Lock className="w-3.5 h-3.5" />} label="Close" onClick={() => setPrompt({ kind: 'close', v })} />}
                          {manage && (v.status === 'Closed' || v.status === 'Filled') && <ActionBtn icon={<RotateCcw className="w-3.5 h-3.5" />} label="Reopen" tone="info" onClick={() => run(vacancyService.reopen(v.id, role), `"${v.name}" reopened as a draft. Publish it to re-check.`)} />}
                          {manage && v.status === 'Draft' && <ActionBtn icon={<Trash2 className="w-3.5 h-3.5" />} label="Delete" tone="bad" onClick={() => setConfirmDelete(v)} />}
                        </RowActions>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
          <PagerBar page={page} totalPages={totalPages} total={rows.length} label="job openings" onPage={setPage} />
        </SectionCard>
        </AccessSection>
      </PageBody>

      {editing && <VacancyDialog vacancy={editing === 'new' ? null : editing} presetClient={client !== 'all' ? client : undefined} onClose={() => setEditing(null)} onSaved={showToast} />}
      {viewingVacancy && <VacancyPanel vacancy={viewingVacancy} onClose={() => setViewing(null)} />}
      {rulesOpen && <HiringRulesDialog onClose={() => setRulesOpen(false)} onSaved={showToast} />}
      {confirmDelete && (
        <ConfirmDialog
          title="Delete draft?"
          message={<>Delete the draft <strong>{confirmDelete.name}</strong>? This cannot be undone.</>}
          confirmLabel="Delete draft"
          danger
          onClose={() => setConfirmDelete(null)}
          onConfirm={() => run(vacancyService.remove(confirmDelete.id, role), `Draft "${confirmDelete.name}" deleted.`)}
        />
      )}
      {prompt && (
        <PromptDialog
          key={`${prompt.kind}-${prompt.v.id}`}
          title={{ hold: 'Put on hold', close: 'Close job opening', reject: 'Reject approval', approve: 'Approve job opening', filled: 'Update filled positions' }[prompt.kind]}
          label={{ hold: 'Reason for hold', close: 'Reason for closing', reject: 'Reason for rejecting', approve: 'Approval note (optional)', filled: 'Filled positions' }[prompt.kind]}
          required={prompt.kind !== 'approve'}
          type={prompt.kind === 'filled' ? 'number' : 'text'}
          initial={prompt.kind === 'filled' ? String(prompt.v.filled ?? 0) : ''}
          confirmLabel={{ hold: 'Put on hold', close: 'Close', reject: 'Reject', approve: 'Approve & open', filled: 'Save' }[prompt.kind]}
          danger={prompt.kind === 'close' || prompt.kind === 'reject'}
          onConfirm={(val) => {
            const v = prompt.v;
            const res =
              prompt.kind === 'hold' ? vacancyService.hold(v.id, val, role)
              : prompt.kind === 'close' ? vacancyService.close(v.id, val, role)
              : prompt.kind === 'reject' ? vacancyService.reject(v.id, val, role)
              : prompt.kind === 'approve' ? vacancyService.approve(v.id, val, role)
              : vacancyService.setFilled(v.id, Number(val), role);
            if (!res.ok) return res.error;
            showToast({ hold: `"${v.name}" put on hold.`, close: `"${v.name}" closed.`, reject: `Approval for "${v.name}" rejected.`, approve: `"${v.name}" approved and open.`, filled: `Filled positions updated for "${v.name}".` }[prompt.kind]);
            return null;
          }}
          onClose={() => setPrompt(null)}
        />
      )}
      <Toast message={message} onClose={hideToast} />
    </div>
  );
};
