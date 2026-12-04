import { useSyncExternalStore } from 'react';
import {
  buildSeedBilling,
  LEGACY_GROUP_BY,
  PAYMENT_RESPONSIBILITIES,
  PASS_COMPONENTS,
  RULE_INFO,
  type ActiveStatus,
  type BillingState,
  type CreditTerms,
  type InvoiceGrouping,
  type PassThroughRule,
  type PricingRule,
  type RateSlab,
} from './billingData';
import { datesOverlap } from './billingLogic';
import { getClientData } from '../clients/clientStore';
import { safeGetItem, safeSetItem } from '../../utils/storage';
import { todayIso } from '../../utils/today';

/**
 * Billing configuration data layer (frontend only, API-ready): Pricing & Subsidy Rules, rate slabs, pass-through rules,
 * credit and PO terms, and invoice grouping. Screens read through `useBilling()` and write through `billingService`.
 */

const STORAGE_KEY = '2coms_billing_config_v1';

export type Result<T = undefined> = { ok: true; data?: T } | { ok: false; error: string };
const ok = <T,>(data?: T): Result<T> => ({ ok: true, data });
const fail = (error: string): Result<never> => ({ ok: false, error });

/** Fills fields added after data was first saved, and maps renamed options. */
const migrate = (p: BillingState): BillingState => ({
  ...p,
  pricing: p.pricing.map((r) => ({ ...r, stipendAmount: r.stipendAmount ?? (r.ruleType === 'DBT Rule' ? 9000 : 0), paymentResponsibility: r.paymentResponsibility ?? 'Client' })),
  grouping: p.grouping.map((g) => ({ ...g, groupBy: LEGACY_GROUP_BY[g.groupBy as string] ?? g.groupBy })),
});

const load = (): BillingState => {
  const raw = safeGetItem(STORAGE_KEY);
  if (raw) {
    try {
      const p = JSON.parse(raw) as BillingState;
      if (p && ['pricing', 'slabs', 'passThrough', 'credit', 'grouping'].every((k) => Array.isArray((p as unknown as Record<string, unknown>)[k]))) return migrate(p);
    } catch {
      // fall through to the demo data
    }
  }
  return buildSeedBilling();
};

let state: BillingState = load();
const listeners = new Set<() => void>();
const commit = (next: BillingState) => {
  state = next;
  safeSetItem(STORAGE_KEY, JSON.stringify(next));
  listeners.forEach((l) => l());
};
const subscribe = (l: () => void) => {
  listeners.add(l);
  return () => listeners.delete(l);
};
export const useBilling = (): BillingState => useSyncExternalStore(subscribe, () => state);
export const getBilling = (): BillingState => state;

let seq = 0;
const newId = (p: string) => `${p}-${Date.now().toString(36)}${(seq++).toString(36)}`;
const hasClient = (id: string) => getClientData().clients.some((c) => c.id === id);
const isPct = (n: number) => Number.isFinite(n) && n > 0 && n <= 100;
const nonNeg = (n: number) => Number.isFinite(n) && n >= 0;
const MAX_AMOUNT = 10_000_000;
/** At most two decimal places (paise / basis points). */
const twoDp = (n: number) => Math.abs(Math.round(n * 100) - n * 100) < 1e-6;

const checkDates = (from: string, to: string): string | null => {
  if (!from) return 'Effective from date is required.';
  if (to && to < from) return 'Effective to date cannot be before the effective from date.';
  return null;
};

const catOverlap = (a: string, b: string) => a === b || a === 'All' || b === 'All';

/* ------------------------------------------------------------------ */
/* Validation per kind                                                  */
/* ------------------------------------------------------------------ */

