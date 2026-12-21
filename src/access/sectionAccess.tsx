import React, { useSyncExternalStore } from 'react';
import { useRole } from '../context/RoleContext';

/**
 * Section-level page access (User Settings > Menu): per role, which sections of a page are hidden.
 *
 * Stored as HIDDEN keys ("<viewId>:<sectionId>") per role name, so a newly added section is visible by default.
 * The live app simulates the roles Admin / HR / HRBP; a role's settings apply when its name matches the
 * role chosen in Menu access (e.g. "Admin", "HR"). Persisted in localStorage.
 *
 * Page usage:
 *   <AccessSection view="dashboard" id="action-required"> ...section... </AccessSection>
 *   const tabs = useVisibleTabs('kyc', ALL_TABS);                  // tabs = { value: string }[]
 *   const show = useSectionVisible('directory', 'kpis');            // boolean
 * Every view/section id used in a page must be listed in src/access/pageSections.ts.
 */

const STORAGE_KEY = '2coms_section_access_v1';
type HiddenMap = Record<string, string[]>;

const load = (): HiddenMap => {
  try {
    const raw = typeof localStorage !== 'undefined' ? localStorage.getItem(STORAGE_KEY) : null;
    const parsed = raw ? JSON.parse(raw) : {};
    return parsed && typeof parsed === 'object' ? (parsed as HiddenMap) : {};
  } catch {
    return {};
  }
};

let hidden: HiddenMap = load();
const listeners = new Set<() => void>();
const subscribe = (fn: () => void) => {
  listeners.add(fn);
  return () => listeners.delete(fn);
};

export const sectionKey = (view: string, section: string) => `${view}:${section}`;

/** Hidden section keys for a role name (as listed in Menu access). */
export const getHiddenSections = (roleName: string): string[] => hidden[roleName] ?? [];

export const setHiddenSections = (roleName: string, keys: string[]) => {
  hidden = { ...hidden, [roleName]: [...new Set(keys)] };
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(hidden));
  } catch {
    /* storage unavailable: keep in memory */
  }
  listeners.forEach((fn) => fn());
};

const useHiddenMap = () => useSyncExternalStore(subscribe, () => hidden, () => hidden);

/** Whether the active role may see a section of a page. */
export const useSectionVisible = (view: string, section: string): boolean => {
  const { roleLabel } = useRole();
  const map = useHiddenMap();
  return !(map[roleLabel] ?? []).includes(sectionKey(view, section));
};

/** Section ids of a page that the active role may NOT see. */
export const useHiddenSectionIds = (view: string): Set<string> => {
  const { roleLabel } = useRole();
  const map = useHiddenMap();
  const prefix = `${view}:`;
  return new Set((map[roleLabel] ?? []).filter((k) => k.startsWith(prefix)).map((k) => k.slice(prefix.length)));
};

/** Filters a tab list ({ value }) to the tabs the active role may see; the tab's value is its section id. */
export const useVisibleTabs = <T extends { value: string }>(view: string, tabs: T[]): T[] => {
  const hiddenIds = useHiddenSectionIds(view);
  return tabs.filter((t) => !hiddenIds.has(t.value));
};

/** Renders its children only when the active role may see this section. */
export const AccessSection: React.FC<{ view: string; id: string; children: React.ReactNode }> = ({ view, id, children }) =>
  useSectionVisible(view, id) ? <>{children}</> : null;
