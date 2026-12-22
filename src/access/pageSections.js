/**
 * Registry of the sections on each page, keyed by the page's viewId (see layouts/sidebar/sidebar.config.js).
 * Shown in User Settings > Menu so a Super Admin can hide individual sections per role; pages enforce it
 * with <AccessSection view=".." id=".."> / useVisibleTabs (src/access/sectionAccess.jsx).
 *
 * One file per sidebar area keeps the lists next to each other without merge clashes.
 */
import { OVERVIEW_TALENT_SECTIONS } from './sections/overviewTalent';
import { CLIENT_SECTIONS } from './sections/client';
import { WORKFORCE_SECTIONS } from './sections/workforce';
import { WORKSPACE_SECTIONS } from './sections/workspace';

export const PAGE_SECTIONS = {
  ...OVERVIEW_TALENT_SECTIONS,
  ...CLIENT_SECTIONS,
  ...WORKFORCE_SECTIONS,
  ...WORKSPACE_SECTIONS,
};
