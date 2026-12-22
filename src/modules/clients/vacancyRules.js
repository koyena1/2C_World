import { useSyncExternalStore } from 'react';
import { safeGetItem, safeSetItem } from '../../utils/storage';

/** Business rules for publishing a job opening. Admin edits them; every check and approval decision reads them from here. */

export const DEFAULT_JOB_RULES = {
  headcountApproval: 50,
  ctcApproval: 1_200_000,
  approvalWhenUnverified: true,
  approvalOnEntityChange: true,
  requireActiveAgreement: true,
  blockBelowMinWage: true,
};

const STORAGE_KEY = '2coms_job_rules_v1';

const load = () => {
  const raw = safeGetItem(STORAGE_KEY);
  if (raw) {
    try {
      return { ...DEFAULT_JOB_RULES, ...(JSON.parse(raw)) };
    } catch {
      // standard rules
    }
  }
  return DEFAULT_JOB_RULES;
};

let state = load();
const listeners = new Set();
const subscribe = (l) => {
  listeners.add(l);
  return () => listeners.delete(l);
};
export const useJobRules = () => useSyncExternalStore(subscribe, () => state);
export const getJobRules = () => state;

export const saveJobRules = (rules, role) => {
  if (role !== 'admin') return { ok: false, error: 'Only an Admin can change the hiring rules.' };
  if (!Number.isInteger(rules.headcountApproval) || rules.headcountApproval < 1 || rules.headcountApproval > 10000) return { ok: false, error: 'The headcount threshold must be a whole number from 1 to 10,000.' };
  if (!Number.isFinite(rules.ctcApproval) || rules.ctcApproval < 0 || rules.ctcApproval > 100_000_000) return { ok: false, error: 'The CTC threshold must be between 0 and 10,00,00,000.' };
  state = rules;
  safeSetItem(STORAGE_KEY, JSON.stringify(rules));
  listeners.forEach((l) => l());
  return { ok: true };
};
