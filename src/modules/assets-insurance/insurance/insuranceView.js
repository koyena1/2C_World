import { useMemo } from 'react';
import { premiumSplit } from '../../../data/mockInsuranceData';
import { useEmployees } from '../employees';
import { esicLimitOf, ineligibleReasons, isPlanActive, planDisplayHealth, useInsuranceData } from './insuranceStore';

export const buildPlanStats = (plans, enrolments, employees) =>
  plans.map((plan) => {
    const eligible = employees.filter((e) => !!e.candidateId && ineligibleReasons(plan, e).length === 0);
    const enrol = (s) => eligible.filter((e) => enrolments.some((x) => x.planId === plan.id && x.candidateId === e.candidateId && x.status === s)).length;
    const enrolled = enrol('Enrolled');
    const notEnrolled = eligible.filter((e) => !enrolments.some((x) => x.planId === plan.id && x.candidateId === e.candidateId));
    return {
      plan,
      eligible,
      enrolled,
      pending: enrol('Pending'),
      optedOut: enrol('Opted-out'),
      notEnrolled,
      coveragePct: eligible.length ? Math.round((enrolled / eligible.length) * 100) : 0,
      employerCost: enrolled * premiumSplit(plan).employer,
      health: planDisplayHealth(plan),
    };
  });

/** Plans, enrolments and per-plan coverage numbers for the Insurance Cover screens. */
export const useInsuranceView = (candidates) => {
  const data = useInsuranceData();
  const employees = useEmployees(candidates);
  const limit = esicLimitOf(data);
  // `limit` is a dependency: stats must be recomputed when the ESIC wage limit changes.
  const stats = useMemo(() => buildPlanStats(data.plans, data.enrolments, employees), [data.plans, data.enrolments, employees, limit]); // eslint-disable-line react-hooks/exhaustive-deps
  const alerts = stats.filter((s) => isPlanActive(s.plan) && (s.health.status === 'Expiring soon' || s.health.status === 'Expired')).sort((a, b) => a.health.daysLeft - b.health.daysLeft);
  return { ...data, employees, stats, alerts, limit };
};
