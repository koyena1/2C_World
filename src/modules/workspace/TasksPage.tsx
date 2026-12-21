import React, { useEffect, useMemo, useState } from 'react';
import { ArrowLeft, CheckCircle2, ClipboardList, Download, Eye, Filter, Plus, RotateCcw, Save, Search, Share2, Trash2, Users, X } from 'lucide-react';
import { PageHeader } from '../../components/page/PageHeader';
import { PageBody } from '../../components/page/PageBody';
import { KpiCard } from '../../components/page/KpiCard';
import { SectionCard } from '../../components/page/SectionCard';
import { SelectMenu } from '../../components/ui/SelectMenu';
import { Toast } from '../../components/ui/Toast';
import { useToast } from '../../hooks/useToast';
import { AccessSection } from '../../access/sectionAccess';
import { Chip } from '../dashboard/command-center/shared';
import type { Candidate } from '../../types/onboarding';
import { ActionBtn, ConfirmDialog, EmptyRow, exportRowsCsv, Field, FilterBar, FormError, KpiGrid, Modal, PagerBar, RowActions, SearchBox, formatDate, usePaging } from '../clients/ClientUi';
import { today } from './listStore';
import { ALL_COLUMNS, applyFilters, BASE_COLUMNS, isDone, ME, OPERATORS, taskStore, TASK_DOC_GROUPS, TASK_FIELDS, TASK_USERS, type Operator, type Task, type TaskFilter } from './taskModel';

const colLabel = (k: string) => ALL_COLUMNS.find((c) => c.key === k)?.label ?? k;
const docLabel = (k: string) => TASK_DOC_GROUPS.find((d) => d.key === k)?.label ?? k;
const PRIORITY_TONE = { 'Priority 1': 'bad', 'Priority 2': 'warn', 'Priority 3': 'info' } as const;

