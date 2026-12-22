import { addDaysIso, todayIso } from '../../utils/today';

const DAY_MS = 86_400_000;
const ms = (iso) => Date.parse(`${iso.slice(0, 10)}T00:00:00Z`);

/** Whole days from `from` to `to` (negative when `to` is in the past). */
export const daysBetween = (from, to) => Math.round((ms(to) - ms(from)) / DAY_MS);

/** An agreement counts as "Expiring Soon" inside its notice period (never less than 30 days). */
export const expiryWindow = (a) => Math.max(a.noticePeriodDays, 30);

export const agreementStatus = (a, today = todayIso()) => {
  if (a.lifecycle === 'Terminated') return 'Terminated';
  if (a.lifecycle === 'Draft') return 'Draft';
  if (today > a.endDate) return 'Expired';
  if (today < a.startDate) return 'Upcoming';
  return daysBetween(today, a.endDate) <= expiryWindow(a) ? 'Expiring Soon' : 'Active';
};

/** Days until the agreement ends (negative once expired). */
export const daysToExpiry = (a, today = todayIso()) => daysBetween(today, a.endDate);

/** Short, human text for the expiry column and validity indicator. */
export const expiryText = (a, today = todayIso()) => {
  const status = agreementStatus(a, today);
  if (status === 'Terminated') return 'Terminated early';
  if (status === 'Draft') return 'Not yet in force';
  const d = daysToExpiry(a, today);
  if (d < 0) return `Expired ${-d} day${d === -1 ? '' : 's'} ago`;
  if (d === 0) return 'Expires today';
  if (status === 'Upcoming') return `Starts in ${daysBetween(today, a.startDate)} days`;
  if (d > 365) return `${(d / 365).toFixed(1)} years left`;
  return `${d} day${d === 1 ? '' : 's'} left`;
};

/** How much of the term has passed, 0 to 100. */
export const termElapsedPercent = (a, today = todayIso()) => {
  const total = daysBetween(a.startDate, a.endDate);
  if (total <= 0) return 100;
  return Math.max(0, Math.min(100, Math.round((daysBetween(a.startDate, today) / total) * 100)));
};

export const defaultRenewalDate = (endDate, noticeDays) => (endDate ? addDaysIso(endDate, -noticeDays) : '');

export const addMonthsIso = (iso, months) => {
  const d = new Date(`${iso}T00:00:00Z`);
  d.setUTCMonth(d.getUTCMonth() + months);
  return d.toISOString().slice(0, 10);
};

export const formatSize = (bytes) => (bytes >= 1024 * 1024 ? `${(bytes / 1024 / 1024).toFixed(1)} MB` : `${Math.max(1, Math.round(bytes / 1024))} KB`);

export const STATUS_TONE = {
  Active: 'good',
  'Expiring Soon': 'warn',
  Expired: 'bad',
  Upcoming: 'info',
  Draft: 'muted',
  Terminated: 'violet',
};

export const AGREEMENT_STATUSES = ['Active', 'Expiring Soon', 'Upcoming', 'Expired', 'Draft', 'Terminated'];

/** Uploaded when a file is attached, Pending when the signed copy is awaited, otherwise Missing. */
export const documentState = (a) => (a.document ? 'Uploaded' : a.documentPending ? 'Pending' : 'Missing');
