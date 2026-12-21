import React, { useState } from 'react';
import { AlertTriangle, Landmark, Layers, Receipt, Repeat } from 'lucide-react';
import { PageHeader } from '../../components/page/PageHeader';
import { PageBody } from '../../components/page/PageBody';
import { KpiCard } from '../../components/page/KpiCard';
import { CategoryTabs } from '../../components/page/CategoryTabs';
import { Toast } from '../../components/ui/Toast';
import { useToast } from '../../hooks/useToast';
import { AccessSection, useVisibleTabs } from '../../access/sectionAccess';
import { useRole } from '../../context/RoleContext';
import { todayIso } from '../../utils/today';
import { KpiGrid } from '../clients/ClientUi';
import { creditHealth, fmtInrShort, ruleState } from './billingLogic';
import { useBilling } from './billingStore';
import { PassThroughTab, RateSlabsTab } from './RateCardTabs';
import { CreditTab, GroupingTab } from './CreditInvoiceTabs';

type TabId = 'slabs' | 'pass' | 'credit' | 'grouping';

const TABS: { value: TabId; label: string }[] = [
  { value: 'slabs', label: 'Rate Slabs' },
  { value: 'pass', label: 'Wage & Increment Pass-through' },
  { value: 'credit', label: 'Credit & PO Caps' },
  { value: 'grouping', label: 'Invoice Grouping' },
];

/** Rate Cards, Credit & Invoices: rate slabs, wage and increment pass-through, credit and PO terms, invoice grouping. */
export const RateCardsPage: React.FC = () => {
  const { slabs, passThrough, credit, grouping } = useBilling();
  const { role } = useRole();
  const canManage = role !== 'hrbp';
  const { message, showToast, hideToast } = useToast(4000);
  const [selectedTab, setTab] = useState<TabId>('slabs');
  const visibleTabs = useVisibleTabs('contracts', TABS);
  // A tab hidden for this role falls back to the first visible one.
  const tab: TabId | undefined = visibleTabs.some((t) => t.value === selectedTab) ? selectedTab : visibleTabs[0]?.value;

  const today = todayIso();
  const liveSlabs = slabs.filter((s) => ruleState(s, today) === 'Active').length;
  const livePass = passThrough.filter((p) => p.status === 'Active').length;
  const activeCredit = credit.filter((c) => c.status === 'Active');
  const exposure = activeCredit.reduce((n, c) => n + c.creditUsed, 0);
  const limit = activeCredit.reduce((n, c) => n + c.creditLimit, 0);
  const atRisk = credit.filter((c) => ['Near limit', 'Over limit'].includes(creditHealth(c))).length;
  const over = credit.filter((c) => creditHealth(c) === 'Over limit').length;

  const props = { canManage, showToast };

  return (
    <div className="flex-1 flex flex-col">
      <PageHeader icon={Receipt} title="Contracts & Billing" subtitle="Rate Cards, Credit & Invoices: rate slabs, pass-through rules, credit terms and invoice grouping" />
      <PageBody>
        <AccessSection view="contracts" id="rates-kpis">
        <KpiGrid>
          <KpiCard label="Live rate slabs" value={String(liveSlabs)} detail={`${new Set(slabs.map((s) => s.clientId)).size} clients with rate cards`} icon={Layers} tone="info" />
          <KpiCard label="Pass-through rules" value={String(livePass)} detail={`${passThrough.length - livePass} inactive`} icon={Repeat} tone="violet" />
          <KpiCard label="Credit exposure" value={fmtInrShort(exposure)} detail={`of ${fmtInrShort(limit)} total limit`} icon={Landmark} tone="teal" />
          <KpiCard label="Credit at risk" value={String(atRisk)} detail={`${over} over limit · ${grouping.length} clients with invoice grouping`} icon={AlertTriangle} tone={over > 0 ? 'bad' : atRisk > 0 ? 'warn' : 'good'} onClick={() => setTab('credit')} />
        </KpiGrid>
        </AccessSection>

        {tab && <CategoryTabs value={tab} onChange={(v) => setTab(v as TabId)} selectBelow="md" tabs={visibleTabs} />}

        {tab === 'slabs' && <RateSlabsTab {...props} />}
        {tab === 'pass' && <PassThroughTab {...props} />}
        {tab === 'credit' && <CreditTab {...props} />}
        {tab === 'grouping' && <GroupingTab {...props} />}
      </PageBody>
      <Toast message={message} onClose={hideToast} />
    </div>
  );
};
