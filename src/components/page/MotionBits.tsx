import React, { useEffect, useRef, useState } from 'react';
import { animate, motion, useInView, useReducedMotion } from 'motion/react';
import { cn } from '../../utils/cn';
import { AnimatedValue } from './AnimatedValue';
import type { Tone } from '../../modules/dashboard/command-center/types';

/**
 * Small, reusable scroll-replay animation helpers (built on `motion`).
 * `useReplayInView` reports whether an element is on screen and flips back to false when it leaves, so everything
 * driven by it replays each time the section re-enters the viewport (and on every page load / refresh).
 * With prefers-reduced-motion everything renders at its final state.
 */
export function useReplayInView<T extends HTMLElement>(amount = 0.2) {
  const ref = useRef<T>(null);
  const inView = useInView(ref, { amount });
  return { ref, inView };
}

/** Number that counts up from 0 when `play` turns true, and tweens smoothly to any later change of `value`. */
export const CountUp: React.FC<{ value: number; play: boolean; duration?: number; delay?: number; prefix?: string; suffix?: string }> = ({
  value,
  play,
  duration = 0.8,
  delay = 0,
  prefix = '',
  suffix = '',
}) => {
  const reduced = useReducedMotion();
  const [shown, setShown] = useState<number>(reduced ? value : 0);
  const shownRef = useRef(shown);
  shownRef.current = shown;

  useEffect(() => {
    if (reduced) {
      setShown(value);
      return;
    }
    if (!play) {
      setShown(0);
      return;
    }
    const controls = animate(shownRef.current, value, { duration, delay, ease: [0.22, 1, 0.36, 1], onUpdate: (v) => setShown(v) });
    return () => controls.stop();
  }, [play, value, duration, delay, reduced]);

  return (
    <>
      {prefix}
      {Math.round(shown)}
      {suffix}
    </>
  );
};

/** Same markup and tone classes as the shared ProgressBar; the fill grows from 0 to `value` when `play` is true. */
export const AnimatedProgressBar: React.FC<{ value: number; play: boolean; tone?: Tone; label?: string; className?: string; duration?: number; delay?: number; shimmer?: boolean }> = ({
  value,
  play,
  tone = 'info',
  label,
  className,
  duration = 800,
  delay = 0,
  shimmer = false,
}) => {
  const reduced = useReducedMotion();
  const target = Math.min(100, Math.max(0, value));
  return (
    <div
      className={cn('cc-track rounded-full overflow-hidden', !className?.includes('h-') && 'h-2', `tone-${tone}`, className)}
      role="progressbar"
      aria-valuenow={Math.round(value)}
      aria-valuemin={0}
      aria-valuemax={100}
      aria-label={label}
    >
      <div
        className={cn('tone-fill h-full rounded-full', shimmer && 'relative overflow-hidden')}
        style={{
          width: `${reduced || play ? target : 0}%`,
          transition: reduced ? 'none' : play ? `width ${duration}ms cubic-bezier(0.22, 1, 0.36, 1) ${delay}ms` : 'none',
        }}
      >
        {/* One-off highlight sweep while the bar advances; mounted only while playing so it replays on re-entry. */}
        {shimmer && play && !reduced && <span aria-hidden className="cc-bar-sheen" />}
      </div>
    </div>
  );
};

/** Gentle one-off entrance (fade + 4px rise) for labels and status badges. Plays when first scrolled into view; `delay` in ms. */
export const Reveal: React.FC<{ children: React.ReactNode; delay?: number; className?: string; as?: 'span' | 'div' }> = ({
  children,
  delay = 0,
  className,
  as = 'span',
}) => {
  const reduced = useReducedMotion();
  const ref = useRef<HTMLElement>(null);
  const seen = useInView(ref, { once: true, amount: 0.1 });
  const Tag = as === 'div' ? motion.div : motion.span;
  return (
    <Tag
      ref={ref as React.RefObject<never>}
      className={className}
      initial={reduced ? false : { opacity: 0, y: 4 }}
      animate={seen || reduced ? { opacity: 1, y: 0 } : { opacity: 0, y: 4 }}
      transition={{ duration: 0.45, delay: seen ? delay / 1000 : 0, ease: [0.22, 1, 0.36, 1] }}
    >
      {children}
    </Tag>
  );
};

/**
 * "x of y ... NN%" caption row + progress bar used inside cards. The percentage uses the global count-up and the bar
 * fills from 0 to `value` when the card first appears (and eases to new values when data changes). `delay` in ms.
 */
export const MeterBlock: React.FC<{ value: number; tone: Tone; label: string; caption: React.ReactNode; delay?: number }> = ({
  value,
  tone,
  label,
  caption,
  delay = 0,
}) => {
  const { ref, inView } = useReplayInView<HTMLDivElement>(0.3);
  return (
    <div ref={ref}>
      <div className="flex justify-between text-[11px] mb-1">
        <span className="cc-muted">{caption}</span>
        <span className="cc-title font-semibold tabular-nums">
          <AnimatedValue value={`${value}%`} />
        </span>
      </div>
      <AnimatedProgressBar value={value} play={inView} delay={delay} duration={800} tone={tone} label={label} />
    </div>
  );
};
