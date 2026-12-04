import React, { useMemo, useState } from 'react';
import { Download, History } from 'lucide-react';
import { SectionCard } from '../../../components/page/SectionCard';
import { SelectMenu } from '../../../components/ui/SelectMenu';
import { Chip } from '../../dashboard/command-center/shared';
import { EmptyRow, exportRowsCsv, FilterBar, PagerBar, SearchBox, usePaging } from '../../clients/ClientUi';
import { SortTh, useSort } from '../ui';
import type { AssetEvent } from './assetData';
import { useAssetData } from './assetStore';

const verbOf = (action: string) => action.split(/[ (:]/)[0];
const TONE: Record<string, 'good' | 'info' | 'warn' | 'bad' | 'muted' | 'teal' | 'violet'> = {
  Added: 'muted',
  Assigned: 'info',
  Acknowledgement: 'violet',
  Returned: 'teal',
  Status: 'warn',
  Recovery: 'warn',
  Details: 'muted',
  Deactivated: 'bad',
  Reactivated: 'good',
};

/** Complete activity log of every asset: additions, assignments, acknowledgements, returns, status and recovery changes. */
export const HistoryTab: React.FC = () => {
  const data = useAssetData();
  const [search, setSearch] = useState('');
  const [verb, setVerb] = useState('all');
  const assetOf = (id: string) => data.assets.find((a) => a.id === id);

  const verbs = useMemo(() => [...new Set(data.events.map((e) => verbOf(e.action)))].sort(), [data.events]);
  const filtered = data.events.filter((e) => {
    const a = assetOf(e.assetId);
    const q = search.trim().toLowerCase();
    return (verb === 'all' || verbOf(e.action) === verb) && (!q || [a?.assetTag ?? '', a?.name ?? '', e.action, e.details, e.by].some((x) => x.toLowerCase().includes(q)));
  });
  const { sort, toggle, apply } = useSort<AssetEvent>(
    { key: 'at', dir: 'desc' },
    { at: (e) => e.at, asset: (e) => assetOf(e.assetId)?.assetTag ?? '', action: (e) => e.action, by: (e) => e.by }
  );
  const rows = apply(filtered);
  const { page, setPage, totalPages, pageItems } = usePaging(rows, `${search}|${verb}|${sort.key}|${sort.dir}`, 12);

  return (
    <SectionCard
      title="Assignment and return history"
      subtitle="Every change to every asset, newest first"
      action={
        <button
          type="button"
          className="cc-btn cc-btn-secondary"
          onClick={() => exportRowsCsv('asset-history.csv', ['When', 'Asset Tag', 'Asset', 'Action', 'Details', 'By'], rows.map((e) => [e.at, assetOf(e.assetId)?.assetTag, assetOf(e.assetId)?.name, e.action, e.details, e.by]))}
        >
          <Download className="w-3.5 h-3.5" /> Export
        </button>
      }
    >
      <FilterBar className="lg:grid-cols-2">
        <SearchBox value={search} onChange={setSearch} placeholder="Search asset, employee, action or user" />
        <SelectMenu aria-label="Filter by action" className="cc-input" value={verb} onChange={(e) => setVerb(e.target.value)}>
          <option value="all">All actions</option>
          {verbs.map((v) => (
            <option key={v}>{v}</option>
          ))}
        </SelectMenu>
      </FilterBar>
      <div className="cc-table-wrap">
        <table className="cc-table min-w-[820px]">
          <thead>
            <tr>
              <SortTh label="When" k="at" sort={sort} onSort={toggle} />
              <SortTh label="Asset" k="asset" sort={sort} onSort={toggle} />
              <SortTh label="Action" k="action" sort={sort} onSort={toggle} />
              <th>Details</th>
              <SortTh label="By" k="by" sort={sort} onSort={toggle} />
            </tr>
          </thead>
          <tbody>
            {pageItems.length === 0 && <EmptyRow cols={5}>No history matches these filters.</EmptyRow>}
            {pageItems.map((e) => {
              const a = assetOf(e.assetId);
              return (
                <tr key={e.id}>
                  <td className="whitespace-nowrap text-[11px]">{new Date(e.at).toLocaleString('en-GB', { day: '2-digit', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' })}</td>
                  <td>
                    <p className="cc-title font-semibold whitespace-nowrap">{a?.assetTag}</p>
                    <p className="cc-muted text-[11px]">{a?.name}</p>
                  </td>
                  <td>
                    <Chip tone={TONE[verbOf(e.action)] ?? 'muted'}>
                      <History className="w-3 h-3 inline mr-1" />
                      {e.action}
                    </Chip>
                  </td>
                  <td className="max-w-[320px]">{e.details}</td>
                  <td className="whitespace-nowrap">{e.by}</td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
      <PagerBar page={page} totalPages={totalPages} total={rows.length} pageSize={12} label="events" onPage={setPage} />
    </SectionCard>
  );
};
