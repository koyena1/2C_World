import { todayIso } from '../../utils/today';

/**
 * Command-center metrics, derived ONLY from the live `Candidate[]` list
 * (the same data the Candidate Directory shows). Nothing here is invented:
 * every figure is a count / ratio over fields that exist on `Candidate`.
 */

/** Today: the actual current date. The sample data rolls with it (see utils/today.js). */
export const DASHBOARD_REFERENCE_DATE = todayIso();
const UPCOMING_WINDOW_DAYS = 7;
export const UPCOMING_WINDOW_LABEL = `next ${UPCOMING_WINDOW_DAYS} days`;

const INACTIVE_STATUSES = ['Joined', 'Offer Dropped', 'Dropout', 'Deferred'];
const DROPPED_STATUSES = ['Offer Dropped', 'Dropout', 'Deferred'];
const KYC_OPEN = ['Pending Manual Review', 'API Mismatch', 'Rejected'];

export const isActive = (c) => !INACTIVE_STATUSES.includes(c.joiningStatus);
export const isDropped = (c) => DROPPED_STATUSES.includes(c.joiningStatus);

const hasKycIssue = (c) => KYC_OPEN.includes(c.overallKycStatus);
const hasBankFailure = (c) => c.pennyTestStatus === 'Failed';
const hasMissingDocs = (c) => c.missingFields.length > 0;
const hasUnsignedLetter = (c) => c.letters.some((l) => l.status === 'Pending Acceptance');
/** Why a candidate counts as a blocker (empty = no blocker). */
export const blockerReasons = (c) =>
  [
    hasKycIssue(c) && 'KYC issue',
    hasBankFailure(c) && 'Bank test failed',
    hasMissingDocs(c) && 'Missing documents',
    hasUnsignedLetter(c) && 'Unsigned offer letter',
  ].filter((r) => Boolean(r));

/** Active candidates still waiting for an accepted offer letter (the Pending Offers figure). */
export const isAwaitingOffer = (c) => isActive(c) && !c.letters.some((l) => l.status === 'Accepted');

/** Whether a candidate joins inside the KPI "upcoming" window starting at refDate. */
export const joinsInUpcomingWindow = (c, refDate = DASHBOARD_REFERENCE_DATE) => isActive(c) && isInUpcomingWindow(c, refDate);

const hasAnyBlocker = (c) =>
  hasKycIssue(c) || hasBankFailure(c) || hasMissingDocs(c) || hasUnsignedLetter(c);

const addDays = (iso, days) => {
  const d = new Date(`${iso}T00:00:00`);
  d.setDate(d.getDate() + days);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
};

const pct = (part, whole) => (whole > 0 ? Math.round((part / whole) * 100) : 0);

const isInUpcomingWindow = (c, refDate = DASHBOARD_REFERENCE_DATE) =>
  c.dateOfJoining >= refDate && c.dateOfJoining <= addDays(refDate, UPCOMING_WINDOW_DAYS);

/* ---------------- KPIs ---------------- */

export const computeKpis = (candidates, refDate = DASHBOARD_REFERENCE_DATE) => {
  const active = candidates.filter(isActive);
  const awaitingOffer = active.filter((c) => !c.letters.some((l) => l.status === 'Accepted'));
  const offersUnsigned = awaitingOffer.filter(hasUnsignedLetter).length;
  const offersNotIssued = awaitingOffer.filter((c) => !hasUnsignedLetter(c) && c.letters.length === 0).length;

  return {
    total: candidates.length,
    clients: new Set(candidates.map((c) => c.clientId)).size,
    joined: candidates.filter((c) => c.joiningStatus === 'Joined').length,
    kycVerified: candidates.filter((c) => c.overallKycStatus === 'Verified').length,
    pendingOffers: awaitingOffer.length,
    offersNotIssued,
    offersDraft: awaitingOffer.length - offersUnsigned - offersNotIssued,
    offersUnsigned,
    blockers: active.filter(hasAnyBlocker).length,
    activeCandidates: active.length,
    upcomingJoining: active.filter((c) => isInUpcomingWindow(c, refDate)).length,
    joiningToday: active.filter((c) => c.dateOfJoining === refDate).length,
  };
};

