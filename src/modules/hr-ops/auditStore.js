import { useSyncExternalStore } from 'react';

let entries = [];
const listeners = new Set();

export const logAudit = (entry) => {
  const full = { ...entry, id: `AUD-${entries.length + 1}`, at: new Date().toISOString() };
  entries = [full, ...entries];
  listeners.forEach((l) => l());
  return full;
};

const subscribe = (l) => {
  listeners.add(l);
  return () => listeners.delete(l);
};

/** Live list (newest first), optionally filtered by area and/or subject. */
export const useAuditLog = (filter) => {
  const all = useSyncExternalStore(subscribe, () => entries);
  return filter ? all.filter((e) => (!filter.area || e.area === filter.area) && (!filter.subjectId || e.subjectId === filter.subjectId)) : all;
};

/** 'dd Mon yyyy, hh:mm AM' for audit columns. */
export const formatAuditTime = (iso) =>
  new Date(iso).toLocaleString('en-IN', { day: '2-digit', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' });
