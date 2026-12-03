import type { ActiveStatus, CreditTerms, PricingRule, RuleState } from './billingData';
import { RULE_INFO } from './billingData';
import { todayIso } from '../../utils/today';

export const fmtInr = (n: number) => `₹${Math.round(n).toLocaleString('en-IN')}`;

/** Compact rupees for large amounts: ₹3.12 Cr, ₹4.5 L. */
export const fmtInrShort = (n: number) => {
  if (n >= 10_000_000) return `₹${(n / 10_000_000).toFixed(2).replace(/\.?0+$/, '')} Cr`;
  if (n >= 100_000) return `₹${(n / 100_000).toFixed(2).replace(/\.?0+$/, '')} L`;
  return fmtInr(n);
};

export const fmtPct = (n: number) => `${Number(n.toFixed(2))}%`;

/** Active / Inactive combined with the effective dates. */
export const ruleState = (r: { status: ActiveStatus; effectiveFrom: string; effectiveTo?: string }, today = todayIso()): RuleState => {
  if (r.status === 'Inactive') return 'Inactive';
  if (r.effectiveFrom > today) return 'Scheduled';
  if (r.effectiveTo && r.effectiveTo < today) return 'Expired';
  return 'Active';
};

export const STATE_TONE: Record<RuleState, 'good' | 'info' | 'muted' | 'bad'> = { Active: 'good', Scheduled: 'info', Expired: 'bad', Inactive: 'muted' };

/** Do two date ranges overlap? An empty end means open-ended. */
export const datesOverlap = (aFrom: string, aTo: string, bFrom: string, bTo: string) => (!aTo || aTo >= bFrom) && (!bTo || bTo >= aFrom);

export const ruleValueText = (r: Pick<PricingRule, 'ruleType' | 'valueType' | 'value'>) => {
  const basis = RULE_INFO[r.ruleType].basis[r.valueType];
  return r.valueType === 'Percentage' ? `${fmtPct(r.value)} ${basis.replace('% ', '')}`.trim() : `${fmtInr(r.value)} ${basis}`.trim();
};

export const utilisationPct = (used: number, limit: number) => (limit > 0 ? Math.round((used / limit) * 100) : 0);

export type CreditHealth = 'Within limit' | 'Near limit' | 'Over limit' | 'Inactive';
export const creditHealth = (c: CreditTerms): CreditHealth => {
  if (c.status === 'Inactive') return 'Inactive';
  const credit = utilisationPct(c.creditUsed, c.creditLimit);
  const po = c.poRequired ? utilisationPct(c.poUsed, c.poCap) : 0;
  const worst = Math.max(credit, po);
  if (worst > 100) return 'Over limit';
  return worst >= c.alertPct ? 'Near limit' : 'Within limit';
};

export const HEALTH_TONE: Record<CreditHealth, 'good' | 'warn' | 'bad' | 'muted'> = { 'Within limit': 'good', 'Near limit': 'warn', 'Over limit': 'bad', Inactive: 'muted' };

export const barTone = (pct: number, alert: number): 'good' | 'warn' | 'bad' => (pct > 100 ? 'bad' : pct >= alert ? 'warn' : 'good');

export const ctcBandText = (from: number, to: number) => (to === 0 ? `${fmtInr(from)} and above` : `${fmtInr(from)} to ${fmtInr(to)}`);
