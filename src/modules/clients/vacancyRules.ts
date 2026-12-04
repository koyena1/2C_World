import { useSyncExternalStore } from 'react';
import { safeGetItem, safeSetItem } from '../../utils/storage';
import type { AppRole } from '../hr-ops/hrOps.config';

/** Business rules for publishing a job opening. Admin edits them; every check and approval decision reads them from here. */

export interface JobRules {
  /** A vacancy with more approved positions than this needs approval before it opens. */
  headcountApproval: number;
  /** A vacancy whose annual CTC per employee is above this (INR) needs approval. */
  ctcApproval: number;
  /** A compliance check that could not be verified (no rule, or depends on the candidate) needs approval. */
  approvalWhenUnverified: boolean;
  /** Using a legal entity other than the one the client and location are contracted with needs approval. */
  approvalOnEntityChange: boolean;
  /** A client with no active MSA or SOW cannot have a vacancy published. */
  requireActiveAgreement: boolean;
  /** A salary below the site's minimum wage reference is an error (otherwise a warning). */
  blockBelowMinWage: boolean;
}

export const DEFAULT_JOB_RULES: JobRules = {
  headcountApproval: 50,
  ctcApproval: 1_200_000,
  approvalWhenUnverified: true,
  approvalOnEntityChange: true,
  requireActiveAgreement: true,
  blockBelowMinWage: true,
};

const STORAGE_KEY = '2coms_job_rules_v1';

const load = (): JobRules => {
  const raw = safeGetItem(STORAGE_KEY);
  if (raw) {
    try {
      return { ...DEFAULT_JOB_RULES, ...(JSON.parse(raw) as Partial<JobRules>) };
    } catch {
      // standard rules
    }
  }
  return DEFAULT_JOB_RULES;
};

let state: JobRules = load();
const listeners = new Set<() => void>();
const subscribe = (l: () => void) => {
  listeners.add(l);
  return () => listeners.delete(l);
};
export const useJobRules = (): JobRules => useSyncExternalStore(subscribe, () => state);
export const getJobRules = (): JobRules => state;

export const saveJobRules = (rules: JobRules, role: AppRole): { ok: true } | { ok: false; error: string } => {
  if (role !== 'admin') return { ok: false, error: 'Only an Admin can change the hiring rules.' };
  if (!Number.isInteger(rules.headcountApproval) || rules.headcountApproval < 1 || rules.headcountApproval > 10000) return { ok: false, error: 'The headcount threshold must be a whole number from 1 to 10,000.' };
  if (!Number.isFinite(rules.ctcApproval) || rules.ctcApproval < 0 || rules.ctcApproval > 100_000_000) return { ok: false, error: 'The CTC threshold must be between 0 and 10,00,00,000.' };
  state = rules;
  safeSetItem(STORAGE_KEY, JSON.stringify(rules));
  listeners.forEach((l) => l());
  return { ok: true };
};
