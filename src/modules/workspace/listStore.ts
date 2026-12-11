import { useSyncExternalStore } from 'react';

/** Tiny in-memory list store shared by the workspace pages (same pattern as the other module stores: no backend, state lives for the session). */
export interface ListStore<T extends { id: string }> {
  use: () => T[];
  get: () => T[];
  add: (item: T) => void;
  update: (id: string, patch: Partial<T>) => void;
  remove: (id: string) => void;
  replace: (items: T[]) => void;
  nextId: (prefix: string) => string;
}

export function createListStore<T extends { id: string }>(seed: T[]): ListStore<T> {
  let items = seed;
  let counter = seed.length;
  const listeners = new Set<() => void>();
  const emit = () => listeners.forEach((l) => l());
  const subscribe = (l: () => void) => {
    listeners.add(l);
    return () => listeners.delete(l);
  };
  const get = () => items;
  return {
    use: () => useSyncExternalStore(subscribe, get, get),
    get,
    add: (item) => {
      items = [item, ...items];
      emit();
    },
    update: (id, patch) => {
      items = items.map((i) => (i.id === id ? { ...i, ...patch } : i));
      emit();
    },
    remove: (id) => {
      items = items.filter((i) => i.id !== id);
      emit();
    },
    replace: (next) => {
      items = next;
      emit();
    },
    nextId: (prefix) => `${prefix}-${String(++counter + 100).padStart(4, '0')}`,
  };
}

export const today = () => new Date().toISOString().slice(0, 10);
export type MasterStatus = 'Active' | 'Inactive';
