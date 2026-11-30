import React from 'react';
import { Workflow } from 'lucide-react';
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
      className="order-3 xl:order-none"
      action={
        <span className="tone-info tone-chip w-8 h-8 rounded-lg flex items-center justify-center shrink-0" aria-hidden>
          <Workflow className="w-4 h-4" />
        </span>
      }
    >
      <div ref={ref}>
      <ol className="space-y-3.5">
        {stages.map((stage, i) => {
          const p = itemProgress(elapsed, i, STAGGER_MS, DURATION_MS);
          const width = Math.min(100, Math.max(0, stage.pct)) * p;
          return (
          <li key={stage.id} style={done ? undefined : { opacity: Math.min(1, p * 2.5), transform: `translateY(${(1 - p) * 8}px)` }}>
            <div className="flex items-baseline justify-between gap-2 mb-1.5 text-xs">
              <span className="cc-text font-semibold flex items-center gap-2 min-w-0">
                <span className="cc-muted tabular-nums w-4 shrink-0">{i + 1}</span>
                <span className="truncate">{stage.label}</span>
              </span>
              <span className="cc-muted tabular-nums whitespace-nowrap">
                <span className="cc-title font-bold">{countAt(stage.count, p)}</span> ({countAt(stage.pct, p)}%)
              </span>
            </div>
            <div
              className={`cc-track h-2 rounded-full overflow-hidden tone-${stage.tone}`}
              role="progressbar"
              aria-valuenow={Math.round(stage.pct)}
              aria-valuemin={0}
              aria-valuemax={100}
              aria-label={`${stage.label}: ${stage.count} of ${total}`}
            >
              <div className={`tone-fill h-full rounded-full${done ? ' transition-[width] duration-500' : ''}`} style={{ width: `${done ? Math.min(100, Math.max(0, stage.pct)) : width}%` }} />
            </div>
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