/** Candidates shown with the task's columns; for a shared task each row also carries Completed / Pending. */
const CandidateTable: React.FC<{ rows: Candidate[]; columns: string[]; docs: string[]; withStatus?: boolean }> = ({ rows, columns, docs, withStatus }) => {
  const { page, setPage, totalPages, pageItems } = usePaging(rows, `${rows.length}|${columns.join()}|${docs.join()}`);
  const shown = [...BASE_COLUMNS.map((c) => c.key), ...columns];
  return (
    <>
      <div className="cc-table-wrap">
        <table className="cc-table" style={{ minWidth: 640 + shown.length * 90 }}>
          <thead>
            <tr>
              <th>S.No.</th>
              {shown.map((k) => <th key={k}>{colLabel(k)}</th>)}
              {docs.map((d) => <th key={d}>{docLabel(d)}</th>)}
              {withStatus && <th>Status</th>}
            </tr>
          </thead>
          <tbody>
            {pageItems.length === 0 && <EmptyRow cols={shown.length + docs.length + 2}>No data available in table</EmptyRow>}
            {pageItems.map((c, i) => (
              <tr key={c.id}>
                <td className="tabular-nums cc-muted">{(page - 1) * 10 + i + 1}</td>
                {shown.map((k) => {
                  const v = ALL_COLUMNS.find((f) => f.key === k)?.get(c) ?? '';
                  const optional = k === 'clientCode';
                  return <td key={k} className={k === 'name' ? 'cc-title font-semibold' : undefined}>{v || <span className={optional ? 'cc-muted' : 'text-rose-500 text-[11px] font-semibold'}>{optional ? '—' : 'Missing'}</span>}</td>;
                })}
                {docs.map((d) => <td key={d}>{TASK_DOC_GROUPS.find((g) => g.key === d)?.done(c) ? <Chip tone="good">On file</Chip> : <Chip tone="warn">Pending</Chip>}</td>)}
                {withStatus && <td><Chip tone={isDone(c, columns, docs) ? 'good' : 'warn'}>{isDone(c, columns, docs) ? 'Completed' : 'Pending'}</Chip></td>}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <PagerBar page={page} totalPages={totalPages} total={rows.length} label="candidates" onPage={setPage} />
    </>
  );
};

/** Multi-pick: a dropdown that adds to a chip list. */
const MultiPick: React.FC<{ label: string; hint: string; options: { value: string; label: string }[]; value: string[]; onChange: (v: string[]) => void }> = ({ label, hint, options, value, onChange }) => (
  <div className="min-w-0">
    <label className="cc-label">{label}</label>
    <SelectMenu className="cc-input" aria-label={label} value="" onChange={(e) => e.target.value && !value.includes(e.target.value) && onChange([...value, e.target.value])}>
      <option value="">{value.length ? `${value.length} selected: add another` : 'Select'}</option>
      {options.filter((o) => !value.includes(o.value)).map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
    </SelectMenu>
    <p className="cc-hint">{hint}</p>
    {value.length > 0 && (
      <div className="flex flex-wrap gap-1.5 mt-2">
        {value.map((v) => {
          const text = options.find((o) => o.value === v)?.label ?? v;
          return (
            <span key={v} className="inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[11px] cc-text [border-color:var(--cc-divider)]">
              {text}
              <button type="button" aria-label={`Remove ${text}`} onClick={() => onChange(value.filter((x) => x !== v))}><X className="w-3 h-3" /></button>
            </span>
          );
        })}
      </div>
    )}
  </div>
);

const ShareDialog: React.FC<{ onClose: () => void; onShare: (d: { title: string; description: string; start: string; end: string; priority: Task['priority'] }) => void }> = ({ onClose, onShare }) => {
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [start, setStart] = useState(today());
  const [end, setEnd] = useState('');
  const [priority, setPriority] = useState('');
  const [error, setError] = useState<string | null>(null);
  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) return setError('Title is required.');
    if (!end) return setError('End date is required.');
    if (end < start) return setError('End date cannot be before the start date.');
    if (!priority) return setError('Select a task priority.');
    onShare({ title: title.trim(), description: description.trim(), start, end, priority: priority as Task['priority'] });
  };
  return (
    <Modal
      title="Task allocation"
      subtitle="Share this candidate list as a task"
      icon={<Share2 className="w-4 h-4" />}
      onClose={onClose}
      footer={<><button type="button" className="cc-btn cc-btn-secondary" onClick={onClose}>Close</button><button type="submit" form="share-task" className="cc-btn cc-btn-primary">Share Task</button></>}
    >
      <form id="share-task" onSubmit={submit} className="grid grid-cols-1 sm:grid-cols-2 gap-3" noValidate>
        <div className="sm:col-span-2"><FormError message={error} /></div>
        <Field label="Title" required className="sm:col-span-2"><input className="cc-input" aria-label="Title" value={title} maxLength={120} onChange={(e) => setTitle(e.target.value)} autoFocus /></Field>
        <Field label="Start date" required><input type="date" className="cc-input" aria-label="Start date" value={start} onChange={(e) => setStart(e.target.value)} /></Field>
        <Field label="End date" required><input type="date" className="cc-input" aria-label="End date" min={start} value={end} onChange={(e) => setEnd(e.target.value)} /></Field>
        <Field label="Task priority" required className="sm:col-span-2">
          <SelectMenu className="cc-input" aria-label="Task priority" value={priority} onChange={(e) => setPriority(e.target.value)}>
            <option value="">-- Select --</option>
            {['Priority 1', 'Priority 2', 'Priority 3'].map((p) => <option key={p} value={p}>{p}</option>)}
          </SelectMenu>
        </Field>
        <Field label="Description" className="sm:col-span-2"><textarea className="cc-input !h-20 !py-2 resize-none" aria-label="Description" value={description} maxLength={300} onChange={(e) => setDescription(e.target.value)} /></Field>
      </form>
    </Modal>
  );
};

type Draft = Record<string, { operator: Operator | ''; value: string }>;

/** Dynamic Task Create: choose an assignee, fields and document groups, filter the candidates, then save the result as a shared task. */
const CreateTask: React.FC<{ candidates: Candidate[]; onBack: () => void; onToast: (m: string) => void }> = ({ candidates, onBack, onToast }) => {
  const [assignee, setAssignee] = useState('');
  const [columns, setColumns] = useState<string[]>([]);
  const [docs, setDocs] = useState<string[]>([]);
  const [draft, setDraft] = useState<Draft>({});
  const [applied, setApplied] = useState<TaskFilter[]>([]);
  const [sharing, setSharing] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const filterCols = [...BASE_COLUMNS.map((c) => c.key), ...columns];
  const setDraftFor = (k: string, p: Partial<Draft[string]>) => setDraft((d) => ({ ...d, [k]: { ...(d[k] ?? { operator: '' as const, value: '' }), ...p } }));
  const clients = useMemo(() => [...new Set(candidates.map((c) => c.clientName))].sort(), [candidates]);
  const rows = useMemo(() => applyFilters(candidates, applied), [candidates, applied]);

  const search = () => {
    const bad = filterCols.find((k) => draft[k]?.value && !draft[k]?.operator);
    if (bad) return setError(`Choose an operator for "${colLabel(bad)}".`);
    setError(null);
    setApplied(filterCols.filter((k) => draft[k]?.value?.trim() && draft[k]?.operator).map((k) => ({ column: k, operator: draft[k].operator as Operator, value: draft[k].value.trim() })));
  };
  const reset = () => { setDraft({}); setApplied([]); setColumns([]); setDocs([]); setAssignee(''); setError(null); };
  const save = () => {
    if (!assignee) return setError('Select the internal user the task is allocated to.');
    if (columns.length === 0 && docs.length === 0) return setError('Select at least one candidate field or document group to chase.');
    if (rows.length === 0) return setError('No candidates match the filters, so there is nothing to allocate.');
    setError(null);
    setSharing(true);
  };

  return (
    <div className="flex-1 flex flex-col">
      <PageHeader
        icon={ClipboardList}
        title="Dynamic Task"
        subtitle="Build a candidate list with fields and filters, then share it as a task"
        actions={
          <>
            <button type="button" className="cc-btn cc-btn-secondary" onClick={reset}><RotateCcw className="w-3.5 h-3.5" /> Reset</button>
            <button type="button" className="cc-btn cc-btn-secondary" onClick={onBack}><ArrowLeft className="w-3.5 h-3.5" /> Previous</button>
          </>
        }
      />
      <PageBody>
        <FormError message={error} />
        <SectionCard title="Allocate to and what to chase" subtitle="Internal user, fields to display and document groups to check">
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
            <Field label="Task allocated to" required>
              <SelectMenu className="cc-input" aria-label="Task allocated to" value={assignee} onChange={(e) => setAssignee(e.target.value)}>
                <option value="">-- Select Internal Users --</option>
                {TASK_USERS.map((u) => <option key={u} value={u}>{u}</option>)}
              </SelectMenu>
            </Field>
            <MultiPick label="Candidate fields" hint="Select candidate fields to display in the table." options={TASK_FIELDS.map((f) => ({ value: f.key, label: f.label }))} value={columns} onChange={setColumns} />
            <MultiPick label="Group list" hint="Select a group list to perform actions." options={TASK_DOC_GROUPS.map((d) => ({ value: d.key, label: d.label }))} value={docs} onChange={setDocs} />
          </div>
        </SectionCard>

        <SectionCard
          title="Candidates"
          subtitle={`${rows.length} candidate${rows.length === 1 ? '' : 's'} ${applied.length ? 'match the applied filters' : 'in the portal'}`}
          action={
            <div className="flex gap-2">
              <button type="button" className="cc-btn cc-btn-secondary" onClick={search}><Search className="w-3.5 h-3.5" /> Search</button>
              <button type="button" className="cc-btn cc-btn-primary" onClick={save}><Save className="w-3.5 h-3.5" /> Save</button>
            </div>
          }
        >
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 mb-4">
            {filterCols.map((k) => (
              <div key={k} className="rounded-lg border p-2 [border-color:var(--cc-divider)]">
                <p className="cc-title text-[11px] font-semibold mb-1.5">{colLabel(k)}</p>
                <div className="grid grid-cols-[96px_1fr] gap-1.5">
                  <SelectMenu className="cc-input !h-8" aria-label={`Operator for ${colLabel(k)}`} value={draft[k]?.operator ?? ''} onChange={(e) => setDraftFor(k, { operator: e.target.value as Operator })}>
                    <option value="">-- Operator --</option>
                    {OPERATORS.map((o) => <option key={o} value={o}>{o}</option>)}
                  </SelectMenu>
                  {k === 'client' ? (
                    <SelectMenu className="cc-input !h-8" aria-label={`Value for ${colLabel(k)}`} value={draft[k]?.value ?? ''} onChange={(e) => setDraftFor(k, { value: e.target.value })}>
                      <option value="">Any</option>
                      {clients.map((c) => <option key={c} value={c}>{c}</option>)}
                    </SelectMenu>
                  ) : (
                    <input className="cc-input !h-8" aria-label={`Value for ${colLabel(k)}`} placeholder="Search" value={draft[k]?.value ?? ''} onChange={(e) => setDraftFor(k, { value: e.target.value })} onKeyDown={(e) => e.key === 'Enter' && search()} />
                  )}
                </div>
              </div>
            ))}
          </div>
          <CandidateTable rows={rows} columns={columns} docs={docs} />
        </SectionCard>
      </PageBody>
      {sharing && (
        <ShareDialog
          onClose={() => setSharing(false)}
          onShare={(d) => {
            taskStore.add({ id: taskStore.nextId('TK'), ...d, assignee, allocatedBy: ME, columns, docs, filters: applied, candidateIds: rows.map((r) => r.id) });
            onToast(`Task "${d.title}" shared with ${assignee} (${rows.length} candidates).`);
            setSharing(false);
            onBack();
          }}
        />
      )}
    </div>
  );
};

const ViewTask: React.FC<{ task: Task; candidates: Candidate[]; onBack: () => void }> = ({ task, candidates, onBack }) => {
  const [status, setStatus] = useState('');
  const [applied, setApplied] = useState('');
  const all = useMemo(() => candidates.filter((c) => task.candidateIds?.includes(c.id)), [candidates, task]);
  const rows = all.filter((c) => !applied || (applied === 'Completed') === isDone(c, task.columns, task.docs));
  const done = all.filter((c) => isDone(c, task.columns, task.docs)).length;
  return (
    <div className="flex-1 flex flex-col">
      <PageHeader icon={ClipboardList} title="Dynamic Task" subtitle={task.title} actions={<button type="button" className="cc-btn cc-btn-secondary" onClick={onBack}><ArrowLeft className="w-3.5 h-3.5" /> Task list</button>} />
      <PageBody>
        <SectionCard title="Applied filters" subtitle={`${task.id} · ${task.priority} · ${formatDate(task.start)} to ${formatDate(task.end)} · ${task.assignee}`}>
          <div className="flex flex-wrap gap-2">
            {task.filters.length === 0 && <span className="cc-muted text-xs">No filters: all candidates were included.</span>}
            {task.filters.map((f, i) => (
              <span key={i} className="inline-flex items-center gap-1.5 rounded-md border px-2 py-1 text-xs cc-text [border-color:var(--cc-divider)]"><Filter className="w-3 h-3" />{colLabel(f.column)} {f.operator} <strong className="cc-title">{f.value}</strong></span>
            ))}
          </div>
          {task.description && <p className="cc-text text-xs mt-3">{task.description}</p>}
          <p className="cc-muted text-xs mt-2">Fields: {task.columns.map(colLabel).join(', ') || '—'} · Document groups: {task.docs.map(docLabel).join(', ') || '—'}</p>
        </SectionCard>
        <SectionCard title="Task list" subtitle={`${done} of ${all.length} completed`}>
          <FilterBar className="lg:grid-cols-3">
            <SelectMenu aria-label="Search by task status" className="cc-input" value={status} onChange={(e) => setStatus(e.target.value)}>
              <option value="">-- Select Task Type --</option>
              <option value="Completed">Completed</option>
              <option value="Pending">Pending</option>
            </SelectMenu>
            <div className="flex gap-2">
              <button type="button" className="cc-btn cc-btn-primary" onClick={() => setApplied(status)}>Apply Filter</button>
              <button type="button" className="cc-btn cc-btn-secondary" onClick={() => { setStatus(''); setApplied(''); }}>Clear Filter</button>
            </div>
          </FilterBar>
          <CandidateTable rows={rows} columns={task.columns} docs={task.docs} withStatus />
        </SectionCard>
      </PageBody>
    </div>
  );
};

export const TasksPage: React.FC<{ candidates: Candidate[] }> = ({ candidates }) => {
  const tasks = taskStore.use();
  const { message, showToast, hideToast } = useToast(3500);
  const [mode, setMode] = useState<string>('list');
  const [search, setSearch] = useState('');
  const [by, setBy] = useState('all');
  const [removing, setRemoving] = useState<Task | null>(null);

  // Seed tasks take their candidate list from the live candidates the first time the page opens.
  useEffect(() => {
    taskStore.get().filter((t) => t.candidateIds === null).forEach((t) => taskStore.update(t.id, { candidateIds: applyFilters(candidates, t.filters).map((c) => c.id) }));
  }, [candidates]);

  const stats = (t: Task) => {
    const ids = new Set(t.candidateIds ?? []);
    const list = candidates.filter((c) => ids.has(c.id));
    const done = list.filter((c) => isDone(c, t.columns, t.docs)).length;
    return { done, total: list.length, pct: list.length ? Math.round((done / list.length) * 100) : 0 };
  };

  const rows = tasks.filter((t) => (by === 'all' || t.allocatedBy === by) && (!search.trim() || `${t.title} ${t.assignee} ${t.id}`.toLowerCase().includes(search.trim().toLowerCase())));
  const { page, setPage, totalPages, pageItems } = usePaging(rows, `${search}|${by}`);

  if (mode === 'create') return <><CreateTask candidates={candidates} onBack={() => setMode('list')} onToast={showToast} /><Toast message={message} onClose={hideToast} /></>;
  const viewing = tasks.find((t) => t.id === mode);
  if (viewing) return <ViewTask task={viewing} candidates={candidates} onBack={() => setMode('list')} />;

  const all = tasks.map(stats);
  const completed = all.filter((s) => s.total > 0 && s.done === s.total).length;
  const overdue = tasks.filter((t, i) => t.end < today() && all[i].done < all[i].total).length;

  return (
    <div className="flex-1 flex flex-col">
      <PageHeader
        icon={ClipboardList}
        title="Task Allocation"
        subtitle="Share candidate lists as tasks for internal users and track completion"
        actions={
          <>
            <AccessSection view="tasks" id="export">
            <button type="button" className="cc-btn cc-btn-secondary" onClick={() => exportRowsCsv('tasks.csv', ['Task Id', 'Title', 'Start', 'End', 'Priority', 'Allocated to', 'Allocated by', 'Completed', 'Total'], rows.map((t) => { const s = stats(t); return [t.id, t.title, t.start, t.end, t.priority, t.assignee, t.allocatedBy, s.done, s.total]; }))}>
              <Download className="w-3.5 h-3.5" /> Export
            </button>
            </AccessSection>
            <AccessSection view="tasks" id="add-task">
            <button type="button" className="cc-btn cc-btn-primary" onClick={() => setMode('create')}><Plus className="w-3.5 h-3.5" /> Add Task</button>
            </AccessSection>
          </>
        }
      />
      <PageBody>
        <AccessSection view="tasks" id="kpis">
        <KpiGrid>
          <KpiCard label="Total tasks" value={String(tasks.length)} detail="Shared so far" icon={ClipboardList} tone="info" />
          <KpiCard label="Fully completed" value={String(completed)} detail="Every candidate done" icon={CheckCircle2} tone="good" />
          <KpiCard label="Overdue" value={String(overdue)} detail="Past end date, not complete" icon={ClipboardList} tone={overdue ? 'bad' : 'good'} />
          <KpiCard label="Candidates covered" value={String(new Set(tasks.flatMap((t) => t.candidateIds ?? [])).size)} detail="Across all tasks" icon={Users} tone="violet" />
        </KpiGrid>
        </AccessSection>
        <AccessSection view="tasks" id="task-list">
        <SectionCard title="Dynamic task list" subtitle="Progress counts candidates whose chosen fields and documents are now complete">
          <FilterBar className="lg:grid-cols-3">
            <SelectMenu aria-label="Task allocated by users" className="cc-input" value={by} onChange={(e) => setBy(e.target.value)}>
              <option value="all">Task allocated by users</option>
              {TASK_USERS.map((u) => <option key={u} value={u}>{u}</option>)}
            </SelectMenu>
            <SearchBox value={search} onChange={setSearch} placeholder="Search by task title" />
          </FilterBar>
          <div className="cc-table-wrap">
            <table className="cc-table min-w-[900px]">
              <thead><tr><th>Task Id</th><th>Task title</th><th>Task start &amp; end date</th><th>Task allocated to</th><th>Progress (%)</th><th>Action</th></tr></thead>
              <tbody>
                {pageItems.length === 0 && <EmptyRow cols={6}>No tasks match these filters.</EmptyRow>}
                {pageItems.map((t) => {
                  const s = stats(t);
                  return (
                    <tr key={t.id}>
                      <td className="tabular-nums">{t.id.replace('TK-', '').replace(/^0+/, '')}</td>
                      <td className="max-w-[300px]"><span className="cc-title font-semibold">{t.title}</span><span className="block mt-0.5"><Chip tone={PRIORITY_TONE[t.priority]}>{t.priority}</Chip></span></td>
                      <td className="whitespace-nowrap">{t.start} - {t.end}</td>
                      <td>{t.assignee}<span className="cc-muted block text-[11px]">by {t.allocatedBy}</span></td>
                      <td className="min-w-[140px]">
                        <div className="h-1.5 rounded-full bg-slate-200 dark:bg-slate-700 overflow-hidden" role="progressbar" aria-valuenow={s.pct} aria-valuemin={0} aria-valuemax={100} aria-label={`${t.title} progress`}><div className="h-full rounded-full bg-[var(--cc-accent)]" style={{ width: `${s.pct}%` }} /></div>
                        <span className="cc-muted text-[11px] tabular-nums">{s.pct} ({s.done}/{s.total})</span>
                      </td>
                      <td>
                        <RowActions>
                          <ActionBtn icon={<Eye className="w-3.5 h-3.5" />} label="View" tone="info" onClick={() => setMode(t.id)} />
                          <ActionBtn icon={<Trash2 className="w-3.5 h-3.5" />} label="Delete" tone="bad" onClick={() => setRemoving(t)} />
                        </RowActions>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
          <PagerBar page={page} totalPages={totalPages} total={rows.length} label="tasks" onPage={setPage} />
        </SectionCard>
        </AccessSection>
      </PageBody>
      {removing && <ConfirmDialog title="Delete task?" danger confirmLabel="Delete" message={<>Delete <strong>{removing.title}</strong>? Its candidate list is removed.</>} onConfirm={() => { taskStore.remove(removing.id); showToast('Task deleted.'); }} onClose={() => setRemoving(null)} />}
      <Toast message={message} onClose={hideToast} />
    </div>
  );
};
