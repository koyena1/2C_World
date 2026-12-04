import React, { useMemo, useState } from 'react';
import { AlertTriangle, ClipboardCheck, Download, PackageCheck, Plus, UserCheck, Wallet } from 'lucide-react';
import { KpiCard } from '../../../components/page/KpiCard';
import { SectionCard } from '../../../components/page/SectionCard';
import { SelectMenu } from '../../../components/ui/SelectMenu';
import { Toast } from '../../../components/ui/Toast';
import { useToast } from '../../../hooks/useToast';
import { useRole } from '../../../context/RoleContext';
import type { Candidate } from '../../../types/onboarding';
import { Chip } from '../../dashboard/command-center/shared';
import { clientName, locationName, useClientData } from '../../clients/clientStore';
import { ActionBtn, EmptyRow, exportRowsCsv, FilterBar, KpiGrid, PagerBar, SearchBox, formatDate, usePaging } from '../../clients/ClientUi';
import { canManageAssets } from '../access';
import { ACK_TONE, ReadOnlyNote, RECOVERY_TONE, SortTh, formatInr, useSort, ActionCell } from '../ui';
import { ACK_STATUSES, ASSET_CATEGORIES, type AssetAssignment } from './assetData';
import { isOverdue, useAssetData } from './assetStore';
import { AssignDialog } from './AssignDialog';
import { AckDialog, RecoveryDialog, ReturnDialog } from './ReturnDialogs';

