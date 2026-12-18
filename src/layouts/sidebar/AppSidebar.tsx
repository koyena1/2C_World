import React, { useMemo, useState } from 'react';
import { useProfileOverrides } from '../../hooks/useProfileOverrides';
import { useSidebarCollapse } from '../../hooks/useSidebarCollapse';
import { cn } from '../../utils/cn';
import { SidebarFooter } from './SidebarFooter';
import { SidebarGroup } from './SidebarGroup';
import { SidebarHeader } from './SidebarHeader';
import { SidebarItem, SidebarSubmenu } from './SidebarItem';
import {
  DEFAULT_SIDEBAR_USER_KEY,
  SIDEBAR_BRANDING,
  SIDEBAR_GROUPS,
  SIDEBAR_TOGGLE_MODE,
  SIDEBAR_USERS,
  type SidebarToggleMode,
} from './sidebar.config';
import { sidebarStyles as s } from './sidebar.styles';
import type {
  SidebarNotifications,
  SidebarBranding,
  SidebarGroupConfig,
  SidebarItemConfig,
  SidebarUser,
} from './sidebar.types';
import { filterGroupsByRole, hasNotification, isItemActive } from './sidebar.utils';

export interface AppSidebarProps {
  currentView: string;
  /** `keepOpen` asks a host that closes on navigation (the mobile drawer) to stay open. */
  onNavigate: (view: string, options?: { keepOpen?: boolean }) => void;
  /** Active role (admin / hr / candidate …). Drives role-based visibility and the footer user. */
  role?: string;
  /** Pending / unresolved item counts per module, e.g. { pendingKyc: 3 }. A module shows a red dot while its count is above zero. */
  notifications?: SidebarNotifications;
  /** Optional overrides: reuse the sidebar with different content. */
  groups?: SidebarGroupConfig[];
  branding?: SidebarBranding;
  users?: Record<string, SidebarUser>;
  /** Where the collapse button sits while expanded (see sidebar.config.ts). */
  toggleMode?: SidebarToggleMode;
  /** Controlled mode. Omit to let the sidebar manage (and remember) its own state. */
  collapsed?: boolean;
  onCollapsedChange?: (collapsed: boolean) => void;
  /** Render as the mobile drawer: always expanded, the header toggle closes the drawer. */
  mobile?: boolean;
  onMobileClose?: () => void;
}

