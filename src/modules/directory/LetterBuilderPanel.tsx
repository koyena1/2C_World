import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Braces,
  Briefcase,
  Building2,
  CalendarDays,
  ChevronDown,
  ChevronRight,
  Download,
  FileText,
  IndianRupee,
  Mail,
  MessageSquare,
  Maximize2,
  Save,
  Search,
  Send,
  Sparkles,
  User,
  X,
  type LucideIcon,
} from 'lucide-react';
import { MOCK_CANDIDATES } from '../../data/mockOnboardingData';
import {
  LETTER_TEMPLATES,
  LETTER_VARIABLES,
  VARIABLE_GROUPS,
  type LetterTemplate,
  type LetterVariable,
  type VariableGroup,
} from '../../data/mockLetterBuilderData';
import { useSignature } from '../../data/mockSignatureData';
import { useIsSignatureEnabled } from '../hr-ops/clientFeatureStore';
import { logAudit, formatAuditTime } from '../hr-ops/auditStore';
import { useFeatureAccess, useRole } from '../../context/RoleContext';
import { SelectMenu } from '../../components/ui/SelectMenu';
import { FloatingMenu } from '../../components/ui/FloatingMenu';
import { Toast } from '../../components/ui/Toast';
import { useToast } from '../../hooks/useToast';
import { cn } from '../../utils/cn';
import { LetterDocument } from './SignatureUploadPanel';
import { LetterRichEditor, type LetterRichEditorHandle } from './LetterRichEditor';

/** How each variable group is presented in the Available Variables panel. */
const GROUP_META: Record<VariableGroup, { label: string; icon: LucideIcon }> = {
  Candidate: { label: 'Candidate Details', icon: User },
  Employment: { label: 'Employment Details', icon: Briefcase },
  Compensation: { label: 'Compensation', icon: IndianRupee },
  Client: { label: 'Client Information', icon: Building2 },
  Dates: { label: 'Dates and Joining', icon: CalendarDays },
};

const CARD = 'cc-card p-4 sm:p-5 flex flex-col min-w-0';
const HISTORY_LIMIT = 100;

type DispatchChannel = 'both' | 'email' | 'whatsapp';
const CHANNELS: Array<{ id: DispatchChannel; label: string; hint: string; icon: LucideIcon; done: string }> = [
  { id: 'both', label: 'Both (Best)', hint: 'Email PDF + WhatsApp interactive link', icon: Mail, done: 'by email and WhatsApp' },
  { id: 'email', label: 'Email Only', hint: 'Official letter PDF attachment', icon: Mail, done: 'by email' },
  { id: 'whatsapp', label: 'WhatsApp', hint: 'Verified Green Badge Bot Message', icon: MessageSquare, done: 'on WhatsApp' },
];

/** One merge field: label + {{key}}, with the "New" flag (same content as the old Variable parameters list). */
const VariableChip: React.FC<{ v: LetterVariable; disabled?: boolean; onInsert: (key: string) => void }> = ({ v, disabled, onInsert }) => (
  <button
    type="button"
    disabled={disabled}
    onMouseDown={(e) => e.preventDefault()}
    onClick={() => onInsert(v.key)}
    title={`Insert {{${v.key}}}`}
    className={cn(
      'inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-xs text-left transition-colors cursor-pointer',
      'border-[color:var(--cc-card-border)] bg-[color:var(--cc-card-bg)] hover:bg-[color:var(--cc-accent-soft)] hover:border-[color:var(--cc-accent-border)]',
      'disabled:opacity-60 disabled:cursor-not-allowed',
      v.isNew && 'ring-2 ring-emerald-500/50'
    )}
  >
    <span className="cc-title font-semibold">{v.label}</span>
    <code className="cc-muted text-[10px]">{`{{${v.key}}}`}</code>
    {v.isNew && (
      <span className="tone-good tone-chip text-[10px] px-1.5 rounded-full inline-flex items-center gap-0.5">
        <Sparkles className="w-2.5 h-2.5" /> New
      </span>
    )}
  </button>
);