const validatePricing = (r: PricingRule, s: BillingState): string | null => {
  if (!hasClient(r.clientId)) return 'Select a client.';
  if (!r.name.trim()) return 'Rule name is required.';
  const info = RULE_INFO[r.ruleType];
  if (!info.valueTypes.includes(r.valueType)) return `${r.ruleType} can only be set as ${info.valueTypes.join(' or ').toLowerCase()}.`;
  if (r.valueType === 'Percentage') {
    if (!isPct(r.value)) return 'Percentage must be above 0 and at most 100.';
    if (!twoDp(r.value)) return 'Percentage can have at most two decimal places.';
  } else {
    if (!(Number.isFinite(r.value) && r.value > 0)) return 'Enter an amount in rupees above 0.';
    if (r.value > MAX_AMOUNT) return 'Amount looks too large. Enter a value up to ₹1,00,00,000.';
    if (!twoDp(r.value)) return 'Amount can have at most two decimal places.';
  }
  if (!nonNeg(r.cap) || r.cap > MAX_AMOUNT) return 'Cap must be an amount in rupees from 0 (no cap) up to ₹1,00,00,000.';
  if (r.valueType === 'Fixed' && r.cap > 0 && r.cap < r.value) return 'Cap cannot be lower than the fixed amount.';
  if (!Number.isInteger(r.minHeadcount) || r.minHeadcount < 0) return 'Minimum headcount must be a whole number (0 for none).';
  if (r.ruleType === 'Replacement Fee' && (!Number.isInteger(r.guaranteeMonths) || r.guaranteeMonths < 0 || r.guaranteeMonths > 24)) return 'Guarantee period must be 0 to 24 months.';
  if (r.ruleType === 'DBT Rule') {
    if (!(Number.isFinite(r.stipendAmount) && r.stipendAmount > 0 && r.stipendAmount <= MAX_AMOUNT)) return 'Enter the monthly stipend amount (₹) the DBT is calculated on.';
    if (r.cap > r.stipendAmount) return 'The DBT cap cannot exceed the stipend amount.';
    if (!PAYMENT_RESPONSIBILITIES.some((p) => p.value === r.paymentResponsibility)) return 'Select who pays the stipend.';
    if (!(Number.isFinite(r.dbtClientSharePct) && r.dbtClientSharePct >= 0 && r.dbtClientSharePct <= 100)) return 'Client share of the subsidy must be between 0 and 100 percent.';
  }
  const d = checkDates(r.effectiveFrom, r.effectiveTo);
  if (d) return d;
  const clash =
    r.status === 'Active' &&
    s.pricing.find(
      (o) => o.id !== r.id && o.status === 'Active' && o.clientId === r.clientId && o.ruleType === r.ruleType && catOverlap(o.collar, r.collar) && catOverlap(o.employeeCategory, r.employeeCategory) && datesOverlap(o.effectiveFrom, o.effectiveTo, r.effectiveFrom, r.effectiveTo)
    );
  if (clash) return `An active ${r.ruleType} rule ("${clash.name}") already covers this client, employee group and period. Change the dates or deactivate it first.`;
  return null;
};

const validateSlab = (r: RateSlab, s: BillingState): string | null => {
  if (!hasClient(r.clientId)) return 'Select a client.';
  if (!r.rateCardName.trim()) return 'Rate card name is required.';
  if (!r.grade.trim()) return 'Role / grade is required.';
  if (!nonNeg(r.ctcFrom)) return 'CTC from must be 0 or more.';
  if (!nonNeg(r.ctcTo) || (r.ctcTo !== 0 && r.ctcTo <= r.ctcFrom)) return 'CTC to must be above CTC from (use 0 for "and above").';
  if (r.feeType === 'Percentage') {
    if (!isPct(r.feeValue)) return 'Fee percentage must be above 0 and at most 100.';
    if (!twoDp(r.feeValue)) return 'Fee percentage can have at most two decimal places.';
  } else if (!(Number.isFinite(r.feeValue) && r.feeValue > 0 && r.feeValue <= MAX_AMOUNT) || !twoDp(r.feeValue)) return 'Enter a fee amount in rupees above 0 (up to two decimals).';
  if (r.ctcFrom > MAX_AMOUNT || r.ctcTo > MAX_AMOUNT) return 'CTC values look too large. Enter monthly CTC in rupees.';
  const d = checkDates(r.effectiveFrom, r.effectiveTo);
  if (d) return d;
  const top = (to: number) => (to === 0 ? Infinity : to);
  const clash = s.slabs.find(
    (o) => o.id !== r.id && r.status === 'Active' && o.status === 'Active' && o.clientId === r.clientId && o.rateCardName.trim().toLowerCase() === r.rateCardName.trim().toLowerCase() && datesOverlap(o.effectiveFrom, o.effectiveTo, r.effectiveFrom, r.effectiveTo) && o.ctcFrom <= top(r.ctcTo) && r.ctcFrom <= top(o.ctcTo)
  );
  return clash ? `The CTC band overlaps the "${clash.grade}" slab in the same rate card for these dates.` : null;
};

const validatePass = (r: PassThroughRule, s: BillingState): string | null => {
  if (!hasClient(r.clientId)) return 'Select a client.';
  if (!PASS_COMPONENTS.includes(r.component)) return 'Select the pay component.';
  if (r.mode === 'Partial' && !(Number.isInteger(r.partialPct) && r.partialPct >= 1 && r.partialPct <= 99)) return 'Partial pass-through must be between 1 and 99 percent.';
  if (!(Number.isFinite(r.markupPct) && r.markupPct >= 0 && r.markupPct <= 100) || !twoDp(r.markupPct)) return 'Markup must be between 0 and 100 percent (up to two decimals).';
  if (!r.effectiveFrom) return 'Effective from date is required.';
  if (r.status === 'Active' && s.passThrough.some((o) => o.id !== r.id && o.status === 'Active' && o.clientId === r.clientId && o.component === r.component)) return `An active rule for ${r.component} already exists for this client. Edit it or deactivate it first.`;
  return null;
};

