import type { Agreement, AgreementStatus, DocumentState } from './contractsData';
import { addDaysIso, todayIso } from '../../utils/today';

const DAY_MS = 86_400_000;
const ms = (iso: string) => Date.parse(`${iso.slice(0, 10)}T00:00:00Z`);

/** Whole days from `from` to `to` (negative when `to` is in the past). */
export const daysBetween = (from: string, to: string) => Math.round((ms(to) - ms(from)) / DAY_MS);

/** An agreement counts as "Expiring Soon" inside its notice period (never less than 30 days). */
export const expiryWindow = (a: Pick<Agreement, 'noticePeriodDays'>) => Math.max(a.noticePeriodDays, 30);

export const agreementStatus = (a: Agreement, today = todayIso()): AgreementStatus => {
  if (a.lifecycle === 'Terminated') return 'Terminated';
  if (a.lifecycle === 'Draft') return 'Draft';
  if (today > a.endDate) return 'Expired';
  if (today < a.startDate) return 'Upcoming';
  return daysBetween(today, a.endDate) <= expiryWindow(a) ? 'Expiring Soon' : 'Active';
};

/** Days until the agreement ends (negative once expired). */
export const daysToExpiry = (a: Agreement, today = todayIso()) => daysBetween(today, a.endDate);

/** Short, human text for the expiry column and validity indicator. */
export const expiryText = (a: Agreement, today = todayIso()): string => {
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
export const termElapsedPercent = (a: Agreement, today = todayIso()) => {
  const total = daysBetween(a.startDate, a.endDate);
  if (total <= 0) return 100;
  return Math.max(0, Math.min(100, Math.round((daysBetween(a.startDate, today) / total) * 100)));
};

export const defaultRenewalDate = (endDate: string, noticeDays: number) => (endDate ? addDaysIso(endDate, -noticeDays) : '');

export const addMonthsIso = (iso: string, months: number) => {
  const d = new Date(`${iso}T00:00:00Z`);
  d.setUTCMonth(d.getUTCMonth() + months);
  return d.toISOString().slice(0, 10);
};

export const formatSize = (bytes: number) => (bytes >= 1024 * 1024 ? `${(bytes / 1024 / 1024).toFixed(1)} MB` : `${Math.max(1, Math.round(bytes / 1024))} KB`);

export const STATUS_TONE: Record<AgreementStatus, 'good' | 'warn' | 'bad' | 'info' | 'violet' | 'teal' | 'muted'> = {
  Active: 'good',
  'Expiring Soon': 'warn',
  Expired: 'bad',
  Upcoming: 'info',
  Draft: 'muted',
  Terminated: 'violet',
};

export const AGREEMENT_STATUSES: AgreementStatus[] = ['Active', 'Expiring Soon', 'Upcoming', 'Expired', 'Draft', 'Terminated'];

/** Uploaded when a file is attached, Pending when the signed copy is awaited, otherwise Missing. */
export const documentState = (a: Pick<Agreement, 'document' | 'documentPending'>): DocumentState => (a.document ? 'Uploaded' : a.documentPending ? 'Pending' : 'Missing');
