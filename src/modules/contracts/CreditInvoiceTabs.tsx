import React, { useMemo, useState } from 'react';
import { Download, FileStack, Landmark, Pencil, Plus } from 'lucide-react';
import { SectionCard } from '../../components/page/SectionCard';
import { AnimatedProgressBar } from '../../components/page/MotionBits';
import { SelectMenu } from '../../components/ui/SelectMenu';
import { useRole } from '../../context/RoleContext';
import { Chip } from '../dashboard/command-center/shared';
import { clientName, useClientData } from '../clients/clientStore';
import { ActionBtn, EmptyRow, exportRowsCsv, Field, FilterBar, FormError, Modal, PagerBar, RowActions, SearchBox, StatusChip, Switch, usePaging } from '../clients/ClientUi';
import { BREACH_ACTIONS, GROUP_BY, INVOICE_FREQUENCIES, type ActiveStatus, type BreachAction, type CreditTerms, type GroupBy, type InvoiceFrequency, type InvoiceGrouping } from './billingData';
import { barTone, creditHealth, fmtInr, fmtInrShort, HEALTH_TONE, utilisationPct } from './billingLogic';
import { billingService, useBilling } from './billingStore';
import { ClientCell, ClientFilter, ClientSelect, num, ToggleAction, ToggleField, useStatusToggle } from './BillingUi';
import type { TabProps } from './RateCardTabs';

const StatusSelect: React.FC<{ value: ActiveStatus; onChange: (v: ActiveStatus) => void }> = ({ value, onChange }) => (
  <Field label="Status">
    <SelectMenu className="cc-input" value={value} onChange={(e) => onChange(e.target.value as ActiveStatus)}>
      <option value="Active">Active</option>
      <option value="Inactive">Inactive</option>
    </SelectMenu>
  </Field>
);

const Footer: React.FC<{ formId: string; onClose: () => void; label: string }> = ({ formId, onClose, label }) => (
  <>
    <button type="button" className="cc-btn cc-btn-secondary" onClick={onClose}>
      Cancel
    </button>
    <button type="submit" form={formId} className="cc-btn cc-btn-primary">
      {label}
    </button>
  </>
);

/** Used / limit meter with the percentage; turns amber at the alert threshold and red above 100%. */
const Meter: React.FC<{ used: number; limit: number; alert: number; label: string }> = ({ used, limit, alert, label }) => {
  const pct = utilisationPct(used, limit);
  return (
    <div className="min-w-[160px]">
      <div className="flex items-baseline justify-between gap-2 text-[11px] mb-1">
        <span className="cc-title font-semibold tabular-nums">{fmtInrShort(used)}</span>
        <span className="cc-muted tabular-nums">
          of {fmtInrShort(limit)} · {pct}%
        </span>
      </div>
      <AnimatedProgressBar value={Math.min(pct, 100)} play tone={barTone(pct, alert)} label={label} />
    </div>
  );
};

/* ================================================================== */
/* Credit days, limits and PO caps (one record per client)              */
/* ================================================================== */