/** Every assignment, current and past, with acknowledgement, return details and recovery. */
export const AssignmentsTab: React.FC<{ candidates: Candidate[]; initialStatus?: string }> = ({ candidates, initialStatus = 'all' }) => {
  const data = useAssetData();
  const { role } = useRole();
  const canManage = canManageAssets(role);
  const cd = useClientData();
  const { message, showToast, hideToast } = useToast(3500);
  const [search, setSearch] = useState('');
  const [status, setStatus] = useState(initialStatus);
  const [ack, setAck] = useState('all');
  const [client, setClient] = useState('all');
  const [category, setCategory] = useState('all');
  const [assigning, setAssigning] = useState(false);
  const [returning, setReturning] = useState<string | null>(null);
  const [acking, setAcking] = useState<string | null>(null);
  const [recovering, setRecovering] = useState<string | null>(null);

  const assetOf = (id: string) => data.assets.find((a) => a.id === id);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return data.assignments.filter((a) => {
      const asset = assetOf(a.assetId);
      return (
        (status === 'all' || (status === 'Overdue' ? isOverdue(a) : a.status === status)) &&
        (ack === 'all' || a.ackStatus === ack) &&
        (client === 'all' || a.clientId === client) &&
        (category === 'all' || asset?.category === category) &&
        (!q || [a.employeeName, a.empCode, asset?.assetTag ?? '', asset?.name ?? ''].some((x) => x.toLowerCase().includes(q)))
      );
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [data, search, status, ack, client, category]);

  const { sort, toggle, apply } = useSort<AssetAssignment>(
    { key: 'issue', dir: 'desc' },
    {
      asset: (a) => assetOf(a.assetId)?.assetTag ?? '',
      employee: (a) => a.employeeName,
      client: (a) => clientName(cd, a.clientId),
      issue: (a) => a.issueDate,
      expected: (a) => a.expectedReturnDate || '9999',
      ack: (a) => a.ackStatus,
      status: (a) => a.status,
    }
  );
  const rows = apply(filtered);
  const { page, setPage, totalPages, pageItems } = usePaging(rows, `${search}|${status}|${ack}|${client}|${category}|${sort.key}|${sort.dir}`);

  const active = data.assignments.filter((a) => a.status === 'Active');
  const overdue = active.filter(isOverdue).length;
  const ackPending = active.filter((a) => a.ackStatus === 'Pending').length;
  const recoveryPending = data.assignments.filter((a) => a.recoveryStatus === 'Pending').reduce((s, a) => s + a.recoveryAmount, 0);

  return (
    <div className="space-y-4">
      {!canManage && <ReadOnlyNote />}
      <KpiGrid>
        <KpiCard label="Active assignments" value={String(active.length)} detail={`${data.assignments.length - active.length} returned in history`} icon={UserCheck} tone="info" />
        <KpiCard label="Overdue returns" value={String(overdue)} detail="Past the expected return date" icon={AlertTriangle} tone={overdue ? 'bad' : 'good'} />
        <KpiCard label="Awaiting acknowledgement" value={String(ackPending)} detail="Employee has not confirmed receipt" icon={ClipboardCheck} tone={ackPending ? 'warn' : 'good'} />
        <KpiCard label="Recovery pending" value={formatInr(recoveryPending)} detail="Damaged or lost assets" icon={Wallet} tone={recoveryPending ? 'warn' : 'good'} />
      </KpiGrid>

      <SectionCard
        title="Asset assignments"
        subtitle="Issue date, expected return, acknowledgement and return history"
        action={
          <div className="flex gap-2">
            <button
              type="button"
              className="cc-btn cc-btn-secondary"
              onClick={() =>
                exportRowsCsv(
                  'asset-assignments.csv',
                  ['Asset Tag', 'Asset', 'Category', 'Employee', 'Employee ID', 'Client', 'Location', 'Issue Date', 'Expected Return', 'Acknowledgement', 'Status', 'Return Date', 'Condition On Return', 'Return Remarks', 'Recovery Amount', 'Recovery Status', 'Issued By', 'Received By'],
                  rows.map((a) => [
                    assetOf(a.assetId)?.assetTag,
                    assetOf(a.assetId)?.name,
                    assetOf(a.assetId)?.category,
                    a.employeeName,
                    a.empCode,
                    clientName(cd, a.clientId),
                    a.locationId ? locationName(cd, a.locationId) : '',
                    a.issueDate,
                    a.expectedReturnDate,
                    a.ackStatus,
                    a.status,
                    a.returnDate,
                    a.returnedCondition,
                    a.returnRemarks,
                    a.recoveryAmount,
                    a.recoveryStatus,
                    a.issuedBy,
                    a.returnedBy,
                  ])
                )
              }
            >
              <Download className="w-3.5 h-3.5" /> Export
            </button>
            {canManage && (
              <button type="button" className="cc-btn cc-btn-primary" onClick={() => setAssigning(true)}>
                <Plus className="w-3.5 h-3.5" /> Assign Asset
              </button>
            )}
          </div>
        }
      >
        <FilterBar className="lg:grid-cols-3 xl:grid-cols-5">
          <SearchBox value={search} onChange={setSearch} placeholder="Search employee, ID or asset" />
          <SelectMenu aria-label="Filter by status" className="cc-input" value={status} onChange={(e) => setStatus(e.target.value)}>
            <option value="all">All assignments</option>
            <option value="Active">Currently held</option>
            <option value="Overdue">Overdue</option>
            <option value="Returned">Returned (history)</option>
          </SelectMenu>
          <SelectMenu aria-label="Filter by acknowledgement" className="cc-input" value={ack} onChange={(e) => setAck(e.target.value)}>
            <option value="all">All acknowledgements</option>
            {ACK_STATUSES.map((s) => (
              <option key={s}>{s}</option>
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
          <SelectMenu aria-label="Filter by category" className="cc-input" value={category} onChange={(e) => setCategory(e.target.value)}>
            <option value="all">All categories</option>
            {ASSET_CATEGORIES.map((c) => (
              <option key={c}>{c}</option>
            ))}
          </SelectMenu>
        </FilterBar>

        <div className="cc-table-wrap">
          <table className="cc-table min-w-[1040px]">
            <thead>
              <tr>
                <SortTh label="Asset" k="asset" sort={sort} onSort={toggle} />
                <SortTh label="Employee" k="employee" sort={sort} onSort={toggle} />
                <SortTh label="Client / Location" k="client" sort={sort} onSort={toggle} />
                <SortTh label="Issued" k="issue" sort={sort} onSort={toggle} />
                <SortTh label="Expected return" k="expected" sort={sort} onSort={toggle} />
                <SortTh label="Acknowledged" k="ack" sort={sort} onSort={toggle} />
                <SortTh label="Status" k="status" sort={sort} onSort={toggle} />
                {canManage && <th>Action</th>}
              </tr>
            </thead>
            <tbody>
              {pageItems.length === 0 && <EmptyRow cols={canManage ? 8 : 7}>No assignments match these filters.</EmptyRow>}
              {pageItems.map((a) => {
                const asset = assetOf(a.assetId);
                return (
                  <tr key={a.id}>
                    <td>
                      <p className="cc-title font-semibold whitespace-nowrap">{asset?.assetTag}</p>
                      <p className="cc-muted text-[11px]">{asset?.name}</p>
                    </td>
                    <td>
                      <p className="cc-title font-semibold whitespace-nowrap">{a.employeeName}</p>
                      <p className="cc-muted text-[11px]">{a.empCode}</p>
                    </td>
                    <td>
                      <p>{clientName(cd, a.clientId)}</p>
                      <p className="cc-muted text-[11px]">{a.locationId ? locationName(cd, a.locationId) : '—'}</p>
                    </td>
                    <td className="whitespace-nowrap">{formatDate(a.issueDate)}</td>
                    <td className="whitespace-nowrap">
                      {a.expectedReturnDate ? formatDate(a.expectedReturnDate) : <span className="cc-muted">Open ended</span>}
                      {isOverdue(a) && <p className="text-[11px] font-semibold text-rose-500">Overdue</p>}
                    </td>
                    <td>
                      <Chip tone={ACK_TONE[a.ackStatus]}>{a.ackStatus}</Chip>
                      {a.ackOn && <p className="cc-muted text-[11px]">{formatDate(a.ackOn)}</p>}
                    </td>
                    <td>
                      {a.status === 'Active' ? (
                        <Chip tone="info">Held</Chip>
                      ) : (
                        <div className="space-y-0.5">
                          <Chip tone={a.returnedCondition === 'Damaged' || a.returnedCondition === 'Lost' ? 'bad' : 'good'}>Returned · {a.returnedCondition}</Chip>
                          <p className="cc-muted text-[11px]">{formatDate(a.returnDate)}</p>
                          {a.recoveryAmount > 0 && (
                            <p className="text-[11px] flex flex-wrap items-center gap-1">
                              {formatInr(a.recoveryAmount)} <Chip tone={RECOVERY_TONE[a.recoveryStatus]}>{a.recoveryStatus}</Chip>
                            </p>
                          )}
                        </div>
                      )}
                    </td>
                    {canManage && (
                      <td>
                        <ActionCell>
                          {a.status === 'Active' && <ActionBtn icon={<PackageCheck className="w-3.5 h-3.5" />} label="Return" tone="good" onClick={() => setReturning(a.id)} />}
                          {a.status === 'Active' && <ActionBtn icon={<ClipboardCheck className="w-3.5 h-3.5" />} label="Acknowledge" onClick={() => setAcking(a.id)} />}
                          {a.status === 'Returned' && a.recoveryAmount > 0 && <ActionBtn icon={<Wallet className="w-3.5 h-3.5" />} label="Recovery" tone="warn" onClick={() => setRecovering(a.id)} />}
                        </ActionCell>
                      </td>
                    )}
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
        <PagerBar page={page} totalPages={totalPages} total={rows.length} label="assignments" onPage={setPage} />
      </SectionCard>

      {assigning && <AssignDialog candidates={candidates} onClose={() => setAssigning(false)} onDone={showToast} />}
      {returning && <ReturnDialog assignmentId={returning} onClose={() => setReturning(null)} onDone={showToast} />}
      {acking && <AckDialog assignmentId={acking} onClose={() => setAcking(null)} onDone={showToast} />}
      {recovering && <RecoveryDialog assignmentId={recovering} onClose={() => setRecovering(null)} onDone={showToast} />}
      <Toast message={message} onClose={hideToast} />
    </div>
  );
};