export const AppSidebar: React.FC<AppSidebarProps> = ({
  currentView,
  onNavigate,
  role,
  notifications = {},
  groups = SIDEBAR_GROUPS,
  branding = SIDEBAR_BRANDING,
  users = SIDEBAR_USERS,
  toggleMode = SIDEBAR_TOGGLE_MODE,
  collapsed: controlledCollapsed,
  onCollapsedChange,
  mobile = false,
  onMobileClose,
}) => {
  const own = useSidebarCollapse();
  const isControlled = controlledCollapsed !== undefined;
  const collapsed = mobile ? false : isControlled ? controlledCollapsed : own.collapsed;

  const handleToggle = () => {
    if (mobile) onMobileClose?.();
    else if (isControlled) onCollapsedChange?.(!collapsed);
    else {
      own.toggle();
      onCollapsedChange?.(!collapsed);
    }
  };

  // Idempotent "open the rail" (unlike the toggle, it can never collapse an expanded sidebar).
  const expand = () => {
    if (mobile || !collapsed) return;
    if (isControlled) onCollapsedChange?.(false);
    else {
      own.setCollapsed(false);
      onCollapsedChange?.(false);
    }
  };

  const visibleGroups = useMemo(() => filterGroupsByRole(groups, role), [groups, role]);

  // Category open/closed state: each category is independently expandable and collapsible.
  const [openGroups, setOpenGroups] = useState<Record<string, boolean>>(() =>
    Object.fromEntries(
      groups.map((g) => [g.id, (g.defaultOpen ?? true) || g.items.some((i) => isItemActive(i, currentView))])
    )
  );

  // Submenu open/closed state (e.g. Candidate Directory, Client Directory, Workspace & Setup).
  const [openSubmenus, setOpenSubmenus] = useState<Record<string, boolean>>(() => {
    const entries: Array<[string, boolean]> = [];
    for (const g of groups) {
      for (const item of g.items) {
        if (item.children?.length) {
          entries.push([item.id, (item.defaultOpen ?? false) || isItemActive(item, currentView)]);
        }
      }
    }
    return Object.fromEntries(entries);
  });

  const userKey = users[role ?? DEFAULT_SIDEBAR_USER_KEY] ? (role ?? DEFAULT_SIDEBAR_USER_KEY) : DEFAULT_SIDEBAR_USER_KEY;
  const baseUser = users[userKey];
  const { edits, save: saveProfile } = useProfileOverrides(userKey);
  // Name / email can be edited from the profile dialog; everything else comes from the config.
  const user = edits ? { ...baseUser, name: edits.name, email: edits.email } : baseUser;

  const handleGroupToggle = (group: SidebarGroupConfig) => {
    setOpenGroups((prev) => ({ ...prev, [group.id]: !(prev[group.id] ?? true) }));
  };

  const handleSubmenuToggle = (item: SidebarItemConfig) => {
    setOpenSubmenus((prev) => ({ ...prev, [item.id]: !prev[item.id] }));
  };

  const renderLeafItem = (group: SidebarGroupConfig, item: SidebarItemConfig, parentSubmenu?: SidebarItemConfig) => (
    <SidebarItem
      key={item.id}
      item={item}
      active={isItemActive(item, currentView)}
      collapsed={collapsed}
      notify={hasNotification(item, notifications)}
      onClick={() => {
        if (collapsed) {
          setOpenGroups((prev) => ({ ...prev, [group.id]: true }));
          if (parentSubmenu) {
            setOpenSubmenus((prev) => ({ ...prev, [parentSubmenu.id]: true }));
          }
          expand();
        }
        onNavigate(item.viewId);
      }}
    />
  );

  const renderExpandedEntry = (group: SidebarGroupConfig, item: SidebarItemConfig) => {
    if (item.children?.length) {
      return (
        <SidebarSubmenu
          key={item.id}
          item={item}
          open={openSubmenus[item.id] ?? false}
          active={isItemActive(item, currentView)}
          notify={hasNotification(item, notifications)}
          onToggle={() => handleSubmenuToggle(item)}
        >
          {item.children.map((child) => renderLeafItem(group, child, item))}
        </SidebarSubmenu>
      );
    }
    return renderLeafItem(group, item);
  };

  const renderCollapsedEntry = (group: SidebarGroupConfig, item: SidebarItemConfig) => {
    if (item.children?.length) {
      const firstChild = item.children[0];
      return (
        <SidebarItem
          key={item.id}
          item={item}
          active={isItemActive(item, currentView)}
          collapsed
          notify={hasNotification(item, notifications)}
          onClick={() => {
            setOpenGroups((prev) => ({ ...prev, [group.id]: true }));
            setOpenSubmenus((prev) => ({ ...prev, [item.id]: true }));
            expand();
            if (firstChild) onNavigate(firstChild.viewId);
          }}
        />
      );
    }
    return renderLeafItem(group, item);
  };

  return (
    <aside className={mobile ? s.rootMobile : s.root} data-collapsed={collapsed} aria-label="Sidebar">
      <SidebarHeader collapsed={collapsed} onToggle={handleToggle} branding={branding} toggleMode={toggleMode} />

      <nav aria-label="Main navigation" className={s.nav}>
        {/* key remounts the list on mode change so it fades in while the width animates */}
        <div
          key={collapsed ? 'collapsed' : 'expanded'}
          className={cn('sidebar-fade-in', collapsed ? s.navCollapsed : s.navExpanded)}
        >
          {collapsed
            ? visibleGroups.map((group, idx) => (
                <React.Fragment key={group.id}>
                  {idx > 0 && <div className={s.collapsedDivider} role="separator" />}
                  {group.items.map((item) => renderCollapsedEntry(group, item))}
                </React.Fragment>
              ))
            : visibleGroups.map((group) =>
                group.permanent ? (
                  <div key={group.id} className={s.topLevelItems}>
                    {group.items.map((item) => renderExpandedEntry(group, item))}
                  </div>
                ) : (
                  <SidebarGroup
                    key={group.id}
                    group={group}
                    open={openGroups[group.id] ?? true}
                    active={group.items.some((i) => isItemActive(i, currentView))}
                    notify={group.items.some((i) => hasNotification(i, notifications))}
                    onToggle={() => handleGroupToggle(group)}
                  >
                    {group.items.map((item) => renderExpandedEntry(group, item))}
                  </SidebarGroup>
                )
              )}
        </div>
      </nav>

      <SidebarFooter collapsed={collapsed} user={user} branding={branding} onSaveProfile={saveProfile} />
    </aside>
  );
};
