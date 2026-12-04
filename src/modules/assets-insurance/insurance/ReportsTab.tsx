import React, { useMemo } from 'react';
import { Download } from 'lucide-react';
import { SectionCard } from '../../../components/page/SectionCard';
import type { Candidate } from '../../../types/onboarding';
import type { PlanType } from '../../../data/mockInsuranceData';
import { Chip } from '../../dashboard/command-center/shared';
import { EmptyRow, exportRowsCsv, formatDate } from '../../clients/ClientUi';
import { HEALTH_TONE, RENEWAL_TONE, formatInr } from '../ui';
import { isPlanActive } from './insuranceStore';
import { useInsuranceView } from './insuranceView';

const TYPES: PlanType[] = ['GMC', 'GPA', 'WC'];

const Pct: React.FC<{ enrolled: number; eligible: number }> = ({ enrolled, eligible }) =>
  eligible === 0 ? (
    <span className="cc-muted">—</span>
  ) : (
    <span className="tabular-nums">
      {enrolled}/{eligible} <span className={enrolled === eligible ? 'text-emerald-500' : 'text-amber-500'}>({Math.round((enrolled / eligible) * 100)}%)</span>
    </span>
  );

/** Coverage and renewal reports, both exportable. */
export const ReportsTab: React.FC<{ candidates: Candidate[] }> = ({ candidates }) => {
  const { stats } = useInsuranceView(candidates);
  const live = stats.filter((s) => isPlanActive(s.plan));

  const byClient = useMemo(() => {
    const clients = [...new Set(live.map((s) => s.plan.client))].sort();
    return clients.map((client) => {
      const mine = live.filter((s) => s.plan.client === client);
      const cell = (t: PlanType) => {
        const p = mine.filter((s) => s.plan.type === t);
        return { policies: p.length, eligible: p.reduce((n, s) => n + s.eligible.length, 0), enrolled: p.reduce((n, s) => n + s.enrolled, 0) };
      };
      return {
        client,
        cells: Object.fromEntries(TYPES.map((t) => [t, cell(t)])) as Record<PlanType, ReturnType<typeof cell>>,
        gap: mine.reduce((n, s) => n + s.notEnrolled.length, 0),
        cost: mine.reduce((n, s) => n + s.employerCost, 0),
      };
    });
  }, [live]);

  const register = [...live].sort((a, b) => a.health.daysLeft - b.health.daysLeft);

  return (
    <div className="space-y-4">
      <SectionCard
        title="Coverage report"
        subtitle="Enrolled against eligible employees, by client and policy type"
        action={
          <button
            type="button"
            className="cc-btn cc-btn-secondary"
            onClick={() =>
              exportRowsCsv(
                'insurance-coverage-report.csv',
                ['Client', ...TYPES.flatMap((t) => [`${t} Policies`, `${t} Eligible`, `${t} Enrolled`]), 'Eligible Not Enrolled', 'Employer Cost (INR/year)'],
                byClient.map((r) => [r.client, ...TYPES.flatMap((t) => [r.cells[t].policies, r.cells[t].eligible, r.cells[t].enrolled]), r.gap, r.cost])
              )
            }
          >
            <Download className="w-3.5 h-3.5" /> Export
          </button>
        }
      >
        <div className="cc-table-wrap">
          <table className="cc-table min-w-[760px]">
            <thead>
              <tr>
                <th>Client</th>
                {TYPES.map((t) => (
                  <th key={t}>{t} (enrolled / eligible)</th>
                ))}
                <th>Not enrolled</th>
                <th>Employer cost / year</th>
              </tr>
            </thead>
            <tbody>
              {byClient.length === 0 && <EmptyRow cols={6}>No active policies.</EmptyRow>}
              {byClient.map((r) => (
                <tr key={r.client}>
                  <td className="cc-title font-semibold">{r.client}</td>
                  {TYPES.map((t) => (
                    <td key={t}>{r.cells[t].policies === 0 ? <span className="cc-muted text-[11px]">No policy</span> : <Pct enrolled={r.cells[t].enrolled} eligible={r.cells[t].eligible} />}</td>
                  ))}
                  <td className={`tabular-nums ${r.gap ? 'text-amber-500 font-semibold' : ''}`}>{r.gap}</td>
                  <td className="whitespace-nowrap">{formatInr(r.cost)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </SectionCard>

      <SectionCard
        title="Expiry and renewal register"
        subtitle="Active policies, soonest expiry first"
        action={
          <button
            type="button"
            className="cc-btn cc-btn-secondary"
            onClick={() =>
              exportRowsCsv(
                'insurance-renewal-register.csv',
                ['Policy', 'Type', 'Client', 'Insurer', 'Policy Number', 'Start', 'End', 'Days Left', 'Validity', 'Renewal Status', 'Renewal Notes'],
                register.map((s) => [s.plan.name, s.plan.type, s.plan.client, s.plan.insurer, s.plan.policyNo, s.plan.policyStart, s.plan.policyEnd, s.health.daysLeft, s.health.status, s.plan.renewal?.status ?? '', s.plan.renewal?.notes ?? ''])
              )
            }
          >
            <Download className="w-3.5 h-3.5" /> Export
          </button>
        }
      >
        <div className="cc-table-wrap">
          <table className="cc-table min-w-[820px]">
            <thead>
              <tr>
                <th>Policy</th>
                <th>Insurer</th>
                <th>Ends</th>
                <th>Days left</th>
                <th>Validity</th>
                <th>Renewal</th>
              </tr>
            </thead>
            <tbody>
              {register.length === 0 && <EmptyRow cols={6}>No active policies.</EmptyRow>}
              {register.map((s) => (
                <tr key={s.plan.id}>
                  <td>
                    <p className="cc-title font-semibold">
                      {s.plan.type} · {s.plan.name}
                    </p>
                    <p className="cc-muted text-[11px]">{s.plan.client}</p>
                  </td>
                  <td>
                    <p>{s.plan.insurer}</p>
                    <p className="cc-muted text-[11px]">{s.plan.policyNo}</p>
                  </td>
                  <td className="whitespace-nowrap">{formatDate(s.plan.policyEnd)}</td>
                  <td className="tabular-nums">{s.health.daysLeft}</td>
                  <td>
                    <Chip tone={HEALTH_TONE[s.health.status]}>{s.health.status}</Chip>
                  </td>
                  <td>
                    {s.plan.renewal ? <Chip tone={RENEWAL_TONE[s.plan.renewal.status]}>{s.plan.renewal.status}</Chip> : <span className="cc-muted">—</span>}
                    {s.plan.renewal?.notes && <p className="cc-muted text-[11px] max-w-[260px]">{s.plan.renewal.notes}</p>}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </SectionCard>
    </div>
  );
};
