import React, { useMemo, useState } from 'react';
import { AlertTriangle, CheckCircle2, DoorOpen, Download, Eye, PackageX, Wallet } from 'lucide-react';
import { KpiCard } from '../../../components/page/KpiCard';
import { SectionCard } from '../../../components/page/SectionCard';
import { SelectMenu } from '../../../components/ui/SelectMenu';
import { Toast } from '../../../components/ui/Toast';
import { useToast } from '../../../hooks/useToast';
import { EXIT_STATUSES, formatExitDate, type ExitCase } from '../../../data/mockExitData';
import { todayIso } from '../../../utils/today';
import { Chip } from '../../dashboard/command-center/shared';
import { useExitStore } from '../../contract-exit/exits/exitStore';
import { ActionBtn, EmptyRow, exportRowsCsv, FilterBar, KpiGrid, PagerBar, SearchBox, SidePanel, usePaging } from '../../clients/ClientUi';
import { SortTh, formatInr, useSort, ActionCell } from '../ui';
import { useAssetData } from './assetStore';
import { ExitAssetPanel, summariseAssignments, type ExitAssetsSummary } from './ExitAssetPanel';

interface Row {
  c: ExitCase;
  sum: ExitAssetsSummary;
  total: number;
  state: 'Pending returns' | 'Cleared' | 'No assets';
  overdue: boolean;
}

const STATE_TONE = { 'Pending returns': 'warn', Cleared: 'good', 'No assets': 'muted' } as const;

