import { createContext, useContext, useMemo, useState } from 'react';
import { presetRange, todayIso } from './dateRange';

const DashboardDateContext = createContext(null);

/** The single date filter of the dashboard: the header picker writes it, every dashboard section reads it. Defaults to today. */
export const DashboardDateProvider = ({ children }) => {
  const [state, setState] = useState(() => ({ preset: 'today', range: presetRange('today') }));
  // "Today" is re-read from the system clock, so it is still correct if the page stays open past midnight.
  const day = todayIso();
  const value = useMemo(
    () => ({
      preset: state.preset,
      range: state.preset === 'today' ? presetRange('today', day) : state.range,
      setRange: (preset, range) => setState({ preset, range }),
    }),
    [state, day]
  );
  return <DashboardDateContext.Provider value={value}>{children}</DashboardDateContext.Provider>;
};

export const useDashboardDate = () => {
  const ctx = useContext(DashboardDateContext);
  if (!ctx) throw new Error('useDashboardDate must be used inside DashboardDateProvider');
  return ctx;
};
