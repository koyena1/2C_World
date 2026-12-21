import React, { useEffect, useState } from 'react';
import { ChevronDown, Clock, LogIn, LogOut, RotateCcw } from 'lucide-react';
import { Dropdown } from '../../components/ui/Dropdown';
import { useProfileOverrides } from '../../hooks/useProfileOverrides';
import { cn } from '../../utils/cn';
import { ClockPhotoModal, type ClockActionType } from './ClockPhotoModal';
import { DEFAULT_HEADER_USER_KEY, HEADER_USERS } from './header.config';

const ATTENDANCE_STORAGE_KEY = '2coms_header_clock_session';

interface ClockSession {
  clockInAt: number | null;
  clockInPhoto: string | null;
  clockOutAt: number | null;
  clockOutPhoto: string | null;
}

const EMPTY_SESSION: ClockSession = {
  clockInAt: null,
  clockInPhoto: null,
  clockOutAt: null,
  clockOutPhoto: null,
};

const loadSession = (): ClockSession => {
  try {
    const raw = localStorage.getItem(ATTENDANCE_STORAGE_KEY);
    if (!raw) return EMPTY_SESSION;
    const parsed = JSON.parse(raw) as Partial<ClockSession>;
    return {
      clockInAt: typeof parsed.clockInAt === 'number' ? parsed.clockInAt : null,
      clockInPhoto: typeof parsed.clockInPhoto === 'string' ? parsed.clockInPhoto : null,
      clockOutAt: typeof parsed.clockOutAt === 'number' ? parsed.clockOutAt : null,
      clockOutPhoto: typeof parsed.clockOutPhoto === 'string' ? parsed.clockOutPhoto : null,
    };
  } catch {
    return EMPTY_SESSION;
  }
};

const initialsOf = (name: string) =>
  name
    .replace(/\(.*?\)/g, '')
    .trim()
    .split(/\s+/)
    .map((p) => p[0])
    .slice(0, 2)
    .join('')
    .toUpperCase();

const formatShortTime = (ms: number | null) =>
  ms ? new Date(ms).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) : '--:--';

const formatDuration = (startMs: number, endMs: number) => {
  const totalSec = Math.max(0, Math.floor((endMs - startMs) / 1000));
  const hrs = Math.floor(totalSec / 3600);
  const mins = Math.floor((totalSec % 3600) / 60);
  const secs = totalSec % 60;
  return `${String(hrs).padStart(2, '0')}h ${String(mins).padStart(2, '0')}m ${String(secs).padStart(2, '0')}s`;
};

interface ProfileMenuProps {
  /** Active role (admin / hr / candidate …) – selects which user is shown. */
  role: string;
  /** Called when the user clicks Log out. */
  onLogout?: () => void;
}

/**
 * Header profile trigger (avatar + name + role + chevron) and dropdown with
 * photo-verified Clock In / Clock Out, live work duration, and Log out.
 */