const CreditDialog: React.FC<{ terms: CreditTerms | null; onClose: () => void; onSaved: (m: string) => void }> = ({ terms, onClose, onSaved }) => {
  const { actor } = useRole();
  const { credit } = useBilling();
  const [error, setError] = useState<string | null>(null);
  const [f, setF] = useState({
    clientId: terms?.clientId ?? '',
    creditDays: String(terms?.creditDays ?? 30),
    creditLimit: terms ? String(terms.creditLimit) : '',
    poRequired: terms?.poRequired ?? true,
    poCap: String(terms?.poCap ?? 0),
    alertPct: String(terms?.alertPct ?? 80),
    onBreach: (terms?.onBreach ?? 'Require approval') as BreachAction,
    status: (terms?.status ?? 'Active') as ActiveStatus,
  });
  const set = <K extends keyof typeof f>(k: K, v: (typeof f)[K]) => setF((c) => ({ ...c, [k]: v }));

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    const input = {
      clientId: f.clientId,
      creditDays: num(f.creditDays),
      creditLimit: num(f.creditLimit),
      creditUsed: terms?.creditUsed ?? 0,
      poRequired: f.poRequired,
      poCap: f.poRequired ? num(f.poCap) : 0,
      poUsed: f.poRequired ? terms?.poUsed ?? 0 : 0,
      alertPct: num(f.alertPct),
      onBreach: f.onBreach,
      status: f.status,
    };
    const res = terms ? billingService.update('credit', terms.id, input, actor.name) : billingService.add('credit', input, actor.name);
    if (!res.ok) return setError(res.error);
    onSaved(terms ? 'Credit terms updated.' : 'Credit terms added.');
    onClose();
  };

  return (
    <Modal title={terms ? 'Edit Credit & PO Terms' : 'Add Credit & PO Terms'} subtitle="Credit days, credit limit and purchase order cap for a client" icon={<Landmark className="w-4 h-4" />} size="lg" onClose={onClose} footer={<Footer formId="credit-form" onClose={onClose} label={terms ? 'Save changes' : 'Save terms'} />}>
      <form id="credit-form" onSubmit={submit} className="space-y-3" noValidate>
        <FormError message={error} />
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <Field label="Client" required>
            <ClientSelect value={f.clientId} onChange={(id) => set('clientId', id)} disabled={!!terms} exclude={credit.map((c) => c.clientId)} />
          </Field>
          <Field label="Credit days" required hint="Days the client has to pay an invoice">
            <input className="cc-input" type="number" min={0} max={180} value={f.creditDays} onChange={(e) => set('creditDays', e.target.value)} />
          </Field>
          <Field label="Credit limit (₹)" required hint="Maximum outstanding receivable">
            <input className="cc-input" type="number" min={0} value={f.creditLimit} onChange={(e) => set('creditLimit', e.target.value)} />
          </Field>
          <Field label="Alert at utilisation (%)" required hint="Warn when credit or PO use crosses this">
            <input className="cc-input" type="number" min={50} max={100} value={f.alertPct} onChange={(e) => set('alertPct', e.target.value)} />
          </Field>
          <ToggleField label="Purchase order required" hint="Invoices must be raised against a PO">
            <Switch checked={f.poRequired} onChange={(v) => set('poRequired', v)} label="Purchase order required" />
          </ToggleField>
          {f.poRequired && (
            <Field label="PO cap (₹)" required hint="Maximum value billable against POs">
              <input className="cc-input" type="number" min={0} value={f.poCap} onChange={(e) => set('poCap', e.target.value)} />
            </Field>
          )}
          <Field label="When a limit is breached" required>
            <SelectMenu className="cc-input" value={f.onBreach} onChange={(e) => set('onBreach', e.target.value as BreachAction)}>
              {BREACH_ACTIONS.map((b) => (
                <option key={b} value={b}>
                  {b}
                </option>
              ))}
            </SelectMenu>
          </Field>
          <StatusSelect value={f.status} onChange={(v) => set('status', v)} />
        </div>
        {terms && (
          <p className="cc-muted text-[11px]">
            Current outstanding {fmtInr(terms.creditUsed)}
            {terms.poRequired && ` · PO used ${fmtInr(terms.poUsed)}`}. These figures come from billing and are not edited here.
          </p>
        )}
      </form>
    </Modal>
  );
};

