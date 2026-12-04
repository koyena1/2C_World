import React, { useMemo, useState } from 'react';
import { Ban, CheckCircle2, Download, Hourglass, ShieldCheck, Search, UserCheck } from 'lucide-react';
import { KpiCard } from '../../../components/page/KpiCard';
import { SectionCard } from '../../../components/page/SectionCard';
import { SelectMenu } from '../../../components/ui/SelectMenu';
import { Toast } from '../../../components/ui/Toast';
import { useToast } from '../../../hooks/useToast';
import { useRole } from '../../../context/RoleContext';
import type { ExitCase } from '../../../data/mockExitData';
import { Chip } from '../../dashboard/command-center/shared';
import { ActionBtn, EmptyRow, exportRowsCsv, Field, FilterBar, FormError, KpiGrid, Modal, PagerBar, SearchBox, formatDate, usePaging } from '../../clients/ClientUi';
import { ActionCell, ReadOnlyNote, SortTh, useSort } from '../../assets-insurance/ui';
import { formatExitDate } from '../../../data/mockExitData';
import { useExitStore } from './exitStore';
import { canManageExits, exitWorkflow, rejoinInfo, useExitWorkflow, workOf, type RejoinInfo, type RejoinStatus } from './exitWorkflow';

const TONE: Record<RejoinStatus, 'good' | 'warn' | 'bad' | 'info' | 'violet' | 'muted'> = {
  Eligible: 'good',
  'Eligible (exception)': 'violet',
  'In cooling-off': 'warn',
  'Not eligible': 'bad',
  Blocked: 'bad',
  'Still employed': 'muted',
};

interface Row {
  c: ExitCase;
  info: RejoinInfo;
  override: boolean;
  blocked: boolean;
}

const FlagDialog: React.FC<{ c: ExitCase; kind: 'override' | 'blocked'; onClose: () => void; onDone: (m: string) => void }> = ({ c, kind, onClose, onDone }) => {
  const { role } = useRole();
  const [reason, setReason] = useState('');
  const [error, setError] = useState<string | null>(null);
  return (
    <Modal
      title={kind === 'override' ? 'Grant a rejoining exception' : 'Block rejoining'}
      subtitle={`${c.employee} · ${c.exitType}`}
      icon={kind === 'override' ? <ShieldCheck className="w-4 h-4" /> : <Ban className="w-4 h-4" />}
      onClose={onClose}
      footer={
        <>
          <button type="button" className="cc-btn cc-btn-secondary" onClick={onClose}>
            Cancel
          </button>
          <button
            type="button"
            className={kind === 'override' ? 'cc-btn cc-btn-primary' : 'cc-btn cc-btn-danger'}
            onClick={() => {
              const res = exitWorkflow.setRejoinFlag(c.id, kind, reason, role);
              if (!res.ok) return setError(res.error);
              onDone(kind === 'override' ? `${c.employee} may rejoin (exception recorded).` : `${c.employee} is blocked from rejoining.`);
              onClose();
            }}
          >
            {kind === 'override' ? 'Grant exception' : 'Block'}
          </button>
        </>
      }
    >
      <FormError message={error} />
      <Field label="Reason" required hint="Recorded with your name and the date, and shown to everyone who checks this employee.">
        <textarea className="cc-input !h-24 !py-2 resize-none" value={reason} onChange={(e) => setReason(e.target.value.slice(0, 300))} aria-label="Reason" autoFocus />
      </Field>
    </Modal>
  );
};

