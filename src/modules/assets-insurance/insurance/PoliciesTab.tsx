import React, { useMemo, useState } from 'react';
import { AlertTriangle, BadgeCheck, CalendarClock, Download, Eye, Pencil, Plus, Power, PowerOff, RefreshCw, Settings2, ShieldCheck, Users } from 'lucide-react';
import { KpiCard } from '../../../components/page/KpiCard';
import { SectionCard } from '../../../components/page/SectionCard';
import { SelectMenu } from '../../../components/ui/SelectMenu';
import { Toast } from '../../../components/ui/Toast';
import { useToast } from '../../../hooks/useToast';
import { useRole } from '../../../context/RoleContext';
import { INSURERS, PLAN_TYPE_LABEL, type InsurancePlan, type PlanType } from '../../../data/mockInsuranceData';
import type { Candidate } from '../../../types/onboarding';
import { Chip } from '../../dashboard/command-center/shared';
import { useClientData } from '../../clients/clientStore';
import { ActionBtn, ConfirmDialog, EmptyRow, exportRowsCsv, FilterBar, KpiGrid, PagerBar, SearchBox, formatDate, usePaging } from '../../clients/ClientUi';
import { canManageInsurance } from '../access';
import { HEALTH_TONE, PLAN_TYPE_TONE, RENEWAL_TONE, ReadOnlyNote, SortTh, formatInr, useSort, ActionCell } from '../ui';
import { ESIC_WAGE_LIMIT } from '../employees';
import { EsicLimitDialog, PolicyDialog, RenewDialog } from './PolicyDialogs';
import { PolicyView } from './PolicyView';
import { insuranceService, isPlanActive, planEligibility } from './insuranceStore';
import { useInsuranceView, type PlanStats } from './insuranceView';

