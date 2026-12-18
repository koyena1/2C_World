import React from 'react';
import { ChevronDown } from 'lucide-react';
import { cn } from '../../utils/cn';
import { sidebarStyles as s } from './sidebar.styles';
import type { SidebarGroupConfig } from './sidebar.types';

interface SidebarGroupProps {
  group: SidebarGroupConfig;
  open: boolean;
  /** One of this group's pages is the current page. */
  active?: boolean;
  /** A page inside this group has pending items. */
  notify?: boolean;
  onToggle: () => void;
  children: React.ReactNode;
}

/** Expandable category section header with its items (expanded sidebar only). */
export const SidebarGroup: React.FC<SidebarGroupProps> = ({ group, open, active = false, notify = false, onToggle, children }) => {
  const bodyId = `sidebar-group-${group.id}`;

  return (
    <div className={s.group}>
      <button
        type="button"
        onClick={onToggle}
        aria-expanded={open}
        aria-controls={bodyId}
        aria-current={active && !open ? 'page' : undefined}
        className={cn(s.groupHeader, s.groupHeaderIdle, active && !open && 'text-[color:var(--sidebar-fg)]')}
      >
        <span className="flex items-center gap-1.5 min-w-0 truncate">
          <span className="truncate">{group.title}</span>
          {notify && !open && <span className="w-1.5 h-1.5 rounded-full shrink-0 bg-[color:var(--sidebar-dot)]" aria-hidden />}
        </span>
        <ChevronDown className={cn(s.groupChevron, open ? 'rotate-0' : '-rotate-90')} />
      </button>

      <div id={bodyId} className={cn(s.groupBody, open ? 'grid-rows-[1fr]' : 'grid-rows-[0fr]')}>
        <div className="overflow-hidden">
          <div className={s.groupChildren}>{children}</div>
        </div>
      </div>
    </div>
  );
};
