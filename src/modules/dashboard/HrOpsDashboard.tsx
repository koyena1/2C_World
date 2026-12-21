import React, { useMemo, useState } from 'react';
import { LayoutDashboard, PlusCircle } from 'lucide-react';
import type { Candidate } from '../../types/onboarding';
import {
  computeClientMetrics,
  computeKpis,
  computePendingActions,
  computePipeline,
  computeRecruiterMetrics,
  computeStatusMix,
} from './dashboard.metrics';
import { PageHeader } from '../../components/page/PageHeader';
import { useSectionVisible } from '../../access/sectionAccess';
import { SelectMenu } from '../../components/ui/SelectMenu';
import { atRangeEnd, cohortForRange, computeRangeKpis, rangeKpiTrends } from '../../utils/candidateTrends';
import { formatShort } from './dateRange';
import { useDashboardDate } from './DashboardDateContext';
import { CandidatePipeline } from './command-center/CandidatePipeline';
import { ClientAnalytics } from './command-center/ClientAnalytics';
import { JoiningOverview } from './command-center/JoiningOverview';
import { hrOpsActions, type OpsScope } from './command-center/HrOpsExtras';
import { OfferLetterStatus } from './command-center/OfferLetterStatus';
import { OperationalOverview } from './command-center/OperationalOverview';
import { PendingActions } from './command-center/PendingActions';
import { RecruiterPerformance } from './command-center/RecruiterPerformance';

interface HrOpsDashboardProps {
  /** Live candidate list: every figure on this page is derived from it. */
  candidates: Candidate[];
  onNavigate: (view: string) => void;
  onOpenInviteModal?: () => void;
  onOpenCandidateProfile?: (candidateId: string) => void;
  /** Active role: decides which module shortcuts are shown. */
  role: string;
}

/**
 * HR Operations Command Center.
 * Thin composition layer: metrics come from dashboard.metrics.ts, each section is its
 * own component in ./command-center, colours come from styles/design-system.css.
 *
 * Reading order = daily priority: KPIs -> what needs action + who joins next -> funnel and
 * client health -> recruiters. The Client / Recruiter filters simply
 * narrow the candidate list that every figure is computed from.
 */
