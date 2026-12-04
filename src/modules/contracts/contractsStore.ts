import { useSyncExternalStore } from 'react';
import { buildSeedContracts, type Agreement, type AgreementDocument, type AgreementEvent, type AgreementLifecycle, type AgreementType, type ContractsState } from './contractsData';
import { defaultRenewalDate } from './contractsLogic';
import { getClientData } from '../clients/clientStore';
import { safeGetItem, safeSetItem } from '../../utils/storage';
import { todayIso } from '../../utils/today';

/**
 * Contracts & Billing data layer (frontend only, API-ready): screens read through `useContracts()` and write through
 * `contractsService`, so a real backend can replace this file later. Data lives in memory and is mirrored to localStorage.
 * Only document metadata (name, size, date) is kept; the file itself is not stored in the browser.
 */

const STORAGE_KEY = '2coms_contracts_billing_v1';

export type Result<T = undefined> = { ok: true; data?: T } | { ok: false; error: string };
const ok = <T,>(data?: T): Result<T> => ({ ok: true, data });
const fail = (error: string): Result<never> => ({ ok: false, error });

const load = (): ContractsState => {
  const raw = safeGetItem(STORAGE_KEY);
  if (raw) {
    try {
      const parsed = JSON.parse(raw) as ContractsState;
      if (parsed && Array.isArray(parsed.agreements)) return parsed;
    } catch {
      // fall through to the demo data
    }
  }
  return buildSeedContracts();
};

let state: ContractsState = load();
const listeners = new Set<() => void>();

const commit = (next: ContractsState) => {
  state = next;
  safeSetItem(STORAGE_KEY, JSON.stringify(next));
  listeners.forEach((l) => l());
};
const subscribe = (l: () => void) => {
  listeners.add(l);
  return () => listeners.delete(l);
};

export const useContracts = (): ContractsState => useSyncExternalStore(subscribe, () => state);
export const getContracts = (): ContractsState => state;

let seq = 0;
const newId = (p: string) => `${p}-${Date.now().toString(36)}${(seq++).toString(36)}`;
const event = (by: string, action: string, note?: string): AgreementEvent => ({ id: newId('ev'), on: todayIso(), by, action, note: note || undefined });

export type AgreementInput = {
  clientId: string;
  type: AgreementType;
  title: string;
  agreementNo: string;
  startDate: string;
  endDate: string;
  renewalDate: string;
  noticePeriodDays: number;
  autoRenew: boolean;
  lifecycle: Exclude<AgreementLifecycle, 'Terminated'>;
  signatory: string;
  thirdParty: string;
  description: string;
  document?: AgreementDocument;
  documentPending: boolean;
};

const same = (a: string, b: string) => a.trim().toLowerCase() === b.trim().toLowerCase();

const validate = (i: AgreementInput, id?: string): string | null => {
  if (!getClientData().clients.some((c) => c.id === i.clientId)) return 'Select a client.';
  if (!i.title.trim()) return 'Agreement title is required.';
  if (!i.agreementNo.trim()) return 'Agreement number is required.';
  if (state.agreements.some((a) => a.id !== id && same(a.agreementNo, i.agreementNo))) return 'This agreement number is already used.';
  if (!i.startDate) return 'Start date is required.';
  if (!i.endDate) return 'End date is required.';
  if (i.endDate <= i.startDate) return 'End date must be after the start date.';
  if (!Number.isInteger(i.noticePeriodDays) || i.noticePeriodDays < 0 || i.noticePeriodDays > 365) return 'Notice period must be a whole number of days between 0 and 365.';
  if (!i.renewalDate) return 'Renewal date is required.';
  if (i.renewalDate < i.startDate || i.renewalDate > i.endDate) return 'Renewal date must fall within the agreement term.';
  if (i.type === 'NAPS Tripartite' && !i.thirdParty.trim()) return 'Enter the third party (training establishment) of the tripartite agreement.';
  if (i.lifecycle === 'Active' && !i.document) return 'Upload the signed agreement before marking it Active, or save it as a Draft.';
  return null;
};

