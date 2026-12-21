import React, { useMemo, useState } from 'react';
import { AlertTriangle, Boxes, CalendarClock, DoorOpen, Gift, PackageCheck, ShieldCheck, UserCheck, Hourglass } from 'lucide-react';
import { PageHeader } from '../../components/page/PageHeader';
import { PageBody } from '../../components/page/PageBody';
import { CategoryTabs } from '../../components/page/CategoryTabs';
import { KpiCard } from '../../components/page/KpiCard';
import { SectionCard } from '../../components/page/SectionCard';
import type { Candidate } from '../../types/onboarding';
import { Chip } from '../dashboard/command-center/shared';
import { useExitStore } from '../contract-exit/exits/exitStore';
import { KpiGrid, formatDate } from '../clients/ClientUi';
import { AssetsSection } from './assets/AssetsSection';
import { isOverdue, takeAssetsFocus, useAssetData } from './assets/assetStore';
import { FacilitiesSection } from './facilities/FacilitiesSection';
import { useFacilityData } from './facilities/facilityStore';
import { InsuranceSection } from './insurance/InsuranceSection';
import { isPlanActive } from './insurance/insuranceStore';
import { useInsuranceView } from './insurance/insuranceView';
import { HEALTH_TONE } from './ui';
import { AccessSection, useHiddenSectionIds, useVisibleTabs } from '../../access/sectionAccess';

type Tab = 'overview' | 'assets' | 'insurance' | 'facilities';
const TABS: { value: Tab; label: string }[] = [
  { value: 'overview', label: 'Overview' },
  { value: 'assets', label: 'Assets & Exit Return' },
  { value: 'insurance', label: 'Insurance Cover' },
  { value: 'facilities', label: 'Facilities & Perks' },
];

interface Nav {
  tab: Tab;
  sub?: string;
  extra?: string;
  /** Changes whenever the screen is opened from a card, so the section remounts with its new starting filter. */
  n: number;
}

/**
 * Assets & Insurance: one module with three sections (Assets & Exit Return, Insurance Cover, Facilities & Perks)
 * and an overview of what needs attention across all of them.
 */
export const AssetsInsuranceModule: React.FC<{ candidates: Candidate[]; onNavigate?: (view: string) => void }> = ({ candidates, onNavigate }) => {
  const [nav, setNav] = useState<Nav>(() => {
    const f = takeAssetsFocus();
    return { tab: (f.tab as Tab) ?? 'overview', sub: f.section, n: 0 };
  });
  const go = (tab: Tab, sub?: string, extra?: string) => setNav((s) => ({ tab, sub, extra, n: s.n + 1 }));
  const tabs = useVisibleTabs('assets-insurance', TABS);
  // A tab hidden for the role falls back to the first visible one.
  const tab = tabs.some((t) => t.value === nav.tab) ? nav.tab : tabs[0]?.value;

  return (
    <div className="flex-1 flex flex-col">
      <PageHeader icon={Boxes} title="Assets & Insurance" subtitle="Company assets and exit returns, employee insurance cover, facilities and perks" />
      <PageBody>
        <CategoryTabs tabs={tabs} value={tab ?? ''} onChange={(v) => go(v as Tab)} />
        {tab === 'overview' && <Overview go={go} onNavigate={onNavigate} candidates={candidates} />}
        {tab === 'assets' && <AssetsSection key={nav.n} candidates={candidates} initialSub={nav.sub} />}
        {tab === 'insurance' && <InsuranceSection key={nav.n} candidates={candidates} initialSub={nav.sub} initialHealth={nav.extra} />}
        {tab === 'facilities' && <FacilitiesSection key={nav.n} candidates={candidates} initialSub={nav.sub} initialStatus={nav.extra} />}
      </PageBody>
    </div>
  );
};