export const LetterBuilderPanel: React.FC = () => {
  const access = useFeatureAccess('letter-variables');
  const { actor } = useRole();
  const readOnly = access !== 'manage';
  const { message, showToast } = useToast(3000);

  const [templates, setTemplates] = useState<LetterTemplate[]>(LETTER_TEMPLATES);
  const [activeId, setActiveId] = useState(LETTER_TEMPLATES[0].id);
  const [draft, setDraft] = useState(LETTER_TEMPLATES[0].body);
  const [past, setPast] = useState<string[]>([]);
  const [future, setFuture] = useState<string[]>([]);
  const lastPush = useRef(0);
  const [candidateId, setCandidateId] = useState(MOCK_CANDIDATES[0].id);
  const [varsOpen, setVarsOpen] = useState(true);
  const [openGroup, setOpenGroup] = useState<VariableGroup | null>(null);
  const [varQuery, setVarQuery] = useState('');
  const [varMenuAnchor, setVarMenuAnchor] = useState<HTMLElement | null>(null);
  const [expanded, setExpanded] = useState(false);
  const [dispatchOpen, setDispatchOpen] = useState(false);
  const [channel, setChannel] = useState<DispatchChannel>('both');
  const editorRef = useRef<LetterRichEditorHandle>(null);

  const active = templates.find((t) => t.id === activeId) ?? templates[0];
  const candidate = MOCK_CANDIDATES.find((c) => c.id === candidateId) ?? MOCK_CANDIDATES[0];
  const dirty = draft !== active.body;
  const sig = useSignature(candidate.id);
  const sigEnabled = useIsSignatureEnabled(candidate.clientName);

  const unresolved = useMemo(() => {
    const keys = Array.from(new Set(Array.from(draft.matchAll(/\{\{\s*(\w+)\s*\}\}/g)).map((m) => m[1])));
    return keys.filter((k) => !LETTER_VARIABLES.find((v) => v.key === k)?.resolve(candidate));
  }, [draft, candidate]);

  const matches = useMemo(() => {
    const q = varQuery.trim().toLowerCase();
    return q ? LETTER_VARIABLES.filter((v) => v.label.toLowerCase().includes(q) || v.key.includes(q)) : [];
  }, [varQuery]);

  useEffect(() => {
    if (!expanded && !dispatchOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return;
      setExpanded(false);
      setDispatchOpen(false);
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [expanded, dispatchOpen]);

  /** Typing: record undo history, grouping keystrokes that arrive close together. */
  const change = (next: string) => {
    if (next === draft) return;
    const now = Date.now();
    if (now - lastPush.current > 700) setPast((p) => [...p, draft].slice(-HISTORY_LIMIT));
    lastPush.current = now;
    setFuture([]);
    setDraft(next);
  };
  const undo = () => {
    if (!past.length) return;
    setFuture((f) => [draft, ...f]);
    setDraft(past[past.length - 1]);
    setPast((p) => p.slice(0, -1));
    lastPush.current = 0;
  };
  const redo = () => {
    if (!future.length) return;
    setPast((p) => [...p, draft]);
    setDraft(future[0]);
    setFuture((f) => f.slice(1));
    lastPush.current = 0;
  };

  const selectTemplate = (t: LetterTemplate) => {
    if (t.id === activeId) return;
    if (dirty && !window.confirm('Discard unsaved changes to this template?')) return;
    setActiveId(t.id);
    setDraft(t.body);
    setPast([]);
    setFuture([]);
  };

  const insertVariable = (key: string) => {
    lastPush.current = 0; // each insert is its own undo step
    editorRef.current?.insertVariable(key);
  };

  const save = () => {
    if (readOnly || !dirty) return;
    const now = new Date().toISOString();
    setTemplates((prev) => prev.map((t) => (t.id === active.id ? { ...t, body: draft, updatedBy: actor.name, updatedAt: now } : t)));
    logAudit({ area: 'letter-variables', action: `Saved ${active.name} template`, subjectId: active.id, actorId: actor.id, actorName: actor.name });
    showToast(`${active.name} template saved`);
  };

  const fullName = `${candidate.firstName} ${candidate.lastName}`;

  const dispatch = () => {
    if (unresolved.length) return;
    const how = CHANNELS.find((c) => c.id === channel)?.done ?? '';
    const to = channel === 'whatsapp' ? candidate.phone : channel === 'email' ? candidate.email : `${candidate.email} / ${candidate.phone}`;
    logAudit({ area: 'letter-variables', action: `Sent ${active.name} to ${fullName} ${how}`, subjectId: candidate.id, actorId: actor.id, actorName: actor.name });
    showToast(`${active.name} sent to ${fullName} ${how} (${to})`);
    setDispatchOpen(false);
  };

  const download = () => {
    const resolve = (key: string) => LETTER_VARIABLES.find((v) => v.key === key)?.resolve(candidate);
    const text = draft
      .replace(/\{\{\s*(\w+)\s*\}\}/g, (_m, k: string) => resolve(k) ?? `{{${k}}}`)
      .replace(/\*\*([^*\n]+)\*\*/g, '$1')
      .replace(/__([^_\n]+)__/g, '$1')
      .replace(/\*([^*\n]+)\*/g, '$1');
    const url = URL.createObjectURL(new Blob([`2COMS - ${active.name}\n\n${text}\n`], { type: 'text/plain;charset=utf-8' }));
    const a = document.createElement('a');
    a.href = url;
    a.download = `${active.name} - ${fullName}.txt`.replace(/[\\/:*?"<>|]/g, '');
    a.click();
    URL.revokeObjectURL(url);
  };

  const preview = (
    <LetterDocument
      title={active.name}
      body={draft}
      candidate={candidate}
      signatureUrl={sigEnabled ? sig?.imageUrl : undefined}
      signatureNote={sigEnabled ? 'This employee has not uploaded a signature yet.' : `Signature feature is not enabled for ${candidate.clientName}.`}
    />
  );

  return (
    <div className="cc-stack">
      <Toast message={message} variant="solid" accent="purple" />

      {/* Title + template switcher */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
        <h2 className="cc-title text-lg font-bold tracking-tight">{active.name.replace(/ Letter$/, '')} Letter Builder</h2>
        <div className="flex flex-wrap gap-1.5" role="group" aria-label="Letter template">
          {templates.map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => selectTemplate(t)}
              aria-pressed={t.id === activeId}
              className={cn(
                'h-8 px-3.5 rounded-full text-xs font-semibold border transition-colors cursor-pointer whitespace-nowrap',
                t.id === activeId
                  ? 'bg-[color:var(--cc-accent)] border-[color:var(--cc-accent)] text-white shadow-xs'
                  : 'bg-[color:var(--cc-card-bg)] border-[color:var(--cc-card-border)] cc-text hover:bg-[color:var(--cc-accent-soft)]'
              )}
            >
              {t.name}
            </button>
          ))}
        </div>
      </div>
      {readOnly && <p className="cc-muted text-xs">View only: your role can preview templates but not edit or save them.</p>}

      <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)] items-start">
        {/* Left: editor + variables */}
        <section className={CARD} aria-label="Document content">
          <header className="flex items-center justify-between gap-3 mb-3">
            <h3 className="cc-title text-sm font-bold flex items-center gap-2">
              <FileText className="w-4 h-4" aria-hidden /> Document Content
            </h3>
            <div className="flex items-center gap-2">
              {dirty && <span className="tone-warn tone-text text-[11px] font-semibold">Unsaved changes</span>}
              <button type="button" className="cc-btn cc-btn-primary !h-8" disabled={readOnly || !dirty} onClick={save}>
                <Save className="w-3.5 h-3.5" /> Save
              </button>
            </div>
          </header>

          <LetterRichEditor
            ref={editorRef}
            value={draft}
            onChange={change}
            onUndo={undo}
            onRedo={redo}
            canUndo={past.length > 0}
            canRedo={future.length > 0}
            readOnly={readOnly}
            toolbarExtra={
              <button
                type="button"
                onMouseDown={(e) => e.preventDefault()}
                onClick={(e) => setVarMenuAnchor(varMenuAnchor ? null : e.currentTarget)}
                disabled={readOnly}
                aria-haspopup="menu"
                aria-expanded={Boolean(varMenuAnchor)}
                className="h-7 px-2 inline-flex items-center gap-1 rounded-md border border-[color:var(--cc-card-border)] text-xs font-semibold cc-text hover:bg-[color:var(--cc-accent-soft)] cursor-pointer disabled:opacity-40"
              >
                <Braces className="w-3.5 h-3.5" /> Variables <ChevronDown className="w-3 h-3" />
              </button>
            }
          />
          <p className="cc-muted text-[11px] mt-1.5">Last saved by {active.updatedBy}, {formatAuditTime(active.updatedAt)}</p>

          {varMenuAnchor && (
            <FloatingMenu anchor={varMenuAnchor} onClose={() => setVarMenuAnchor(null)} className="cc-card w-64 max-h-80 p-1.5 shadow-lg text-xs">
              {VARIABLE_GROUPS.map((g) => (
                <div key={g} className="py-1">
                  <p className="cc-muted text-[10px] font-semibold uppercase tracking-wide px-2 py-1">{GROUP_META[g].label}</p>
                  {LETTER_VARIABLES.filter((v) => v.group === g).map((v) => (
                    <button
                      key={v.key}
                      type="button"
                      role="menuitem"
                      onMouseDown={(e) => e.preventDefault()}
                      onClick={() => {
                        insertVariable(v.key);
                        setVarMenuAnchor(null);
                      }}
                      className="w-full flex items-center justify-between gap-2 px-2 py-1.5 rounded-md hover:bg-[color:var(--cc-accent-soft)] text-left cursor-pointer"
                    >
                      <span className="cc-title font-medium truncate">{v.label}</span>
                      <code className="cc-muted text-[10px] shrink-0">{v.key}</code>
                    </button>
                  ))}
                </div>
              ))}
            </FloatingMenu>
          )}

          {/* Available Variables */}
          <div className="mt-4 rounded-xl bg-[color:var(--cc-row-hover)] p-3">
            <div className="flex items-center justify-between gap-3 flex-wrap">
              <button
                type="button"
                onClick={() => setVarsOpen((v) => !v)}
                aria-expanded={varsOpen}
                className="cc-title text-sm font-bold inline-flex items-center gap-1.5 cursor-pointer"
              >
                <ChevronDown className={cn('w-4 h-4 transition-transform', !varsOpen && '-rotate-90')} aria-hidden />
                Available Variables
              </button>
              {varsOpen && (
                <label className="relative flex-1 min-w-[10rem] max-w-[15rem]">
                  <Search className="w-3.5 h-3.5 cc-muted absolute left-2.5 top-1/2 -translate-y-1/2" aria-hidden />
                  <input
                    type="search"
                    value={varQuery}
                    onChange={(e) => setVarQuery(e.target.value)}
                    placeholder="Search variables..."
                    aria-label="Search variables"
                    className="cc-input w-full !h-8 !pl-8 text-xs"
                  />
                </label>
              )}
            </div>

            {varsOpen &&
              (varQuery.trim() ? (
                <div className="mt-3 flex flex-wrap gap-1.5">
                  {matches.length ? (
                    matches.map((v) => <VariableChip key={v.key} v={v} disabled={readOnly} onInsert={insertVariable} />)
                  ) : (
                    <p className="cc-muted text-xs py-2">No variables match "{varQuery}".</p>
                  )}
                </div>
              ) : (
                <div className="mt-3 grid grid-cols-1 sm:grid-cols-2 gap-2">
                  {VARIABLE_GROUPS.map((g) => {
                    const meta = GROUP_META[g];
                    const vars = LETTER_VARIABLES.filter((v) => v.group === g);
                    const isOpen = openGroup === g;
                    return (
                      <div key={g} className={cn('min-w-0', isOpen && 'sm:col-span-2')}>
                        <button
                          type="button"
                          onClick={() => setOpenGroup(isOpen ? null : g)}
                          aria-expanded={isOpen}
                          className={cn(
                            'w-full flex items-center gap-2.5 rounded-lg border px-3 py-2.5 text-left transition-colors cursor-pointer',
                            'bg-[color:var(--cc-card-bg)] hover:bg-[color:var(--cc-accent-soft)]',
                            isOpen ? 'border-[color:var(--cc-accent)]' : 'border-[color:var(--cc-card-border)]'
                          )}
                        >
                          <meta.icon className="w-4 h-4 text-[color:var(--cc-accent)] shrink-0" aria-hidden />
                          <span className="cc-title text-xs font-semibold flex-1 truncate">{meta.label}</span>
                          <span className="cc-accent-chip text-[10px] font-bold tabular-nums min-w-5 h-5 px-1.5 rounded-full inline-flex items-center justify-center">{vars.length}</span>
                          <ChevronRight className={cn('w-4 h-4 cc-muted shrink-0 transition-transform', isOpen && 'rotate-90')} aria-hidden />
                        </button>
                        {isOpen && (
                          <div className="flex flex-wrap gap-1.5 pt-2 pb-1">
                            {vars.map((v) => (
                              <VariableChip key={v.key} v={v} disabled={readOnly} onInsert={insertVariable} />
                            ))}
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              ))}
          </div>
        </section>

        {/* Right: live preview */}
        <section className={CARD} aria-label="Live preview">
          <div className="flex items-center gap-2 mb-3">
            <SelectMenu value={candidateId} onChange={(e) => setCandidateId(e.target.value)} className="cc-input flex-1 min-w-0" aria-label="Sample candidate">
              {MOCK_CANDIDATES.map((c) => (
                <option key={c.id} value={c.id}>{c.firstName} {c.lastName} - {c.clientName}</option>
              ))}
            </SelectMenu>
            <button type="button" onClick={() => setDispatchOpen(true)} className="cc-btn cc-btn-primary !h-9 shrink-0">
              <Send className="w-3.5 h-3.5" /> Send
            </button>
            <button type="button" onClick={download} className="cc-btn cc-btn-secondary !h-9 !px-2.5 shrink-0" title="Download letter" aria-label="Download letter">
              <Download className="w-4 h-4" />
            </button>
            <button type="button" onClick={() => setExpanded(true)} className="cc-btn cc-btn-secondary !h-9 !px-2.5 shrink-0" title="Expand preview" aria-label="Expand preview">
              <Maximize2 className="w-4 h-4" />
            </button>
          </div>
          {unresolved.length > 0 && (
            <p role="status" className="tone-bad tone-text text-xs mb-2">
              Unresolved for this candidate: {unresolved.map((k) => `{{${k}}}`).join(', ')}
              {unresolved.includes('last_working_day') && ' (no contract end date on file, so no LWD yet)'}
            </p>
          )}
          {preview}
        </section>
      </div>

      {/* Dispatch: choose the delivery channel, then send */}
      {dispatchOpen && (
        <div className="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-xs flex items-center justify-center p-4" onMouseDown={() => setDispatchOpen(false)}>
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="dispatch-title"
            className="cc-card w-full max-w-2xl p-4 sm:p-6 shadow-2xl"
            onMouseDown={(e) => e.stopPropagation()}
          >
            <div className="flex items-start gap-3 sm:gap-4 rounded-xl bg-[color:var(--cc-row-hover)] p-3 sm:p-4">
              <span className="cc-accent-chip w-11 h-11 rounded-xl flex items-center justify-center shrink-0">
                <Send className="w-5 h-5" aria-hidden />
              </span>
              <div className="min-w-0 flex-1">
                <h3 id="dispatch-title" className="cc-title text-base sm:text-lg font-bold leading-tight">Dispatch Formal {active.name}</h3>
                <p className="cc-muted text-sm mt-0.5">
                  Candidate: <span className="cc-title font-semibold">{fullName}</span> ({candidate.userId})
                </p>
              </div>
              <button type="button" onClick={() => setDispatchOpen(false)} className="cc-muted hover:text-[color:var(--cc-title)] p-1 cursor-pointer" aria-label="Close">
                <X className="w-5 h-5" />
              </button>
            </div>

            <p className="cc-title text-xs font-bold uppercase tracking-wider mt-5 mb-2.5" id="dispatch-channel-label">Select Dispatch Delivery Channel</p>
            <div role="radiogroup" aria-labelledby="dispatch-channel-label" className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
              {CHANNELS.map((c) => {
                const on = channel === c.id;
                return (
                  <button
                    key={c.id}
                    type="button"
                    role="radio"
                    aria-checked={on}
                    onClick={() => setChannel(c.id)}
                    className={cn(
                      'text-left rounded-xl border p-3.5 transition-colors cursor-pointer',
                      on
                        ? 'border-[color:var(--cc-accent)] bg-[color:var(--cc-accent-soft)] ring-1 ring-[color:var(--cc-accent)]'
                        : 'border-[color:var(--cc-card-border)] bg-[color:var(--cc-card-bg)] hover:bg-[color:var(--cc-row-hover)]'
                    )}
                  >
                    <span className={cn('flex items-center gap-2 text-sm font-bold', on ? 'text-[color:var(--cc-accent)]' : 'cc-title')}>
                      <c.icon className="w-4 h-4 text-[color:var(--cc-accent)]" aria-hidden />
                      {c.label}
                    </span>
                    <span className="cc-muted block text-xs mt-1 leading-snug">{c.hint}</span>
                  </button>
                );
              })}
            </div>

            {unresolved.length > 0 && (
              <p role="alert" className="tone-bad tone-text text-xs mt-3">
                Cannot send yet: {unresolved.map((k) => `{{${k}}}`).join(', ')} {unresolved.length === 1 ? 'has' : 'have'} no data for {fullName}.
              </p>
            )}

            <div className="flex justify-center mt-5">
              <button type="button" onClick={dispatch} disabled={unresolved.length > 0} className="cc-btn cc-btn-primary !h-10 !px-6 disabled:opacity-50 disabled:cursor-not-allowed">
                <Send className="w-4 h-4" /> Send {active.name}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Expanded preview */}
      {expanded && (
        <div className="fixed inset-0 z-50 bg-slate-950/70 backdrop-blur-xs flex items-start justify-center p-4 overflow-y-auto" onMouseDown={() => setExpanded(false)}>
          <div role="dialog" aria-modal="true" aria-label={`${active.name} preview`} className="w-full max-w-3xl my-6" onMouseDown={(e) => e.stopPropagation()}>
            <div className="flex justify-end mb-2">
              <button type="button" onClick={() => setExpanded(false)} className="cc-btn cc-btn-secondary !h-9" aria-label="Close preview">
                <X className="w-4 h-4" /> Close
              </button>
            </div>
            {preview}
          </div>
        </div>
      )}
    </div>
  );
};
