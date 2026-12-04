import React, { useState } from 'react';
import { CategoryTabs } from '../../../components/page/CategoryTabs';
import type { Candidate } from '../../../types/onboarding';
import { AllocationsTab } from './AllocationsTab';
import { FacilityPoliciesTab } from './FacilityPoliciesTab';

export type FacilitiesSub = 'policies' | 'allocations';
const TABS: { value: FacilitiesSub; label: string }[] = [
  { value: 'policies', label: 'Facilities' },
  { value: 'allocations', label: 'Allocations & Usage' },
];

/** Facilities & Perks (UI-15): facility rules by client and location, plus allocation, approval and usage tracking. */
export const FacilitiesSection: React.FC<{ candidates: Candidate[]; initialSub?: string; initialStatus?: string }> = ({ candidates, initialSub, initialStatus }) => {
  const [sub, setSub] = useState<FacilitiesSub>(TABS.some((t) => t.value === initialSub) ? (initialSub as FacilitiesSub) : 'policies');
  return (
    <div className="space-y-4">
      <CategoryTabs tabs={TABS} value={sub} onChange={(v) => setSub(v as FacilitiesSub)} />
      {sub === 'policies' && <FacilityPoliciesTab candidates={candidates} />}
      {sub === 'allocations' && <AllocationsTab candidates={candidates} initialStatus={initialStatus} />}
    </div>
  );
};
