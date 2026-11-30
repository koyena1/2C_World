import React from 'react';
import type { LucideIcon } from 'lucide-react';
import { cn } from '../../utils/cn';
import { AnimatedValue } from './AnimatedValue';
import { TrendBadge } from './TrendBadge';
import type { TrendInput } from '../../utils/trends';

export type KpiTone = 'good' | 'warn' | 'bad' | 'info' | 'violet' | 'teal' | 'muted';

interface KpiCardProps {
  label: string;
  value: React.ReactNode;
  detail?: string;
  /** Period-over-period change. Omit for metrics with no history; hidden automatically when there is no baseline. */
  trend?: TrendInput;
  icon: LucideIcon;
  tone: KpiTone;
  /** Makes the card a button (pointer cursor + light-blue hover). Pair with KpiDetailPanel to show its records. */
  onClick?: () => void;
  /** This card's detail table is open: keeps the selected highlight. */
  active?: boolean;
  className?: string;
}

/** Dashboard-style KPI tile: label + tinted icon, large value, small detail line. */
export const KpiCard: React.FC<KpiCardProps> = ({ label, value, detail, trend, icon: Icon, tone, onClick, active, className }) => {
  const content = (
    <>
      <div className="flex items-center justify-between gap-2">
        <span className="cc-muted text-[11px] sm:text-xs font-semibold leading-tight">{label}</span>
        <span className="tone-chip w-7 h-7 sm:w-8 sm:h-8 rounded-lg flex items-center justify-center shrink-0">
          <Icon className="w-4 h-4" />
        </span>
      </div>
      <div>
        <div className="cc-title text-2xl sm:text-3xl font-bold tracking-tight leading-none tabular-nums"><AnimatedValue value={value} /></div>
        {detail && <p className="cc-muted text-[10px] sm:text-[11px] mt-1 sm:mt-2 leading-snug line-clamp-2 sm:line-clamp-none">{detail}</p>}
        {trend && <TrendBadge {...trend} className={detail ? 'mt-1' : 'mt-1 sm:mt-2'} />}
      </div>
    </>
  );
  const base = cn('cc-card cc-card-hover text-left p-3 sm:p-4 flex flex-col gap-2 sm:gap-3 min-w-0', `tone-${tone}`, className);

  return onClick ? (
    <button type="button" onClick={onClick} aria-pressed={active} className={cn(base, 'cc-card-link cursor-pointer', active && 'cc-card-selected')}>
      {content}
    </button>
  ) : (
    <div className={base}>{content}</div>
  );
};
