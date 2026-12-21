import React from 'react';
import type { PipelineStageMetric, StatusSlice } from '../dashboard.metrics';
import { SectionCard } from './shared';
import { countAt, itemProgress, useRevealTimeline } from '../../../hooks/useRevealTimeline';

interface CandidatePipelineProps {
  stages: PipelineStageMetric[];
  statusMix: StatusSlice[];
  total: number;
}

const STAGGER_MS = 90;
const DURATION_MS = 650;

const DROPPED = ['Offer Dropped', 'Dropout', 'Deferred'];

/** Onboarding funnel (stage reached / total added) plus the two numbers HR watches: conversion and drop-off. */
export const CandidatePipeline: React.FC<CandidatePipelineProps> = ({ stages, statusMix, total }) => {
  const joined = stages.find((s) => s.id === 'joined');
  const dropped = statusMix.filter((s) => DROPPED.includes(s.status)).reduce((n, s) => n + s.count, 0);
  const pct = (n: number) => (total > 0 ? Math.round((n / total) * 1000) / 10 : 0);

  // Scroll-triggered reveal: stages first (staggered), then the two summary tiles. Replays on every mount.
  const { ref, elapsed, done } = useRevealTimeline<HTMLDivElement>(stages.length * STAGGER_MS + DURATION_MS);
  const tileP = itemProgress(elapsed, stages.length, STAGGER_MS, DURATION_MS);
  const conversionPct = joined ? pct(joined.count) : 0;
  const dropPct = pct(dropped);

  return (
    <SectionCard
      title="Candidate Pipeline"
      subtitle="Onboarding flow, conversion and drop-off"
      className="order-3 xl:order-none xl:col-span-4"
    >
      <div ref={ref}>
      {/* Centered funnel: each bar's width is the stage count as a share of everyone added. */}
      <ol className="space-y-2" aria-label="Onboarding funnel">
        {stages.map((stage, i) => {
          const p = itemProgress(elapsed, i, STAGGER_MS, DURATION_MS);
          const full = Math.min(100, Math.max(0, stage.pct));
          const width = done ? full : full * p;
          return (
          <li
            key={stage.id}
            className="grid grid-cols-[5.5rem_minmax(0,1fr)_4.25rem] items-center gap-2.5 text-xs"
            style={done ? undefined : { opacity: Math.min(1, p * 2.5), transform: `translateY(${(1 - p) * 8}px)` }}
          >
            <span className="cc-text font-semibold truncate" title={stage.label}>{stage.label}</span>
            <div
              className="relative h-7 flex justify-center"
              role="img"
              aria-label={`${stage.label}: ${stage.count} of ${total} (${stage.pct}%)`}
              title={`${stage.label}: ${stage.count} of ${total} (${stage.pct}%)`}
            >
              <div
                className={`tone-${stage.tone} tone-fill h-full rounded-md${done ? ' transition-[width] duration-500' : ''}`}
                style={{ width: `${width}%`, minWidth: stage.count > 0 ? 4 : 0 }}
              />
            </div>
            <span className="text-right tabular-nums whitespace-nowrap">
              <span className="cc-title font-bold">{countAt(stage.count, p)}</span>{' '}
              <span className="cc-muted">{countAt(stage.pct, p)}%</span>
            </span>
          </li>
          );
        })}
      </ol>

      <div className="grid grid-cols-2 gap-3 mt-5 pt-4 border-t border-[color:var(--cc-divider)]">
        <div style={done ? undefined : { transition: 'none', opacity: tileP, transform: `translateY(${(1 - tileP) * 8}px)` }}
          className="ops-tile pipeline-tile tone-good rounded-xl border border-[color:var(--cc-divider)] bg-[color:var(--cc-row-hover)] p-3">
          <p className="cc-muted text-[11px] font-semibold">Overall Conversion</p>
          <p className="tone-text text-xl font-bold tabular-nums leading-tight mt-0.5">{countAt(conversionPct, tileP)}%</p>
          <p className="cc-muted text-[11px] tabular-nums">{joined?.count ?? 0} joined of {total}</p>
        </div>
        <div style={done ? undefined : { transition: 'none', opacity: tileP, transform: `translateY(${(1 - tileP) * 8}px)` }}
          className="ops-tile pipeline-tile tone-bad rounded-xl border border-[color:var(--cc-divider)] bg-[color:var(--cc-row-hover)] p-3">
          <p className="cc-muted text-[11px] font-semibold">Total Drop-off</p>
          <p className="tone-text text-xl font-bold tabular-nums leading-tight mt-0.5">{countAt(dropPct, tileP)}%</p>
          <p className="cc-muted text-[11px] tabular-nums">{dropped} dropped or deferred</p>
        </div>
      </div>
      </div>
    </SectionCard>
  );
};
