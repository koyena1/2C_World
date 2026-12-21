import React, { useMemo, useState } from 'react';
import { ChevronRight, Lock, RotateCcw, Save } from 'lucide-react';
import { SectionCard } from '../../components/page/SectionCard';
import { SIDEBAR_GROUPS } from '../../layouts/sidebar/sidebar.config';
import type { SidebarItemConfig } from '../../layouts/sidebar/sidebar.types';
import type { RoleDefinition, SystemRole } from '../../types/userSettings';
import { PAGE_SECTIONS } from '../../access/pageSections';
import { getHiddenSections, sectionKey, setHiddenSections } from '../../access/sectionAccess';
import { cn } from '../../utils/cn';

/** Menu items a role may see, by role name. Kept at module level so it survives switching tabs. `null` = nothing saved yet (everything visible). */
let savedAccess: Record<string, string[]> | null = null;

interface PageNode {
  id: string;
  label: string;
  children: PageNode[];
}

const toNode = (i: SidebarItemConfig): PageNode => ({ id: i.viewId, label: i.label, children: (i.children ?? []).map(toNode) });

const GROUPS = SIDEBAR_GROUPS.map((g) => ({ title: g.id === 'standalone' ? 'Menu' : g.title, items: g.items.map(toNode) }));
const flatten = (n: PageNode): PageNode[] => [n, ...n.children.flatMap(flatten)];
const ALL_NODES = GROUPS.flatMap((g) => g.items.flatMap(flatten));
const ALL_IDS = ALL_NODES.map((n) => n.id);

const initialMenus = (roles: RoleDefinition[]): Record<string, string[]> =>
  Object.fromEntries(roles.map((r) => [r.name, savedAccess?.[r.name] ?? ALL_IDS]));
const initialHidden = (roles: RoleDefinition[]): Record<string, string[]> =>
  Object.fromEntries(roles.map((r) => [r.name, getHiddenSections(r.name)]));

const sameSet = (a: string[], b: string[]) => a.length === b.length && a.every((x) => b.includes(x));

/**
 * Menu Access (Dev HRMS: User Management > Menu): per role, which menus and pages appear and, inside each page,
 * which sections the role may see. Section choices apply to the live app for the matching role as soon as they
 * are saved (pages use <AccessSection>); the sidebar itself follows menu choices once role enforcement is on.
 */
