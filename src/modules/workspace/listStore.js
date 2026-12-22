import { useSyncExternalStore } from 'react';

export function createListStore(seed) {
  let items = seed;
  let counter = seed.length;
  const listeners = new Set();
  const emit = () => listeners.forEach((l) => l());
  const subscribe = (l) => {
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
