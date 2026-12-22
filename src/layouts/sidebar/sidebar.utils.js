/** Roles: no `roles` list means visible to everyone. */
export const isVisibleForRole = (roles, role) =>
  !roles || roles.length === 0 || (role !== undefined && roles.includes(role));

export const isItemActive = (item, currentView) => {
  if (item.children?.length) {
    return item.children.some((child) => isItemActive(child, currentView));
  }
  return (item.activeViews ?? [item.viewId]).includes(currentView);
};

/** An item shows a red dot while its notification count is above zero. */
export const hasNotification = (item, notifications) => {
  const selfNotify = Boolean(item.notify) && Number(notifications[item.notify] ?? 0) > 0;
  if (item.children?.length) {
    return selfNotify || item.children.some((child) => hasNotification(child, notifications));
  }
  return selfNotify;
};

const filterItemsByRole = (items, role) =>
  items
    .filter((item) => isVisibleForRole(item.roles, role))
    .map((item) =>
      item.children
        ? { ...item, children: filterItemsByRole(item.children, role) }
        : item
    )
    .filter((item) => !item.children || item.children.length > 0);

/** Applies role-based visibility; drops groups that end up empty. */
export const filterGroupsByRole = (groups, role) =>
  groups
    .filter((group) => isVisibleForRole(group.roles, role))
    .map((group) => ({ ...group, items: filterItemsByRole(group.items, role) }))
    .filter((group) => group.items.length > 0);

const findInItems = (items, currentView) => {
  for (const item of items) {
    if (item.children?.length) {
      const hit = findInItems(item.children, currentView);
      if (hit) return hit;
    } else if (isItemActive(item, currentView)) {
      return item;
    }
  }
  return null;
};

/** The menu item (and its group) that represents the given view, if any. */
export const findItemForView = (
  groups,
  currentView
) => {
  for (const group of groups) {
    const item = findInItems(group.items, currentView);
    if (item) return { group, item };
  }
  return null;
};