export const ProfileMenu: React.FC<ProfileMenuProps> = ({ role, onLogout }) => {
  const key = HEADER_USERS[role] ? role : DEFAULT_HEADER_USER_KEY;
  const { edits } = useProfileOverrides(key);
  const base = HEADER_USERS[key];
  const user = edits ? { ...base, name: edits.name, initials: initialsOf(edits.name) || base.initials } : base;

  const [session, setSession] = useState<ClockSession>(loadSession);
  const [photoModalAction, setPhotoModalAction] = useState<ClockActionType | null>(null);
  const [now, setNow] = useState(() => Date.now());

  const isClockedIn = session.clockInAt !== null && session.clockOutAt === null;
  const isCompleted = session.clockInAt !== null && session.clockOutAt !== null;

  useEffect(() => {
    try {
      localStorage.setItem(ATTENDANCE_STORAGE_KEY, JSON.stringify(session));
    } catch {
      // Ignore storage quota errors
    }
  }, [session]);

  useEffect(() => {
    if (!isClockedIn) return;
    setNow(Date.now());
    const id = window.setInterval(() => setNow(Date.now()), 1000);
    return () => window.clearInterval(id);
  }, [isClockedIn]);

  const handlePhotoConfirm = (photoDataUrl: string, timestamp: number) => {
    if (photoModalAction === 'clock-in') {
      setSession({
        clockInAt: timestamp,
        clockInPhoto: photoDataUrl,
        clockOutAt: null,
        clockOutPhoto: null,
      });
    } else if (photoModalAction === 'clock-out') {
      setSession((prev) => ({
        ...prev,
        clockOutAt: timestamp,
        clockOutPhoto: photoDataUrl,
      }));
    }
    setPhotoModalAction(null);
  };

  const handleResetShift = () => {
    setSession(EMPTY_SESSION);
  };

  const avatarPhoto = session.clockOutPhoto || session.clockInPhoto;

  return (
    <>
      <Dropdown
        label="Account"
        align="right"
        panelClassName="w-[19.5rem] p-3"
        trigger={({ ref, ...triggerProps }, { open }) => (
          <button
            ref={ref}
            type="button"
            aria-label="Open profile menu"
            className={cn(
              'flex items-center gap-2.5 rounded-xl px-2 py-1 transition-colors cursor-pointer',
              'hover:bg-slate-100 dark:hover:bg-slate-800/80',
              open && 'bg-slate-100 dark:bg-slate-800/80'
            )}
            {...triggerProps}
          >
            <span className="relative shrink-0">
              {avatarPhoto ? (
                <img
                  src={avatarPhoto}
                  alt={user.name}
                  className="w-8 h-8 rounded-full object-cover ring-2 ring-[#1d3fae]/25"
                />
              ) : (
                <span className="w-8 h-8 rounded-full bg-[#1d3fae] text-white text-xs font-bold flex items-center justify-center select-none">
                  {user.initials}
                </span>
              )}
              {isClockedIn && (
                <span
                  className="absolute -bottom-0.5 -right-0.5 w-2.5 h-2.5 rounded-full bg-emerald-500 ring-2 ring-white dark:ring-slate-950"
                  title="Clocked In"
                />
              )}
            </span>

            <span className="hidden sm:flex flex-col items-start min-w-0 text-left">
              <span className="text-xs font-semibold leading-tight text-slate-900 dark:text-slate-100 truncate max-w-[9rem]">
                {user.name}
              </span>
              <span className="text-[11px] leading-tight text-slate-500 dark:text-slate-400 truncate max-w-[9rem]">
                {user.roleLabel.replace(/\s*Role$/i, '')}
              </span>
            </span>

            <ChevronDown
              className={cn(
                'w-3.5 h-3.5 text-slate-400 transition-transform duration-200 hidden sm:block',
                open && 'rotate-180'
              )}
            />
          </button>
        )}
      >
        {({ close }) => (
          <div className="space-y-3">
            {/* User Identity & Shift Status */}
            <div className="flex items-center justify-between gap-2.5 pb-2.5 border-b border-[color:var(--popover-border)]">
              <div className="flex items-center gap-2.5 min-w-0">
                {avatarPhoto ? (
                  <img
                    src={avatarPhoto}
                    alt={user.name}
                    className="w-9 h-9 rounded-full object-cover shrink-0 ring-2 ring-[#1d3fae]/20"
                  />
                ) : (
                  <span className="w-9 h-9 rounded-full bg-[#1d3fae] text-white text-xs font-bold flex items-center justify-center shrink-0">
                    {user.initials}
                  </span>
                )}
                <div className="min-w-0">
                  <p className="text-xs font-bold leading-tight truncate">{user.name}</p>
                  <p className="text-[11px] leading-tight mt-0.5 text-[color:var(--popover-muted)] truncate">
                    {user.roleLabel}
                  </p>
                </div>
              </div>

              <span
                className={cn(
                  'shrink-0 inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-semibold',
                  isClockedIn
                    ? 'bg-emerald-500/15 text-emerald-600 dark:text-emerald-400'
                    : isCompleted
                      ? 'bg-sky-500/15 text-sky-700 dark:text-sky-300'
                      : 'bg-slate-500/10 text-[color:var(--popover-muted)]'
                )}
              >
                {isClockedIn && <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse" />}
                {isClockedIn ? 'Active' : isCompleted ? 'Completed' : 'Off Shift'}
              </span>
            </div>

            {/* Clock In / Clock Out Action Cards */}
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                disabled={isClockedIn || isCompleted}
                onClick={() => {
                  close();
                  setPhotoModalAction('clock-in');
                }}
                className={cn(
                  'flex flex-col items-start gap-1.5 p-2.5 rounded-xl border text-left transition-all',
                  isClockedIn || isCompleted
                    ? 'border-[color:var(--popover-border)] bg-slate-50/70 dark:bg-slate-800/40 cursor-default'
                    : 'border-emerald-200 bg-emerald-50/80 hover:bg-emerald-100/80 dark:border-emerald-800/60 dark:bg-emerald-950/40 dark:hover:bg-emerald-950/70 cursor-pointer'
                )}
              >
                <div className="w-full flex items-center justify-between gap-1.5">
                  <span className="inline-flex items-center gap-1 text-xs font-semibold text-emerald-700 dark:text-emerald-300">
                    <LogIn className="w-3.5 h-3.5" />
                    Clock In
                  </span>
                  {session.clockInPhoto && (
                    <img
                      src={session.clockInPhoto}
                      alt="Clock in selfie"
                      className="w-5 h-5 rounded-full object-cover ring-1 ring-emerald-500/40"
                    />
                  )}
                </div>
                <span className="text-[11px] font-mono font-medium text-[color:var(--popover-muted)]">
                  {session.clockInAt ? formatShortTime(session.clockInAt) : 'Tap + selfie'}
                </span>
              </button>

              <button
                type="button"
                disabled={!isClockedIn}
                onClick={() => {
                  close();
                  setPhotoModalAction('clock-out');
                }}
                className={cn(
                  'flex flex-col items-start gap-1.5 p-2.5 rounded-xl border text-left transition-all',
                  isClockedIn
                    ? 'border-sky-200 bg-sky-50/80 hover:bg-sky-100/80 dark:border-sky-800/60 dark:bg-sky-950/40 dark:hover:bg-sky-950/70 cursor-pointer'
                    : 'border-[color:var(--popover-border)] bg-slate-50/70 dark:bg-slate-800/40 opacity-60 cursor-not-allowed'
                )}
              >
                <div className="w-full flex items-center justify-between gap-1.5">
                  <span className="inline-flex items-center gap-1 text-xs font-semibold text-[#1d3fae] dark:text-sky-300">
                    <LogOut className="w-3.5 h-3.5" />
                    Clock Out
                  </span>
                  {session.clockOutPhoto && (
                    <img
                      src={session.clockOutPhoto}
                      alt="Clock out selfie"
                      className="w-5 h-5 rounded-full object-cover ring-1 ring-sky-500/40"
                    />
                  )}
                </div>
                <span className="text-[11px] font-mono font-medium text-[color:var(--popover-muted)]">
                  {session.clockOutAt ? formatShortTime(session.clockOutAt) : isClockedIn ? 'Tap + selfie' : 'Clock in first'}
                </span>
              </button>
            </div>

            {/* Live / Completed Work Duration Strip */}
            {session.clockInAt !== null && (
              <div className="rounded-xl border border-[color:var(--popover-border)] bg-slate-50/80 dark:bg-slate-900/60 px-3 py-2 flex items-center justify-between gap-2">
                <div className="min-w-0">
                  <p className="text-[10px] uppercase tracking-wider font-semibold text-[color:var(--popover-muted)] flex items-center gap-1">
                    <Clock className="w-3 h-3" />
                    {isCompleted ? 'Total Work Duration' : 'Working Duration'}
                  </p>
                  <p className="text-xs font-mono font-bold mt-0.5">
                    {formatDuration(session.clockInAt, session.clockOutAt ?? now)}
                  </p>
                </div>
                {isCompleted && (
                  <button
                    type="button"
                    onClick={handleResetShift}
                    title="Start new shift"
                    className="inline-flex items-center gap-1 px-2 py-1 rounded-md text-[10px] font-semibold text-slate-600 dark:text-slate-300 hover:bg-slate-200/70 dark:hover:bg-slate-800 transition-colors cursor-pointer"
                  >
                    <RotateCcw className="w-3 h-3" />
                    <span>New Shift</span>
                  </button>
                )}
              </div>
            )}

            {/* Divider + Log Out */}
            <div className="pt-1.5 border-t border-[color:var(--popover-border)]">
              <button
                type="button"
                onClick={() => {
                  close();
                  onLogout?.();
                }}
                className="w-full flex items-center gap-2 px-2.5 py-2 rounded-lg text-xs font-semibold text-rose-600 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/40 transition-colors cursor-pointer"
              >
                <LogOut className="w-3.5 h-3.5" />
                <span>Log out</span>
              </button>
            </div>
          </div>
        )}
      </Dropdown>

      <ClockPhotoModal
        open={photoModalAction !== null}
        action={photoModalAction ?? 'clock-in'}
        onClose={() => setPhotoModalAction(null)}
        onConfirm={handlePhotoConfirm}
      />
    </>
  );
};
