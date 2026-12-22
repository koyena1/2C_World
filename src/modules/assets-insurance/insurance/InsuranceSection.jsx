import { useState } from 'react';
import { CategoryTabs } from '../../../components/page/CategoryTabs';
import { InsuredTab } from './InsuredTab';
import { PoliciesTab } from './PoliciesTab';
import { ReportsTab } from './ReportsTab';

const TABS = [
  { value: 'policies', label: 'Policies' },
  { value: 'insured', label: 'Insured Employees' },
  { value: 'reports', label: 'Coverage Reports' },
];

/** Insurance Cover (UI-14): GPA, WC and GMC policies, eligibility, insured employees, renewals and reports. */
export const InsuranceSection = ({ candidates, initialSub, initialHealth }) => {
  const [sub, setSub] = useState(TABS.some((t) => t.value === initialSub) ? (initialSub) : 'policies');
  return (
    <div className="space-y-4">
      <CategoryTabs tabs={TABS} value={sub} onChange={(v) => setSub(v)} />
      {sub === 'policies' && <PoliciesTab candidates={candidates} initialHealth={initialHealth} />}
      {sub === 'insured' && <InsuredTab candidates={candidates} />}
      {sub === 'reports' && <ReportsTab candidates={candidates} />}
    </div>
  );
};
