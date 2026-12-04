import React, { useMemo, useState } from 'react';
import { BadgeCheck, Download, Pencil, UserMinus, UserPlus, Users } from 'lucide-react';
import { KpiCard } from '../../../components/page/KpiCard';
import { SectionCard } from '../../../components/page/SectionCard';
import { SelectMenu } from '../../../components/ui/SelectMenu';
import { Toast } from '../../../components/ui/Toast';
import { useToast } from '../../../hooks/useToast';
import { useRole } from '../../../context/RoleContext';
import type { Candidate } from '../../../types/onboarding';
import type { EnrolStatus, Enrolment, InsurancePlan } from '../../../data/mockInsuranceData';
import { Chip } from '../../dashboard/command-center/shared';
import { EnrolDialog } from '../../compliance/insurance/EnrolDialog';
import { useClientData } from '../../clients/clientStore';
import { ActionBtn, EmptyRow, exportRowsCsv, FilterBar, KpiGrid, PagerBar, SearchBox, formatDate, usePaging } from '../../clients/ClientUi';
import { canManageInsurance } from '../access';
import type { Employee } from '../employees';
import { ENROL_TONE, HEALTH_TONE, PLAN_TYPE_TONE, ReadOnlyNote, SortTh, useSort, ActionCell } from '../ui';
import { ineligibleReasons, insuranceService, isPlanActive, planDisplayHealth } from './insuranceStore';
import { useInsuranceView } from './insuranceView';

interface Row {
  key: string;
  emp: Employee;
  plan: InsurancePlan;
  enrolment?: Enrolment;
  status: EnrolStatus | 'Not enrolled';
  reasons: string[];
  health: ReturnType<typeof planDisplayHealth>;
}

