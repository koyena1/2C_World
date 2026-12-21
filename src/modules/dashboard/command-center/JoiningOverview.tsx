import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Calendar, ChevronRight } from 'lucide-react';
import type { Candidate } from '../../../types/onboarding';
import { computeJoiningOverview, type JoiningEntry } from '../dashboard.metrics';
import { Avatar } from '../../../components/ui/Avatar';
import { atRangeEnd } from '../../../utils/candidateTrends';
import { cn } from '../../../utils/cn';
import { presetRange, rangeLabel, type DateRange, type RangePreset } from '../dateRange';
import { RangeCalendar } from './DateRangeFilter';
import { Chip, EmptyNote, SectionCard } from './shared';

interface JoiningOverviewProps {
  /** Candidates after the dashboard's Client / Recruiter / source filters; this card applies its own period. */
  candidates: Candidate[];
  onOpenCandidate: (candidateId: string) => void;
}

const QUICK: Array<{ id: Exclude<RangePreset, 'custom'>; label: string }> = [
  { id: 'today', label: 'Today' },
  { id: 'last7', label: 'Last 7 Days' },
  { id: 'last30', label: 'Last 30 Days' },
];

/** Today / Last 7 Days / Last 30 Days pills plus a calendar button for a custom range. */
const PeriodFilter: React.FC<{ preset: RangePreset; range: DateRange; onChange: (p: RangePreset, r: DateRange) => void }> = ({ preset, range, onChange }) => {
  const [open, setOpen] = useState(false);
  const rootRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const onDown = (e: MouseEvent | TouchEvent) => {
      if (rootRef.current && !rootRef.current.contains(e.target as Node)) setOpen(false);
    };
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && setOpen(false);
    document.addEventListener('mousedown', onDown);
    document.addEventListener('touchstart', onDown);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('mousedown', onDown);
      document.removeEventListener('touchstart', onDown);
      document.removeEventListener('keydown', onKey);
    };
  }, [open]);

  const pill = (active: boolean) =>
    cn(
      'h-8 px-3 rounded-lg text-xs font-semibold border transition-colors cursor-pointer whitespace-nowrap',
      active
        ? 'bg-[color:var(--cc-accent)] border-[color:var(--cc-accent)] text-white'
        : 'bg-[color:var(--cc-card-bg)] border-[color:var(--cc-card-border)] cc-text hover:bg-[color:var(--cc-accent-soft)]'
    );

  return (
    <div ref={rootRef} className="relative flex items-center gap-1.5 flex-wrap">
      {QUICK.map((q) => (
        <button key={q.id} type="button" aria-pressed={preset === q.id} onClick={() => onChange(q.id, presetRange(q.id))} className={pill(preset === q.id)}>
          {q.label}
        </button>
      ))}
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-haspopup="dialog"
        aria-expanded={open}
        aria-pressed={preset === 'custom'}
        title={preset === 'custom' ? rangeLabel(preset, range) : 'Choose custom dates'}
        aria-label={preset === 'custom' ? `Custom dates: ${rangeLabel(preset, range)}` : 'Choose custom dates'}
        className={cn(pill(preset === 'custom'), 'inline-flex items-center gap-1.5', preset !== 'custom' && '!px-2')}
      >
        <Calendar className="w-4 h-4" aria-hidden />
        {preset === 'custom' && <span>{rangeLabel(preset, range)}</span>}
      </button>

      {open && (
        <div role="dialog" aria-label="Custom date range" className="cc-card absolute right-0 top-full mt-1.5 z-50 w-[19rem] max-w-[calc(100vw-2rem)] p-1.5 shadow-lg">
          <RangeCalendar
            initial={preset === 'custom' ? range : { from: '', to: '' }}
            onApply={(r) => {
              onChange('custom', r);
              setOpen(false);
            }}
            onCancel={() => setOpen(false)}
          />
        </div>
      )}
    </div>
  );
};

const formatDate = (iso: string) =>
  new Date(`${iso}T00:00:00`).toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' });

const initialsOf = (first: string, last: string) => `${first[0] ?? ''}${last[0] ?? ''}`.toUpperCase();

