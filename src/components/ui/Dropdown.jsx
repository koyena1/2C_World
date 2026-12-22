import { useCallback, useEffect, useId, useRef, useState } from 'react';
import { useClickOutside } from '../../hooks/useClickOutside';
import { cn } from '../../utils/cn';

/**
 * Small anchored popover. Closes on outside press, Escape, or via `close()`;
 * Escape returns focus to the trigger. Colors come from the --popover-* tokens.
 */
export const Dropdown = ({
  trigger,
  children,
  align = 'right',
  label,
  className,
  panelClassName,
}) => {
  const [open, setOpen] = useState(false);
  const rootRef = useRef(null);
  const triggerRef = useRef(null);
  const panelId = useId();

  const close = useCallback(() => setOpen(false), []);
  useClickOutside(rootRef, close, open);

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e) => {
      if (e.key === 'Escape') {
        setOpen(false);
        triggerRef.current?.focus();
      }
    };
    document.addEventListener('keydown', onKeyDown);
    return () => document.removeEventListener('keydown', onKeyDown);
  }, [open]);

  return (
    <div ref={rootRef} className={cn('relative', className)}>
      {trigger(
        {
          ref: triggerRef,
          onClick: () => setOpen((prev) => !prev),
          'aria-expanded': open,
          'aria-haspopup': 'true',
          'aria-controls': panelId,
        },
        { open }
      )}

      {open && (
        <div
          id={panelId}
          role="region"
          aria-label={label}
          className={cn(
            'dropdown-pop absolute top-full mt-2 z-40 min-w-[13rem] max-w-[calc(100vw-2rem)] rounded-xl border p-2',
            'bg-[color:var(--popover-bg)] text-[color:var(--popover-fg)] border-[color:var(--popover-border)]',
            'shadow-[var(--popover-shadow)]',
            align === 'right' ? 'right-0 origin-top-right' : 'left-0 origin-top-left',
            panelClassName
          )}
        >
          {typeof children === 'function' ? children({ close }) : children}
        </div>
      )}
    </div>
  );
};
