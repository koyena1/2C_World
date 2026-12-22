import { useSyncExternalStore } from 'react';
import { safeGetItem, safeSetItem } from '../../../utils/storage';
import { EXIT_CASES, ELIGIBILITY_RULES, buildSeedExitDocs } from '../../../data/mockExitData';

const STORAGE_KEY = '2coms_exit_cases_v1';
const load = () => {
  const raw = safeGetItem(STORAGE_KEY);
  if (raw) {
    try {
      const p = JSON.parse(raw);
      if (p && Array.isArray(p.cases) && p.docs && Array.isArray(p.rules)) return p;
    } catch {
      // fall back to the demo data
    }
  }
  return { cases: EXIT_CASES, docs: buildSeedExitDocs(), rules: ELIGIBILITY_RULES };
};

let state = load();
const listeners = new Set();
const set = (next) => {
  state = next;
  safeSetItem(STORAGE_KEY, JSON.stringify(next));
  listeners.forEach((l) => l());
};
const subscribe = (l) => {
  listeners.add(l);
  return () => listeners.delete(l);
};

export const useExitStore = () => useSyncExternalStore(subscribe, () => state);
export const getExitState = () => state;

export const nextCaseId = () => `EX-${1000 + state.cases.length + 1}`;
export const nextEmpCode = () => `EMP-${20410 + state.cases.length + 1}`;

export const addExitCase = (c) => set({ ...state, cases: [c, ...state.cases], docs: { ...state.docs, [c.id]: {} } });
export const updateExitCase = (id, patch) =>
  set({ ...state, cases: state.cases.map((c) => (c.id === id ? { ...c, ...patch } : c)) });
export const setExitDoc = (caseId, docId, entry) =>
  set({ ...state, docs: { ...state.docs, [caseId]: { ...state.docs[caseId], [docId]: entry } } });
export const toggleRule = (id) =>
  set({ ...state, rules: state.rules.map((r) => (r.id === id ? { ...r, enabled: !r.enabled } : r)) });