const Readiness: React.FC<{ entry: JoiningEntry }> = ({ entry }) =>
  entry.candidate.joiningStatus === 'Joined' ? (
    <Chip tone="good" className="rounded-full">Joined</Chip>
  ) : entry.hasBlocker ? (
    <Chip tone="warn" className="rounded-full">At Risk</Chip>
  ) : (
    <Chip tone="good" className="rounded-full">Ready</Chip>
  );

/* Desktop column layout shared by the header and the rows */
const COLS = 'md:grid-cols-[minmax(0,1.5fr)_minmax(0,1.1fr)_minmax(0,1.2fr)_7.5rem_5.5rem_1rem]';

/** Today's and the next 7 days' joiners with a readiness flag: the HR daily-ops list. */
export const JoiningOverview: React.FC<JoiningOverviewProps> = ({ candidates, onOpenCandidate }) => {
  const [preset, setPreset] = useState<RangePreset>('today');
  const [range, setRange] = useState<DateRange>(() => presetRange('today'));
  const periodLabel = rangeLabel(preset, range);
  // Status as of the period's last day, joiners whose joining date falls inside the period.
  const list = useMemo(() => computeJoiningOverview(atRangeEnd(candidates, range.to), range).inRange, [candidates, range]);
  const rows = list;

  return (
    <SectionCard
      title="Upcoming Joinings & Readiness"
      subtitle="Joiners in the selected period with readiness status"
      className="order-2 xl:order-none xl:col-span-8 h-full"
      action={
        <PeriodFilter
          preset={preset}
          range={range}
          onChange={(p, r) => {
            setPreset(p);
            setRange(r);
          }}
        />
      }
    >

      {rows.length === 0 ? (
        <EmptyNote>{`No joinings for ${periodLabel === 'Today' ? 'today' : 'the selected period'}.`}</EmptyNote>
      ) : (
        <div className="max-h-[15.5rem] overflow-y-auto overscroll-contain -mx-1 px-1" tabIndex={0} aria-label="Upcoming joinings">
          {/* column labels (tablet / desktop), stay visible while the rows scroll */}
          <div className={`hidden md:grid ${COLS} gap-3 px-2 py-1.5 rounded-lg bg-[color:var(--cc-row-hover)] cc-muted text-[11px] font-semibold uppercase tracking-wider sticky top-0 z-[1] backdrop-blur-sm`}>
            <span>Candidate</span>
            <span>Client</span>
            <span>Designation</span>
            <span>Joining Date</span>
            <span>Readiness</span>
            <span />
          </div>

          <ul className="cc-divide">
            {rows.map((e) => {
              const c = e.candidate;
              return (
                <li key={c.id}>
                  <button
                    type="button"
                    onClick={() => onOpenCandidate(c.id)}
                    className="cc-row w-full text-left px-2 py-1.5 rounded-lg transition-colors"
                  >
                    {/* tablet / desktop: one aligned row */}
                    <span className={`hidden md:grid ${COLS} items-center gap-3 text-xs`}>
                      <span className="flex items-center gap-2.5 min-w-0">
                        <Avatar initials={initialsOf(c.firstName, c.lastName)} size="sm" />
                        <span className="cc-title font-semibold truncate">{c.firstName} {c.lastName}</span>
                      </span>
                      <span className="cc-text truncate">{c.clientName}</span>
                      <span className="cc-text truncate">{c.designation}</span>
                      <span className="cc-text tabular-nums whitespace-nowrap">{formatDate(c.dateOfJoining)}</span>
                      <span><Readiness entry={e} /></span>
                      <ChevronRight className="cc-muted w-4 h-4" aria-hidden />
                    </span>

                    {/* phone: compact two-line card row */}
                    <span className="md:hidden flex items-start gap-2.5">
                      <Avatar initials={initialsOf(c.firstName, c.lastName)} size="md" />
                      <span className="min-w-0 flex-1">
                        <span className="cc-title block text-[13px] font-semibold truncate">{c.firstName} {c.lastName}</span>
                        <span className="cc-muted block text-[11px] truncate">{c.designation} · {c.clientName}</span>
                        <span className="cc-muted block text-[11px] tabular-nums">{formatDate(c.dateOfJoining)}</span>
                      </span>
                      <Readiness entry={e} />
                    </span>
                  </button>
                </li>
              );
            })}
          </ul>

        </div>
      )}
    </SectionCard>
  );
};
