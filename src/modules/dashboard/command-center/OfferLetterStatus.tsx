import React, { useState } from 'react';
import { FileSignature } from 'lucide-react';
import { SectionCard } from './shared';

/**
 * Offer Letter Status: a full pie in shades of the theme blue; each slice is sized by its count.
 * Hovering a slice or its legend row pops the slice outward, a bit bigger, and shows its figures.
 * Dummy display figures (double-digit), like the Overview cards.
 */
type SliceKey = 'not-sent' | 'sent' | 'signed' | 'sent-not-signed';

interface Slice {
  key: SliceKey;
  label: string;
  count: number;
  /** CSS variable with the slice colour (light / dark values in design-system.css). */
  color: string;
}

const SLICES: Slice[] = [
  { key: 'not-sent', label: 'Offer Letter Not Sent', count: 14, color: 'var(--offer-not-sent)' },
  { key: 'sent', label: 'Offer Letter Sent', count: 44, color: 'var(--offer-sent)' },
  { key: 'signed', label: 'Offer Letter Signed', count: 26, color: 'var(--offer-signed)' },
  { key: 'sent-not-signed', label: 'Offer Letter Sent but Not Signed', count: 18, color: 'var(--offer-unsigned)' },
];

const PIE_TOTAL = SLICES.reduce((n, s) => n + s.count, 0);
/** Share of the pie (the slice's angle). */
const pct = (n: number) => Math.round((n / PIE_TOTAL) * 100);

const R = 46;
const POP = 5;

/** Point on a circle; 0° is straight up, angles run clockwise. */
const polar = (r: number, deg: number) => {
  const a = ((deg - 90) * Math.PI) / 180;
  return [r * Math.cos(a), r * Math.sin(a)] as const;
};

const slicePath = (a0: number, a1: number) => {
  const [x1, y1] = polar(R, a0);
  const [x2, y2] = polar(R, a1);
  const large = a1 - a0 > 180 ? 1 : 0;
  return `M0,0 L${x1},${y1} A${R},${R} 0 ${large} 1 ${x2},${y2} Z`;
};

/** Start / end angle of every slice, sized by its count. */
const ANGLES = (() => {
  let acc = 0;
  return SLICES.map((s) => {
    const a0 = acc;
    acc += (s.count / PIE_TOTAL) * 360;
    return { a0, a1: acc, mid: (a0 + acc) / 2 };
  });
})();

export const OfferLetterStatus: React.FC<{ className?: string }> = ({ className }) => {
  const [hovered, setHovered] = useState<SliceKey | null>(null);
  const active = SLICES.find((s) => s.key === hovered);
  const activeIdx = active ? SLICES.indexOf(active) : -1;

  // Tooltip anchor: over the popped slice, as a % of the chart box (viewBox -60..60).
  const tip = active
    ? (() => {
        const [x, y] = polar(R * 0.75 + POP, ANGLES[activeIdx].mid);
        return { left: `${((x + 60) / 120) * 100}%`, top: `${((y + 60) / 120) * 100}%`, right: x >= 0 };
      })()
    : null;

  return (
    <SectionCard
      title="Offer Letter Status"
      subtitle="Sent, signed and pending offer letters"
      className={className}
      action={
        <span className="tone-info tone-chip w-8 h-8 rounded-lg flex items-center justify-center shrink-0" aria-hidden>
          <FileSignature className="w-4 h-4" />
        </span>
      }
    >
      <div className="flex flex-col sm:flex-row items-center gap-5">
        <div className="relative w-48 h-48 shrink-0">
          <svg viewBox="-60 -60 120 120" className="w-full h-full overflow-visible" role="img" aria-label={`Offer letters: ${SLICES.map((s) => `${s.label} ${s.count}`).join(', ')}`}>
            {SLICES.map((s, i) => ({ s, i }))
              .sort((x, y) => Number(x.s.key === hovered) - Number(y.s.key === hovered))
              .map(({ s, i }) => {
              const { a0, a1, mid } = ANGLES[i];
              const [dx, dy] = polar(POP, mid);
              const isActive = hovered === s.key;
              return (
                <path
                  key={s.key}
                  d={slicePath(a0, a1)}
                  onMouseEnter={() => setHovered(s.key)}
                  onMouseLeave={() => setHovered(null)}
                  className="cursor-pointer"
                  strokeWidth="1"
                  strokeLinejoin="round"
                  style={{
                    fill: s.color,
                    stroke: 'var(--cc-card-bg)',
                    transform: isActive ? `translate(${dx}px, ${dy}px) scale(1.08)` : 'none',
                    transition: 'transform 220ms cubic-bezier(0.22, 1, 0.36, 1), opacity 180ms ease',
                    opacity: hovered && !isActive ? 0.55 : 1,
                    filter: isActive ? 'drop-shadow(0 3px 5px rgb(15 23 42 / 0.28))' : undefined,
                  }}
                />
              );
            })}
          </svg>

          {active && tip && (
            <div
              role="tooltip"
              className="absolute z-10 pointer-events-none rounded-lg border border-[color:var(--cc-card-border)] bg-[color:var(--cc-card-bg)] shadow-lg px-2.5 py-1.5 whitespace-nowrap"
              style={{ left: tip.left, top: tip.top, transform: `translate(${tip.right ? '4px' : 'calc(-100% - 4px)'}, -50%)` }}
            >
              <span className="flex items-center gap-1.5">
                <span className="w-2 h-2 rounded-full" style={{ backgroundColor: active.color }} />
                <span className="cc-title text-[11px] font-semibold">{active.label}</span>
              </span>
              <span className="cc-text text-xs block mt-0.5">
                <b className="tabular-nums">{active.count}</b> candidates · <span className="tabular-nums">{pct(active.count)}%</span> of the chart
              </span>
            </div>
          )}
        </div>

        <ul className="w-full min-w-0 space-y-1.5">
          {SLICES.map((s) => (
            <li
              key={s.key}
              onMouseEnter={() => setHovered(s.key)}
              onMouseLeave={() => setHovered(null)}
              className={`flex items-center gap-2.5 rounded-lg px-2 py-1.5 text-xs cursor-default transition-colors ${hovered === s.key ? 'bg-[color:var(--cc-row-hover)]' : ''}`}
            >
              <span className="w-2.5 h-2.5 rounded-sm shrink-0" style={{ backgroundColor: s.color }} />
              <span className="cc-text flex-1 leading-tight">{s.label}</span>
              <span className="cc-title font-semibold tabular-nums">{s.count}</span>
              <span className="cc-muted tabular-nums w-9 text-right">{pct(s.count)}%</span>
            </li>
          ))}
          <li className="cc-muted text-[10px] px-2 pt-1 leading-snug">Hover a slice for details.</li>
        </ul>
      </div>
    </SectionCard>
  );
};