export const MenuAccessSection: React.FC<{ roles: RoleDefinition[]; currentUserRole: SystemRole; onShowToast: (m: string) => void }> = ({ roles, currentUserRole, onShowToast }) => {
  const canEdit = currentUserRole === 'Super Admin';
  const [menus, setMenus] = useState<Record<string, string[]>>(() => initialMenus(roles));
  const [hidden, setHidden] = useState<Record<string, string[]>>(() => initialHidden(roles));
  const [roleName, setRoleName] = useState(roles[0]?.name ?? '');
  const [openPages, setOpenPages] = useState<Set<string>>(new Set());

  const picked = useMemo(() => new Set(menus[roleName] ?? []), [menus, roleName]);
  const hiddenSet = useMemo(() => new Set(hidden[roleName] ?? []), [hidden, roleName]);
  const menusDirty = !sameSet(menus[roleName] ?? [], savedAccess?.[roleName] ?? ALL_IDS);
  const sectionsDirty = !sameSet(hidden[roleName] ?? [], getHiddenSections(roleName));
  const dirty = menusDirty || sectionsDirty;

  const updateMenus = (fn: (cur: Set<string>) => void) => {
    if (!canEdit) return;
    setMenus((d) => {
      const cur = new Set(d[roleName] ?? []);
      fn(cur);
      return { ...d, [roleName]: ALL_IDS.filter((x) => cur.has(x)) };
    });
  };
  const updateHidden = (fn: (cur: Set<string>) => void) => {
    if (!canEdit) return;
    setHidden((d) => {
      const cur = new Set(d[roleName] ?? []);
      fn(cur);
      return { ...d, [roleName]: [...cur] };
    });
  };

  /** A menu with sub-pages switches all of them; a sub-page switched on also switches its parent on. */
  const toggleNode = (node: PageNode, parent?: PageNode) =>
    updateMenus((cur) => {
      const on = !cur.has(node.id);
      flatten(node).forEach((n) => (on ? cur.add(n.id) : cur.delete(n.id)));
      if (on && parent) cur.add(parent.id);
      if (!on && parent && parent.children.every((c) => !cur.has(c.id))) cur.delete(parent.id);
    });
  const setGroup = (items: PageNode[], on: boolean) => updateMenus((cur) => items.flatMap(flatten).forEach((n) => (on ? cur.add(n.id) : cur.delete(n.id))));

  const toggleSection = (view: string, id: string) =>
    updateHidden((cur) => {
      const k = sectionKey(view, id);
      if (cur.has(k)) cur.delete(k);
      else cur.add(k);
    });
  const setAllSections = (view: string, on: boolean) =>
    updateHidden((cur) => (PAGE_SECTIONS[view] ?? []).forEach((s) => (on ? cur.delete(sectionKey(view, s.id)) : cur.add(sectionKey(view, s.id)))));

  const togglePageOpen = (id: string) =>
    setOpenPages((s) => {
      const next = new Set(s);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });

  const save = () => {
    savedAccess = { ...(savedAccess ?? {}), [roleName]: menus[roleName] ?? [] };
    setHiddenSections(roleName, hidden[roleName] ?? []);
    onShowToast(`Menu and section access saved for ${roleName}.`);
  };
  const reset = () => {
    setMenus((d) => ({ ...d, [roleName]: savedAccess?.[roleName] ?? ALL_IDS }));
    setHidden((d) => ({ ...d, [roleName]: getHiddenSections(roleName) }));
  };

  /** One page row: menu checkbox, and (when the page has registered sections) an expandable section list. */
  const renderPage = (node: PageNode, parent?: PageNode) => {
    const sections = PAGE_SECTIONS[node.id] ?? [];
    const visibleCount = sections.filter((s) => !hiddenSet.has(sectionKey(node.id, s.id))).length;
    const open = openPages.has(node.id);
    const menuOn = picked.has(node.id);
    return (
      <div key={node.id} className="rounded-md border [border-color:var(--cc-divider)] bg-[color:var(--cc-card-bg)]">
        <div className="flex items-center gap-2 px-2 py-1.5 text-xs">
          <label className="flex items-center gap-2 min-w-0 flex-1 cc-text cursor-pointer">
            <input type="checkbox" checked={menuOn} disabled={!canEdit} onChange={() => toggleNode(node, parent)} />
            <span className="min-w-0 truncate font-medium">{node.label}</span>
          </label>
          {sections.length > 0 && (
            <button
              type="button"
              onClick={() => togglePageOpen(node.id)}
              aria-expanded={open}
              aria-label={`${open ? 'Hide' : 'Show'} sections of ${node.label}`}
              className={cn(
                'inline-flex items-center gap-1 h-6 px-2 rounded-full text-[11px] font-semibold tabular-nums cursor-pointer transition-colors',
                visibleCount < sections.length ? 'tone-warn tone-chip' : 'cc-accent-chip'
              )}
            >
              {visibleCount}/{sections.length} sections
              <ChevronRight className={cn('w-3 h-3 transition-transform', open && 'rotate-90')} aria-hidden />
            </button>
          )}
        </div>
        {open && sections.length > 0 && (
          <div className={cn('border-t [border-color:var(--cc-divider)] px-2.5 py-2', !menuOn && 'opacity-60')}>
            <div className="flex items-center justify-between gap-2 mb-1.5">
              <span className="cc-muted text-[10px] font-semibold uppercase tracking-wide">Sections on this page</span>
              <span className="flex gap-2">
                <button type="button" className="text-[11px] font-semibold text-[color:var(--cc-accent)] hover:underline disabled:opacity-40 disabled:no-underline cursor-pointer" disabled={!canEdit} onClick={() => setAllSections(node.id, true)}>
                  All
                </button>
                <button type="button" className="text-[11px] font-semibold text-[color:var(--cc-accent)] hover:underline disabled:opacity-40 disabled:no-underline cursor-pointer" disabled={!canEdit} onClick={() => setAllSections(node.id, false)}>
                  None
                </button>
              </span>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-1">
              {sections.map((s) => (
                <label key={s.id} className="flex items-center gap-2 text-[11px] cc-text rounded px-1.5 py-1 hover:bg-[color:var(--cc-row-hover)] cursor-pointer">
                  <input type="checkbox" checked={!hiddenSet.has(sectionKey(node.id, s.id))} disabled={!canEdit} onChange={() => toggleSection(node.id, s.id)} />
                  <span className="min-w-0">{s.label}</span>
                </label>
              ))}
            </div>
            {!menuOn && <p className="cc-muted text-[10px] mt-1.5">This page is switched off for {roleName}, so its sections are not shown either.</p>}
          </div>
        )}
      </div>
    );
  };

  return (
    <SectionCard
      title="Menu access"
      subtitle="Choose which menus, pages and page sections each role sees"
      action={
        <div className="flex gap-2 [&>.cc-btn]:flex-1 sm:[&>.cc-btn]:flex-none">
          <button type="button" className="cc-btn cc-btn-secondary" onClick={reset} disabled={!dirty}>
            <RotateCcw className="w-3.5 h-3.5" /> Reset
          </button>
          <button type="button" className="cc-btn cc-btn-primary" onClick={save} disabled={!canEdit || !dirty}>
            <Save className="w-3.5 h-3.5" /> Save
          </button>
        </div>
      }
    >
      {!canEdit && (
        <p className="cc-muted text-xs mb-3 flex items-center gap-1.5">
          <Lock className="w-3.5 h-3.5" /> View only: Super Admin can change menu access.
        </p>
      )}
      <div className="flex flex-wrap items-center gap-2 mb-4" role="tablist" aria-label="Role">
        {roles.map((r) => (
          <button
            key={r.id}
            type="button"
            role="tab"
            aria-selected={r.name === roleName}
            onClick={() => setRoleName(r.name)}
            className={`cc-btn ${r.name === roleName ? 'cc-btn-primary' : 'cc-btn-secondary'}`}
          >
            {r.name}
          </button>
        ))}
      </div>
      <div className="space-y-4">
        {GROUPS.map((group) => {
          const nodes = group.items.flatMap(flatten);
          const allOn = nodes.every((n) => picked.has(n.id));
          return (
            <div key={group.title} className="rounded-lg border p-3 [border-color:var(--cc-divider)]">
              <label className="flex items-center gap-2 cc-title text-xs font-bold mb-2">
                <input type="checkbox" checked={allOn} disabled={!canEdit} onChange={(e) => setGroup(group.items, e.target.checked)} aria-label={`All ${group.title} menus`} />
                {group.title}
              </label>
              <div className="space-y-2">
                {group.items.map((item) =>
                  item.children.length ? (
                    <div key={item.id} className="rounded-md border p-2 [border-color:var(--cc-divider)] bg-[color:var(--cc-row-hover)]">
                      <label className="flex items-center gap-2 cc-title text-xs font-semibold mb-1.5 cursor-pointer">
                        <input type="checkbox" checked={picked.has(item.id)} disabled={!canEdit} onChange={() => toggleNode(item)} />
                        {item.label}
                        <span className="cc-muted font-normal">· {item.children.length} pages</span>
                      </label>
                      <div className="grid grid-cols-1 lg:grid-cols-2 gap-1.5 items-start">
                        {item.children.map((child) => renderPage(child, item))}
                      </div>
                    </div>
                  ) : (
                    <div key={item.id} className="lg:w-1/2 lg:pr-0.5">
                      {renderPage(item)}
                    </div>
                  )
                )}
              </div>
            </div>
          );
        })}
      </div>
      <p className="cc-muted text-[11px] mt-3">
        Section choices take effect as soon as they are saved, for users signed in with the matching role (for example Admin or HR).
        The sidebar menus themselves still show to everyone until role enforcement is switched on.
      </p>
    </SectionCard>
  );
};