/** Cooling-off and rejoining eligibility for every employee who has left or is leaving, with a quick check. */
export const RejoiningTab: React.FC = () => {
  const { cases } = useExitStore();
  const wf = useExitWorkflow();
  const { role } = useRole();
  const canManage = canManageExits(role);
  const { message, showToast, hideToast } = useToast(3500);
  const [search, setSearch] = useState('');
  const [status, setStatus] = useState('all');
  const [client, setClient] = useState('all');
  const [check, setCheck] = useState('');
  const [flag, setFlag] = useState<{ c: ExitCase; kind: 'override' | 'blocked' } | null>(null);

  const all: Row[] = useMemo(
    () =>
      cases.map((c) => {
        const w = workOf(wf, c);
        return { c, info: rejoinInfo(c, w, wf.rules), override: !!w.rejoin.override, blocked: !!w.rejoin.blocked };
      }),
    [cases, wf]
  );
  const clients = useMemo(() => [...new Set(cases.map((c) => c.client))].sort(), [cases]);
  const filtered = all.filter((r) => (status === 'all' || r.info.status === status) && (client === 'all' || r.c.client === client) && (!search.trim() || `${r.c.employee} ${r.c.empCode}`.toLowerCase().includes(search.trim().toLowerCase())));
  const { sort, toggle, apply } = useSort<Row>(
    { key: 'from', dir: 'asc' },
    { employee: (r) => r.c.employee, client: (r) => r.c.client, type: (r) => r.c.exitType, lwd: (r) => r.c.lwd ?? '9999', from: (r) => r.info.eligibleFrom || '9999', status: (r) => r.info.status }
  );
  const rows = apply(filtered);
  const { page, setPage, totalPages, pageItems } = usePaging(rows, `${search}|${status}|${client}|${sort.key}|${sort.dir}`);

  const n = (s: RejoinStatus) => all.filter((r) => r.info.status === s).length;
  const matches = check.trim().length >= 2 ? all.filter((r) => `${r.c.employee} ${r.c.empCode}`.toLowerCase().includes(check.trim().toLowerCase())).slice(0, 5) : [];

  return (
    <div className="space-y-4">
      {!canManage && <ReadOnlyNote />}
      <KpiGrid>
        <KpiCard label="In cooling-off" value={String(n('In cooling-off'))} detail="Cannot rejoin yet" icon={Hourglass} tone={n('In cooling-off') ? 'warn' : 'good'} />
        <KpiCard label="Eligible to rejoin" value={String(n('Eligible') + n('Eligible (exception)'))} detail={`${n('Eligible (exception)')} by exception`} icon={UserCheck} tone="good" />
        <KpiCard label="Not eligible or blocked" value={String(n('Not eligible') + n('Blocked'))} detail="Barred from rejoining" icon={Ban} tone={n('Not eligible') + n('Blocked') ? 'bad' : 'good'} />
        <KpiCard label="Still employed" value={String(n('Still employed'))} detail="Exit not complete" icon={CheckCircle2} tone="muted" />
      </KpiGrid>

      <SectionCard title="Rejoining check" subtitle="Type a name or employee code to see whether the person can be taken back">
        <div className="relative max-w-md">
          <Search className="w-3.5 h-3.5 absolute left-3 top-1/2 -translate-y-1/2 cc-muted pointer-events-none" />
          <input className="cc-input !pl-8" placeholder="Employee name or code" value={check} onChange={(e) => setCheck(e.target.value)} aria-label="Rejoining check" />
        </div>
        {check.trim().length >= 2 && (
          <ul className="cc-divide mt-3" aria-label="Rejoining check result">
            {matches.length === 0 && <li className="cc-muted text-xs py-2">No exit record found. The person has no earlier exit, so there is no cooling-off.</li>}
            {matches.map((r) => (
              <li key={r.c.id} className="py-2 flex flex-wrap items-start justify-between gap-2 text-xs">
                <span className="min-w-0 cc-text">
                  <strong className="cc-title">{r.c.employee}</strong> · {r.c.client} · {r.c.exitType}
                  <span className="cc-muted block text-[11px]">{r.info.reason}</span>
                </span>
                <Chip tone={TONE[r.info.status]}>{r.info.status}</Chip>
              </li>
            ))}
          </ul>
        )}
      </SectionCard>

      <SectionCard
        title="Cooling-off and rejoining eligibility"
        subtitle="Cooling-off days per exit type come from the Exit rules tab"
        action={
          <button
            type="button"
            className="cc-btn cc-btn-secondary"
            onClick={() =>
              exportRowsCsv(
                'rejoining-eligibility.csv',
                ['Employee', 'Employee ID', 'Client', 'Exit Type', 'Last Working Day', 'Cooling-off Days', 'Eligible From', 'Status', 'Reason'],
                rows.map((r) => [r.c.employee, r.c.empCode, r.c.client, r.c.exitType, r.c.lwd ?? '', r.info.coolingDays === null ? 'Not eligible' : r.info.coolingDays, r.info.eligibleFrom, r.info.status, r.info.reason])
              )
            }
          >
            <Download className="w-3.5 h-3.5" /> Export
          </button>
        }
      >
        <FilterBar className="lg:grid-cols-3">
          <SearchBox value={search} onChange={setSearch} placeholder="Search employee or code" />
          <SelectMenu aria-label="Filter by client" className="cc-input" value={client} onChange={(e) => setClient(e.target.value)}>
            <option value="all">All clients</option>
            {clients.map((c) => (
              <option key={c}>{c}</option>
            ))}
          </SelectMenu>
          <SelectMenu aria-label="Filter by rejoining status" className="cc-input" value={status} onChange={(e) => setStatus(e.target.value)}>
            <option value="all">All statuses</option>
            {(Object.keys(TONE) as RejoinStatus[]).map((s) => (
              <option key={s}>{s}</option>
            ))}
          </SelectMenu>
        </FilterBar>
        <div className="cc-table-wrap">
          <table className="cc-table min-w-[980px]">
            <thead>
              <tr>
                <SortTh label="Employee" k="employee" sort={sort} onSort={toggle} />
                <SortTh label="Client" k="client" sort={sort} onSort={toggle} />
                <SortTh label="Exit" k="type" sort={sort} onSort={toggle} />
                <SortTh label="LWD" k="lwd" sort={sort} onSort={toggle} />
                <SortTh label="Eligible from" k="from" sort={sort} onSort={toggle} />
                <SortTh label="Status" k="status" sort={sort} onSort={toggle} />
                {role === 'admin' && <th>Action</th>}
              </tr>
            </thead>
            <tbody>
              {pageItems.length === 0 && <EmptyRow cols={role === 'admin' ? 7 : 6}>No employees match these filters.</EmptyRow>}
              {pageItems.map((r) => (
                <tr key={r.c.id}>
                  <td>
                    <p className="cc-title font-semibold whitespace-nowrap">{r.c.employee}</p>
                    <p className="cc-muted text-[11px]">
                      {r.c.empCode} · {r.c.id}
                    </p>
                  </td>
                  <td>{r.c.client}</td>
                  <td>
                    <p>{r.c.exitType}</p>
                    <p className="cc-muted text-[11px]">{r.info.coolingDays === null ? 'No rejoining' : `${r.info.coolingDays}-day cooling-off`}</p>
                  </td>
                  <td className="whitespace-nowrap">{formatExitDate(r.c.lwd)}</td>
                  <td className="whitespace-nowrap">{r.info.coolingDays === null ? '—' : r.info.eligibleFrom ? formatDate(r.info.eligibleFrom) : '—'}</td>
                  <td>
                    <Chip tone={TONE[r.info.status]}>{r.info.status}</Chip>
                    {(r.override || r.blocked) && <p className="cc-muted text-[11px] max-w-[240px]">{r.info.reason}</p>}
                  </td>
                  {role === 'admin' && (
                    <td>
                      <ActionCell>
                        {!r.override && !r.blocked && r.info.status !== 'Eligible' && r.info.status !== 'Still employed' && <ActionBtn icon={<ShieldCheck className="w-3.5 h-3.5" />} label="Exception" tone="info" onClick={() => setFlag({ c: r.c, kind: 'override' })} />}
                        {!r.blocked && r.info.status !== 'Still employed' && <ActionBtn icon={<Ban className="w-3.5 h-3.5" />} label="Block" tone="bad" onClick={() => setFlag({ c: r.c, kind: 'blocked' })} />}
                        {(r.override || r.blocked) && (
                          <ActionBtn
                            icon={<CheckCircle2 className="w-3.5 h-3.5" />}
                            label="Clear flag"
                            onClick={() => {
                              const res = exitWorkflow.setRejoinFlag(r.c.id, 'clear', '', role);
                              showToast(res.ok ? `Flag cleared for ${r.c.employee}.` : res.error);
                            }}
                          />
                        )}
                      </ActionCell>
                    </td>
                  )}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <PagerBar page={page} totalPages={totalPages} total={rows.length} label="employees" onPage={setPage} />
      </SectionCard>

      {flag && <FlagDialog c={flag.c} kind={flag.kind} onClose={() => setFlag(null)} onDone={showToast} />}
      <Toast message={message} onClose={hideToast} />
    </div>
  );
};
