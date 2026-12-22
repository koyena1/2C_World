/**
 * KPI trend helpers. Pure functions over REAL data: nothing here invents a comparison.
 *
 * A trend compares a metric's value now with its value one period earlier. It can only be
 * built when the earlier value can be reconstructed from dated records (e.g. "candidates
 * registered on or before <date>"). Metrics that are just a snapshot of current state
 * (blockers, pending offers, ...) have no history, so they get no trend at all.
 */

export const PERIOD_DAYS = { day: 1, week: 7, month: 30 };
export const PERIOD_LABEL = {
  day: 'vs yesterday',
  week: 'vs last week',
  month: 'vs last month',
};

export const addDays = (iso, days) => {
  const d = new Date(`${iso.slice(0, 10)}T00:00:00`);
  d.setDate(d.getDate() + days);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
};

/** How many items have a date on or before `asOfIso` (the metric's value on that day). */
export const countAsOf = (items, dateOf, asOfIso) =>
  items.filter((item) => {
    const raw = dateOf(item);
    return Boolean(raw) && (raw).slice(0, 10) <= asOfIso;
  }).length;

/**
 * Trend of a cumulative count ("stock") that grows as dated events happen, e.g. total
 * candidates (by registration date). `items` must already be the set the card displays.
 */
export const stockTrend = (
  items,
  dateOf,
  referenceIso,
  period = 'month',
  higherIsBetter = true
) => ({
  current: countAsOf(items, dateOf, referenceIso),
  previous: countAsOf(items, dateOf, addDays(referenceIso, -PERIOD_DAYS[period])),
  period,
  higherIsBetter,
});

/**
 * Turns a TrendInput into something displayable, or null when a percentage would be
 * meaningless (no baseline, or non-finite numbers). Callers hide the indicator on null.
 */
export const computeTrend = ({ current, previous, previousHigh, period, higherIsBetter = true }) => {
  if (!Number.isFinite(current) || !Number.isFinite(previous) || previous < 0) return null;

  // Bounded baseline: report only the change that holds anywhere inside the range.
  if (previousHigh !== undefined && previousHigh !== previous) {
    const hi = computeTrend({ current, previous: previousHigh, period, higherIsBetter });
    const lowDirection = current > previous ? 'up' : current < previous ? 'down' : 'flat';
    if (!hi || hi.direction === 'flat' || lowDirection !== hi.direction) return null;
    // Up: the larger baseline gives the smaller (safe) rise. Down: the smaller baseline does.
    const safe = hi.direction === 'up' ? hi : computeTrend({ current, previous, period, higherIsBetter });
    return safe ? { ...safe, text: `≥${safe.text}` } : null;
  }

  // Nothing existed a month ago: a percentage is undefined, so report the real absolute change.
  if (previous === 0) {
    if (current === 0) return null;
    const outcome = higherIsBetter === null ? 'neutral' : (current > 0) === higherIsBetter ? 'good' : 'bad';
    return { percent: Infinity, direction: 'up', outcome, text: `+${current} new` };
  }

  const percent = ((current - previous) / previous) * 100;
  const flat = percent === 0;
  const rounded = Math.round(percent);
  const sign = percent > 0 ? '+' : '-';
  // Never print "0%" next to an arrow: small changes keep one decimal, tiny ones read "<0.1%".
  const text = flat
    ? '0%'
    : Math.abs(percent) < 0.1
    ? `${sign}<0.1%`
    : rounded === 0
    ? `${sign}${Math.abs(Math.round(percent * 10) / 10)}%`
    : `${rounded > 0 ? '+' : ''}${rounded}%`;

  const direction = flat ? 'flat' : percent > 0 ? 'up' : 'down';
  const outcome =
    flat || higherIsBetter === null ? 'neutral' : (percent > 0) === higherIsBetter ? 'good' : 'bad';

  return { percent, direction, outcome, text };
};
