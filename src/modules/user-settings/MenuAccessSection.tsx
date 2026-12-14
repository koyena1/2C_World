import React, { useState } from 'react';
import { Lock, RotateCcw, Save } from 'lucide-react';
import { SectionCard } from '../../components/page/SectionCard';
import { SIDEBAR_GROUPS } from '../../layouts/sidebar/sidebar.config';
import type { RoleDefinition, SystemRole } from '../../types/userSettings';

/** Menu items a role may see, by role name. Kept at module level so it survives switching tabs. `null` = nothing saved yet (everything visible). */
let savedAccess: Record<string, string[]> | null = null;

const MENU_ITEMS = SIDEBAR_GROUPS.flatMap((g) => g.items.map((i) => ({ id: i.viewId, label: i.label, group: g.id === 'standalone' ? 'Menu' : g.title })));
const ALL_IDS = MENU_ITEMS.map((m) => m.id);

const initial = (roles: RoleDefinition[]): Record<string, string[]> =>
  Object.fromEntries(roles.map((r) => [r.name, savedAccess?.[r.name] ?? ALL_IDS]));

/**
 * Menu Access (Dev HRMS: User Management > Menu): which sidebar menus each role can see.
 * Setting it here records the choice per role; the live sidebar follows it once role enforcement is switched on.
 */
export const MenuAccessSection: React.FC<{ roles: RoleDefinition[]; currentUserRole: SystemRole; onShowToast: (m: string) => void }> = ({ roles, currentUserRole, onShowToast }) => {
  const canEdit = currentUserRole === 'Super Admin';
  const [draft, setDraft] = useState<Record<string, string[]>>(() => initial(roles));
  const [roleName, setRoleName] = useState(roles[0]?.name ?? '');
  const picked = new Set(draft[roleName] ?? []);
  const dirty = JSON.stringify(draft[roleName] ?? []) !== JSON.stringify(savedAccess?.[roleName] ?? ALL_IDS);

  const toggle = (id: string) => {
    if (!canEdit) return;
    setDraft((d) => {
      const cur = new Set(d[roleName] ?? []);
      if (cur.has(id)) cur.delete(id);
      else cur.add(id);
      return { ...d, [roleName]: ALL_IDS.filter((x) => cur.has(x)) };
    });
  };
  const setGroup = (group: string, on: boolean) => {
    if (!canEdit) return;
    setDraft((d) => {
      const cur = new Set(d[roleName] ?? []);
      MENU_ITEMS.filter((m) => m.group === group).forEach((m) => (on ? cur.add(m.id) : cur.delete(m.id)));
      return { ...d, [roleName]: ALL_IDS.filter((x) => cur.has(x)) };
    });
  };
  const save = () => {
    savedAccess = { ...(savedAccess ?? {}), [roleName]: draft[roleName] ?? [] };
    onShowToast(`Menu access saved for ${roleName}.`);
  };
  const reset = () => setDraft((d) => ({ ...d, [roleName]: savedAccess?.[roleName] ?? ALL_IDS }));

  const groups = [...new Set(MENU_ITEMS.map((m) => m.group))];

  return (
    <SectionCard
      title="Menu access"
      subtitle="Choose which menus each role sees in the sidebar"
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
        {groups.map((group) => {
          const items = MENU_ITEMS.filter((m) => m.group === group);
          const allOn = items.every((m) => picked.has(m.id));
          return (
            <div key={group} className="rounded-lg border p-3 [border-color:var(--cc-divider)]">
              <label className="flex items-center gap-2 cc-title text-xs font-bold mb-2">
                <input type="checkbox" checked={allOn} disabled={!canEdit} onChange={(e) => setGroup(group, e.target.checked)} aria-label={`All ${group} menus`} />
                {group}
              </label>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-1.5">
                {items.map((m) => (
                  <label key={m.id} className="flex items-center gap-2 text-xs cc-text rounded-md border px-2 py-1.5 [border-color:var(--cc-divider)]">
                    <input type="checkbox" checked={picked.has(m.id)} disabled={!canEdit} onChange={() => toggle(m.id)} />
                    <span className="min-w-0">{m.label}</span>
                  </label>
                ))}
              </div>
            </div>
          );
        })}
      </div>
      <p className="cc-muted text-[11px] mt-3">The sidebar still shows every menu to everyone until role enforcement is switched on.</p>
    </SectionCard>
  );
};