/** Employees with their cover: enrolled, pending, opted out, or eligible but not enrolled. Enrolment is checked against eligibility. */
export const InsuredTab: React.FC<{ candidates: Candidate[] }> = ({ candidates }) => {
  const { plans, enrolments, employees, limit } = useInsuranceView(candidates);
  const { role } = useRole();
  const canManage = canManageInsurance(role);
  const { clients } = useClientData();
  const { message, showToast, hideToast } = useToast(3500);
  const [search, setSearch] = useState('');
  const [client, setClient] = useState('all');
  const [type, setType] = useState('all');
  const [status, setStatus] = useState('all');
  const [elig, setElig] = useState('all');
  const [health, setHealth] = useState('all');
  const [dialog, setDialog] = useState<{ row: Row } | null>(null);

  const all: Row[] = useMemo(() => {
    const byCand = new Map(employees.filter((e) => e.candidateId).map((e) => [e.candidateId!, e]));
    const out: Row[] = [];
    plans.forEach((plan) => {
      const health = planDisplayHealth(plan);
      // Existing enrolment records (joined employees only).
      enrolments
        .filter((x) => x.planId === plan.id)
        .forEach((x) => {
          const emp = byCand.get(x.candidateId);
          if (emp) out.push({ key: x.id, emp, plan, enrolment: x, status: x.status, reasons: ineligibleReasons(plan, emp), health });
        });
      // Eligible employees with no enrolment yet (only for plans open to enrolment).
      if (isPlanActive(plan) && health.status !== 'Expired') {
        employees
          .filter((e) => e.candidateId && ineligibleReasons(plan, e).length === 0 && !enrolments.some((x) => x.planId === plan.id && x.candidateId === e.candidateId))
          .forEach((emp) => out.push({ key: `new-${plan.id}-${emp.candidateId}`, emp, plan, status: 'Not enrolled', reasons: [], health }));
      }
    });
    return out;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [plans, enrolments, employees, limit]);

  const filtered = all.filter((r) => {
    const q = search.trim().toLowerCase();
    return (
      (client === 'all' || r.emp.clientName === client) &&
      (type === 'all' || r.plan.type === type) &&
      (status === 'all' || r.status === status) &&
      (elig === 'all' || (elig === 'eligible' ? r.reasons.length === 0 : r.reasons.length > 0)) &&
      (health === 'all' || r.health.status === health) &&
      (!q || [r.emp.name, r.emp.empCode, r.plan.name, r.plan.policyNo].some((x) => x.toLowerCase().includes(q)))
    );
  });

  const { sort, toggle, apply } = useSort<Row>(
    { key: 'employee', dir: 'asc' },
    { employee: (r) => r.emp.name, client: (r) => r.emp.clientName, plan: (r) => r.plan.name, category: (r) => r.emp.category, status: (r) => r.status, health: (r) => r.health.daysLeft, deps: (r) => r.enrolment?.dependants.length ?? 0 }
  );
  const rows = apply(filtered);
  const { page, setPage, totalPages, pageItems } = usePaging(rows, `${search}|${client}|${type}|${status}|${elig}|${health}|${sort.key}|${sort.dir}`);

  const n = (s: Row['status']) => all.filter((r) => r.status === s && r.reasons.length === 0).length;
  const ineligibleEnrolled = all.filter((r) => r.enrolment && r.reasons.length > 0 && r.status !== 'Opted-out').length;

  const save = (data: { candidateId: string; planId: string; status: EnrolStatus; dependants: Enrolment['dependants']; optOutReason?: string }) => {
    if (!dialog) return;
    const res = insuranceService.saveEnrolment(data, dialog.row.emp, role, dialog.row.enrolment?.id);
    if (!res.ok) return showToast(res.error);
    showToast(`${dialog.row.emp.name}: ${data.status} in ${dialog.row.plan.name}.`);
    setDialog(null);
  };

  return (
    <div className="space-y-4">
      {!canManage && <ReadOnlyNote />}
      <KpiGrid>
        <KpiCard label="Enrolled" value={String(n('Enrolled'))} detail="Eligible and covered" icon={BadgeCheck} tone="good" />
        <KpiCard label="Pending" value={String(n('Pending'))} detail="Enrolment in progress" icon={Users} tone="warn" />
        <KpiCard label="Not enrolled" value={String(n('Not enrolled'))} detail="Eligible, no enrolment yet" icon={UserPlus} tone={n('Not enrolled') ? 'bad' : 'good'} />
        <KpiCard label="Eligibility conflicts" value={String(ineligibleEnrolled)} detail="Enrolled but no longer eligible" icon={UserMinus} tone={ineligibleEnrolled ? 'warn' : 'good'} />
      </KpiGrid>

      <SectionCard
        title="Insured employees"
        subtitle="Joined employees against each policy, with eligibility and coverage status"
        action={
          <button
            type="button"
            className="cc-btn cc-btn-secondary"
            onClick={() =>
              exportRowsCsv(
                'insured-employees.csv',
                ['Employee', 'Employee ID', 'Client', 'Category', 'Gross (INR/month)', 'Policy', 'Type', 'Policy Number', 'Coverage Status', 'Eligible', 'Not Eligible Because', 'Dependants', 'Enrolled On', 'Policy Validity', 'Days Left'],
                rows.map((r) => [r.emp.name, r.emp.empCode, r.emp.clientName, r.emp.category, r.emp.grossMonthly, r.plan.name, r.plan.type, r.plan.policyNo, r.status, r.reasons.length ? 'No' : 'Yes', r.reasons.join('; '), r.enrolment?.dependants.length ?? 0, r.enrolment?.enrolledOn ?? '', r.health.status, r.health.daysLeft])
              )
            }
          >
            <Download className="w-3.5 h-3.5" /> Export
          </button>
        }
      >
        <FilterBar className="lg:grid-cols-3 xl:grid-cols-6">
          <SearchBox value={search} onChange={setSearch} placeholder="Search employee, ID or policy" />
          <SelectMenu aria-label="Filter by client" className="cc-input" value={client} onChange={(e) => setClient(e.target.value)}>
            <option value="all">All clients</option>
            {clients.map((c) => (
              <option key={c.id} value={c.name}>
                {c.name}
              </option>
            ))}
          </SelectMenu>
          <SelectMenu aria-label="Filter by policy type" className="cc-input" value={type} onChange={(e) => setType(e.target.value)}>
            <option value="all">All policy types</option>
            <option>GMC</option>
            <option>GPA</option>
            <option>WC</option>
          </SelectMenu>
          <SelectMenu aria-label="Filter by coverage status" className="cc-input" value={status} onChange={(e) => setStatus(e.target.value)}>
            <option value="all">All coverage statuses</option>
            <option>Enrolled</option>
            <option>Pending</option>
            <option>Opted-out</option>
            <option>Not enrolled</option>
          </SelectMenu>
          <SelectMenu aria-label="Filter by eligibility" className="cc-input" value={elig} onChange={(e) => setElig(e.target.value)}>
            <option value="all">Eligible and not eligible</option>
            <option value="eligible">Eligible only</option>
            <option value="ineligible">Not eligible only</option>
          </SelectMenu>
          <SelectMenu aria-label="Filter by policy validity" className="cc-input" value={health} onChange={(e) => setHealth(e.target.value)}>
            <option value="all">All policy validity</option>
            <option>Active</option>
            <option>Expiring soon</option>
            <option>Expired</option>
            <option>Inactive</option>
          </SelectMenu>
        </FilterBar>

        <div className="cc-table-wrap">
          <table className="cc-table min-w-[1040px]">
            <thead>
              <tr>
                <SortTh label="Employee" k="employee" sort={sort} onSort={toggle} />
                <SortTh label="Client" k="client" sort={sort} onSort={toggle} />
                <SortTh label="Policy" k="plan" sort={sort} onSort={toggle} />
                <SortTh label="Category" k="category" sort={sort} onSort={toggle} />
                <SortTh label="Coverage" k="status" sort={sort} onSort={toggle} />
                <SortTh label="Dependants" k="deps" sort={sort} onSort={toggle} />
                <SortTh label="Policy validity" k="health" sort={sort} onSort={toggle} />
                {canManage && <th>Action</th>}
              </tr>
            </thead>
            <tbody>
              {pageItems.length === 0 && <EmptyRow cols={canManage ? 8 : 7}>No employees match these filters.</EmptyRow>}
              {pageItems.map((r) => (
                <tr key={r.key}>
                  <td>
                    <p className="cc-title font-semibold whitespace-nowrap">{r.emp.name}</p>
                    <p className="cc-muted text-[11px]">{r.emp.empCode}</p>
                  </td>
                  <td>{r.emp.clientName}</td>
                  <td>
                    <p className="flex items-center gap-1.5">
                      <Chip tone={PLAN_TYPE_TONE[r.plan.type]}>{r.plan.type}</Chip> {r.plan.name}
                    </p>
                    <p className="cc-muted text-[11px]">{r.plan.policyNo}</p>
                  </td>
                  <td>
                    <p>{r.emp.category}</p>
                    {r.reasons.length > 0 ? <p className="text-[11px] text-rose-500 max-w-[220px]">Not eligible: {r.reasons[0]}</p> : <p className="cc-muted text-[11px]">Eligible</p>}
                  </td>
                  <td>
                    <Chip tone={ENROL_TONE[r.status]}>{r.status}</Chip>
                    {r.enrolment?.enrolledOn && <p className="cc-muted text-[11px]">{formatDate(r.enrolment.enrolledOn)}</p>}
                  </td>
                  <td className="tabular-nums">{r.enrolment?.dependants.length ?? 0}</td>
                  <td>
                    <Chip tone={HEALTH_TONE[r.health.status]}>{r.health.status}</Chip>
                    <p className="cc-muted text-[11px]">{r.health.daysLeft >= 0 ? `${r.health.daysLeft} days left` : `ended ${Math.abs(r.health.daysLeft)} days ago`}</p>
                  </td>
                  {canManage && (
                    <td>
                      <ActionCell>
                        {r.enrolment ? (
                          <ActionBtn icon={<Pencil className="w-3.5 h-3.5" />} label="Edit" onClick={() => setDialog({ row: r })} />
                        ) : (
                          <ActionBtn icon={<UserPlus className="w-3.5 h-3.5" />} label="Enrol" tone="good" onClick={() => setDialog({ row: r })} />
                        )}
                      </ActionCell>
                    </td>
                  )}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <PagerBar page={page} totalPages={totalPages} total={rows.length} label="records" onPage={setPage} />
      </SectionCard>

      {dialog && (
        <EnrolDialog
          clientCandidates={candidates.filter((c) => c.id === dialog.row.emp.candidateId)}
          plans={[dialog.row.plan]}
          enrolments={enrolments}
          editing={dialog.row.enrolment ?? null}
          onClose={() => setDialog(null)}
          onSave={save}
        />
      )}
      <Toast message={message} onClose={hideToast} />
    </div>
  );
};
