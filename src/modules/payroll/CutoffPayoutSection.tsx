import React, { useMemo, useState } from 'react';
import { CalendarClock, Download, Pencil, Plus, Power, PowerOff } from 'lucide-react';
import { SectionCard } from '../../components/page/SectionCard';
import { SelectMenu } from '../../components/ui/SelectMenu';
import { cn } from '../../utils/cn';
import { todayIso } from '../../utils/today';
import { clientName, useClientData } from '../clients/clientStore';
import { ClientAvatar } from '../clients/ClientListPage';
import { ActionBtn, ConfirmDialog, EmptyRow, exportRowsCsv, Field, FilterBar, FormError, Modal, PagerBar, RowActions, SearchBox, StatusChip, Switch, usePaging } from '../clients/ClientUi';
import { AUTO_LOCK_RULES, cutoffService, currentCycle, cycleDatesFor, DEFAULT_CUTOFF, useCutoffConfigs, type AutoLockRule, type CutoffConfig, type CutoffInput } from './cutoffCycle';

const fmt = (iso: string) => {
  const d = new Date(`${iso}T00:00:00`);
  return Number.isNaN(d.getTime()) ? iso : d.toLocaleDateString('en-GB', { day: '2-digit', month: 'short' });
};
const fmtLong = (iso: string) => {
  const d = new Date(`${iso}T00:00:00`);
  return Number.isNaN(d.getTime()) ? iso : d.toLocaleDateString('en-GB', { weekday: 'short', day: '2-digit', month: 'short', year: 'numeric' });
};
const ordinal = (n: number) => `${n}${n % 10 === 1 && n !== 11 ? 'st' : n % 10 === 2 && n !== 12 ? 'nd' : n % 10 === 3 && n !== 13 ? 'rd' : 'th'}`;
const num = (s: string) => (s.trim() === '' ? NaN : Number(s));

/* ------------------------------------------------------------------ */
/* Timeline of one cycle                                                */
/* ------------------------------------------------------------------ */

export const CycleTimeline: React.FC<{ cfg: Pick<CutoffInput, 'cutoffDay' | 'submissionDays' | 'graceDays' | 'approvalDays' | 'payoutDay' | 'payoutNextMonth' | 'autoLock'>; today?: string }> = ({ cfg, today = todayIso() }) => {
  const d = currentCycle(cfg, today);
  const steps = [
    { label: 'Attendance cut-off', date: d.cutoff, note: `Period ${fmt(d.periodStart)} to ${fmt(d.cutoff)}` },
    { label: 'Timesheet submission deadline', date: d.submission, note: cfg.graceDays > 0 ? `Late submissions accepted until ${fmt(d.graceEnd)}` : 'No grace period' },
    { label: 'Timesheet approval deadline', date: d.approval, note: undefined as string | undefined },
    ...(d.lock ? [{ label: 'Attendance auto-locks', date: d.lock, note: cfg.autoLock }] : []),
    { label: 'Payout date', date: d.payout, note: undefined as string | undefined },
  ].sort((a, b) => a.date.localeCompare(b.date));
  const next = steps.find((s) => s.date >= today)?.date;
  return (
    <ol className="space-y-2" aria-label="Cycle timeline">
      {steps.map((s) => (
        <li key={s.label} className="flex items-start gap-3">
          <span className={cn('mt-1 w-2.5 h-2.5 rounded-full shrink-0', s.date < today ? 'bg-emerald-500' : s.date === next ? 'bg-sky-500 ring-4 ring-sky-500/20' : 'bg-slate-300 dark:bg-slate-600')} />
          <div className="min-w-0">
            <p className="cc-title text-xs font-semibold">
              {s.label} <span className="cc-muted font-normal">· {fmtLong(s.date)}</span>
            </p>
            {s.note && <p className="cc-muted text-[11px]">{s.note}</p>}
          </div>
        </li>
      ))}
    </ol>
  );
};

/* ------------------------------------------------------------------ */
/* Dialog                                                               */
/* ------------------------------------------------------------------ */

