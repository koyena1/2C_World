import React, { useMemo, useState } from 'react';
import { CalendarOff, Clock, Palmtree, UserCheck, UserX, Users } from 'lucide-react';
import { KpiCard } from '../../components/page/KpiCard';
import { SectionCard } from '../../components/page/SectionCard';
import { SelectMenu } from '../../components/ui/SelectMenu';
import { Chip } from '../dashboard/command-center/shared';
import type { Candidate } from '../../types/onboarding';
import { EmptyRow, FilterBar, KpiGrid, PagerBar, SearchBox, usePaging } from '../clients/ClientUi';
import { DASHBOARD_REFERENCE_DATE } from '../dashboard/dashboard.metrics';

type Mark = 'Present' | 'Late' | 'Absent' | 'On leave' | 'Week-off';

/** Same deterministic sample marks as the Team Attendance logs: stable per employee and date, no real punches. */
const markFor = (c: Candidate, date: string): Mark => {
  const day = new Date(`${date}T00:00:00`).getDay();
  if (day === 0) return 'Week-off';
  let h = 0;
  for (const ch of `${c.id}${date}`) h = (h * 31 + ch.charCodeAt(0)) % 1000;
  if (h % 17 === 0) return 'Absent';
  if (h % 11 === 0) return 'On leave';
  if (h % 7 === 0) return 'Late';
  return 'Present';
};

const tone = { Present: 'good', Late: 'warn', Absent: 'bad', 'On leave': 'info', 'Week-off': 'muted' } as const;

/** Daily Flash (Dev HRMS: Attendance > Daily Flash): a one-day snapshot of who is in, late, absent or on leave. */
export const DailyFlashTab: React.FC<{ people: Candidate[] }> = ({ people }) => {
  const [date, setDate] = useState(DASHBOARD_REFERENCE_DATE.slice(0, 10));
  const [client, setClient] = useState('all');
  const [search, setSearch] = useState('');
  const clients = useMemo(() => [...new Set(people.map((p) => p.clientName))].sort(), [people]);
  const scoped = people.filter((p) => client === 'all' || p.clientName === client);
  const marked = scoped.map((c) => ({ c, mark: markFor(c, date) }));
  const count = (m: Mark) => marked.filter((x) => x.mark === m).length;

  const byClient = useMemo(() => {
    const map = new Map<string, Record<Mark, number> & { total: number }>();
    marked.forEach(({ c, mark }) => {
      const row = map.get(c.clientName) ?? { Present: 0, Late: 0, Absent: 0, 'On leave': 0, 'Week-off': 0, total: 0 };
      row[mark] += 1;
      row.total += 1;
      map.set(c.clientName, row);
    });
    return [...map.entries()].sort((a, b) => a[0].localeCompare(b[0]));
  }, [marked]);

  const exceptions = marked.filter(({ c, mark }) => (mark === 'Absent' || mark === 'Late') && (!search.trim() || `${c.firstName} ${c.lastName} ${c.userId}`.toLowerCase().includes(search.trim().toLowerCase())));
  const { page, setPage, totalPages, pageItems } = usePaging(exceptions, `${date}|${client}|${search}`);
  const worked = count('Present') + count('Late');

  return (
    <div className="space-y-4">
      <KpiGrid>
        <KpiCard label="Employees" value={String(marked.length)} detail="In this view" icon={Users} tone="info" />
        <KpiCard label="Present" value={String(count('Present'))} detail={marked.length ? `${Math.round((worked / marked.length) * 100)}% worked today` : 'No employees'} icon={UserCheck} tone="good" />
        <KpiCard label="Late" value={String(count('Late'))} detail="Checked in after shift start" icon={Clock} tone="warn" />
        <KpiCard label="Absent" value={String(count('Absent'))} detail="No punch and no leave" icon={UserX} tone="bad" />
        <KpiCard label="On leave" value={String(count('On leave'))} detail="Approved leave" icon={Palmtree} tone="violet" />
        <KpiCard label="Week-off" value={String(count('Week-off'))} detail="Not a working day" icon={CalendarOff} tone="muted" />
      </KpiGrid>

      <SectionCard title="Daily flash by client" subtitle="Attendance snapshot for the selected day">
        <FilterBar className="lg:grid-cols-3">
          <input type="date" className="cc-input" aria-label="Date" value={date} onChange={(e) => e.target.value && setDate(e.target.value)} />
          <SelectMenu aria-label="Client" className="cc-input" value={client} onChange={(e) => setClient(e.target.value)}>
            <option value="all">All clients</option>
            {clients.map((c) => (
              <option key={c} value={c}>{c}</option>
            ))}
          </SelectMenu>
        </FilterBar>
        <div className="cc-table-wrap">
          <table className="cc-table min-w-[700px]">
            <thead><tr><th>Client</th><th>Total</th><th>Present</th><th>Late</th><th>Absent</th><th>On leave</th><th>Week-off</th></tr></thead>
            <tbody>
              {byClient.length === 0 && <EmptyRow cols={7}>No employees for this client.</EmptyRow>}
              {byClient.map(([name, r]) => (
                <tr key={name}>
                  <td className="cc-title font-semibold">{name}</td>
                  <td className="tabular-nums">{r.total}</td>
                  <td className="tabular-nums">{r.Present}</td>
                  <td className="tabular-nums">{r.Late}</td>
                  <td className="tabular-nums">{r.Absent}</td>
                  <td className="tabular-nums">{r['On leave']}</td>
                  <td className="tabular-nums">{r['Week-off']}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </SectionCard>

      <SectionCard title="Needs follow-up" subtitle="Employees who are absent or late on the selected day">
        <FilterBar className="lg:grid-cols-3"><SearchBox value={search} onChange={setSearch} placeholder="Search employee" /></FilterBar>
        <div className="cc-table-wrap">
          <table className="cc-table min-w-[600px]">
            <thead><tr><th>Employee</th><th>Client</th><th>Designation</th><th>Status</th></tr></thead>
            <tbody>
              {pageItems.length === 0 && <EmptyRow cols={4}>Nobody is absent or late.</EmptyRow>}
              {pageItems.map(({ c, mark }) => (
                <tr key={c.id}>
                  <td className="cc-title font-semibold">{c.firstName} {c.lastName}<span className="cc-muted block text-[11px]">{c.userId}</span></td>
                  <td>{c.clientName}</td>
                  <td>{c.designation}</td>
                  <td><Chip tone={tone[mark]}>{mark}</Chip></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <PagerBar page={page} totalPages={totalPages} total={exceptions.length} label="employees" onPage={setPage} />
      </SectionCard>
    </div>
  );
};