const validateCredit = (r: CreditTerms, s: BillingState): string | null => {
  if (!hasClient(r.clientId)) return 'Select a client.';
  if (s.credit.some((o) => o.id !== r.id && o.clientId === r.clientId)) return 'Credit terms already exist for this client. Edit them instead.';
  if (!Number.isInteger(r.creditDays) || r.creditDays < 0 || r.creditDays > 180) return 'Credit days must be a whole number from 0 to 180.';
  if (!(Number.isFinite(r.creditLimit) && r.creditLimit > 0 && r.creditLimit <= 100_000_000_000)) return 'Credit limit must be an amount in rupees above 0.';
  if (r.poRequired && !(Number.isFinite(r.poCap) && r.poCap > 0 && r.poCap <= 100_000_000_000)) return 'Enter the PO cap (rupees, above 0) when a PO is required.';
  if (!Number.isInteger(r.alertPct) || r.alertPct < 50 || r.alertPct > 100) return 'Alert threshold must be between 50 and 100 percent.';
  return null;
};

const validateGrouping = (r: InvoiceGrouping, s: BillingState): string | null => {
  if (!hasClient(r.clientId)) return 'Select a client.';
  if (s.grouping.some((o) => o.id !== r.id && o.clientId === r.clientId)) return 'Invoice grouping already exists for this client. Edit it instead.';
  const max = r.frequency === 'Monthly' ? 28 : 7;
  if (!Number.isInteger(r.billingDay) || r.billingDay < 1 || r.billingDay > max) return r.frequency === 'Monthly' ? 'Billing day must be between 1 and 28.' : 'Billing weekday must be between 1 (Mon) and 7 (Sun).';
  if (!/^[A-Z0-9][A-Z0-9-]{1,9}$/.test(r.prefix)) return 'Invoice prefix must be 2 to 10 letters, digits or hyphens (e.g. INV-TCS).';
  if (s.grouping.some((o) => o.id !== r.id && o.prefix === r.prefix)) return 'This invoice prefix is already used by another client.';
  return null;
};

/* ------------------------------------------------------------------ */
/* Services                                                             */
/* ------------------------------------------------------------------ */

type Kind = 'pricing' | 'slabs' | 'passThrough' | 'credit' | 'grouping';
type Item<K extends Kind> = BillingState[K][number];
type Input<K extends Kind> = Omit<Item<K>, 'id' | 'updatedOn'> & Partial<Pick<PricingRule, 'updatedBy'>>;

const VALIDATORS: { [K in Kind]: (r: Item<K>, s: BillingState) => string | null } = {
  pricing: validatePricing,
  slabs: validateSlab,
  passThrough: validatePass,
  credit: validateCredit,
  grouping: validateGrouping,
};

const PREFIX: Record<Kind, string> = { pricing: 'pr', slabs: 'sl', passThrough: 'pt', credit: 'cr', grouping: 'ig' };

const add = <K extends Kind>(kind: K, input: Input<K>, actor: string): Result<Item<K>> => {
  const record = { ...input, id: newId(PREFIX[kind]), updatedOn: todayIso(), ...(kind === 'pricing' ? { updatedBy: actor } : {}) } as unknown as Item<K>;
  const error = (VALIDATORS[kind] as (r: Item<K>, s: BillingState) => string | null)(record, state);
  if (error) return fail(error);
  commit({ ...state, [kind]: [record, ...state[kind]] });
  return ok(record);
};

const update = <K extends Kind>(kind: K, id: string, input: Input<K>, actor: string): Result => {
  const list = state[kind] as Item<K>[];
  const current = list.find((x) => x.id === id);
  if (!current) return fail('Record not found.');
  const record = { ...current, ...input, id, updatedOn: todayIso(), ...(kind === 'pricing' ? { updatedBy: actor } : {}) } as Item<K>;
  const error = (VALIDATORS[kind] as (r: Item<K>, s: BillingState) => string | null)(record, state);
  if (error) return fail(error);
  commit({ ...state, [kind]: list.map((x) => (x.id === id ? record : x)) });
  return ok();
};

/** Activating a record re-checks overlaps, so two rules can never be live for the same thing. */
const setStatus = <K extends Kind>(kind: K, id: string, status: ActiveStatus, actor: string): Result => {
  const current = (state[kind] as Item<K>[]).find((x) => x.id === id);
  if (!current) return fail('Record not found.');
  return update(kind, id, { ...current, status } as unknown as Input<K>, actor);
};

export const billingService = { add, update, setStatus };
