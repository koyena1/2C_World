import { useSyncExternalStore } from 'react';
import { DOCUMENT_SIZE_RULES } from '../../data/mockDocumentRulesData';

/** Live (in-memory) copy of the document size rules so a change in User Settings shows up on every upload. */
let rules = DOCUMENT_SIZE_RULES;
const listeners = new Set();

export const setDocumentRules = (next) => {
  rules = next;
  listeners.forEach((l) => l());
};

const subscribe = (l) => {
  listeners.add(l);
  return () => listeners.delete(l);
};

export const useDocumentRules = () => useSyncExternalStore(subscribe, () => rules);
