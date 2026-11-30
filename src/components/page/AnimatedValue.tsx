import React, { useEffect, useMemo, useRef, useState } from 'react';
import { animate, useInView, useReducedMotion } from 'motion/react';

/**
 * Global KPI count-up. Drop it around any KPI number (or pass a pre-formatted string such as "₹82,000", "77.4%",
 * "14.8h", "~95 min", "1.2K", "3/7"): the first number in the text counts up from 0 to its real value, keeping the
 * surrounding prefix/suffix, the decimals and the thousands grouping. Anything that is not a plain figure
 * (dates, times like "10:30", words, React elements) is shown as is.
 *
 *  - Starts once per mount (page load / refresh / navigating back), when the value first scrolls into view.
 *  - Cards in a row start in sequence: the delay comes from the host card's --cc-i stagger index (see motion.css).
 *  - When the value changes later (filters, date range, client...) it tweens from what is shown to the new value.
 *  - Ordinary re-renders with the same value never restart it. Reduced motion shows the final value at once.
 */

interface Parsed {
  prefix: string;
  num: number;
  decimals: number;
  grouped: 'none' | 'us' | 'in';
  suffix: string;
}

const NUM_RE = /^(\D{0,3}?)(\d[\d,]*(?:\.\d+)?)([\s\S]*)$/;
const NOT_A_FIGURE_SUFFIX = /^(?:[-:.]\d|\s+(?:Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec)[a-z]*\b)/i;

export function parseFigure(text: string): Parsed | null {
  const m = NUM_RE.exec(text);
  if (!m) return null;
  const [, prefix, raw, suffix] = m;
  if (NOT_A_FIGURE_SUFFIX.test(suffix)) return null;
  const clean = raw.replace(/,/g, '');
  const num = Number(clean);
  if (!Number.isFinite(num)) return null;
  const decimals = clean.split('.')[1]?.length ?? 0;
  const grouped = !raw.includes(',') ? 'none' : /^\d{1,2}(,\d{2})+,\d{3}(\.|$)/.test(raw) ? 'in' : 'us';
  return { prefix, num, decimals, grouped, suffix };
}

const format = (p: Parsed, v: number) => {
  const opts = { minimumFractionDigits: p.decimals, maximumFractionDigits: p.decimals };
  if (p.grouped === 'none') return v.toFixed(p.decimals);
  return v.toLocaleString(p.grouped === 'in' ? 'en-IN' : 'en-US', opts);
};

const EASE = [0.22, 1, 0.36, 1] as const;

export const AnimatedValue: React.FC<{ value: React.ReactNode; className?: string; duration?: number }> = ({ value, className, duration = 0.85 }) => {
  const reduced = useReducedMotion();
  const ref = useRef<HTMLSpanElement>(null);
  const seen = useInView(ref, { once: true, amount: 0.1 });

  const text = typeof value === 'string' ? value : typeof value === 'number' ? String(value) : null;
  const parsed = useMemo(() => (text === null ? null : parseFigure(text)), [text]);
  const target = parsed?.num ?? 0;

  const [shown, setShown] = useState<number>(reduced ? target : 0);
  const shownRef = useRef(shown);
  shownRef.current = shown;
  const started = useRef(false);

  useEffect(() => {
    if (!parsed) return;
    if (reduced) {
      setShown(target);
      return;
    }
    if (!seen) return;
    let delay = 0;
    if (!started.current) {
      // First reveal: stagger with the host card's position in its row.
      const host = ref.current?.closest('.cc-card, .ops-tile, .cc-card-link, [data-kpi]');
      const i = host ? parseFloat(getComputedStyle(host).getPropertyValue('--cc-i')) || 0 : 0;
      delay = 0.12 + Math.min(i, 7) * 0.07;
      started.current = true;
    }
    const controls = animate(shownRef.current, target, {
      duration: delay > 0 ? duration : 0.7,
      delay,
      ease: EASE,
      onUpdate: (v) => setShown(v),
      onComplete: () => setShown(target),
    });
    return () => controls.stop();
  }, [target, seen, reduced, parsed, duration]);

  if (!parsed || text === null) return <>{value}</>;
  const done = shown === target;
  return (
    <span ref={ref} data-av className={className}>
      {done ? text : `${parsed.prefix}${format(parsed, shown)}${parsed.suffix}`}
    </span>
  );
};