/* ---------------- Pipeline ---------------- */

/**
 * Stage counts are independent "has reached" counts (a candidate can be Joined without
 * a letter record), so each is shown as a share of everyone added.
 * "Invited" is not tracked in the data model; "Profile Started" (onboarding completion > 0)
 * is the earliest candidate-side signal available.
 */
export const computePipeline = (candidates) => {
  const total = candidates.length;
  const stages = [
    { id: 'added', label: 'Added', count: total, tone: 'muted' },
    { id: 'started', label: 'Profile Started', count: candidates.filter((c) => c.onboardingCompletionPct > 0).length, tone: 'info' },
    { id: 'verified', label: 'KYC Verified', count: candidates.filter((c) => c.overallKycStatus === 'Verified').length, tone: 'violet' },
    { id: 'offer', label: 'Offer Sent', count: candidates.filter((c) => c.letters.some((l) => l.status !== 'Draft')).length, tone: 'teal' },
    { id: 'joined', label: 'Joined', count: candidates.filter((c) => c.joiningStatus === 'Joined').length, tone: 'good' },
  ];
  return stages.map((s) => ({ ...s, pct: pct(s.count, total) }));
};

const STATUS_TONE = {
  Joined: 'good',
  'Offer Accepted': 'teal',
  'Yet to Join': 'info',
  'Verification In Progress': 'violet',
  Deferred: 'warn',
  'Offer Dropped': 'bad',
  Dropout: 'bad',
};

export const computeStatusMix = (candidates) =>
  (Object.keys(STATUS_TONE))
    .map((status) => ({ status, count: candidates.filter((c) => c.joiningStatus === status).length, tone: STATUS_TONE[status] }))
    .filter((s) => s.count > 0);

/* ---------------- Pending actions ---------------- */

/** `joiningPool`: everyone who could join in the window after refDate (defaults to the same list). */
export const computePendingActions = (
  candidates,
  refDate = DASHBOARD_REFERENCE_DATE,
  joiningPool = candidates
) => {
  const active = candidates.filter(isActive);

  return [
    { id: 'kyc', label: 'Pending KYC', hint: 'Manual review, API mismatch or rejected', count: active.filter(hasKycIssue).length, tone: 'warn', target: 'kyc' },
    { id: 'bank', label: 'Failed bank verification', hint: 'Rs 1 penny test failed', count: active.filter(hasBankFailure).length, tone: 'bad', target: 'kyc' },
    { id: 'docs', label: 'Missing documents', hint: 'Candidate has outstanding fields', count: active.filter(hasMissingDocs).length, tone: 'violet', target: 'directory' },
    { id: 'letters', label: 'Unsigned offer letters', hint: 'Issued, awaiting acceptance', count: active.filter(hasUnsignedLetter).length, tone: 'info', target: 'offer-letters' },
    {
      id: 'joining',
      label: 'Joining blockers',
      hint: `Joining in the ${UPCOMING_WINDOW_LABEL} with an open issue`,
      count: joiningPool.filter((c) => isActive(c) && isInUpcomingWindow(c, refDate) && hasAnyBlocker(c)).length,
      tone: 'bad',
      target: 'directory',
    },
  ];
};

/* ---------------- Clients ---------------- */

export const computeClientMetrics = (candidates) => {
  const map = new Map();
  candidates.forEach((c) => map.set(c.clientId, [...(map.get(c.clientId) ?? []), c]));

  return [...map.values()]
    .map((list) => ({
      clientId: list[0].clientId,
      clientName: list[0].clientName,
      total: list.length,
      joined: list.filter((c) => c.joiningStatus === 'Joined').length,
      dropped: list.filter(isDropped).length,
      inProgress: list.filter(isActive).length,
      kycVerified: list.filter((c) => c.overallKycStatus === 'Verified').length,
      blockers: list.filter((c) => isActive(c) && hasAnyBlocker(c)).length,
    }))
    .sort((a, b) => b.total - a.total || a.clientName.localeCompare(b.clientName));
};