const CutoffDialog: React.FC<{ config: CutoffConfig | null; takenClientIds: string[]; onClose: () => void; onSaved: (msg: string) => void }> = ({ config, takenClientIds, onClose, onSaved }) => {
  const data = useClientData();
  const [error, setError] = useState<string | null>(null);
  const d = config ?? { ...DEFAULT_CUTOFF, clientId: '' };
  const [f, setF] = useState({
    clientId: d.clientId,
    cutoffDay: String(d.cutoffDay),
    submissionDays: String(d.submissionDays),
    graceDays: String(d.graceDays),
    approvalDays: String(d.approvalDays),
    processingDays: String(d.processingDays),
    payoutDay: String(d.payoutDay),
    payoutNextMonth: d.payoutNextMonth,
    autoLock: d.autoLock as AutoLockRule,
    allowReopen: d.allowReopen,
    status: d.status as 'Active' | 'Inactive',
  });
  const set = <K extends keyof typeof f>(k: K, v: (typeof f)[K]) => setF((c) => ({ ...c, [k]: v }));
  const clients = data.clients.filter((c) => c.id === config?.clientId || (c.status === 'Active' && !takenClientIds.includes(c.id)));

  const input: CutoffInput = {
    clientId: f.clientId,
    cutoffDay: num(f.cutoffDay),
    submissionDays: num(f.submissionDays),
    graceDays: num(f.graceDays),
    approvalDays: num(f.approvalDays),
    processingDays: num(f.processingDays),
    payoutDay: num(f.payoutDay),
    payoutNextMonth: f.payoutNextMonth,
    autoLock: f.autoLock,
    allowReopen: f.allowReopen,
    status: f.status,
  };
  const previewOk = [input.cutoffDay, input.submissionDays, input.graceDays, input.approvalDays, input.payoutDay].every(Number.isInteger) && input.cutoffDay >= 1 && input.cutoffDay <= 31 && input.payoutDay >= 1 && input.payoutDay <= 28;
  const lockHint = AUTO_LOCK_RULES.find((r) => r.value === f.autoLock)?.hint;

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    const res = config ? cutoffService.update(config.id, input) : cutoffService.add(input);
    if (!res.ok) return setError(res.error);
    onSaved(`Cut-off & payout cycle ${config ? 'updated' : 'saved'} for ${clientName(data, f.clientId)}.`);
    onClose();
  };

  return (
    <Modal
      title={config ? 'Edit Cut-off & Payout Cycle' : 'Add Cut-off & Payout Cycle'}
      subtitle="When attendance closes, when timesheets are due, and when salaries are paid"
      icon={<CalendarClock className="w-4 h-4" />}
      size="xl"
      onClose={onClose}
      footer={
        <>
          <button type="button" className="cc-btn cc-btn-secondary" onClick={onClose}>
            Cancel
          </button>
          <button type="submit" form="cutoff-form" className="cc-btn cc-btn-primary">
            {config ? 'Save changes' : 'Save configuration'}
          </button>
        </>
      }
    >
      <form id="cutoff-form" onSubmit={submit} className="grid gap-5 lg:grid-cols-[minmax(0,1.5fr)_minmax(0,1fr)]" noValidate>
        <div className="space-y-4 min-w-0">
          <FormError message={error} />
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <Field label="Client" required className="sm:col-span-2">
              <SelectMenu className="cc-input" value={f.clientId} onChange={(e) => set('clientId', e.target.value)} disabled={!!config}>
                <option value="">Select client</option>
                {clients.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
              </SelectMenu>
            </Field>
            <Field label="Attendance cut-off day" required hint="Day of month the cycle closes. 25 means the 26th to the 25th">
              <input className="cc-input" type="number" min={1} max={31} value={f.cutoffDay} onChange={(e) => set('cutoffDay', e.target.value)} />
            </Field>
            <Field label="Timesheet submission deadline (days after cut-off)" required>
              <input className="cc-input" type="number" min={0} max={10} value={f.submissionDays} onChange={(e) => set('submissionDays', e.target.value)} />
            </Field>
            <Field label="Grace period for late submissions (days)" required hint="0 for none">
              <input className="cc-input" type="number" min={0} max={5} value={f.graceDays} onChange={(e) => set('graceDays', e.target.value)} />
            </Field>
            <Field label="Timesheet approval deadline (days after cut-off)" required>
              <input className="cc-input" type="number" min={0} max={15} value={f.approvalDays} onChange={(e) => set('approvalDays', e.target.value)} />
            </Field>
            <Field label="Payroll processing time (working days)" required hint="Needed between approval and payout">
              <input className="cc-input" type="number" min={0} max={10} value={f.processingDays} onChange={(e) => set('processingDays', e.target.value)} />
            </Field>
            <Field label="Payout day of month" required hint="1 to 28">
              <input className="cc-input" type="number" min={1} max={28} value={f.payoutDay} onChange={(e) => set('payoutDay', e.target.value)} />
            </Field>
            <div className="flex items-center justify-between gap-3 rounded-lg border px-3 py-2 self-end" style={{ borderColor: 'var(--cc-card-border)' }}>
              <div className="min-w-0">
                <p className="cc-title text-xs font-semibold">Paid in the following month</p>
                <p className="cc-muted text-[11px]">Off: paid in the month the cycle closes</p>
              </div>
              <Switch checked={f.payoutNextMonth} onChange={(v) => set('payoutNextMonth', v)} label="Paid in the following month" />
            </div>
            <Field label="Auto-lock rule" required hint={lockHint} className="sm:col-span-2">
              <SelectMenu className="cc-input" value={f.autoLock} onChange={(e) => set('autoLock', e.target.value as AutoLockRule)}>
                {AUTO_LOCK_RULES.map((r) => (
                  <option key={r.value} value={r.value}>
                    {r.value}
                  </option>
                ))}
              </SelectMenu>
            </Field>
            <div className="flex items-center justify-between gap-3 rounded-lg border px-3 py-2" style={{ borderColor: 'var(--cc-card-border)' }}>
              <div className="min-w-0">
                <p className="cc-title text-xs font-semibold">Admin can reopen a locked cycle</p>
                <p className="cc-muted text-[11px]">Allows corrections after the lock</p>
              </div>
              <Switch checked={f.allowReopen} onChange={(v) => set('allowReopen', v)} label="Admin can reopen a locked cycle" />
            </div>
            <Field label="Status">
              <SelectMenu className="cc-input" value={f.status} onChange={(e) => set('status', e.target.value as 'Active' | 'Inactive')}>
                <option value="Active">Active</option>
                <option value="Inactive">Inactive</option>
              </SelectMenu>
            </Field>
          </div>
        </div>

        <aside className="cc-card p-3.5 min-w-0 self-start">
          <h4 className="cc-title text-xs font-bold mb-3">Next cycle preview</h4>
          {previewOk ? <CycleTimeline cfg={input} /> : <p className="cc-muted text-[11px]">Enter valid days to preview the cycle dates.</p>}
        </aside>
      </form>
    </Modal>
  );
};