export const CreditTab: React.FC<TabProps> = ({ canManage, showToast }) => {
  const data = useClientData();
  const { credit } = useBilling();
  const toggle = useStatusToggle('credit', showToast);
  const [search, setSearch] = useState('');
  const [client, setClient] = useState('all');
  const [health, setHealth] = useState('all');
  const [editing, setEditing] = useState<CreditTerms | 'new' | null>(null);

  const rows = useMemo(() => {
    const q = search.trim().toLowerCase();
    return credit
      .map((c) => ({ c, h: creditHealth(c) }))
      .filter(({ c, h }) => (client === 'all' || c.clientId === client) && (health === 'all' || h === health) && (!q || clientName(data, c.clientId).toLowerCase().includes(q)))
      .sort((a, b) => clientName(data, a.c.clientId).localeCompare(clientName(data, b.c.clientId)));
  }, [credit, search, client, health, data]);
  const { page, setPage, totalPages, pageItems } = usePaging(rows, `${search}|${client}|${health}`);

  return (
    <SectionCard
      title="Credit days, limits & PO caps"
      subtitle="One set of credit terms per client, with live utilisation"
      action={
        <div className="flex gap-2 shrink-0">
          <button type="button" className="cc-btn cc-btn-secondary" onClick={() => exportRowsCsv('credit-terms.csv', ['Client', 'Credit days', 'Credit limit', 'Credit used', 'PO required', 'PO cap', 'PO used', 'Alert %', 'On breach', 'Health', 'Status'], rows.map(({ c, h }) => [clientName(data, c.clientId), c.creditDays, c.creditLimit, c.creditUsed, c.poRequired ? 'Yes' : 'No', c.poCap, c.poUsed, c.alertPct, c.onBreach, h, c.status]))}>
            <Download className="w-3.5 h-3.5" /> <span className="hidden sm:inline">Export</span>
          </button>
          {canManage && (
            <button type="button" className="cc-btn cc-btn-primary" onClick={() => setEditing('new')}>
              <Plus className="w-3.5 h-3.5" /> Add Terms
            </button>
          )}
        </div>
      }
    >
      <FilterBar className="lg:grid-cols-3">
        <SearchBox value={search} onChange={setSearch} placeholder="Search client" />
        <ClientFilter value={client} onChange={setClient} clientIds={credit.map((c) => c.clientId)} />
        <SelectMenu aria-label="Filter by credit health" className="cc-input" value={health} onChange={(e) => setHealth(e.target.value)}>
          <option value="all">All credit health</option>
          {['Within limit', 'Near limit', 'Over limit', 'Inactive'].map((h) => (
            <option key={h} value={h}>
              {h}
            </option>
          ))}
        </SelectMenu>
      </FilterBar>
      <div className="cc-table-wrap">
        <table className="cc-table min-w-[1100px]">
          <thead>
            <tr>
              <th>Client</th>
              <th>Credit days</th>
              <th>Credit utilisation</th>
              <th>PO cap</th>
              <th>On breach</th>
              <th>Health</th>
              <th>Action</th>
            </tr>
          </thead>
          <tbody>
            {pageItems.length === 0 && <EmptyRow cols={7}>No credit terms match these filters.</EmptyRow>}
            {pageItems.map(({ c, h }) => (
              <tr key={c.id}>
                <td>
                  <ClientCell clientId={c.clientId} />
                </td>
                <td className="whitespace-nowrap tabular-nums">{c.creditDays} days</td>
                <td>
                  <Meter used={c.creditUsed} limit={c.creditLimit} alert={c.alertPct} label={`${clientName(data, c.clientId)} credit utilisation`} />
                </td>
                <td>{c.poRequired ? <Meter used={c.poUsed} limit={c.poCap} alert={c.alertPct} label={`${clientName(data, c.clientId)} PO utilisation`} /> : <span className="cc-muted text-[11px]">PO not required</span>}</td>
                <td className="whitespace-nowrap">
                  {c.onBreach}
                  <p className="cc-muted text-[11px]">Alert at {c.alertPct}%</p>
                </td>
                <td>
                  <Chip tone={HEALTH_TONE[h]}>{h}</Chip>
                </td>
                <td>
                  <RowActions>
                    {canManage ? (
                      <>
                        <ActionBtn icon={<Pencil className="w-3.5 h-3.5" />} label="Edit" onClick={() => setEditing(c)} />
                        <ToggleAction status={c.status} onClick={() => toggle.ask(c.id, `${clientName(data, c.clientId)} credit terms`, c.status)} />
                      </>
                    ) : (
                      <span className="cc-muted text-[11px]">View only</span>
                    )}
                  </RowActions>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <PagerBar page={page} totalPages={totalPages} total={rows.length} label="clients" onPage={setPage} />
      {editing && <CreditDialog terms={editing === 'new' ? null : editing} onClose={() => setEditing(null)} onSaved={showToast} />}
      {toggle.dialog}
    </SectionCard>
  );
};

/* ================================================================== */
/* Invoice grouping (one record per client)                             */
/* ================================================================== */

const WEEKDAYS = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'];
const ordinal = (n: number) => `${n}${n % 10 === 1 && n !== 11 ? 'st' : n % 10 === 2 && n !== 12 ? 'nd' : n % 10 === 3 && n !== 13 ? 'rd' : 'th'}`;
const scheduleText = (g: Pick<InvoiceGrouping, 'frequency' | 'billingDay'>) => (g.frequency === 'Monthly' ? `Monthly, on the ${ordinal(g.billingDay)}` : `${g.frequency}, every ${WEEKDAYS[g.billingDay - 1] ?? 'Monday'}`);

const GroupingDialog: React.FC<{ item: InvoiceGrouping | null; onClose: () => void; onSaved: (m: string) => void }> = ({ item, onClose, onSaved }) => {
  const { actor } = useRole();
  const { grouping } = useBilling();
  const data = useClientData();
  const [error, setError] = useState<string | null>(null);
  const [prefixTouched, setPrefixTouched] = useState(!!item);
  const [f, setF] = useState({
    clientId: item?.clientId ?? '',
    groupBy: (item?.groupBy ?? 'Client') as GroupBy,
    frequency: (item?.frequency ?? 'Monthly') as InvoiceFrequency,
    billingDay: String(item?.billingDay ?? 1),
    prefix: item?.prefix ?? '',
    separateNaps: item?.separateNaps ?? false,
    separateReimbursements: item?.separateReimbursements ?? false,
    annexure: item?.annexure ?? true,
    status: (item?.status ?? 'Active') as ActiveStatus,
  });
  const set = <K extends keyof typeof f>(k: K, v: (typeof f)[K]) => setF((c) => ({ ...c, [k]: v }));

  const pickClient = (id: string) => {
    const code = data.clients.find((c) => c.id === id)?.empCodePattern;
    setF((c) => ({ ...c, clientId: id, prefix: prefixTouched || !code ? c.prefix : `INV-${code.toUpperCase()}` }));
  };

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    const input = { clientId: f.clientId, groupBy: f.groupBy, frequency: f.frequency, billingDay: num(f.billingDay), prefix: f.prefix.trim().toUpperCase(), separateNaps: f.separateNaps, separateReimbursements: f.separateReimbursements, annexure: f.annexure, status: f.status };
    const res = item ? billingService.update('grouping', item.id, input, actor.name) : billingService.add('grouping', input, actor.name);
    if (!res.ok) return setError(res.error);
    onSaved(item ? 'Invoice grouping updated.' : 'Invoice grouping added.');
    onClose();
  };

  return (
    <Modal title={item ? 'Edit Invoice Grouping' : 'Add Invoice Grouping'} subtitle="How a client's billing is split into invoices" icon={<FileStack className="w-4 h-4" />} size="lg" onClose={onClose} footer={<Footer formId="group-form" onClose={onClose} label={item ? 'Save changes' : 'Save grouping'} />}>
      <form id="group-form" onSubmit={submit} className="space-y-3" noValidate>
        <FormError message={error} />
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <Field label="Client" required>
            <ClientSelect value={f.clientId} onChange={pickClient} disabled={!!item} exclude={grouping.map((g) => g.clientId)} />
          </Field>
          <Field label="Group invoices by" required>
            <SelectMenu className="cc-input" value={f.groupBy} onChange={(e) => set('groupBy', e.target.value as GroupBy)}>
              {GROUP_BY.map((g) => (
                <option key={g} value={g}>
                  {g}
                </option>
              ))}
            </SelectMenu>
          </Field>
          <Field label="Invoice frequency" required>
            <SelectMenu
              className="cc-input"
              value={f.frequency}
              onChange={(e) => setF((c) => ({ ...c, frequency: e.target.value as InvoiceFrequency, billingDay: '1' }))}
            >
              {INVOICE_FREQUENCIES.map((x) => (
                <option key={x} value={x}>
                  {x}
                </option>
              ))}
            </SelectMenu>
          </Field>
          {f.frequency === 'Monthly' ? (
            <Field label="Billing day of month" required hint="1 to 28">
              <input className="cc-input" type="number" min={1} max={28} value={f.billingDay} onChange={(e) => set('billingDay', e.target.value)} />
            </Field>
          ) : (
            <Field label="Billing weekday" required>
              <SelectMenu className="cc-input" value={f.billingDay} onChange={(e) => set('billingDay', e.target.value)}>
                {WEEKDAYS.map((d, i) => (
                  <option key={d} value={i + 1}>
                    {d}
                  </option>
                ))}
              </SelectMenu>
            </Field>
          )}
          <Field label="Invoice number prefix" required hint="Unique per client, e.g. INV-TCS">
            <input
              className="cc-input font-mono uppercase"
              value={f.prefix}
              maxLength={10}
              onChange={(e) => {
                setPrefixTouched(true);
                set('prefix', e.target.value.toUpperCase().replace(/[^A-Z0-9-]/g, ''));
              }}
            />
          </Field>
          <StatusSelect value={f.status} onChange={(v) => set('status', v)} />
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <ToggleField label="Separate NAPS invoice" hint="Apprentice stipend and fees billed apart">
            <Switch checked={f.separateNaps} onChange={(v) => set('separateNaps', v)} label="Separate NAPS invoice" />
          </ToggleField>
          <ToggleField label="Separate reimbursements" hint="Expenses on their own invoice">
            <Switch checked={f.separateReimbursements} onChange={(v) => set('separateReimbursements', v)} label="Separate reimbursements" />
          </ToggleField>
          <ToggleField label="Attach annexure" hint="Employee-wise breakup sheet">
            <Switch checked={f.annexure} onChange={(v) => set('annexure', v)} label="Attach annexure" />
          </ToggleField>
        </div>
      </form>
    </Modal>
  );
};

export const GroupingTab: React.FC<TabProps> = ({ canManage, showToast }) => {
  const data = useClientData();
  const { grouping } = useBilling();
  const toggle = useStatusToggle('grouping', showToast);
  const [search, setSearch] = useState('');
  const [client, setClient] = useState('all');
  const [groupBy, setGroupBy] = useState('all');
  const [status, setStatus] = useState('all');
  const [editing, setEditing] = useState<InvoiceGrouping | 'new' | null>(null);

  const rows = useMemo(() => {
    const q = search.trim().toLowerCase();
    return grouping
      .filter((g) => (client === 'all' || g.clientId === client) && (groupBy === 'all' || g.groupBy === groupBy) && (status === 'all' || g.status === status) && (!q || g.prefix.toLowerCase().includes(q) || clientName(data, g.clientId).toLowerCase().includes(q)))
      .sort((a, b) => clientName(data, a.clientId).localeCompare(clientName(data, b.clientId)));
  }, [grouping, search, client, groupBy, status, data]);
  const { page, setPage, totalPages, pageItems } = usePaging(rows, `${search}|${client}|${groupBy}|${status}`);

  return (
    <SectionCard
      title="Invoice grouping"
      subtitle="How each client's billing is grouped, scheduled and numbered"
      action={
        <div className="flex gap-2 shrink-0">
          <button type="button" className="cc-btn cc-btn-secondary" onClick={() => exportRowsCsv('invoice-grouping.csv', ['Client', 'Group by', 'Schedule', 'Prefix', 'Separate NAPS', 'Separate reimbursements', 'Annexure', 'Status'], rows.map((g) => [clientName(data, g.clientId), g.groupBy, scheduleText(g), g.prefix, g.separateNaps ? 'Yes' : 'No', g.separateReimbursements ? 'Yes' : 'No', g.annexure ? 'Yes' : 'No', g.status]))}>
            <Download className="w-3.5 h-3.5" /> <span className="hidden sm:inline">Export</span>
          </button>
          {canManage && (
            <button type="button" className="cc-btn cc-btn-primary" onClick={() => setEditing('new')}>
              <Plus className="w-3.5 h-3.5" /> Add Grouping
            </button>
          )}
        </div>
      }
    >
      <FilterBar className="lg:grid-cols-4">
        <SearchBox value={search} onChange={setSearch} placeholder="Search client or prefix" />
        <ClientFilter value={client} onChange={setClient} clientIds={grouping.map((g) => g.clientId)} />
        <SelectMenu aria-label="Filter by grouping" className="cc-input" value={groupBy} onChange={(e) => setGroupBy(e.target.value)}>
          <option value="all">All grouping types</option>
          {GROUP_BY.map((g) => (
            <option key={g} value={g}>
              {g}
            </option>
          ))}
        </SelectMenu>
        <SelectMenu aria-label="Filter by status" className="cc-input" value={status} onChange={(e) => setStatus(e.target.value)}>
          <option value="all">All statuses</option>
          <option value="Active">Active</option>
          <option value="Inactive">Inactive</option>
        </SelectMenu>
      </FilterBar>
      <div className="cc-table-wrap">
        <table className="cc-table min-w-[1000px]">
          <thead>
            <tr>
              <th>Client</th>
              <th>Group invoices by</th>
              <th>Schedule</th>
              <th>Prefix</th>
              <th>Separate invoices</th>
              <th>Status</th>
              <th>Action</th>
            </tr>
          </thead>
          <tbody>
            {pageItems.length === 0 && <EmptyRow cols={7}>No invoice grouping matches these filters.</EmptyRow>}
            {pageItems.map((g) => (
              <tr key={g.id}>
                <td>
                  <ClientCell clientId={g.clientId} />
                </td>
                <td className="cc-title font-semibold">{g.groupBy}</td>
                <td className="whitespace-nowrap">{scheduleText(g)}</td>
                <td className="font-mono">{g.prefix}</td>
                <td>
                  <div className="flex flex-wrap gap-1">
                    {g.separateNaps && <Chip tone="info">NAPS</Chip>}
                    {g.separateReimbursements && <Chip tone="violet">Reimbursements</Chip>}
                    {g.annexure && <Chip tone="muted">Annexure</Chip>}
                    {!g.separateNaps && !g.separateReimbursements && !g.annexure && <span className="cc-muted text-[11px]">None</span>}
                  </div>
                </td>
                <td>
                  <StatusChip status={g.status} />
                </td>
                <td>
                  <RowActions>
                    {canManage ? (
                      <>
                        <ActionBtn icon={<Pencil className="w-3.5 h-3.5" />} label="Edit" onClick={() => setEditing(g)} />
                        <ToggleAction status={g.status} onClick={() => toggle.ask(g.id, `${clientName(data, g.clientId)} invoice grouping`, g.status)} />
                      </>
                    ) : (
                      <span className="cc-muted text-[11px]">View only</span>
                    )}
                  </RowActions>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <PagerBar page={page} totalPages={totalPages} total={rows.length} label="clients" onPage={setPage} />
      {editing && <GroupingDialog item={editing === 'new' ? null : editing} onClose={() => setEditing(null)} onSaved={showToast} />}
      {toggle.dialog}
    </SectionCard>
  );
};