export const HrOpsDashboard: React.FC<HrOpsDashboardProps> = ({
  candidates: allCandidates,
  onNavigate,
  onOpenInviteModal,
  onOpenCandidateProfile,
  role,
}) => {
  const [clientFilter, setClientFilter] = useState<string>('');
  const [recruiterFilter, setRecruiterFilter] = useState<string>('');
  const [sourceScope, setSourceScope] = useState<'all' | 'internal' | 'external'>('all');

  const clientOptions = useMemo(() => [...new Set(allCandidates.map((c) => c.clientName))].sort(), [allCandidates]);
  const recruiterOptions = useMemo(() => [...new Set(allCandidates.map((c) => c.recruiterName))].sort(), [allCandidates]);

  const candidates = useMemo(
    () =>
      allCandidates.filter(
        (c) =>
          (!clientFilter || c.clientName === clientFilter) &&
          (!recruiterFilter || c.recruiterName === recruiterFilter) &&
          (sourceScope === 'all' || (sourceScope === 'internal') === (c.source === 'Internal Referral'))
      ),
    [allCandidates, clientFilter, recruiterFilter, sourceScope]
  );

  // The one date filter for the whole dashboard (set from the header picker). Defaults to today.
  const { range } = useDashboardDate();
  // Everything below is derived from the period: the candidates who registered or were due to join inside the range
  // (status as of its last day), plus open HR-operations items dated inside it.
  const scoped = useMemo(() => cohortForRange(candidates, range), [candidates, range]);
  const asOfEnd = useMemo(() => atRangeEnd(candidates, range.to), [candidates, range.to]);
  const kpis = useMemo(() => computeRangeKpis(candidates, range), [candidates, range]);
  const opsScope = useMemo<OpsScope>(() => ({ from: range.from, to: range.to, candidateIds: new Set(scoped.map((c) => c.id)) }), [range, scoped]);
  const overviewTrends = useMemo(() => rangeKpiTrends(candidates, range), [candidates, range]);
  const pipeline = useMemo(() => computePipeline(scoped), [scoped]);
  const statusMix = useMemo(() => computeStatusMix(scoped), [scoped]);
  const pendingActions = useMemo(() => [...computePendingActions(scoped, range.to, asOfEnd), ...hrOpsActions(role, opsScope)], [scoped, asOfEnd, range.to, role, opsScope]);
  const clients = useMemo(() => computeClientMetrics(scoped), [scoped]);
  const recruiters = useMemo(() => computeRecruiterMetrics(scoped), [scoped]);

  // Section access (User Settings > Menu): hidden sections are not rendered. When one card of a paired row is
  // hidden, the row's grid shrinks to the remaining card's span so it fills the full width.
  const showOverview = useSectionVisible('dashboard', 'overview');
  const showActions = useSectionVisible('dashboard', 'action-required');
  const showJoinings = useSectionVisible('dashboard', 'upcoming-joinings');
  const showPipeline = useSectionVisible('dashboard', 'candidate-pipeline');
  const showClients = useSectionVisible('dashboard', 'client-analytics');
  const showOffers = useSectionVisible('dashboard', 'offer-letter-status');
  const showRecruiters = useSectionVisible('dashboard', 'recruiter-performance');
  const rowCols = (left: boolean, right: boolean) => (left && right ? 'xl:grid-cols-12' : left ? 'xl:grid-cols-4' : 'xl:grid-cols-8');
  // A table card is pinned (xl:absolute) to its partner's height; alone, its wrapper gets a fixed height instead.
  const tableWrap = (partner: boolean) => (partner ? '' : ' xl:h-[30rem]');

  return (
    <div className="ops-dashboard flex-1 flex flex-col">
      <PageHeader
        icon={LayoutDashboard}
        title="HR Operations Command Center"
        subtitle={`Monitor onboarding, resolve issues and ensure joining readiness · ${range.from === range.to ? `as of ${formatShort(range.to)}` : `${formatShort(range.from)} – ${formatShort(range.to)}`}`}
        actions={
          <div
            role="tablist"
            aria-label="Candidate source scope"
            className="inline-flex items-center p-0.5 rounded-lg border bg-slate-100/90 border-slate-200 dark:bg-slate-800/80 dark:border-slate-700"
          >
            {(
              [
                { id: 'all', label: 'All' },
                { id: 'internal', label: 'Internal' },
                { id: 'external', label: 'External' },
              ] as const
            ).map((tab) => {
              const selected = sourceScope === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  role="tab"
                  aria-selected={selected}
                  onClick={() => setSourceScope(tab.id)}
                  className={`px-3.5 py-1.5 text-xs rounded-md transition-all cursor-pointer ${
                    selected
                      ? 'bg-white text-slate-900 font-semibold shadow-2xs dark:bg-slate-900 dark:text-white'
                      : 'text-slate-600 hover:text-slate-900 font-medium dark:text-slate-300 dark:hover:text-white'
                  }`}
                >
                  {tab.label}
                </button>
              );
            })}
          </div>
        }
      />

      <div className="cc-container cc-stack py-5">
        {/* 1. Overview: the three primary KPIs first, then the operational figures */}
        {showOverview && (
        <OperationalOverview
          kpis={kpis}
          candidates={scoped}
          allCandidates={asOfEnd}
          opsScope={opsScope}
          refDate={range.to}
          actions={pendingActions}
          trends={overviewTrends}
          role={role}
          pendingActions={{ total: pendingActions.reduce((n, a) => n + a.count, 0), categories: pendingActions.filter((a) => a.count > 0).length }}
          onNavigate={onNavigate}
          headerActions={
            <>
            <div className="min-w-[9.5rem] flex-1 sm:flex-none">
              <SelectMenu id="dash-client" aria-label="Client Account" value={clientFilter} onChange={(e) => setClientFilter(e.target.value)} className="cc-input">
                <option value="">All Clients</option>
                {clientOptions.map((c) => (
                  <option key={c} value={c}>{c}</option>
                ))}
              </SelectMenu>
            </div>
            <div className="min-w-[9.5rem] flex-1 sm:flex-none">
              <SelectMenu id="dash-recruiter" aria-label="Recruiter" value={recruiterFilter} onChange={(e) => setRecruiterFilter(e.target.value)} className="cc-input">
                <option value="">All Recruiters</option>
                {recruiterOptions.map((r) => (
                  <option key={r} value={r}>{r}</option>
                ))}
              </SelectMenu>
            </div>
            {onOpenInviteModal && (
              <button
                type="button"
                onClick={onOpenInviteModal}
                className="cc-btn cc-btn-primary w-full sm:w-auto sm:self-end"
                title="Send digital onboarding invitation link to new joiner"
              >
                <PlusCircle className="w-3.5 h-3.5" />
                Invite Candidate
              </button>
            )}
          </>
          }
        />
        )}

        {/* 2. Action Required + Upcoming Joinings share one row from xl up and stretch to the same height
            (both lists scroll inside their card). */}
        {(showActions || showJoinings) && (
        <div className={`cc-grid grid-cols-1 ${rowCols(showActions, showJoinings)} items-stretch`}>
          {showActions && <PendingActions actions={pendingActions} onNavigate={onNavigate} />}
          {showJoinings && (
          <JoiningOverview
            candidates={candidates}
            onOpenCandidate={(id) => (onOpenCandidateProfile ? onOpenCandidateProfile(id) : onNavigate('directory'))}
          />
          )}
        </div>
        )}

        {/* 3. Candidate Pipeline + Client-wise Analytics, then Offer Letter Status + Recruiter Performance:
            each pair shares a row from xl up at the left card's height (the tables scroll inside). */}
        {(showPipeline || showClients) && (
        <div className={`cc-grid grid-cols-1 ${rowCols(showPipeline, showClients)} items-stretch`}>
          {showPipeline && <CandidatePipeline stages={pipeline} statusMix={statusMix} total={kpis.total} />}
          {/* the table card is pinned to this cell on xl, so its rows never make the row taller than the pipeline */}
          {showClients && (
          <div className={`relative min-w-0 order-4 xl:order-none xl:col-span-8${tableWrap(showPipeline)}`}>
            <ClientAnalytics clients={clients} />
          </div>
          )}
        </div>
        )}
        {(showOffers || showRecruiters) && (
        <div className={`cc-grid grid-cols-1 ${rowCols(showOffers, showRecruiters)} items-stretch`}>
          {showOffers && <OfferLetterStatus className="order-4 xl:order-none xl:col-span-4" />}
          {showRecruiters && (
          <div className={`relative min-w-0 order-5 xl:order-none xl:col-span-8${tableWrap(showOffers)}`}>
            <RecruiterPerformance recruiters={recruiters} />
          </div>
          )}
        </div>
        )}
      </div>
    </div>
  );
};
