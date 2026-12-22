import { useSyncExternalStore } from 'react';
import { INITIAL_ESIC_RULES } from '../../data/mockEsicData';
import { DEFAULT_PF_RULES, MOCK_PF_CLIENT_CONFIG } from '../../data/mockUanData';
import { safeGetItem, safeSetItem } from '../../utils/storage';

/**
 * The PF and ESIC applicability rules (ESIC rule per client, PF rules and the per-client higher-wage default).
 * Compliance -> PF Configuration and ESIC Validation edit them here, and job openings (Vacancy Manage) read them for the
 * live PF / ESIC / GMC check, so a rule changed once is used everywhere. Persisted to localStorage.
 */

const STORAGE_KEY = '2coms_compliance_rules_v1';

const load = () => {
  const raw = safeGetItem(STORAGE_KEY);
  if (raw) {
    try {
      const p = JSON.parse(raw);
      if (p && Array.isArray(p.esicRules) && p.pfRules && Array.isArray(p.pfClients)) return p;
    } catch {
      // fall back to the standard rules
    }
  }
  return { esicRules: INITIAL_ESIC_RULES, pfRules: DEFAULT_PF_RULES, pfClients: MOCK_PF_CLIENT_CONFIG };
};

let state = load();
const listeners = new Set();
const commit = (next) => {
  state = next;
  safeSetItem(STORAGE_KEY, JSON.stringify(next));
  listeners.forEach((l) => l());
};
const subscribe = (l) => {
  listeners.add(l);
  return () => listeners.delete(l);
};

export const useComplianceRules = () => useSyncExternalStore(subscribe, () => state);
export const getComplianceRules = () => state;

const apply = (cur, v) => (typeof v === 'function' ? (v)(cur) : v);

/** Same shape as `useState`, so the existing Compliance screens keep their code unchanged. */
export const useEsicRulesState = () => {
  const s = useComplianceRules();
  return [s.esicRules, (v) => commit({ ...state, esicRules: apply(state.esicRules, v) })];
};
export const usePfRulesState = () => {
  const s = useComplianceRules();
  return [s.pfRules, (v) => commit({ ...state, pfRules: apply(state.pfRules, v) })];
};
export const usePfClientConfigState = () => {
  const s = useComplianceRules();
  return [s.pfClients, (v) => commit({ ...state, pfClients: apply(state.pfClients, v) })];
};
