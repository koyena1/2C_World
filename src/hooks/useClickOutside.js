import { useEffect } from 'react';

/** Calls `onOutside` when a pointer press happens outside `ref` (only while `enabled`). */
export const useClickOutside = (
  ref,
  onOutside,
  enabled = true
) => {
  useEffect(() => {
    if (!enabled) return;

    const handlePointerDown = (event) => {
      if (ref.current && !ref.current.contains(event.target)) onOutside();
    };

    document.addEventListener('pointerdown', handlePointerDown);
    return () => document.removeEventListener('pointerdown', handlePointerDown);
  }, [ref, onOutside, enabled]);
};
