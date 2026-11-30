import React from 'react';
import type { Tone } from '../../modules/dashboard/command-center/types';

export interface DonutSlice {
  key: string;
  label: string;
  count: number;
  tone: Tone;
}

interface DonutChartProps {
  slices: DonutSlice[];
  total: number;
  /** Small caption under the total in the centre of the ring. */
  caption: string;
  ariaLabel: string;
}

const RADIUS = 38;
const CIRCUMFERENCE = 2 * Math.PI * RADIUS;

/** Shared SVG donut + legend (Dashboard joining status, Bulk Import categories, ...). No chart library needed. */
const DURATION_MS = 1000;
const easeOutCubic = (t: number) => 1 - Math.pow(1 - t, 3);
const prefersReducedMotion = () =>
  typeof window !== 'undefined' && typeof window.matchMedia === 'function' && window.matchMedia('(prefers-reduced-motion: reduce)').matches;

export const DonutChart: React.FC<DonutChartProps> = ({ slices, total, caption, ariaLabel }) => {
  // Entrance animation runs once per mount (i.e. every page load/refresh); re-renders never restart it.
  const [progress, setProgress] = React.useState<number>(() => (prefersReducedMotion() ? 1 : 0));
  const [entered, setEntered] = React.useState<boolean>(() => prefersReducedMotion());

  React.useEffect(() => {
    if (prefersReducedMotion()) {
      setProgress(1);
      setEntered(true);
      return;
    }
    let raf = 0;
    let start: number | null = null;
    const tick = (now: number) => {
      if (start === null) start = now;
      const t = Math.min((now - start) / DURATION_MS, 1);
      setProgress(easeOutCubic(t));
      if (t < 1) raf = requestAnimationFrame(tick);
    };
    const fadeRaf = requestAnimationFrame(() => setEntered(true));
    raf = requestAnimationFrame(tick);
    return () => {
      cancelAnimationFrame(raf);
      cancelAnimationFrame(fadeRaf);
    };
  }, []);

  // Arc length revealed so far; segments fill in order until the full ring is formed.
  const revealed = progress * CIRCUMFERENCE;
  const shownTotal = Math.round(total * progress);
  let offset = 0;
  return (
    <div className="flex flex-col sm:flex-row items-center gap-4">
      <div
        className="relative w-28 h-28 shrink-0"
        style={{
          opacity: entered ? 1 : 0,
          transform: entered ? 'scale(1)' : 'scale(0.92)',
          transition: prefersReducedMotion() ? 'none' : 'opacity 500ms ease-out, transform 700ms cubic-bezier(0.22, 1, 0.36, 1)',
          willChange: progress < 1 ? 'opacity, transform' : undefined,
        }}
      >
        <svg viewBox="0 0 100 100" className="w-full h-full -rotate-90" role="img" aria-label={ariaLabel}>
          <circle cx="50" cy="50" r={RADIUS} fill="none" strokeWidth="12" style={{ stroke: 'var(--cc-track)' }} />
          {total > 0 &&
            slices.map((s) => {
              const fullLength = (s.count / total) * CIRCUMFERENCE;
              const length = Math.max(0, Math.min(fullLength, revealed - offset));
              const circle = (
                <circle
                  key={s.key}
                  cx="50"
                  cy="50"
                  r={RADIUS}
                  fill="none"
                  strokeWidth="12"
                  strokeDasharray={`${length} ${CIRCUMFERENCE - length}`}
                  strokeDashoffset={-offset}
                  style={{ stroke: `var(--cc-${s.tone})` }}
                />
              );
              offset += fullLength;
              return circle;
            })}
        </svg>
        <div className="absolute inset-0 flex flex-col items-center justify-center">
          <span className="cc-title text-xl font-bold leading-none tabular-nums">{shownTotal}</span>
          <span className="cc-muted text-[10px] mt-1">{caption}</span>
        </div>
      </div>

      <ul className="space-y-1.5 text-xs w-full min-w-0">
        {slices.map((s) => (
          <li key={s.key} className={`tone-${s.tone} flex items-center gap-2`}>
            <span className="tone-fill w-2 h-2 rounded-full shrink-0" />
            <span className="cc-text flex-1 leading-tight">{s.label}</span>
            <span className="cc-title font-semibold tabular-nums">{s.count}</span>
          </li>
        ))}
      </ul>
    </div>
  );
};