const Overview: React.FC<{ go: (tab: Tab, sub?: string, extra?: string) => void; candidates: Candidate[]; onNavigate?: (view: string) => void }> = ({ go, candidates, onNavigate }) => {
  const assets = useAssetData();
  const { cases } = useExitStore();
  const ins = useInsuranceView(candidates);
  const fac = useFacilityData();

  const exitCodes = useMemo(() => new Map(cases.map((c) => [c.empCode, c])), [cases]);
  const nameCase = useMemo(() => new Map(cases.map((c) => [c.employee.trim().toLowerCase(), c])), [cases]);
  const active = assets.assignments.filter((a) => a.status === 'Active');
  const exitPending = active.filter((a) => exitCodes.has(a.empCode) || nameCase.has(a.employeeName.trim().toLowerCase()));
  const overdue = active.filter(isOverdue).length;
  const assigned = assets.assets.filter((a) => a.status === 'Assigned').length;

  const activePolicies = ins.stats.filter((s) => isPlanActive(s.plan) && s.health.status !== 'Expired').length;
  const activeFacilities = fac.policies.filter((p) => p.status === 'Active').length;
  const requests = fac.allocations.filter((a) => a.status === 'Requested');

  // Pending returns grouped by exit case, soonest last working day first.
  const byCase = useMemo(() => {
    const m = new Map<string, { c: (typeof cases)[number]; n: number }>();
    exitPending.forEach((a) => {
      const c = exitCodes.get(a.empCode) ?? nameCase.get(a.employeeName.trim().toLowerCase());
      if (c) m.set(c.id, { c, n: (m.get(c.id)?.n ?? 0) + 1 });
    });
    return [...m.values()].sort((a, b) => (a.c.lwd ?? '9999').localeCompare(b.c.lwd ?? '9999')).slice(0, 5);
  }, [exitPending, exitCodes, nameCase]);

  // The attention cards share one row: size it to the cards the role may see.
  const hiddenIds = useHiddenSectionIds('assets-insurance');
  const shownCards = ['exit-returns-pending', 'insurance-renewals', 'facility-requests'].filter((id) => !hiddenIds.has(id)).length;
  const cardCols = shownCards >= 3 ? 'xl:grid-cols-3' : shownCards === 2 ? 'xl:grid-cols-2' : '';

  return (
    <div className="space-y-4">
      <AccessSection view="assets-insurance" id="overview-kpis">
      <KpiGrid>
        <KpiCard label="Total assets" value={String(assets.assets.length)} detail={`${assets.assets.filter((a) => a.status === 'Available' && a.active).length} available to issue`} icon={Boxes} tone="info" onClick={() => go('assets', 'master')} />
        <KpiCard label="Assigned assets" value={String(assigned)} detail={`${overdue} past expected return`} icon={UserCheck} tone="violet" onClick={() => go('assets', 'assignments')} />
        <KpiCard label="Pending returns" value={String(exitPending.length)} detail={`${new Set(byCase.map((b) => b.c.id)).size ? 'Held by exiting employees' : 'No exit returns pending'}`} icon={DoorOpen} tone={exitPending.length ? 'warn' : 'good'} onClick={() => go('assets', 'exit')} />
        <KpiCard label="Active insurance policies" value={String(activePolicies)} detail={`${ins.alerts.length} need renewal attention`} icon={ShieldCheck} tone="good" onClick={() => go('insurance', 'policies')} />
        <KpiCard label="Policies expiring or expired" value={String(ins.alerts.length)} detail={ins.alerts.length ? 'Renew to keep cover' : 'All policies current'} icon={CalendarClock} tone={ins.alerts.length ? 'warn' : 'good'} onClick={() => go('insurance', 'policies', ins.alerts.some((a) => a.health.status === 'Expired') ? 'Expired' : 'Expiring soon')} />
        <KpiCard label="Active facilities" value={String(activeFacilities)} detail={`${fac.allocations.filter((a) => a.status === 'Active').length} active allocations`} icon={Gift} tone="teal" onClick={() => go('facilities', 'policies')} />
        <KpiCard label="Pending facility requests" value={String(requests.length)} detail={requests.length ? 'Waiting for approval' : 'Nothing waiting'} icon={Hourglass} tone={requests.length ? 'warn' : 'good'} onClick={() => go('facilities', 'allocations', 'Requested')} />
        <KpiCard label="Overdue returns" value={String(overdue)} detail="Past the expected return date" icon={AlertTriangle} tone={overdue ? 'bad' : 'good'} onClick={() => go('assets', 'assignments')} />
      </KpiGrid>
      </AccessSection>

      {shownCards > 0 && (
      <div className={`grid grid-cols-1 ${cardCols} gap-3 sm:gap-4`}>
        <AccessSection view="assets-insurance" id="exit-returns-pending">
        <SectionCard title="Exit returns pending" subtitle="Soonest last working day first">
          {byCase.length === 0 ? (
            <p className="cc-muted text-xs py-4 text-center">No exiting employee is holding an asset.</p>
          ) : (
            <ul className="cc-divide">
              {byCase.map(({ c, n }) => (
                <li key={c.id} className="py-2 flex items-center justify-between gap-2 text-xs">
                  <span className="min-w-0 cc-text">
                    <strong className="cc-title">{c.employee}</strong>
                    <span className="cc-muted block text-[11px]">
                      {c.client} · LWD {c.lwd ? formatDate(c.lwd) : 'not set'}
                    </span>
                  </span>
                  <Chip tone="warn">
                    {n} asset{n === 1 ? '' : 's'}
                  </Chip>
                </li>
              ))}
            </ul>
          )}
          <div className="flex flex-wrap gap-2 mt-3">
            <button type="button" className="cc-btn cc-btn-secondary" onClick={() => go('assets', 'exit')}>
              <PackageCheck className="w-3.5 h-3.5" /> Open exit returns
            </button>
            {onNavigate && (
              <button type="button" className="cc-btn cc-btn-secondary" onClick={() => onNavigate('contract-exit')}>
                Contract & Exit
              </button>
            )}
          </div>
        </SectionCard>
        </AccessSection>

        <AccessSection view="assets-insurance" id="insurance-renewals">
        <SectionCard title="Insurance renewals" subtitle="Policies expiring in 45 days or already expired">
          {ins.alerts.length === 0 ? (
            <p className="cc-muted text-xs py-4 text-center">Every active policy is current.</p>
          ) : (
            <ul className="cc-divide">
              {ins.alerts.slice(0, 5).map((s) => (
                <li key={s.plan.id} className="py-2 flex items-center justify-between gap-2 text-xs">
                  <span className="min-w-0 cc-text">
                    <strong className="cc-title">{s.plan.name}</strong>
                    <span className="cc-muted block text-[11px]">
                      {s.plan.type} · {s.plan.client} · {s.health.daysLeft >= 0 ? `${s.health.daysLeft} days left` : `expired ${Math.abs(s.health.daysLeft)} days ago`}
                    </span>
                  </span>
                  <Chip tone={HEALTH_TONE[s.health.status]}>{s.health.status}</Chip>
                </li>
              ))}
            </ul>
          )}
          <button type="button" className="cc-btn cc-btn-secondary mt-3" onClick={() => go('insurance', 'policies')}>
            <ShieldCheck className="w-3.5 h-3.5" /> Open policies
          </button>
        </SectionCard>
        </AccessSection>

        <AccessSection view="assets-insurance" id="facility-requests">
        <SectionCard title="Facility requests" subtitle="Waiting for approval">
          {requests.length === 0 ? (
            <p className="cc-muted text-xs py-4 text-center">No pending requests.</p>
          ) : (
            <ul className="cc-divide">
              {requests.slice(0, 5).map((a) => (
                <li key={a.id} className="py-2 flex items-center justify-between gap-2 text-xs">
                  <span className="min-w-0 cc-text">
                    <strong className="cc-title">{a.employeeName}</strong>
                    <span className="cc-muted block text-[11px]">{fac.policies.find((p) => p.id === a.policyId)?.name}</span>
                  </span>
                  <Chip tone="warn">{fac.policies.find((p) => p.id === a.policyId)?.approver} approves</Chip>
                </li>
              ))}
            </ul>
          )}
          <button type="button" className="cc-btn cc-btn-secondary mt-3" onClick={() => go('facilities', 'allocations', 'Requested')}>
            <Gift className="w-3.5 h-3.5" /> Open allocations
          </button>
        </SectionCard>
        </AccessSection>
      </div>
      )}
    </div>
  );
};
