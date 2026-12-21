/**
 * Sidebar STYLING only: class-name maps. Sizes and colors come from the CSS
 * variables in styles/sidebar.css, so tweak those first; edit these maps to
 * change structure (borders, weights, shapes, the notification dot).
 */
export const sidebarStyles = {
  /* ---- Shell ---- */
  root:
    'app-sidebar relative z-20 hidden lg:flex flex-col shrink-0 sticky top-0 self-start ' +
    'h-screen overflow-hidden border-r border-[color:var(--sidebar-border)] text-[color:var(--sidebar-fg)]',
  /** Same sidebar rendered inside the mobile drawer (below md). */
  rootMobile:
    'app-sidebar relative flex flex-col h-full max-w-[85vw] border-r border-[color:var(--sidebar-border)] text-[color:var(--sidebar-fg)]',
  nav: 'flex-1 min-h-0 overflow-y-auto overflow-x-hidden',
  navExpanded: 'px-[var(--sidebar-padding-x)] py-[var(--sidebar-padding-y)] space-y-[var(--sidebar-group-gap)]',
  navCollapsed: 'py-[var(--sidebar-padding-y)] px-2 space-y-[var(--sidebar-gap)]',

  /* ---- Header ---- */
  header:
    'flex items-center shrink-0 h-[var(--sidebar-header-height)] border-b border-[color:var(--sidebar-border)]',
  headerExpanded: 'justify-start gap-3 px-[var(--sidebar-padding-x)]',
  headerCollapsed: 'justify-center',
  brand: 'flex items-center min-w-0',

  /* Logo <-> toggle swap: both layers share one slot and cross-fade on hover/focus */
  logoSlot:
    'group relative shrink-0 w-[var(--sidebar-logo-size)] h-[var(--sidebar-logo-size)]',
  logo:
    'absolute inset-0 rounded-lg overflow-hidden flex items-center justify-center font-bold text-sm shadow-sm ' +
    'bg-[color:var(--sidebar-logo-bg)] text-[color:var(--sidebar-logo-fg)] ' +
    'transition-all duration-200 ease-out group-hover:opacity-0 group-hover:scale-90 ' +
    'group-has-[:focus-visible]:opacity-0 group-has-[:focus-visible]:scale-90',
  logoStatic:
    'absolute inset-0 rounded-lg overflow-hidden flex items-center justify-center font-bold text-sm shadow-sm ' +
    'bg-[color:var(--sidebar-logo-bg)] text-[color:var(--sidebar-logo-fg)]',
  logoImage: 'w-full h-full object-contain select-none',
  /* Always-visible collapse button beside the logo (expanded sidebar) */
  toggleBeside:
    'ml-auto shrink-0 w-[var(--sidebar-toggle-size)] h-[var(--sidebar-toggle-size)] inline-flex items-center justify-center ' +
    'rounded-lg cursor-pointer border border-[color:var(--sidebar-pill-border)] bg-[color:var(--sidebar-pill-bg)] ' +
    'text-[color:var(--sidebar-fg)] transition-colors hover:bg-[color:var(--sidebar-hover-bg)] ' +
    'focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white',
  toggle:
    'absolute inset-0 inline-flex items-center justify-center rounded-lg cursor-pointer shadow-sm ' +
    'bg-[color:var(--sidebar-toggle-bg)] text-[color:var(--sidebar-toggle-fg)] ' +
    'opacity-0 scale-90 transition-all duration-200 ease-out ' +
    'group-hover:opacity-100 group-hover:scale-100 group-has-[:focus-visible]:opacity-100 group-has-[:focus-visible]:scale-100 ' +
    'active:scale-95 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white',
  brandTitle: 'text-[13px] font-bold leading-tight truncate',
  brandSubtitle: 'flex items-center gap-1.5 text-[11px] leading-tight truncate text-[color:var(--sidebar-fg-muted)]',
  liveDot: 'w-1.5 h-1.5 rounded-full shrink-0 animate-pulse bg-[color:var(--sidebar-live-dot)]',

  /* ---- Category Group (expanded) ---- */
  group: 'space-y-1',
  groupHeader:
    'w-full flex items-center justify-between gap-1.5 px-2 py-1.5 rounded-lg text-[10px] font-semibold ' +
    'uppercase tracking-[0.04em] cursor-pointer transition-colors focus-visible:outline-2 focus-visible:outline-white',
  groupHeaderIdle:
    'text-[color:var(--sidebar-heading-fg)] hover:text-[color:var(--sidebar-fg)] hover:bg-[color:var(--sidebar-hover-bg)]',
  groupChevron: 'w-3.5 h-3.5 shrink-0 transition-transform duration-200',
  /* Standalone (parent-less) items: full width, aligned with the group headers */
  topLevelItems: 'space-y-[var(--sidebar-gap)]',
  groupBody: 'grid transition-[grid-template-rows] duration-200 ease-out',
  groupChildren: 'space-y-0.5 pt-0.5',

  /* ---- Submenu (nested expandable item) ---- */
  submenuWrap: 'rounded-[var(--sidebar-radius)] transition-colors duration-200',
  submenuWrapOpen: 'bg-white/[0.06] border border-white/[0.12] p-1',
  submenuWrapClosed: 'border border-transparent',
  submenuHeader:
    'w-full flex items-center gap-2.5 h-[var(--sidebar-item-height)] px-2.5 rounded-[calc(var(--sidebar-radius)-2px)] border text-[13px] ' +
    'cursor-pointer transition-colors focus-visible:outline-2 focus-visible:outline-white',
  submenuHeaderOpen:
    'border-white/[0.12] bg-white/[0.08] font-semibold text-[color:var(--sidebar-fg)] hover:bg-[color:var(--sidebar-hover-bg)]',
  submenuHeaderIdle:
    'border-transparent bg-transparent font-medium text-[color:var(--sidebar-fg)]/90 ' +
    'hover:bg-[color:var(--sidebar-hover-bg)] hover:text-[color:var(--sidebar-fg)]',
  submenuChevron: 'w-4 h-4 shrink-0 text-[color:var(--sidebar-fg-muted)] transition-transform duration-200',
  submenuChildren: 'pl-3 pr-0.5 pt-1 pb-0.5 space-y-0.5',

  /* ---- Item (expanded) ---- */
  item:
    'w-full flex items-center gap-2.5 h-[var(--sidebar-item-height)] px-2.5 rounded-[calc(var(--sidebar-radius)-2px)] border text-[12.5px] ' +
    'cursor-pointer transition-colors focus-visible:outline-2 focus-visible:outline-white',
  itemActive:
    'border-[color:var(--sidebar-active-border)] bg-[color:var(--sidebar-active-bg)] font-semibold text-[color:var(--sidebar-fg)] shadow-sm',
  itemIdle:
    'border-transparent bg-transparent font-medium text-[color:var(--sidebar-fg)]/90 ' +
    'hover:bg-[color:var(--sidebar-hover-bg)] hover:text-[color:var(--sidebar-fg)]',
  itemIcon: 'w-[var(--sidebar-icon-size)] h-[var(--sidebar-icon-size)] shrink-0',
  itemLabel: 'flex-1 min-w-0 text-left leading-snug',

  /* ---- Item (collapsed, icon-only) ---- */
  collapsedItem:
    'relative w-full flex items-center justify-center h-[var(--sidebar-item-height-collapsed)] rounded-[var(--sidebar-radius)] border ' +
    'cursor-pointer transition-colors focus-visible:outline-2 focus-visible:outline-white',
  collapsedItemActive:
    'border-[color:var(--sidebar-active-border)] bg-[color:var(--sidebar-active-bg)] text-[color:var(--sidebar-fg)]',
  collapsedItemIdle:
    'border-[color:var(--sidebar-pill-border)] bg-[color:var(--sidebar-pill-bg)] text-[color:var(--sidebar-fg)] ' +
    'hover:bg-[color:var(--sidebar-hover-bg)] hover:border-[color:var(--sidebar-active-border)]',
  dot: 'absolute -top-1 -right-1 w-2 h-2 rounded-full ring-2 ring-[color:var(--sidebar-bg-from)] bg-[color:var(--sidebar-dot)]',
  collapsedDivider: 'my-2 border-t border-[color:var(--sidebar-border)]',

  /* ---- Tooltip ---- */
  tooltip:
    'fixed z-[60] -translate-y-1/2 pointer-events-none whitespace-nowrap rounded-md px-2.5 py-1.5 text-xs font-medium shadow-lg border border-white/15 ' +
    'bg-[color:var(--sidebar-tooltip-bg)] text-[color:var(--sidebar-tooltip-fg)]',
  tooltipDetail: 'ml-2 text-[10px] font-bold opacity-70',

  /* ---- Footer ---- */
  footer: 'shrink-0 border-t border-[color:var(--sidebar-border)]',
  footerExpanded: 'p-3 space-y-2',
  footerCollapsed: 'py-3 flex justify-center',
  userCard: 'flex items-center gap-2.5 min-w-0',
  avatar:
    'w-10 h-10 shrink-0 rounded-full flex items-center justify-center text-xs font-bold ' +
    'bg-[color:var(--sidebar-avatar-bg)] text-[color:var(--sidebar-avatar-fg)] ring-2 ring-white/30',
  userName: 'text-[13px] font-semibold leading-tight truncate',
  userEmail: 'text-[11px] leading-tight truncate text-[color:var(--sidebar-fg-muted)]',
  roleChip:
    'inline-flex items-center gap-1 mt-1 px-2 py-0.5 rounded-full border border-[color:var(--sidebar-pill-border)] ' +
    'bg-[color:var(--sidebar-pill-bg)] text-[10px] font-semibold',
  version: 'text-[10px] truncate text-[color:var(--sidebar-heading-fg)]',
} as const;
