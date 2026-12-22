import { MOCK_CONTRACTS, daysLeft, effectiveEndDate, isClosed } from '../../../data/mockContractData';
import { INITIAL_ESIC_BATCH, validateEsicBatch } from '../../../data/mockEsicData';
import { EXIT_CASES, buildSeedExitDocs, pendingDocIds } from '../../../data/mockExitData';
import { INITIAL_REGULARIZATION_REQUESTS } from '../../../data/mockRegularizationData';
import { MOCK_UAN_ESIC_RECORDS } from '../../../data/mockUanData';
import { addDaysIso } from '../../../utils/today';
import { accessFor } from '../../hr-ops/hrOps.config';
import { DASHBOARD_REFERENCE_DATE } from '../dashboard.metrics';

const asOf = (scope) => scope?.to ?? DASHBOARD_REFERENCE_DATE;
/** First day counted; without a scope only items falling due from today on. */
const startOf = (scope) => scope?.from ?? DASHBOARD_REFERENCE_DATE;

export const opsExpiringContracts = (scope) => {
  const ref = asOf(scope);
  const from = startOf(scope);
  return MOCK_CONTRACTS.filter((c) => {
    const end = effectiveEndDate(c);
    return c.startDate <= ref && !isClosed(c) && end >= from && daysLeft(c, ref) <= 35;
  });
};

/** Contracts inside the 30-day client-intimation window with no intimation sent by that day. */
export const opsIntimationsDue = (scope) => {
  const ref = asOf(scope);
  const from = startOf(scope);
  return MOCK_CONTRACTS.filter((c) => {
    const sentBy = c.intimationSentAt ? c.intimationSentAt.slice(0, 10) <= ref : false;
    return c.startDate <= ref && !isClosed(c) && effectiveEndDate(c) >= from && daysLeft(c, ref) <= 30 && !sentBy;
  });
};

export const opsPendingRegularizations = (scope) => {
  const ref = asOf(scope);
  return INITIAL_REGULARIZATION_REQUESTS.filter((r) => r.status === 'Pending' && r.date >= (scope?.from ?? '') && r.date <= ref);
};

export const opsPendingUan = (scope) =>
  MOCK_UAN_ESIC_RECORDS.filter((r) => r.uanStatus === 'Pending' && (!scope || scope.candidateIds.has(r.candidateId)));

export const opsEsicDuplicates = (scope) => {
  const ref = asOf(scope);
  const results = validateEsicBatch(INITIAL_ESIC_BATCH);
  return INITIAL_ESIC_BATCH.flatMap((row) => {
    const uploadedOn = addDaysIso(DASHBOARD_REFERENCE_DATE, -(row.uploadedDaysAgo ?? 0));
    const r = results[row.id];
    return r?.kind === 'duplicate' && uploadedOn >= (scope?.from ?? '') && uploadedOn <= ref ? [{ row, message: r.message }] : [];
  });
};

export const opsExitDocCases = (scope) => {
  const ref = asOf(scope);
  const docs = buildSeedExitDocs();
  return EXIT_CASES.flatMap((ec) => {
    const missing = pendingDocIds(ec.exitType, docs[ec.id]);
    return ec.noticeDate >= (scope?.from ?? '') && ec.noticeDate <= ref && missing.length > 0 ? [{ exit: ec, missing }] : [];
  });
};

/** Counts behind the Operational Overview, the Action Required rows and the sidebar dots. */
export const hrOpsCounts = (scope) => ({
  contractsExpiring: opsExpiringContracts(scope).length,
  intimationsDue: opsIntimationsDue(scope).length,
  regularizations: opsPendingRegularizations(scope).length,
  uanPending: opsPendingUan(scope).length,
  esicDuplicates: opsEsicDuplicates(scope).length,
  exitDocsPending: opsExitDocCases(scope).length,
});

/** Extra Action Required rows, limited to the modules the active role can open. */
export const hrOpsActions = (role, scope) => {
  const c = hrOpsCounts(scope);
  const rows = [
    { id: 'contracts', feature: 'contract-closure', label: 'Contracts expiring', hint: 'Within 35 days: reminder and client intimation', count: c.contractsExpiring, tone: 'warn', target: 'contract-exit' },
    { id: 'regularization', feature: 'attendance-regularization', label: 'Attendance regularizations', hint: 'Requests waiting for approval (E-Sampark)', count: c.regularizations, tone: 'info', target: 'attendance' },
    { id: 'esic', feature: 'esic-validation', label: 'ESIC duplicate errors', hint: 'Uploaded rows that need correcting', count: c.esicDuplicates, tone: 'bad', target: 'compliance' },
    { id: 'uan', feature: 'uan-esic-log', label: 'UAN not registered', hint: 'Candidates still without a UAN', count: c.uanPending, tone: 'violet', target: 'compliance' },
    { id: 'exitdocs', feature: 'exit-documentation', label: 'Exit documents pending', hint: 'Exit cases missing required documents', count: c.exitDocsPending, tone: 'warn', target: 'contract-exit' },
  ];
  return rows.filter((r) => accessFor(r.feature, role) !== 'none').map(({ feature: _f, ...row }) => row);
};
