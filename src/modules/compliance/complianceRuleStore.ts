import { useSyncExternalStore, type Dispatch, type SetStateAction } from 'react';
import { INITIAL_ESIC_RULES, type EsicClientRule } from '../../data/mockEsicData';
import { DEFAULT_PF_RULES, MOCK_PF_CLIENT_CONFIG, type PfClientConfig, type PfRules } from '../../data/mockUanData';
import { safeGetItem, safeSetItem } from '../../utils/storage';

/**
 * The PF and ESIC applicability rules (ESIC rule per client, PF rules and the per-client higher-wage default).
 * Compliance -> PF Configuration and ESIC Validation edit them here, and job openings (Vacancy Manage) read them for the
 * live PF / ESIC / GMC check, so a rule changed once is used everywhere. Persisted to localStorage.
 */

interface RuleState {
  esicRules: EsicClientRule[];
  pfRules: PfRules;
  pfClients: PfClientConfig[];
}

const STORAGE_KEY = '2coms_compliance_rules_v1';

const load = (): RuleState => {
  const raw = safeGetItem(STORAGE_KEY);
  if (raw) {
    try {
      const p = JSON.parse(raw) as RuleState;
      if (p && Array.isArray(p.esicRules) && p.pfRules && Array.isArray(p.pfClients)) return p;
    } catch {
      // fall back to the standard rules
    }
  }
  return { esicRules: INITIAL_ESIC_RULES, pfRules: DEFAULT_PF_RULES, pfClients: MOCK_PF_CLIENT_CONFIG };
};

let state: RuleState = load();
const listeners = new Set<() => void>();
const commit = (next: RuleState) => {
  state = next;
  safeSetItem(STORAGE_KEY, JSON.stringify(next));
  listeners.forEach((l) => l());
};
const subscribe = (l: () => void) => {
  listeners.add(l);
  return () => listeners.delete(l);
};

export const useComplianceRules = (): RuleState => useSyncExternalStore(subscribe, () => state);
export const getComplianceRules = (): RuleState => state;

const apply = <T,>(cur: T, v: SetStateAction<T>): T => (typeof v === 'function' ? (v as (p: T) => T)(cur) : v);

/** Same shape as `useState`, so the existing Compliance screens keep their code unchanged. */
export const useEsicRulesState = (): [EsicClientRule[], Dispatch<SetStateAction<EsicClientRule[]>>] => {
  const s = useComplianceRules();
  return [s.esicRules, (v) => commit({ ...state, esicRules: apply(state.esicRules, v) })];
};
export const usePfRulesState = (): [PfRules, Dispatch<SetStateAction<PfRules>>] => {
  const s = useComplianceRules();
  return [s.pfRules, (v) => commit({ ...state, pfRules: apply(state.pfRules, v) })];
};
export const usePfClientConfigState = (): [PfClientConfig[], Dispatch<SetStateAction<PfClientConfig[]>>] => {
  const s = useComplianceRules();
  return [s.pfClients, (v) => commit({ ...state, pfClients: apply(state.pfClients, v) })];
};
