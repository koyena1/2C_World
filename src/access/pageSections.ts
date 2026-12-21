/**
 * Registry of the sections on each page, keyed by the page's viewId (see layouts/sidebar/sidebar.config.ts).
 * Shown in User Settings > Menu so a Super Admin can hide individual sections per role; pages enforce it
 * with <AccessSection view=".." id=".."> / useVisibleTabs (src/access/sectionAccess.tsx).
 *
 * One file per sidebar area keeps the lists next to each other without merge clashes.
 */
import { OVERVIEW_TALENT_SECTIONS } from './sections/overviewTalent';
import { CLIENT_SECTIONS } from './sections/client';
import { WORKFORCE_SECTIONS } from './sections/workforce';
import { WORKSPACE_SECTIONS } from './sections/workspace';

export interface PageSectionDef {
  /** Stable id used in code (kebab-case). For tabbed pages, a tab's section id equals its tab value. */
  id: string;
  /** Name shown in Menu access. */
  label: string;
}

export type PageSectionRegistry = Record<string, PageSectionDef[]>;

export const PAGE_SECTIONS: PageSectionRegistry = {
  ...OVERVIEW_TALENT_SECTIONS,
  ...CLIENT_SECTIONS,
  ...WORKFORCE_SECTIONS,
  ...WORKSPACE_SECTIONS,
};
