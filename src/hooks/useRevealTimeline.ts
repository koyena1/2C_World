import { useEffect, useRef, useState } from 'react';

const prefersReducedMotion = () =>
  typeof window !== 'undefined' && typeof window.matchMedia === 'function' && window.matchMedia('(prefers-reduced-motion: reduce)').matches;

const easeOutCubic = (t: number) => 1 - Math.pow(1 - t, 3);

/** Eased 0..1 progress of item `index` on a shared timeline: each item starts `stagger` ms after the previous one. */
export const itemProgress = (elapsed: number, index: number, stagger: number, duration: number) =>
  easeOutCubic(Math.min(1, Math.max(0, (elapsed - index * stagger) / duration)));

/** Format `target` at `progress` (0..1) with the same number of decimals as the target; exact at 1. */
export const countAt = (target: number, progress: number) => {
  if (progress >= 1) return String(target);
  const decimals = String(target).split('.')[1]?.length ?? 0;
  return (target * progress).toFixed(decimals);
};

/**
 * Scroll-triggered reveal timeline. Attach `ref` to the section; once it first scrolls into view,
 * `elapsed` (ms) runs from 0 to `totalMs` and `done` becomes true. Starts fresh on every mount (page load,
 * refresh, re-entering the page); ordinary re-renders never restart it. Reduced motion jumps straight to the end.
 */
export function useRevealTimeline<T extends HTMLElement>(totalMs: number) {
  const ref = useRef<T>(null);
  const reduced = prefersReducedMotion();
  const [elapsed, setElapsed] = useState<number>(reduced ? totalMs : 0);

  useEffect(() => {
    if (reduced) return;
    const node = ref.current;
    if (!node) return;
    let raf = 0;
    let started = false;
    const run = () => {
      if (started) return;
      started = true;
      const t0 = performance.now();
      const tick = (now: number) => {
        const e = Math.min(now - t0, totalMs);
        setElapsed(e);
        if (e < totalMs) raf = requestAnimationFrame(tick);
      };
      raf = requestAnimationFrame(tick);
    };
    if (typeof IntersectionObserver === 'undefined') {
      run();
      return () => cancelAnimationFrame(raf);
    }
    const io = new IntersectionObserver(
      (entries) => {
        if (entries.some((e) => e.isIntersecting)) {
          io.disconnect();
          run();
        }
      },
      { threshold: 0.2 },
    );
    io.observe(node);
    return () => {
      io.disconnect();
      cancelAnimationFrame(raf);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return { ref, elapsed, done: elapsed >= totalMs };
}