/* ------------------------------------------------------------------ */
/* Section                                                              */
/* ------------------------------------------------------------------ */

export const CutoffPayoutSection: React.FC<{ canEdit: boolean; showToast: (msg: string) => void }> = ({ canEdit, showToast }) => {
  const data = useClientData();
  const configs = useCutoffConfigs();
  const [search, setSearch] = useState('');
  const [status, setStatus] = useState('all');
  const [editing, setEditing] = useState<CutoffConfig | 'new' | null>(null);
  const [confirm, setConfirm] = useState<CutoffConfig | null>(null);
  const today = todayIso();

  const rows = useMemo(() => {
    const q = search.trim().toLowerCase();
    return configs
      .filter((c) => (status === 'all' || c.status === status) && (!q || clientName(data, c.clientId).toLowerCase().includes(q)))
      .sort((a, b) => clientName(data, a.clientId).localeCompare(clientName(data, b.clientId)));
  }, [configs, search, status, data]);
  const { page, setPage, totalPages, pageItems } = usePaging(rows, `${search}|${status}`);

  const unconfigured = data.clients.filter((c) => c.status === 'Active' && !configs.some((x) => x.clientId === c.id)).length;
  const def = cycleDatesFor({ ...DEFAULT_CUTOFF }, 2027, 0);

  return (
    <SectionCard
      title="Cut-off & payout cycle"
      subtitle={`Client-wise attendance cut-off, timesheet deadlines, grace period, auto-lock and payout date. Clients without a configuration use the default (cut-off ${ordinal(DEFAULT_CUTOFF.cutoffDay)}, payout on the ${ordinal(DEFAULT_CUTOFF.payoutDay)} of the next month).`}
      action={
        <div className="flex gap-2 shrink-0">
          <button
            type="button"
            className="cc-btn cc-btn-secondary"
            onClick={() =>
              exportRowsCsv(
                'payroll-cutoff-cycles.csv',
                ['Client', 'Cut-off day', 'Submission deadline (days after cut-off)', 'Grace (days)', 'Approval deadline (days after cut-off)', 'Processing (working days)', 'Payout day', 'Payout month', 'Auto-lock', 'Admin can reopen', 'Status'],
                rows.map((c) => [clientName(data, c.clientId), c.cutoffDay, c.submissionDays, c.graceDays, c.approvalDays, c.processingDays, c.payoutDay, c.payoutNextMonth ? 'Following month' : 'Same month', c.autoLock, c.allowReopen ? 'Yes' : 'No', c.status])
              )
            }
          >
            <Download className="w-3.5 h-3.5" /> <span className="hidden sm:inline">Export</span>
          </button>
          {canEdit && (
            <button type="button" className="cc-btn cc-btn-primary" onClick={() => setEditing('new')}>
              <Plus className="w-3.5 h-3.5" /> Add
            </button>
          )}
        </div>
      }
    >
      <FilterBar className="lg:grid-cols-3">
        <SearchBox value={search} onChange={setSearch} placeholder="Search client" />
        <SelectMenu aria-label="Filter by status" className="cc-input" value={status} onChange={(e) => setStatus(e.target.value)}>
          <option value="all">All statuses</option>
          <option value="Active">Active</option>
          <option value="Inactive">Inactive</option>
        </SelectMenu>
        <p className="cc-muted text-[11px] self-center">{unconfigured > 0 ? `${unconfigured} active client${unconfigured === 1 ? '' : 's'} on the default cycle` : 'Every active client has its own cycle'}</p>
      </FilterBar>

      <div className="cc-table-wrap">
        <table className="cc-table min-w-[1050px]">
          <thead>
            <tr>
              <th>Client</th>
              <th>Attendance cut-off</th>
              <th>Timesheet submission</th>
              <th>Approval deadline</th>
              <th>Payout date</th>
              <th>Auto-lock</th>
              <th>Status</th>
              <th>Action</th>
            </tr>
          </thead>
          <tbody>
            {pageItems.length === 0 && <EmptyRow cols={8}>No cut-off configurations match these filters.</EmptyRow>}
            {pageItems.map((c) => {
              const d = currentCycle(c, today);
              const client = data.clients.find((x) => x.id === c.clientId);
              return (
                <tr key={c.id}>
                  <td>
                    <div className="flex items-center gap-2.5 lg:min-w-[180px]">
                      {client && <ClientAvatar client={client} />}
                      <p className="cc-title font-semibold">{client?.name ?? '-'}</p>
                    </div>
                  </td>
                  <td className="whitespace-nowrap">
                    <p className="cc-title font-semibold">{fmt(d.cutoff)}</p>
                    <p className="cc-muted text-[11px]">
                      Period {fmt(d.periodStart)} to {fmt(d.cutoff)}
                    </p>
                  </td>
                  <td className="whitespace-nowrap">
                    <p className="cc-title font-semibold">{fmt(d.submission)}</p>
                    <p className="cc-muted text-[11px]">{c.graceDays > 0 ? `Grace till ${fmt(d.graceEnd)}` : 'No grace period'}</p>
                  </td>
                  <td className="whitespace-nowrap">
                    <p className="cc-title font-semibold">{fmt(d.approval)}</p>
                    <p className="cc-muted text-[11px]">{c.approvalDays} days after cut-off</p>
                  </td>
                  <td className="whitespace-nowrap">
                    <p className="cc-title font-semibold">{fmt(d.payout)}</p>
                    <p className="cc-muted text-[11px]">{ordinal(c.payoutDay)} · {c.payoutNextMonth ? 'next month' : 'same month'}</p>
                  </td>
                  <td>
                    <p className="text-xs">{c.autoLock}</p>
                    <p className="cc-muted text-[11px]">{c.allowReopen ? 'Admin can reopen' : 'No reopening'}</p>
                  </td>
                  <td>
                    <StatusChip status={c.status} />
                  </td>
                  <td>
                    <RowActions>
                      {canEdit ? (
                        <>
                          <ActionBtn icon={<Pencil className="w-3.5 h-3.5" />} label="Edit" onClick={() => setEditing(c)} />
                          {c.status === 'Active' ? (
                            <ActionBtn icon={<PowerOff className="w-3.5 h-3.5" />} label="Deactivate" tone="bad" onClick={() => setConfirm(c)} />
                          ) : (
                            <ActionBtn
                              icon={<Power className="w-3.5 h-3.5" />}
                              label="Activate"
                              tone="good"
                              onClick={() => {
                                cutoffService.setStatus(c.id, 'Active');
                                showToast(`${clientName(data, c.clientId)} cycle activated.`);
                              }}
                            />
                          )}
                        </>
                      ) : (
                        <span className="cc-muted text-[11px]">View only</span>
                      )}
                    </RowActions>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
      <PagerBar page={page} totalPages={totalPages} total={rows.length} label="clients" onPage={setPage} />
      <p className="cc-muted text-[11px] mt-2">Default cycle example: cut-off {fmt(def.cutoff)}, approval by {fmt(def.approval)}, payout {fmt(def.payout)}.</p>

      {editing && <CutoffDialog config={editing === 'new' ? null : editing} takenClientIds={configs.map((c) => c.clientId)} onClose={() => setEditing(null)} onSaved={showToast} />}
      {confirm && (
        <ConfirmDialog
          title="Deactivate cycle configuration?"
          danger
          confirmLabel="Deactivate"
          message={
            <>
              <strong>{clientName(data, confirm.clientId)}</strong> will fall back to the default cut-off and payout cycle until this is activated again.
            </>
          }
          onConfirm={() => {
            cutoffService.setStatus(confirm.id, 'Inactive');
            showToast(`${clientName(data, confirm.clientId)} cycle deactivated.`);
          }}
          onClose={() => setConfirm(null)}
        />
      )}
    </SectionCard>
  );
};
