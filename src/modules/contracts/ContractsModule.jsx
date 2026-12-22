import { useState } from 'react';
import { CategoryTabs } from '../../components/page/CategoryTabs';
import { useVisibleTabs } from '../../access/sectionAccess';
import { AgreementsPage } from './AgreementsPage';
import { PricingRulesPage } from './PricingRulesPage';
import { RateCardsPage } from './RateCardsPage';

const SECTIONS = [
  { value: 'agreements', label: 'Agreements & Validity' },
  { value: 'pricing', label: 'Pricing & Subsidy Rules' },
  { value: 'rates', label: 'Rate Cards, Credit & Invoices' },
];

/** Contracts & Billing: a section switcher on top, then the selected section's own page. */
export const ContractsModule = () => {
  const [selected, setSection] = useState('agreements');
  const tabs = useVisibleTabs('contracts', SECTIONS);
  // A section hidden for this role falls back to the first visible one; none visible renders no body.
  const section = (tabs.some((t) => t.value === selected) ? selected : tabs[0]?.value);
  return (
    <div className="flex-1 flex flex-col min-w-0">
      <div className="cc-topbar border-b">
        <div className="cc-container">
          <CategoryTabs tabs={tabs} value={section ?? ''} onChange={(v) => setSection(v)} selectBelow="md" />
        </div>
      </div>
      {section === 'agreements' && <AgreementsPage />}
      {section === 'pricing' && <PricingRulesPage />}
      {section === 'rates' && <RateCardsPage />}
    </div>
  );
};
