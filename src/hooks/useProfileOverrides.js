import { useCallback, useSyncExternalStore } from 'react';
import { safeGetItem, safeSetItem } from '../utils/storage';

const STORAGE_KEY = '2coms_profile_edits';

let cache = null;
const listeners = new Set();

const read = () => {
  if (cache) return cache;
  try {
    cache = JSON.parse(safeGetItem(STORAGE_KEY) ?? '{}');
  } catch {
    cache = {};
  }
  return cache;
};

const subscribe = (fn) => {
  listeners.add(fn);
  return () => listeners.delete(fn);
};

export const saveProfileEdits = (roleKey, edits) => {
  cache = { ...read(), [roleKey]: edits };
  safeSetItem(STORAGE_KEY, JSON.stringify(cache));
  listeners.forEach((fn) => fn());
};

/** Saved edits for a role (or undefined) plus a `save` function. */
export const useProfileOverrides = (roleKey) => {
  const edits = useSyncExternalStore(subscribe, () => read()[roleKey]);
  const save = useCallback((next) => saveProfileEdits(roleKey, next), [roleKey]);
  return { edits, save };
};
