import React from 'react';
import { Building2 } from 'lucide-react';
import type { ClientMetric } from '../dashboard.metrics';
import { ProgressBar, SectionCard } from './shared';

interface ClientAnalyticsProps {
  clients: ClientMetric[];
}

const num = 'text-right tabular-nums';

/** Extra display-only sample clients, appended after the real ones so the table fills its card. */
const SAMPLE_CLIENTS: ClientMetric[] = [
  { clientId: 'sample-amazon', clientName: 'Amazon India', total: 24, joined: 15, inProgress: 7, dropped: 2, kycVerified: 18, blockers: 3 },
  { clientId: 'sample-accenture', clientName: 'Accenture Solutions', total: 19, joined: 11, inProgress: 6, dropped: 2, kycVerified: 14, blockers: 2 },
  { clientId: 'sample-capgemini', clientName: 'Capgemini India', total: 16, joined: 9, inProgress: 6, dropped: 1, kycVerified: 12, blockers: 1 },
  { clientId: 'sample-hcl', clientName: 'HCL Technologies', total: 21, joined: 13, inProgress: 5, dropped: 3, kycVerified: 15, blockers: 4 },
  { clientId: 'sample-techm', clientName: 'Tech Mahindra', total: 14, joined: 8, inProgress: 5, dropped: 1, kycVerified: 10, blockers: 2 },
  { clientId: 'sample-bajaj', clientName: 'Bajaj Finserv', total: 12, joined: 7, inProgress: 4, dropped: 1, kycVerified: 9, blockers: 1 },
  { clientId: 'sample-itc', clientName: 'ITC Limited', total: 10, joined: 6, inProgress: 3, dropped: 1, kycVerified: 8, blockers: 0 },
  { clientId: 'sample-mahindra', clientName: 'Mahindra Logistics', total: 17, joined: 10, inProgress: 5, dropped: 2, kycVerified: 12, blockers: 3 },
];

/** One row per client: volumes, blockers and how much of the client's pool has joined. */
export const ClientAnalytics: React.FC<ClientAnalyticsProps> = ({ clients }) => {
  const rows = [...clients, ...SAMPLE_CLIENTS.filter((s) => !clients.some((c) => c.clientName === s.clientName))];
  return (
  <SectionCard
    title="Client-wise Analytics"
    subtitle="Onboarding progress and issues by client"
    className="order-4 xl:order-none xl:absolute xl:inset-0"
    action={
      <span className="tone-violet tone-chip w-8 h-8 rounded-lg flex items-center justify-center shrink-0" aria-hidden>
        <Building2 className="w-4 h-4" />
      </span>
    }
  >
    <div className="cc-table-wrap max-h-[20rem] xl:max-h-none xl:flex-1 xl:min-h-0 overflow-y-auto overscroll-contain [&_thead_th]:z-[1]" tabIndex={0} aria-label="Client-wise analytics table">
      <table className="cc-table cc-table-compact">
        <thead>
          <tr>
            <th>Client</th>
            <th className={num}>Total</th>
            <th className={num}>Joined</th>
            <th className={num}>Onboarding</th>
            <th className={num}>Dropped</th>
            <th className={num}>KYC Verified</th>
            <th className={num}>Blocked</th>
            <th className="min-w-[7rem]">Joined %</th>
          </tr>
        </thead>
        <tbody>
          {rows.map((c) => {
            const joinedPct = c.total > 0 ? Math.round((c.joined / c.total) * 1000) / 10 : 0;
            return (
              <tr key={c.clientId}>
                <td className="cc-title font-semibold max-w-[9.5rem] truncate" title={c.clientName}>{c.clientName}</td>
                <td className={`${num} cc-title font-semibold`}>{c.total}</td>
                <td className={num}>{c.joined}</td>
                <td className={num}>{c.inProgress}</td>
                <td className={num}>{c.dropped}</td>
                <td className={num}>{c.kycVerified}</td>
                <td className={`${num} font-semibold ${c.blockers > 0 ? 'tone-bad tone-text' : 'cc-muted'}`}>{c.blockers}</td>
                <td>
                  <div className="flex items-center gap-2">
                    <span className="cc-muted tabular-nums text-[11px] w-10 text-right shrink-0">{joinedPct}%</span>
                    <ProgressBar value={joinedPct} tone="good" className="flex-1 min-w-[2.5rem]" label={`${c.clientName} joined`} />
                  </div>
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  </SectionCard>
  );
};
