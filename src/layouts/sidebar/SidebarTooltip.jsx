import { useEffect, useRef, useState } from 'react';
import { sidebarStyles } from './sidebar.styles';

/**
 * Fixed-position tooltip: positioned from the trigger's bounding box so it is
 * never clipped by the sidebar's scroll/overflow container.
 */
export const SidebarTooltip = ({ label, detail, enabled, children }) => {
  const triggerRef = useRef(null);
  const [pos, setPos] = useState(null);

  const show = () => {
    if (!enabled || !triggerRef.current) return;
    const rect = triggerRef.current.getBoundingClientRect();
    setPos({ top: rect.top + rect.height / 2, left: rect.right + 12 });
  };
  const hide = () => setPos(null);

  useEffect(() => {
    if (!enabled) setPos(null);
  }, [enabled]);

  return (
    <div
      ref={triggerRef}
      className="relative"
      onMouseEnter={show}
      onMouseLeave={hide}
      onFocus={show}
      onBlur={hide}
    >
      {children}
      {enabled && pos && (
        <span role="tooltip" style={{ top: pos.top, left: pos.left }} className={sidebarStyles.tooltip}>
          {label}
          {detail && <span className={sidebarStyles.tooltipDetail}>{detail}</span>}
        </span>
      )}
    </div>
  );
};
