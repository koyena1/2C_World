import React, { useMemo, useState } from 'react';
import { Activity, CheckCircle2, Download, Eye, Hourglass, Plus, Square, ThumbsDown, ThumbsUp, UserCheck } from 'lucide-react';
import { KpiCard } from '../../../components/page/KpiCard';
import { SectionCard } from '../../../components/page/SectionCard';
import { SelectMenu } from '../../../components/ui/SelectMenu';
import { Toast } from '../../../components/ui/Toast';
import { useToast } from '../../../hooks/useToast';
import { useRole } from '../../../context/RoleContext';
import type { Candidate } from '../../../types/onboarding';
import { Chip } from '../../dashboard/command-center/shared';
import { clientName, locationName, useClientData } from '../../clients/clientStore';
import { ActionBtn, ConfirmDialog, EmptyRow, exportRowsCsv, FilterBar, KpiGrid, PagerBar, SearchBox, SidePanel, formatDate, usePaging } from '../../clients/ClientUi';
import { canApproveFacility, canManageFacilities } from '../access';
import { ALLOCATION_TONE, ReadOnlyNote, SortTh, UsageBar, useSort, ActionCell } from '../ui';
import { ALLOCATION_STATUSES, FACILITY_TYPES, type FacilityAllocation, type FacilityPolicy } from './facilityData';
import { AllocateDialog, RejectDialog, UsageDialog, limitText } from './FacilityDialogs';
import { facilityService, periodStart, useFacilityData, usedInPeriod } from './facilityStore';

const unitLabel = (p: FacilityPolicy) => (p.limitUnit === 'INR' ? '₹' : '');
const fmtUsed = (p: FacilityPolicy, n: number) => (p.limitUnit === 'INR' ? `₹${n.toLocaleString('en-IN')}` : n.toLocaleString('en-IN'));

const AllocationView: React.FC<{ allocationId: string; canManage: boolean; onClose: () => void; onUsage: (a: FacilityAllocation) => void }> = ({ allocationId, canManage, onClose, onUsage }) => {
  const { allocations, policies } = useFacilityData();
  const cd = useClientData();
  const a = allocations.find((x) => x.id === allocationId);
  const p = policies.find((x) => x.id === a?.policyId);
  if (!a || !p) return null;
  const used = usedInPeriod(a, p);
  const total = a.usage.reduce((s, u) => s + u.amount, 0);
  return (
    <SidePanel title={a.employeeName} subtitle={`${a.empCode} · ${p.name} · ${clientName(cd, a.clientId)}`} onClose={onClose}>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <Chip tone={ALLOCATION_TONE[a.status]}>{a.status}</Chip>
        {canManage && a.status === 'Active' && (
          <button type="button" className="cc-btn cc-btn-primary !h-8" onClick={() => onUsage(a)}>
            <Activity className="w-3.5 h-3.5" /> Record usage
          </button>
        )}
      </div>
      <div className="grid grid-cols-2 gap-3 text-xs">
        {[
          ['Facility', `${p.type}`],
          ['Limit', limitText(p)],
          ['Location', a.locationId ? locationName(cd, a.locationId) : 'All locations'],
          ['Employee category', a.category],
          ['Allocated on', formatDate(a.allocatedOn)],
          ['Valid till', a.validTill ? formatDate(a.validTill) : 'No end date'],
          ...(a.decidedBy ? [['Decision', `${a.status === 'Rejected' ? 'Rejected' : 'Approved'} by ${a.decidedBy} on ${formatDate(a.decidedOn)}`]] : []),
          ...(a.decisionNote ? [['Decision note', a.decisionNote]] : []),
          ...(a.endedOn ? [['Ended on', formatDate(a.endedOn)]] : []),
          ['Remarks', a.remarks || '—'],
        ].map(([l, v]) => (
          <div key={l} className="min-w-0">
            <p className="cc-muted text-[10px] font-bold uppercase tracking-wider">{l}</p>
            <p className="cc-title font-semibold mt-0.5 break-words">{v}</p>
          </div>
        ))}
      </div>
      <section className="cc-card p-3 space-y-2">
        <h4 className="cc-title text-xs font-bold">Usage this {p.frequency === 'One-time' ? 'allocation' : p.frequency.toLowerCase() === 'daily' ? 'day' : p.frequency.toLowerCase().replace('ly', '')}</h4>
        <UsageBar used={used} limit={p.limitValue} label="Usage against limit" />
        <p className="text-[11px] cc-text">
          {fmtUsed(p, used)} of {fmtUsed(p, p.limitValue)} {p.limitUnit !== 'INR' ? p.limitUnit.toLowerCase() : ''} used since {formatDate(periodStart(p.frequency))}. Total ever: {fmtUsed(p, total)}.
        </p>
      </section>
      <section className="cc-card p-3">
        <h4 className="cc-title text-xs font-bold mb-2">Usage log ({a.usage.length})</h4>
        {a.usage.length === 0 ? (
          <p className="cc-muted text-[11px]">No usage recorded yet.</p>
        ) : (
          <ul className="cc-divide">
            {a.usage.map((u) => (
              <li key={u.id} className="py-1.5 flex items-center justify-between gap-2 text-[11px] cc-text">
                <span>
                  {formatDate(u.date)}
                  {u.note ? ` · ${u.note}` : ''}
                </span>
                <strong className="cc-title tabular-nums">{fmtUsed(p, u.amount)}</strong>
              </li>
            ))}
          </ul>
        )}
      </section>
    </SidePanel>
  );
};

