import { useState } from 'react';
import { CategoryTabs } from '../../../components/page/CategoryTabs';
import { AllocationsTab } from './AllocationsTab';
import { FacilityPoliciesTab } from './FacilityPoliciesTab';

const TABS = [
  { value: 'policies', label: 'Facilities' },
  { value: 'allocations', label: 'Allocations & Usage' },
];

/** Facilities & Perks (UI-15): facility rules by client and location, plus allocation, approval and usage tracking. */
export const FacilitiesSection = ({ candidates, initialSub, initialStatus }) => {
  const [sub, setSub] = useState(TABS.some((t) => t.value === initialSub) ? (initialSub) : 'policies');
  return (
    <div className="space-y-4">
      <CategoryTabs tabs={TABS} value={sub} onChange={(v) => setSub(v)} />
      {sub === 'policies' && <FacilityPoliciesTab candidates={candidates} />}
      {sub === 'allocations' && <AllocationsTab candidates={candidates} initialStatus={initialStatus} />}
    </div>
  );
};