/* ---------------- Recruiters ---------------- */

export const computeRecruiterMetrics = (candidates) => {
  const map = new Map();
  candidates.forEach((c) => map.set(c.recruiterName, [...(map.get(c.recruiterName) ?? []), c]));

  return [...map.entries()]
    .map(([name, list]) => {
      const joined = list.filter((c) => c.joiningStatus === 'Joined').length;
      return {
        name,
        handled: list.length,
        joined,
        pending: list.filter(isActive).length,
        dropped: list.filter(isDropped).length,
        joinRatePct: pct(joined, list.length),
      };
    })
    .sort((a, b) => b.handled - a.handled || a.name.localeCompare(b.name));
};

/* ---------------- Joining overview ---------------- */

export const computeJoiningOverview = (candidates, range) => {
  const toEntry = (candidate) => ({ candidate, hasBlocker: hasAnyBlocker(candidate) });
  return {
    inRange: candidates
      .filter((c) => !isDropped(c) && c.dateOfJoining >= range.from && c.dateOfJoining <= range.to)
      .sort((x, y) => x.dateOfJoining.localeCompare(y.dateOfJoining))
      .map(toEntry),
  };
};

/* ---------------- Recent activity ---------------- */

/** Parses "2026-09-14" or "2026-09-14 11:20 AM" to epoch ms (local time). */
const parseStamp = (raw) => {
  const m = raw.match(/^(\d{4})-(\d{2})-(\d{2})(?:\s+(\d{1,2}):(\d{2})\s*(AM|PM)?)?/i);
  if (!m) return 0;
  let hour = m[4] ? Number(m[4]) : 0;
  if (m[6]) hour = (hour % 12) + (m[6].toUpperCase() === 'PM' ? 12 : 0);
  return new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3]), hour, m[5] ? Number(m[5]) : 0).getTime();
};

export const computeRecentActivity = (candidates, limit = 8, range) => {
  const events = [];

  candidates.forEach((c) => {
    const name = `${c.firstName} ${c.lastName}`.trim();

    events.push({
      id: `${c.id}-registered`,
      kind: 'Onboarding',
      title: 'Candidate added',
      candidate: name,
      actor: c.recruiterName,
      at: parseStamp(c.registrationDate),
      atLabel: c.registrationDate,
    });

    c.kycRecords.forEach((r) =>
      r.auditTrail.forEach((a) =>
        events.push({
          id: `${c.id}-${r.id}-${a.id}`,
          kind: 'KYC',
          title: `${r.documentType}: ${a.action}`,
          candidate: name,
          actor: a.actor,
          at: parseStamp(a.timestamp),
          atLabel: a.timestamp,
        })
      )
    );

    c.letters.forEach((l) => {
      events.push({
        id: `${c.id}-${l.id}-issued`,
        kind: 'Offer',
        title: `${l.title} issued`,
        candidate: name,
        at: parseStamp(l.issuedDate),
        atLabel: l.issuedDate,
      });
      if (l.acceptedDate) {
        events.push({
          id: `${c.id}-${l.id}-accepted`,
          kind: 'Offer',
          title: `${l.title} accepted`,
          candidate: name,
          at: parseStamp(l.acceptedDate),
          atLabel: l.acceptedDate,
        });
      }
    });
  });

  const inRange = (e) => !range || (e.atLabel.slice(0, 10) >= range.from && e.atLabel.slice(0, 10) <= range.to);
  return events.filter((e) => e.at > 0 && inRange(e)).sort((a, b) => b.at - a.at).slice(0, limit);
};