/** Who has which facility: requests, approvals, usage against the limit, and ending an allocation. */
export const AllocationsTab: React.FC<{ candidates: Candidate[]; initialStatus?: string }> = ({ candidates, initialStatus = 'all' }) => {
  const { allocations, policies } = useFacilityData();
  const cd = useClientData();
  const { role } = useRole();
  const canManage = canManageFacilities(role);
  const { message, showToast, hideToast } = useToast(3500);
  const [search, setSearch] = useState('');
  const [status, setStatus] = useState(initialStatus);
  const [type, setType] = useState('all');
  const [client, setClient] = useState('all');
  const [allocating, setAllocating] = useState(false);
  const [viewing, setViewing] = useState<string | null>(null);
  const [usageFor, setUsageFor] = useState<FacilityAllocation | null>(null);
  const [rejecting, setRejecting] = useState<FacilityAllocation | null>(null);
  const [ending, setEnding] = useState<FacilityAllocation | null>(null);

  const policyOf = (a: FacilityAllocation) => policies.find((p) => p.id === a.policyId);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return allocations.filter((a) => {
      const p = policies.find((x) => x.id === a.policyId);
      return (
        (status === 'all' || a.status === status) &&
        (type === 'all' || p?.type === type) &&
        (client === 'all' || a.clientId === client) &&
        (!q || [a.employeeName, a.empCode, p?.name ?? ''].some((x) => x.toLowerCase().includes(q)))
      );
    });
  }, [allocations, policies, search, status, type, client]);

  const usedPct = (a: FacilityAllocation) => {
    const p = policyOf(a);
    return p && p.limitValue ? usedInPeriod(a, p) / p.limitValue : 0;
  };
  const { sort, toggle, apply } = useSort<FacilityAllocation>(
    { key: 'status', dir: 'asc' },
    {
      employee: (a) => a.employeeName,
      facility: (a) => policyOf(a)?.name ?? '',
      client: (a) => clientName(cd, a.clientId),
      allocated: (a) => a.allocatedOn,
      usage: (a) => usedPct(a),
      status: (a) => ALLOCATION_STATUSES.indexOf(a.status),
    }
  );
  const rows = apply(filtered);
  const { page, setPage, totalPages, pageItems } = usePaging(rows, `${search}|${status}|${type}|${client}|${sort.key}|${sort.dir}`);

  const count = (s: string) => allocations.filter((a) => a.status === s).length;
  const nearLimit = allocations.filter((a) => a.status === 'Active' && usedPct(a) >= 0.8).length;

  const decide = (a: FacilityAllocation, approve: boolean) => {
    const res = approve ? facilityService.approveAllocation(a.id, role) : { ok: false as const, error: '' };
    if (approve) showToast(res.ok ? `${a.employeeName}'s request approved.` : res.error);
  };

  return (
    <div className="space-y-4">
      {!canManage && <ReadOnlyNote />}
      <KpiGrid>
        <KpiCard label="Active allocations" value={String(count('Active'))} detail="Employees using a facility" icon={UserCheck} tone="good" />
        <KpiCard label="Pending approval" value={String(count('Requested'))} detail={count('Requested') ? 'Needs a decision' : 'Nothing waiting'} icon={Hourglass} tone={count('Requested') ? 'warn' : 'good'} />
        <KpiCard label="Near or at limit" value={String(nearLimit)} detail="80% or more of the period limit" icon={Activity} tone={nearLimit ? 'warn' : 'good'} />
        <KpiCard label="Ended or rejected" value={String(count('Ended') + count('Rejected'))} detail="History" icon={CheckCircle2} tone="muted" />
      </KpiGrid>

      <SectionCard
        title="Facility allocations"
        subtitle="Allocation, approval and usage against each employee's limit"
        action={
          <div className="flex gap-2">
            <button
              type="button"
              className="cc-btn cc-btn-secondary"
              onClick={() =>
                exportRowsCsv(
                  'facility-allocations.csv',
                  ['Employee', 'Employee ID', 'Facility', 'Type', 'Client', 'Location', 'Category', 'Allocated On', 'Valid Till', 'Status', 'Limit', 'Used This Period', 'Total Used', 'Decided By', 'Decision Note'],
                  rows.map((a) => {
                    const p = policyOf(a);
                    return [a.employeeName, a.empCode, p?.name, p?.type, clientName(cd, a.clientId), a.locationId ? locationName(cd, a.locationId) : '', a.category, a.allocatedOn, a.validTill, a.status, p ? limitText(p) : '', p ? usedInPeriod(a, p) : '', a.usage.reduce((s, u) => s + u.amount, 0), a.decidedBy, a.decisionNote];
                  })
                )
              }
            >
              <Download className="w-3.5 h-3.5" /> Export
            </button>
            {canManage && (
              <button type="button" className="cc-btn cc-btn-primary" onClick={() => setAllocating(true)}>
                <Plus className="w-3.5 h-3.5" /> Allocate Facility
              </button>
            )}
          </div>
        }
      >
        <FilterBar className="lg:grid-cols-4">
          <SearchBox value={search} onChange={setSearch} placeholder="Search employee, ID or facility" />
          <SelectMenu aria-label="Filter by status" className="cc-input" value={status} onChange={(e) => setStatus(e.target.value)}>
            <option value="all">All statuses</option>
            {ALLOCATION_STATUSES.map((s) => (
              <option key={s}>{s}</option>
            ))}
          </SelectMenu>
          <SelectMenu aria-label="Filter by facility type" className="cc-input" value={type} onChange={(e) => setType(e.target.value)}>
            <option value="all">All facility types</option>
            {FACILITY_TYPES.map((t) => (
              <option key={t}>{t}</option>
            ))}
          </SelectMenu>
          <SelectMenu aria-label="Filter by client" className="cc-input" value={client} onChange={(e) => setClient(e.target.value)}>
            <option value="all">All clients</option>
            {cd.clients.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
              </option>
            ))}
          </SelectMenu>
        </FilterBar>

        <div className="cc-table-wrap">
          <table className="cc-table min-w-[1040px]">
            <thead>
              <tr>
                <SortTh label="Employee" k="employee" sort={sort} onSort={toggle} />
                <SortTh label="Facility" k="facility" sort={sort} onSort={toggle} />
                <SortTh label="Client / Location" k="client" sort={sort} onSort={toggle} />
                <SortTh label="Allocated" k="allocated" sort={sort} onSort={toggle} />
                <SortTh label="Usage" k="usage" sort={sort} onSort={toggle} />
                <SortTh label="Status" k="status" sort={sort} onSort={toggle} />
                <th>Action</th>
              </tr>
            </thead>
            <tbody>
              {pageItems.length === 0 && <EmptyRow cols={7}>No allocations match these filters.</EmptyRow>}
              {pageItems.map((a) => {
                const p = policyOf(a);
                const used = p ? usedInPeriod(a, p) : 0;
                const mayDecide = a.status === 'Requested' && p && canApproveFacility(role, p.approver);
                return (
                  <tr key={a.id}>
                    <td>
                      <p className="cc-title font-semibold whitespace-nowrap">{a.employeeName}</p>
                      <p className="cc-muted text-[11px]">
                        {a.empCode} · {a.category}
                      </p>
                    </td>
                    <td>
                      <p>{p?.name}</p>
                      <p className="cc-muted text-[11px]">{p ? limitText(p) : ''}</p>
                    </td>
                    <td>
                      <p>{clientName(cd, a.clientId)}</p>
                      <p className="cc-muted text-[11px]">{a.locationId ? locationName(cd, a.locationId) : '—'}</p>
                    </td>
                    <td className="whitespace-nowrap text-[11px]">
                      {formatDate(a.allocatedOn)}
                      {a.validTill && <span className="cc-muted block">till {formatDate(a.validTill)}</span>}
                    </td>
                    <td className="min-w-[140px]">
                      {p && a.status === 'Active' ? (
                        <>
                          <UsageBar used={used} limit={p.limitValue} label={`${a.employeeName} usage`} />
                          <p className="cc-muted text-[11px] mt-1">
                            {unitLabel(p)}
                            {used.toLocaleString('en-IN')} / {unitLabel(p)}
                            {p.limitValue.toLocaleString('en-IN')}
                          </p>
                        </>
                      ) : (
                        <span className="cc-muted">—</span>
                      )}
                    </td>
                    <td>
                      <Chip tone={ALLOCATION_TONE[a.status]}>{a.status}</Chip>
                      {a.status === 'Requested' && p && <p className="cc-muted text-[11px]">{p.approver} approves</p>}
                    </td>
                    <td>
                      <ActionCell>
                        <ActionBtn icon={<Eye className="w-3.5 h-3.5" />} label="View" onClick={() => setViewing(a.id)} />
                        {mayDecide && <ActionBtn icon={<ThumbsUp className="w-3.5 h-3.5" />} label="Approve" tone="good" onClick={() => decide(a, true)} />}
                        {mayDecide && <ActionBtn icon={<ThumbsDown className="w-3.5 h-3.5" />} label="Reject" tone="bad" onClick={() => setRejecting(a)} />}
                        {canManage && a.status === 'Active' && <ActionBtn icon={<Activity className="w-3.5 h-3.5" />} label="Usage" tone="info" onClick={() => setUsageFor(a)} />}
                        {canManage && a.status === 'Active' && <ActionBtn icon={<Square className="w-3.5 h-3.5" />} label="End" tone="bad" onClick={() => setEnding(a)} />}
                      </ActionCell>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
        <PagerBar page={page} totalPages={totalPages} total={rows.length} label="allocations" onPage={setPage} />
      </SectionCard>

      {viewing && <AllocationView allocationId={viewing} canManage={canManage} onClose={() => setViewing(null)} onUsage={setUsageFor} />}
      {allocating && <AllocateDialog candidates={candidates} onClose={() => setAllocating(false)} onDone={showToast} />}
      {usageFor && policyOf(usageFor) && <UsageDialog allocation={usageFor} policy={policyOf(usageFor)!} onClose={() => setUsageFor(null)} onDone={showToast} />}
      {rejecting && <RejectDialog allocation={rejecting} onClose={() => setRejecting(null)} onDone={showToast} />}
      {ending && (
        <ConfirmDialog
          title="End allocation?"
          danger
          confirmLabel="End allocation"
          message={
            <>
              <strong>{ending.employeeName}</strong> will no longer receive {policyOf(ending)?.name}. Usage history is kept.
            </>
          }
          onConfirm={() => {
            const res = facilityService.endAllocation(ending.id, role);
            showToast(res.ok ? `Allocation ended for ${ending.employeeName}.` : res.error);
          }}
          onClose={() => setEnding(null)}
        />
      )}
      <Toast message={message} onClose={hideToast} />
    </div>
  );
};