/** Policy register: every GPA, WC and GMC policy with validity, renewal and coverage numbers, plus expiry alerts. */
export const PoliciesTab: React.FC<{ candidates: Candidate[]; initialHealth?: string }> = ({ candidates, initialHealth = 'all' }) => {
  const { stats, alerts, enrolments, limit } = useInsuranceView(candidates);
  const { role } = useRole();
  const canManage = canManageInsurance(role);
  const { clients } = useClientData();
  const { message, showToast, hideToast } = useToast(3500);
  const [search, setSearch] = useState('');
  const [type, setType] = useState('all');
  const [client, setClient] = useState('all');
  const [insurer, setInsurer] = useState('all');
  const [health, setHealth] = useState(initialHealth);
  const [status, setStatus] = useState('all');
  const [editing, setEditing] = useState<InsurancePlan | 'new' | null>(null);
  const [viewing, setViewing] = useState<string | null>(null);
  const [renewing, setRenewing] = useState<InsurancePlan | null>(null);
  const [toggling, setToggling] = useState<InsurancePlan | null>(null);
  const [limitOpen, setLimitOpen] = useState(false);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return stats.filter(
      (s) =>
        (type === 'all' || s.plan.type === type) &&
        (client === 'all' || s.plan.client === client) &&
        (insurer === 'all' || s.plan.insurer === insurer) &&
        (health === 'all' || s.health.status === health) &&
        (status === 'all' || (status === 'active' ? isPlanActive(s.plan) : !isPlanActive(s.plan))) &&
        (!q || [s.plan.name, s.plan.policyNo, s.plan.client, s.plan.insurer].some((x) => x.toLowerCase().includes(q)))
    );
  }, [stats, search, type, client, insurer, health, status]);

  const { sort, toggle, apply } = useSort<PlanStats>(
    { key: 'expiry', dir: 'asc' },
    {
      policy: (s) => s.plan.name,
      client: (s) => s.plan.client,
      insurer: (s) => s.plan.insurer,
      amount: (s) => s.plan.sumInsured,
      expiry: (s) => s.plan.policyEnd,
      renewal: (s) => s.plan.renewal?.status ?? '',
      coverage: (s) => s.coveragePct,
      status: (s) => s.health.status,
    }
  );
  const rows = apply(filtered);
  const { page, setPage, totalPages, pageItems } = usePaging(rows, `${search}|${type}|${client}|${insurer}|${health}|${status}|${sort.key}|${sort.dir}`);

  const activePolicies = stats.filter((s) => s.health.status === 'Active' || s.health.status === 'Expiring soon');
  const insured = stats.filter((s) => isPlanActive(s.plan)).reduce((n, s) => n + s.enrolled, 0);
  const gap = stats.filter((s) => isPlanActive(s.plan) && s.health.status !== 'Expired').reduce((n, s) => n + s.notEnrolled.length, 0);
  const viewingStats = stats.find((s) => s.plan.id === viewing);

  return (
    <div className="space-y-4">
      {!canManage && <ReadOnlyNote />}
      <KpiGrid>
        <KpiCard label="Active policies" value={String(activePolicies.length)} detail={`${stats.length} policies on record`} icon={ShieldCheck} tone="info" />
        <KpiCard label="Expiring or expired" value={String(alerts.length)} detail={alerts.length ? 'Renewal needed' : 'All current'} icon={CalendarClock} tone={alerts.length ? 'warn' : 'good'} />
        <KpiCard label="Insured employees" value={String(insured)} detail="Enrolments across active policies" icon={Users} tone="good" />
        <KpiCard label="Eligible, not enrolled" value={String(gap)} detail={gap ? 'Coverage gap to close' : 'Everyone eligible is enrolled'} icon={AlertTriangle} tone={gap ? 'warn' : 'good'} />
      </KpiGrid>

      {alerts.length > 0 && (
        <section className="cc-card p-3.5 sm:p-4 space-y-2" aria-label="Renewal alerts">
          <h3 className="cc-title text-sm font-bold flex items-center gap-2">
            <CalendarClock className="w-4 h-4 text-amber-500" /> Renewal alerts ({alerts.length})
          </h3>
          <ul className="cc-divide">
            {alerts.map((s) => (
              <li key={s.plan.id} className="py-2 flex flex-wrap items-center justify-between gap-2 text-xs">
                <span className="min-w-0 cc-text">
                  <strong className="cc-title">{s.plan.name}</strong> · {s.plan.client}
                  <span className="cc-muted block text-[11px]">
                    {s.plan.type} · {s.health.status === 'Expired' ? `expired ${Math.abs(s.health.daysLeft)} days ago` : `expires in ${s.health.daysLeft} days`} ({formatDate(s.plan.policyEnd)}) · renewal {(s.plan.renewal?.status ?? 'Not started').toLowerCase()}
                  </span>
                </span>
                <span className="flex items-center gap-1.5">
                  <Chip tone={HEALTH_TONE[s.health.status]}>{s.health.status}</Chip>
                  {canManage && (
                    <button type="button" className="cc-btn cc-btn-primary !h-8" onClick={() => setRenewing(s.plan)}>
                      <RefreshCw className="w-3.5 h-3.5" /> Renew
                    </button>
                  )}
                </span>
              </li>
            ))}
          </ul>
        </section>
      )}

      <SectionCard
        title="Insurance policies"
        subtitle="GPA, Workmen's Compensation and Group Medical cover"
        action={
          <div className="flex flex-wrap gap-2 justify-end">
            <button type="button" className="cc-btn cc-btn-secondary" onClick={() => setLimitOpen(true)} disabled={role !== 'admin'} title={role === 'admin' ? 'Change the ESIC wage limit' : 'Only an Admin can change the ESIC wage limit'}>
              <Settings2 className="w-3.5 h-3.5" /> ESIC limit {formatInr(limit)}
              {limit !== ESIC_WAGE_LIMIT && <BadgeCheck className="w-3 h-3" />}
            </button>
            <button
              type="button"
              className="cc-btn cc-btn-secondary"
              onClick={() =>
                exportRowsCsv(
                  'insurance-policies.csv',
                  ['Policy', 'Type', 'Client', 'Insurer', 'Policy Number', 'Coverage Amount', 'Annual Premium', 'Employer Share %', 'Start', 'End', 'Days Left', 'Health', 'Renewal Status', 'Categories', 'ESIC Rule', 'Risk Category', 'Eligible', 'Enrolled', 'Pending', 'Opted Out', 'Not Enrolled', 'Coverage %', 'Active'],
                  rows.map((s) => [
                    s.plan.name,
                    s.plan.type,
                    s.plan.client,
                    s.plan.insurer,
                    s.plan.policyNo,
                    s.plan.sumInsured,
                    s.plan.premium,
                    s.plan.employerSharePct,
                    s.plan.policyStart,
                    s.plan.policyEnd,
                    s.health.daysLeft,
                    s.health.status,
                    s.plan.renewal?.status ?? '',
                    planEligibility(s.plan).categories.join(' / '),
                    planEligibility(s.plan).esicRule,
                    s.plan.riskCategory ?? '',
                    s.eligible.length,
                    s.enrolled,
                    s.pending,
                    s.optedOut,
                    s.notEnrolled.length,
                    s.coveragePct,
                    isPlanActive(s.plan) ? 'Yes' : 'No',
                  ])
                )
              }
            >
              <Download className="w-3.5 h-3.5" /> Export
            </button>
            {canManage && (
              <button type="button" className="cc-btn cc-btn-primary" onClick={() => setEditing('new')}>
                <Plus className="w-3.5 h-3.5" /> Add Policy
              </button>
            )}
          </div>
        }
      >
        <FilterBar className="lg:grid-cols-3 xl:grid-cols-6">
          <SearchBox value={search} onChange={setSearch} placeholder="Search policy, number or client" />
          <SelectMenu aria-label="Filter by policy type" className="cc-input" value={type} onChange={(e) => setType(e.target.value)}>
            <option value="all">All types</option>
            {(Object.keys(PLAN_TYPE_LABEL) as PlanType[]).map((t) => (
              <option key={t} value={t}>
                {t} · {PLAN_TYPE_LABEL[t].replace(/ \(.*\)/, '')}
              </option>
            ))}
          </SelectMenu>
          <SelectMenu aria-label="Filter by client" className="cc-input" value={client} onChange={(e) => setClient(e.target.value)}>
            <option value="all">All clients</option>
            {clients.map((c) => (
              <option key={c.id} value={c.name}>
                {c.name}
              </option>
            ))}
          </SelectMenu>
          <SelectMenu aria-label="Filter by insurer" className="cc-input" value={insurer} onChange={(e) => setInsurer(e.target.value)}>
            <option value="all">All insurers</option>
            {INSURERS.map((i) => (
              <option key={i}>{i}</option>
            ))}
          </SelectMenu>
          <SelectMenu aria-label="Filter by policy health" className="cc-input" value={health} onChange={(e) => setHealth(e.target.value)}>
            <option value="all">All validity</option>
            <option>Active</option>
            <option>Expiring soon</option>
            <option>Expired</option>
            <option>Inactive</option>
          </SelectMenu>
          <SelectMenu aria-label="Filter by status" className="cc-input" value={status} onChange={(e) => setStatus(e.target.value)}>
            <option value="all">Active and deactivated</option>
            <option value="active">Active only</option>
            <option value="inactive">Deactivated only</option>
          </SelectMenu>
        </FilterBar>

        <div className="cc-table-wrap">
          <table className="cc-table min-w-[1040px]">
            <thead>
              <tr>
                <SortTh label="Policy" k="policy" sort={sort} onSort={toggle} />
                <SortTh label="Insurer / No." k="insurer" sort={sort} onSort={toggle} />
                <SortTh label="Coverage" k="amount" sort={sort} onSort={toggle} />
                <SortTh label="Validity" k="expiry" sort={sort} onSort={toggle} />
                <SortTh label="Renewal" k="renewal" sort={sort} onSort={toggle} />
                <SortTh label="Insured" k="coverage" sort={sort} onSort={toggle} />
                <SortTh label="Status" k="status" sort={sort} onSort={toggle} />
                <th>Action</th>
              </tr>
            </thead>
            <tbody>
              {pageItems.length === 0 && <EmptyRow cols={8}>No policies match these filters.</EmptyRow>}
              {pageItems.map((s) => (
                <tr key={s.plan.id} className={isPlanActive(s.plan) ? '' : 'opacity-60'}>
                  <td>
                    <p className="cc-title font-semibold flex items-center gap-1.5">
                      <Chip tone={PLAN_TYPE_TONE[s.plan.type]}>{s.plan.type}</Chip> {s.plan.name}
                    </p>
                    <p className="cc-muted text-[11px]">{s.plan.client}</p>
                  </td>
                  <td>
                    <p>{s.plan.insurer}</p>
                    <p className="cc-muted text-[11px] whitespace-nowrap">{s.plan.policyNo}</p>
                  </td>
                  <td className="whitespace-nowrap">{formatInr(s.plan.sumInsured)}</td>
                  <td className="whitespace-nowrap">
                    <p>
                      {formatDate(s.plan.policyStart)} to {formatDate(s.plan.policyEnd)}
                    </p>
                    <p className={`text-[11px] font-semibold ${s.health.status === 'Expired' ? 'text-rose-500' : s.health.status === 'Expiring soon' ? 'text-amber-500' : 'cc-muted'}`}>
                      {s.health.daysLeft >= 0 ? `${s.health.daysLeft} days left` : `Expired ${Math.abs(s.health.daysLeft)} days ago`}
                    </p>
                  </td>
                  <td>{s.plan.renewal ? <Chip tone={RENEWAL_TONE[s.plan.renewal.status]}>{s.plan.renewal.status}</Chip> : <span className="cc-muted">—</span>}</td>
                  <td className="whitespace-nowrap tabular-nums">
                    {s.enrolled}/{s.eligible.length}
                    <span className="cc-muted text-[11px]"> · {s.coveragePct}%</span>
                  </td>
                  <td>
                    <Chip tone={HEALTH_TONE[s.health.status]}>{s.health.status}</Chip>
                  </td>
                  <td>
                    <ActionCell>
                      <ActionBtn icon={<Eye className="w-3.5 h-3.5" />} label="View" onClick={() => setViewing(s.plan.id)} />
                      {canManage && <ActionBtn icon={<Pencil className="w-3.5 h-3.5" />} label="Edit" onClick={() => setEditing(s.plan)} />}
                      {canManage && isPlanActive(s.plan) && <ActionBtn icon={<RefreshCw className="w-3.5 h-3.5" />} label="Renew" tone="info" onClick={() => setRenewing(s.plan)} />}
                      {canManage &&
                        (isPlanActive(s.plan) ? (
                          <ActionBtn icon={<PowerOff className="w-3.5 h-3.5" />} label="Deactivate" tone="bad" onClick={() => setToggling(s.plan)} />
                        ) : (
                          <ActionBtn icon={<Power className="w-3.5 h-3.5" />} label="Activate" tone="good" onClick={() => setToggling(s.plan)} />
                        ))}
                    </ActionCell>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <PagerBar page={page} totalPages={totalPages} total={rows.length} label="policies" onPage={setPage} />
        <p className="cc-muted text-[11px]">
          “Insured” counts enrolled employees against those eligible under the policy's category and ESIC rules. {enrolments.length} enrolment records in total, shared with Compliance → Insurance.
        </p>
      </SectionCard>

      {viewingStats && (
        <PolicyView stats={viewingStats} canManage={canManage} onClose={() => setViewing(null)} onEdit={setEditing} onRenew={setRenewing} onToggle={setToggling} onToast={showToast} />
      )}
      {editing && <PolicyDialog plan={editing === 'new' ? null : editing} presetClient={client !== 'all' ? client : undefined} onClose={() => setEditing(null)} onSaved={showToast} />}
      {renewing && <RenewDialog plan={renewing} onClose={() => setRenewing(null)} onSaved={showToast} />}
      {limitOpen && <EsicLimitDialog onClose={() => setLimitOpen(false)} onSaved={showToast} />}
      {toggling && (
        <ConfirmDialog
          title={isPlanActive(toggling) ? 'Deactivate policy?' : 'Activate policy?'}
          danger={isPlanActive(toggling)}
          confirmLabel={isPlanActive(toggling) ? 'Deactivate' : 'Activate'}
          message={
            isPlanActive(toggling) ? (
              <>
                <strong>{toggling.name}</strong> will be closed to new enrolments and dropped from active counts. Existing enrolments and documents are kept.
              </>
            ) : (
              <>
                <strong>{toggling.name}</strong> will be open for enrolment again.
              </>
            )
          }
          onConfirm={() => {
            const res = insuranceService.setPlanActive(toggling.id, !isPlanActive(toggling), role);
            showToast(res.ok ? `${toggling.name} ${isPlanActive(toggling) ? 'deactivated' : 'activated'}.` : res.error);
          }}
          onClose={() => setToggling(null)}
        />
      )}
      <Toast message={message} onClose={hideToast} />
    </div>
  );
};
