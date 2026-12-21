import React from 'react';
import { UserRound } from 'lucide-react';
import type { RecruiterMetric } from '../dashboard.metrics';
import { Avatar } from '../../../components/ui/Avatar';
import { ProgressBar, SectionCard } from './shared';

interface RecruiterPerformanceProps {
  recruiters: RecruiterMetric[];
}

const num = 'text-right tabular-nums';

/** Extra display-only sample recruiters, appended after the real ones so the table fills its card. */
const SAMPLE_RECRUITERS: RecruiterMetric[] = [
  { name: 'Priya Nandi', handled: 22, joined: 14, pending: 6, dropped: 2, joinRatePct: 64 },
  { name: 'Arnab Ghosh', handled: 18, joined: 10, pending: 6, dropped: 2, joinRatePct: 56 },
  { name: 'Ritu Agarwal', handled: 25, joined: 17, pending: 5, dropped: 3, joinRatePct: 68 },
  { name: 'Sourav Dutta', handled: 15, joined: 8, pending: 5, dropped: 2, joinRatePct: 53 },
  { name: 'Meghna Roy', handled: 20, joined: 13, pending: 6, dropped: 1, joinRatePct: 65 },
  { name: 'Farhan Ali', handled: 13, joined: 7, pending: 4, dropped: 2, joinRatePct: 54 },
  { name: 'Pallavi Sinha', handled: 17, joined: 11, pending: 5, dropped: 1, joinRatePct: 65 },
  { name: 'Tanmoy Bose', handled: 11, joined: 6, pending: 4, dropped: 1, joinRatePct: 55 },
];

/** One row per recruiter: how many candidates they handle and how many join. */
export const RecruiterPerformance: React.FC<RecruiterPerformanceProps> = ({ recruiters }) => {
  const rows = [...recruiters, ...SAMPLE_RECRUITERS.filter((s) => !recruiters.some((r) => r.name === s.name))];
  return (
  <SectionCard
    title="Recruiter Performance"
    subtitle="Key onboarding metrics by recruiter"
    className="order-5 xl:order-none xl:absolute xl:inset-0"
    action={
      <span className="tone-info tone-chip w-8 h-8 rounded-lg flex items-center justify-center shrink-0" aria-hidden>
        <UserRound className="w-4 h-4" />
      </span>
    }
  >
    <div className="cc-table-wrap max-h-[20rem] xl:max-h-none xl:flex-1 xl:min-h-0 overflow-y-auto overscroll-contain [&_thead_th]:z-[1]" tabIndex={0} aria-label="Recruiter performance table">
      <table className="cc-table cc-table-compact">
        <thead>
          <tr>
            <th>Recruiter</th>
            <th className={num}>Handled</th>
            <th className={num}>Joined</th>
            <th className={num}>Pending</th>
            <th className={num}>Dropped</th>
            <th className="min-w-[8.5rem]">Join Rate</th>
          </tr>
        </thead>
        <tbody>
          {rows.map((r) => (
            <tr key={r.name}>
              <td>
                <span className="flex items-center gap-2.5 whitespace-nowrap">
                  <Avatar initials={r.name.split(' ').map((p) => p[0]).slice(0, 2).join('').toUpperCase()} size="sm" />
                  <span className="cc-title font-semibold">{r.name}</span>
                </span>
              </td>
              <td className={`${num} cc-title font-semibold`}>{r.handled}</td>
              <td className={num}>{r.joined}</td>
              <td className={num}>{r.pending}</td>
              <td className={num}>{r.dropped}</td>
              <td>
                <div className="flex items-center gap-2">
                  <span className="cc-muted tabular-nums text-[11px] w-9 text-right shrink-0">{r.joinRatePct}%</span>
                  <ProgressBar value={r.joinRatePct} tone="good" className="flex-1 min-w-[3.5rem]" label={`${r.name} join rate`} />
                </div>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  </SectionCard>
  );
};