const clean = (i: AgreementInput) => ({
  ...i,
  title: i.title.trim(),
  agreementNo: i.agreementNo.trim().toUpperCase(),
  signatory: i.signatory.trim(),
  thirdParty: i.type === 'NAPS Tripartite' ? i.thirdParty.trim() : '',
  description: i.description.trim(),
  documentPending: !i.document && i.documentPending,
});

const addAgreement = (input: AgreementInput, actor: string): Result<Agreement> => {
  const error = validate(input);
  if (error) return fail(error);
  const item: Agreement = { ...clean(input), id: newId('agr'), createdOn: todayIso(), history: [event(actor, 'Agreement created', input.lifecycle === 'Draft' ? 'Saved as draft' : undefined)] };
  commit({ ...state, agreements: [item, ...state.agreements] });
  return ok(item);
};

const updateAgreement = (id: string, input: AgreementInput, actor: string): Result => {
  const current = state.agreements.find((a) => a.id === id);
  if (!current) return fail('Agreement not found.');
  if (current.lifecycle === 'Terminated') return fail('A terminated agreement cannot be edited.');
  const error = validate(input, id);
  if (error) return fail(error);
  const changes: string[] = [];
  if (current.endDate !== input.endDate) changes.push(`end date ${current.endDate} to ${input.endDate}`);
  if (current.lifecycle !== input.lifecycle) changes.push(`status ${current.lifecycle} to ${input.lifecycle}`);
  if (current.document?.name !== input.document?.name) changes.push(input.document ? `document "${input.document.name}"` : 'document removed');
  if (!input.document && current.documentPending !== input.documentPending) changes.push(input.documentPending ? 'document marked pending' : 'document marked missing');
  commit({
    ...state,
    agreements: state.agreements.map((a) => (a.id === id ? { ...a, ...clean(input), history: [event(actor, 'Agreement updated', changes.join('; ') || undefined), ...a.history] } : a)),
  });
  return ok();
};

export type RenewInput = { endDate: string; noticePeriodDays: number; note: string };

/** Extends the term of a live agreement (also revives one that has expired). */
const renewAgreement = (id: string, input: RenewInput, actor: string): Result => {
  const current = state.agreements.find((a) => a.id === id);
  if (!current) return fail('Agreement not found.');
  if (current.lifecycle !== 'Active') return fail('Only an active agreement can be renewed.');
  if (input.endDate <= current.endDate) return fail('The new end date must be after the current end date.');
  if (!Number.isInteger(input.noticePeriodDays) || input.noticePeriodDays < 0 || input.noticePeriodDays > 365) return fail('Notice period must be a whole number of days between 0 and 365.');
  commit({
    ...state,
    agreements: state.agreements.map((a) =>
      a.id === id
        ? {
            ...a,
            endDate: input.endDate,
            noticePeriodDays: input.noticePeriodDays,
            renewalDate: defaultRenewalDate(input.endDate, input.noticePeriodDays),
            history: [event(actor, 'Renewed', `Valid till ${input.endDate}${input.note.trim() ? `. ${input.note.trim()}` : ''}`), ...a.history],
          }
        : a
    ),
  });
  return ok();
};

const terminateAgreement = (id: string, reason: string, actor: string): Result => {
  const current = state.agreements.find((a) => a.id === id);
  if (!current) return fail('Agreement not found.');
  if (current.lifecycle === 'Terminated') return fail('This agreement is already terminated.');
  if (reason.trim().length < 5) return fail('Enter a reason for the termination (at least 5 characters).');
  commit({
    ...state,
    agreements: state.agreements.map((a) => (a.id === id ? { ...a, lifecycle: 'Terminated', terminationReason: reason.trim(), history: [event(actor, 'Terminated', reason.trim()), ...a.history] } : a)),
  });
  return ok();
};

/** Suggested agreement number, e.g. MSA/TCS/2026/002. */
export const suggestAgreementNo = (clientId: string, type: AgreementType, code: string): string => {
  const year = new Date().getFullYear();
  const prefix = `${code}/${(getClientData().clients.find((c) => c.id === clientId)?.empCodePattern || 'CLI').toUpperCase()}/${year}/`;
  const used = state.agreements.filter((a) => a.agreementNo.startsWith(prefix)).length;
  return `${prefix}${String(used + 1).padStart(3, '0')}`;
};

export const contractsService = { addAgreement, updateAgreement, renewAgreement, terminateAgreement };