/** Exit cases from Contract & Exit with the asset-return position of each employee. */
export const ExitReturnsTab: React.FC<{ initialState?: string }> = ({ initialState = 'Pending returns' }) => {
  const data = useAssetData();
  const { cases } = useExitStore();
  const { message, showToast, hideToast } = useToast(3500);
  const [search, setSearch] = useState('');
  const [state, setState] = useState(initialState);
  const [exitStatus, setExitStatus] = useState('all');
  const [viewing, setViewing] = useState<string | null>(null);

  const all: Row[] = useMemo(
    () =>
      cases.map((c) => {
        const list = data.assignments.filter((a) => a.empCode === c.empCode || a.employeeName.trim().toLowerCase() === c.employee.trim().toLowerCase());
        const sum = summariseAssignments(list);
        const stateOf: Row['state'] = sum.active > 0 ? 'Pending returns' : list.length > 0 ? 'Cleared' : 'No assets';
        return { c, sum, total: list.length, state: stateOf, overdue: sum.active > 0 && !!c.lwd && c.lwd < todayIso() };
      }),
    [cases, data.assignments]
  );

  const filtered = all.filter(
    (r) =>
      (state === 'all' || r.state === state) &&
      (exitStatus === 'all' || r.c.status === exitStatus) &&
      (!search.trim() || `${r.c.employee} ${r.c.empCode} ${r.c.client} ${r.c.id}`.toLowerCase().includes(search.trim().toLowerCase()))
  );

  const { sort, toggle, apply } = useSort<Row>(
    { key: 'lwd', dir: 'asc' },
    {
      employee: (r) => r.c.employee,
      client: (r) => r.c.client,
      exit: (r) => r.c.status,
      lwd: (r) => r.c.lwd ?? '9999',
      pending: (r) => r.sum.active,
      recovery: (r) => r.sum.recoveryPending,
      state: (r) => r.state,
    }
  );
  const rows = apply(filtered);
  const { page, setPage, totalPages, pageItems } = usePaging(rows, `${search}|${state}|${exitStatus}|${sort.key}|${sort.dir}`);

  const pendingCases = all.filter((r) => r.state === 'Pending returns');
  const pendingAssets = pendingCases.reduce((s, r) => s + r.sum.active, 0);
  const overdue = all.filter((r) => r.overdue).length;
  const recovery = all.reduce((s, r) => s + r.sum.recoveryPending, 0);
  const viewingCase = cases.find((c) => c.id === viewing);

  return (
    <div className="space-y-4">
      <KpiGrid>
        <KpiCard label="Exits with pending returns" value={String(pendingCases.length)} detail={`of ${cases.length} exit cases`} icon={DoorOpen} tone={pendingCases.length ? 'warn' : 'good'} />
        <KpiCard label="Assets to be returned" value={String(pendingAssets)} detail="Still with exiting employees" icon={PackageX} tone={pendingAssets ? 'warn' : 'good'} />
        <KpiCard label="LWD passed, assets pending" value={String(overdue)} detail="Needs immediate follow-up" icon={AlertTriangle} tone={overdue ? 'bad' : 'good'} />
        <KpiCard label="Recovery pending" value={formatInr(recovery)} detail="Damaged or lost on exit" icon={Wallet} tone={recovery ? 'warn' : 'good'} />
      </KpiGrid>

      <SectionCard
        title="Exit & return tracking"
        subtitle="Taken live from the Contract & Exit cases. Open one to record returns."
        action={
          <button
            type="button"
            className="cc-btn cc-btn-secondary"
            onClick={() =>
              exportRowsCsv(
                'exit-asset-returns.csv',
                ['Exit Case', 'Employee', 'Employee ID', 'Client', 'Exit Type', 'Exit Status', 'Last Working Day', 'Assets Assigned', 'Pending Return', 'Returned', 'Lost Or Damaged', 'Recovery Pending (INR)', 'Asset Clearance', 'LWD Passed'],
                rows.map((r) => [r.c.id, r.c.employee, r.c.empCode, r.c.client, r.c.exitType, r.c.status, r.c.lwd ?? '', r.total, r.sum.active, r.sum.returned, r.sum.lostOrDamaged, r.sum.recoveryPending, r.state, r.overdue ? 'Yes' : 'No'])
              )
            }
          >
            <Download className="w-3.5 h-3.5" /> Export
          </button>
        }
      >
        <FilterBar className="lg:grid-cols-3">
          <SearchBox value={search} onChange={setSearch} placeholder="Search employee, ID, client or case" />
          <SelectMenu aria-label="Filter by asset clearance" className="cc-input" value={state} onChange={(e) => setState(e.target.value)}>
            <option value="all">All clearance states</option>
            <option>Pending returns</option>
            <option>Cleared</option>
            <option>No assets</option>
          </SelectMenu>
          <SelectMenu aria-label="Filter by exit status" className="cc-input" value={exitStatus} onChange={(e) => setExitStatus(e.target.value)}>
            <option value="all">All exit statuses</option>
            {EXIT_STATUSES.map((s) => (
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
                <SortTh label="Exit" k="exit" sort={sort} onSort={toggle} />
                <SortTh label="LWD" k="lwd" sort={sort} onSort={toggle} />
                <SortTh label="Pending" k="pending" sort={sort} onSort={toggle} />
                <SortTh label="Recovery" k="recovery" sort={sort} onSort={toggle} />
                <SortTh label="Clearance" k="state" sort={sort} onSort={toggle} />
                <th>Action</th>
              </tr>
            </thead>
            <tbody>
              {pageItems.length === 0 && <EmptyRow cols={8}>No exit cases match these filters.</EmptyRow>}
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
                    <p className="cc-muted text-[11px]">{r.c.status}</p>
                  </td>
                  <td className="whitespace-nowrap">
                    {formatExitDate(r.c.lwd)}
                    {r.overdue && <p className="text-[11px] font-semibold text-rose-500">LWD passed</p>}
                  </td>
                  <td className="tabular-nums">
                    {r.sum.active}
                    <span className="cc-muted text-[11px]"> / {r.total}</span>
                  </td>
                  <td className="whitespace-nowrap">{r.sum.recoveryPending ? formatInr(r.sum.recoveryPending) : <span className="cc-muted">—</span>}</td>
                  <td>
                    <Chip tone={STATE_TONE[r.state]}>{r.state}</Chip>
                  </td>
                  <td>
                    <ActionCell>
                      <ActionBtn icon={<Eye className="w-3.5 h-3.5" />} label="Review" tone="info" onClick={() => setViewing(r.c.id)} />
                    </ActionCell>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <PagerBar page={page} totalPages={totalPages} total={rows.length} label="exit cases" onPage={setPage} />
        <p className="cc-muted text-[11px] flex items-center gap-1">
          <CheckCircle2 className="w-3 h-3" /> The same panel appears in Contract & Exit when you open an exit case.
        </p>
      </SectionCard>

      {viewingCase && (
        <SidePanel title={viewingCase.employee} subtitle={`${viewingCase.id} · ${viewingCase.empCode} · ${viewingCase.client} · ${viewingCase.exitType}, LWD ${formatExitDate(viewingCase.lwd)}`} onClose={() => setViewing(null)}>
          <ExitAssetPanel who={{ empCode: viewingCase.empCode, name: viewingCase.employee }} onToast={showToast} />
        </SidePanel>
      )}
      <Toast message={message} onClose={hideToast} />
    </div>
  );
};
