import React, { useState } from 'react';
import { CategoryTabs } from '../../../components/page/CategoryTabs';
import type { Candidate } from '../../../types/onboarding';
import { InsuredTab } from './InsuredTab';
import { PoliciesTab } from './PoliciesTab';
import { ReportsTab } from './ReportsTab';

export type InsuranceSub = 'policies' | 'insured' | 'reports';
const TABS: { value: InsuranceSub; label: string }[] = [
  { value: 'policies', label: 'Policies' },
  { value: 'insured', label: 'Insured Employees' },
  { value: 'reports', label: 'Coverage Reports' },
];

/** Insurance Cover (UI-14): GPA, WC and GMC policies, eligibility, insured employees, renewals and reports. */
export const InsuranceSection: React.FC<{ candidates: Candidate[]; initialSub?: string; initialHealth?: string }> = ({ candidates, initialSub, initialHealth }) => {
  const [sub, setSub] = useState<InsuranceSub>(TABS.some((t) => t.value === initialSub) ? (initialSub as InsuranceSub) : 'policies');
  return (
    <div className="space-y-4">
      <CategoryTabs tabs={TABS} value={sub} onChange={(v) => setSub(v as InsuranceSub)} />
      {sub === 'policies' && <PoliciesTab candidates={candidates} initialHealth={initialHealth} />}
      {sub === 'insured' && <InsuredTab candidates={candidates} />}
      {sub === 'reports' && <ReportsTab candidates={candidates} />}
    </div>
  );
};
