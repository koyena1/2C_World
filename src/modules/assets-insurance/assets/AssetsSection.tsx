import React, { useState } from 'react';
import { CategoryTabs } from '../../../components/page/CategoryTabs';
import type { Candidate } from '../../../types/onboarding';
import { AssetMasterTab } from './AssetMasterTab';
import { AssignmentsTab } from './AssignmentsTab';
import { ExitReturnsTab } from './ExitReturnsTab';
import { HistoryTab } from './HistoryTab';

export type AssetsSub = 'master' | 'assignments' | 'exit' | 'history';
const TABS: { value: AssetsSub; label: string }[] = [
  { value: 'master', label: 'Asset Master' },
  { value: 'assignments', label: 'Assignments' },
  { value: 'exit', label: 'Exit & Returns' },
  { value: 'history', label: 'History' },
];

/** Assets & Exit Return (UI-13): master, assignment, exit-return tracking and history. */
export const AssetsSection: React.FC<{ candidates: Candidate[]; initialSub?: string }> = ({ candidates, initialSub }) => {
  const [sub, setSub] = useState<AssetsSub>(TABS.some((t) => t.value === initialSub) ? (initialSub as AssetsSub) : 'master');
  return (
    <div className="space-y-4">
      <CategoryTabs tabs={TABS} value={sub} onChange={(v) => setSub(v as AssetsSub)} />
      {sub === 'master' && <AssetMasterTab candidates={candidates} />}
      {sub === 'assignments' && <AssignmentsTab candidates={candidates} />}
      {sub === 'exit' && <ExitReturnsTab />}
      {sub === 'history' && <HistoryTab />}
    </div>
  );
};
