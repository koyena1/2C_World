import React from 'react';
import {
  AlertTriangle,
  CalendarClock,
  FileClock,
  ShieldAlert,
  UserCheck,
  UserPlus,
  type LucideIcon,
} from 'lucide-react';
import { AnimatedValue } from '../../../components/page/AnimatedValue';
import { TrendBadge } from '../../../components/page/TrendBadge';
import { KpiDetailPanel } from '../../../components/page/KpiDetailPanel';
import { useKpiDetail } from '../../../hooks/useKpiDetail';
import type { Candidate } from '../../../types/onboarding';
import { buildOverviewDetail, type OverviewTileId } from './overviewDetails';
import type { TrendInput } from '../../../utils/trends';
import { type CommandCenterKpis, type PendingActionMetric } from '../dashboard.metrics';
import type { OpsScope } from './HrOpsExtras';

interface OperationalOverviewProps {
  kpis: CommandCenterKpis;
  trends: { total?: TrendInput; joined?: TrendInput; kycVerified?: TrendInput; pendingOffers?: TrendInput; blockers?: TrendInput; upcoming?: TrendInput };
  role: string;
  onNavigate: (view: string) => void;
  /** Open items across every Action Required row (kept for callers; not shown as a tile). */
  pendingActions: { total: number; categories: number };
  /** Candidates for the selected dashboard period, the rows behind the candidate tiles. */
  candidates: Candidate[];
  /** Everyone as of the period's last day (for "upcoming joining", which looks ahead of the period). */
  allCandidates: Candidate[];
  /** Range the HR-operations figures are counted over. */
  opsScope: OpsScope;
  /** Last day of the selected period. */
  refDate: string;
  /** Every Action Required row (used by detail tables). */
  actions: PendingActionMetric[];
  /** Filters / buttons shown on the right of the Overview heading, just above the cards. */
  headerActions?: React.ReactNode;
}

const share = (part: number, whole: number) => (whole > 0 ? `${Math.round((part / whole) * 100)}%` : '0%');

interface Stat {
  id: OverviewTileId;
  label: string;
  value: number;
  detail: string;
  icon: LucideIcon;
  tone: 'good' | 'warn' | 'bad' | 'info' | 'violet' | 'teal';
  /** Page the full list lives on; offered as "Open page" inside the detail table. */
  view?: string;
  trend?: TrendInput;
}

/** Dashboard Overview: six headline onboarding figures in a single row of white cards. */
export const OperationalOverview: React.FC<OperationalOverviewProps> = ({ trends, onNavigate, candidates, allCandidates, opsScope, refDate, actions, headerActions }) => {
  const { activeId, toggle, close } = useKpiDetail<OverviewTileId>();
  // Dummy display figures (double-digit) for the Overview cards.
  const stats: Stat[] = [
    { id: 'total', label: 'New Candidates', value: 48, detail: 'Across 12 clients', icon: UserPlus, tone: 'info', view: 'directory', trend: trends.total },
    { id: 'joined', label: 'Joined', value: 32, detail: '67% of all candidates', icon: UserCheck, tone: 'good', view: 'directory', trend: trends.joined },
    { id: 'upcoming', label: 'Upcoming Joining', value: 15, detail: '3 joining today', icon: CalendarClock, tone: 'warn', view: 'directory', trend: trends.upcoming },
    { id: 'blockers', label: 'Operational Blockers', value: 11, detail: 'Of 16 candidates still in onboarding', icon: AlertTriangle, tone: 'bad', view: 'directory', trend: trends.blockers },
    { id: 'pending-offers', label: 'Pending Offers', value: 19, detail: '7 not issued · 9 unsigned · 3 draft', icon: FileClock, tone: 'teal', view: 'offer-letters', trend: trends.pendingOffers },
    { id: 'kyc-pending', label: 'KYC Pending', value: 23, detail: '48% of all candidates', icon: ShieldAlert, tone: 'violet', view: 'kyc' },
  ];
  const active = stats.find((s) => s.id === activeId);
  const detail = active
    ? {
        ...buildOverviewDetail(active.id, { candidates, allCandidates, scope: opsScope, refDate, actions }),
        action: active.view ? (
          <button type="button" onClick={() => onNavigate(active.view as string)} className="cc-btn cc-btn-secondary !h-8 !px-2.5">
            Open page
          </button>
        ) : undefined,
      }
    : null;

  return (
    <section className="flex flex-col min-w-0">
      <header className="mb-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
        <h2 className="cc-title text-lg font-bold tracking-tight">Overview</h2>
        {headerActions && <div className="flex items-center gap-2 flex-wrap">{headerActions}</div>}
      </header>

      <ul className="grid grid-cols-2 sm:grid-cols-3 xl:grid-cols-6 gap-2.5 sm:gap-3">
        {stats.map((s) => (
          <li key={s.id} className="min-w-0">
            <button
              type="button"
              onClick={() => toggle(s.id)}
              aria-pressed={activeId === s.id}
              className={`tone-${s.tone} ops-tile cursor-pointer w-full h-full min-h-[7.5rem] text-left rounded-2xl border border-[color:var(--cc-card-border)] bg-white dark:bg-slate-900 shadow-sm p-3.5 sm:p-4 flex flex-col gap-1.5 ${activeId === s.id ? 'cc-card-selected' : ''}`}
            >
              <span className="flex items-start justify-between gap-2">
                <span className="cc-muted text-[13px] font-semibold leading-snug">{s.label}</span>
                <span className="tone-chip w-9 h-9 rounded-lg flex items-center justify-center shrink-0">
                  <s.icon className="w-5 h-5" aria-hidden />
                </span>
              </span>
              <span className="cc-title text-3xl font-bold tabular-nums leading-none mt-1"><AnimatedValue value={s.value} /></span>
              <span className="cc-muted text-xs leading-snug">{s.detail}</span>
              {s.trend && <TrendBadge {...s.trend} />}
            </button>
          </li>
        ))}
      </ul>

      {detail && (
        <KpiDetailPanel
          className="mt-3 sm:mt-4 border-[color:var(--ops-card-border)]"
          detail={detail}
          onClose={close}
        />
      )}
    </section>
  );
};
