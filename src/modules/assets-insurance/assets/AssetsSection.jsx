import { useState } from 'react';
import { CategoryTabs } from '../../../components/page/CategoryTabs';
import { AssetMasterTab } from './AssetMasterTab';
import { AssignmentsTab } from './AssignmentsTab';
import { ExitReturnsTab } from './ExitReturnsTab';
import { HistoryTab } from './HistoryTab';

const TABS = [
  { value: 'master', label: 'Asset Master' },
  { value: 'assignments', label: 'Assignments' },
  { value: 'exit', label: 'Exit & Returns' },
  { value: 'history', label: 'History' },
];

/** Assets & Exit Return (UI-13): master, assignment, exit-return tracking and history. */
export const AssetsSection = ({ candidates, initialSub }) => {
  const [sub, setSub] = useState(TABS.some((t) => t.value === initialSub) ? (initialSub) : 'master');
  return (
    <div className="space-y-4">
      <CategoryTabs tabs={TABS} value={sub} onChange={(v) => setSub(v)} />
      {sub === 'master' && <AssetMasterTab candidates={candidates} />}
      {sub === 'assignments' && <AssignmentsTab candidates={candidates} />}
      {sub === 'exit' && <ExitReturnsTab />}
      {sub === 'history' && <HistoryTab />}
    </div>
  );
};
