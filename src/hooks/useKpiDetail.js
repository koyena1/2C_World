import { useCallback, useState } from 'react';

/**
 * Which KPI card (if any) currently has its detail table open on a page.
 * Clicking the same card again closes it; opening another one switches the table.
 */
export const useKpiDetail = () => {
  const [activeId, setActiveId] = useState(null);
  const toggle = useCallback((id) => setActiveId((cur) => (cur === id ? null : id)), []);
  const close = useCallback(() => setActiveId(null), []);
  return { activeId, toggle, close, isActive: (id) => activeId === id };
};
