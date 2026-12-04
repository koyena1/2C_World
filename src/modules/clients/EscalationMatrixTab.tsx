import React, { useMemo, useState } from 'react';
import { AlertTriangle, CheckCircle2, Download, Layers, Pencil, Plus, Power, PowerOff, ShieldAlert, Trash2 } from 'lucide-react';
import { PageHeader } from '../../components/page/PageHeader';
import { PageBody } from '../../components/page/PageBody';
import { KpiCard } from '../../components/page/KpiCard';
import { SectionCard } from '../../components/page/SectionCard';
import { SelectMenu } from '../../components/ui/SelectMenu';
import { Toast } from '../../components/ui/Toast';
import { useToast } from '../../hooks/useToast';
import { useRole } from '../../context/RoleContext';
import { Chip } from '../dashboard/command-center/shared';
import {
  ESCALATION_LEVELS,
  ESCALATION_PRIORITIES,
  ESCALATION_TRIGGERS,
  type EscalationLevel,
  type EscalationPriority,
  type EscalationRule,
  type EscalationTrigger,
  type MasterStatus,
} from '../../data/mockClientData';
import { clientName, clientService, locationName, MAX_SLA_MINS, MIN_SLA_MINS, useClientData } from './clientStore';
import { ActionBtn, ConfirmDialog, EmptyRow, exportRowsCsv, Field, FilterBar, FormError, KpiGrid, Modal, PagerBar, SearchBox, StatusChip, usePaging } from './ClientUi';
import { siteRulesAccess } from './locationSite';
import { ViewOnlyNote } from './locationUi';
import { clientCoverage, formatSla, minsToSla, SLA_UNITS, slaToMins, spocDepartment, type SlaUnit } from './spocMatrix';

const PRIORITY_TONE: Record<EscalationPriority, 'bad' | 'warn' | 'info' | 'muted'> = { Critical: 'bad', High: 'warn', Medium: 'info', Low: 'muted' };
const LEVEL_TONE: Record<EscalationLevel, 'teal' | 'warn' | 'bad'> = { L1: 'teal', L2: 'warn', L3: 'bad' };

/* ------------------------------------------------------------------ */
/* Add / edit                                                           */
/* ------------------------------------------------------------------ */

const RuleDialog: React.FC<{ rule: EscalationRule | null; presetClient?: string; onClose: () => void; onSaved: (msg: string) => void }> = ({ rule, presetClient, onClose, onSaved }) => {
  const data = useClientData();
  const { role } = useRole();
  const sla = minsToSla(rule?.responseSlaMins ?? 240);
  const [clientId, setClientId] = useState(rule?.clientId ?? presetClient ?? '');
  const [locationId, setLocationId] = useState(rule?.locationId ?? '');
  const [trigger, setTrigger] = useState<EscalationTrigger>(rule?.trigger ?? ESCALATION_TRIGGERS[0]);
  const [level, setLevel] = useState<EscalationLevel>(rule?.level ?? 'L1');
  const [spocId, setSpocId] = useState(rule?.spocId ?? '');
  const [priority, setPriority] = useState<EscalationPriority>(rule?.priority ?? 'Medium');
  const [slaValue, setSlaValue] = useState(String(sla.value));
  const [slaUnit, setSlaUnit] = useState<SlaUnit>(sla.unit);
  const [status, setStatus] = useState<MasterStatus>(rule?.status ?? 'Active');
  const [notes, setNotes] = useState(rule?.notes ?? '');
  const [error, setError] = useState<string | null>(null);

  const clients = data.clients.filter((c) => c.status === 'Active' || c.id === rule?.clientId);
  const locations = data.locations.filter((l) => l.clientId === clientId);
  // Contacts of this client that cover the chosen location (client-wide contacts cover every location).
  const contacts = data.spocs.filter((s) => s.clientId === clientId && (locationId === '' || s.locationId === '' || s.locationId === locationId) && (s.status === 'Active' || s.id === rule?.spocId));
  const chain = data.escalations
    .filter((r) => r.id !== rule?.id && r.clientId === clientId && r.locationId === locationId && r.trigger === trigger)
    .sort((a, b) => a.level.localeCompare(b.level));

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    const value = Number(slaValue);
    if (slaValue.trim() === '' || !Number.isFinite(value) || value <= 0) return setError('Enter the response SLA as a positive number.');
    const res = clientService.saveEscalation({ clientId, locationId, trigger, level, spocId, priority, responseSlaMins: slaToMins(value, slaUnit), notes, status }, role, rule?.id);
    if (!res.ok) return setError(res.error);
    onSaved(rule ? `${level} rule updated.` : `${level} rule added for ${clientName(data, clientId)}.`);
    onClose();
  };

  return (
    <Modal
      title={rule ? 'Edit Escalation Rule' : 'Add Escalation Rule'}
      subtitle="One step of a client's L1, L2, L3 escalation chain"
      icon={<ShieldAlert className="w-4 h-4" />}
      size="lg"
      onClose={onClose}
      footer={
        <>
          <button type="button" className="cc-btn cc-btn-secondary" onClick={onClose}>
            Cancel
          </button>
          <button type="submit" form="rule-form" className="cc-btn cc-btn-primary">
            {rule ? 'Save changes' : 'Add rule'}
          </button>
        </>
      }
    >
      <form id="rule-form" onSubmit={submit} className="space-y-3" noValidate>
        <FormError message={error} />
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <Field label="Client" required>
            <SelectMenu
              className="cc-input"
              value={clientId}
              onChange={(e) => {
                setClientId(e.target.value);
                setLocationId('');
                setSpocId('');
              }}
            >
              <option value="">Select client</option>
              {clients.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </SelectMenu>
          </Field>
          <Field label="Location" hint="“All locations” is the client-wide chain.">
            <SelectMenu
              className="cc-input"
              value={locationId}
              disabled={!clientId}
              onChange={(e) => {
                setLocationId(e.target.value);
                setSpocId('');
              }}
            >
              <option value="">All locations</option>
              {locations.map((l) => (
                <option key={l.id} value={l.id}>
                  {l.name} ({l.city})
                </option>
              ))}
            </SelectMenu>
          </Field>
          <Field label="Escalation trigger" required>
            <SelectMenu className="cc-input" value={trigger} onChange={(e) => setTrigger(e.target.value as EscalationTrigger)}>
              {ESCALATION_TRIGGERS.map((t) => (
                <option key={t} value={t}>
                  {t}
                </option>
              ))}
            </SelectMenu>
          </Field>
          <Field label="Level" required>
            <SelectMenu className="cc-input" value={level} onChange={(e) => setLevel(e.target.value as EscalationLevel)}>
              {ESCALATION_LEVELS.map((l) => (
                <option key={l} value={l}>
                  {l}
                </option>
              ))}
            </SelectMenu>
          </Field>
          <Field label="Responsible contact" required className="sm:col-span-2" hint={clientId && contacts.length === 0 ? 'No active contacts for this client and location. Add one in the Contacts tab.' : undefined}>
            <SelectMenu className="cc-input" value={spocId} onChange={(e) => setSpocId(e.target.value)} disabled={!clientId}>
              <option value="">{clientId ? 'Select contact' : 'Select a client first'}</option>
              {contacts.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.name} · {s.designation} · {spocDepartment(s)}
                  {s.status === 'Inactive' ? ' (inactive)' : ''}
                </option>
              ))}
            </SelectMenu>
          </Field>
          <Field label="Priority" required>
            <SelectMenu className="cc-input" value={priority} onChange={(e) => setPriority(e.target.value as EscalationPriority)}>
              {ESCALATION_PRIORITIES.map((p) => (
                <option key={p} value={p}>
                  {p}
                </option>
              ))}
            </SelectMenu>
          </Field>
          <Field label="Status">
            <SelectMenu className="cc-input" value={status} onChange={(e) => setStatus(e.target.value as MasterStatus)}>
              <option value="Active">Active</option>
              <option value="Inactive">Inactive</option>
            </SelectMenu>
          </Field>
          <Field label="Response SLA" required hint="Time to respond. A higher level must allow at least as long as the level below.">
            <div className="grid grid-cols-[1fr_auto] gap-2">
              <input className="cc-input" inputMode="decimal" aria-label="Response SLA value" value={slaValue} onChange={(e) => setSlaValue(e.target.value.replace(/[^\d.]/g, ''))} />
              <SelectMenu aria-label="Response SLA unit" className="cc-input" value={slaUnit} onChange={(e) => setSlaUnit(e.target.value as SlaUnit)}>
                {SLA_UNITS.map((u) => (
                  <option key={u}>{u}</option>
                ))}
              </SelectMenu>
            </div>
          </Field>
          <Field label="Notes" hint={`${notes.length}/300`}>
            <textarea className="cc-input !h-16 !py-2 resize-none" value={notes} onChange={(e) => setNotes(e.target.value.slice(0, 300))} />
          </Field>
        </div>
        {clientId && (
          <section className="cc-card p-3">
            <h4 className="cc-title text-xs font-bold mb-1.5">
              Other levels in this chain ({trigger} · {locationName(data, locationId)})
            </h4>
            {chain.length === 0 ? (
              <p className="cc-muted text-[11px]">This is the first rule in the chain.</p>
            ) : (
              <ul className="cc-divide">
                {chain.map((r) => (
                  <li key={r.id} className="py-1 text-[11px] cc-text">
                    <strong>{r.level}</strong> · {data.spocs.find((s) => s.id === r.spocId)?.name ?? '—'} · {formatSla(r.responseSlaMins)}
                    {r.status === 'Inactive' && <span className="cc-muted"> (inactive)</span>}
                  </li>
                ))}
              </ul>
            )}
          </section>
        )}
      </form>
    </Modal>
  );
};

/* ------------------------------------------------------------------ */
/* Tab                                                                  */
/* ------------------------------------------------------------------ */

export const EscalationMatrixTab: React.FC<{ tabs: React.ReactNode; initialClient?: string }> = ({ tabs, initialClient = 'all' }) => {
  const data = useClientData();
  const { role } = useRole();
  const canManage = siteRulesAccess(role) === 'manage';
  const { message, showToast, hideToast } = useToast(3500);
  const [search, setSearch] = useState('');
  const [client, setClient] = useState(initialClient);
  const [location, setLocation] = useState('all');
  const [trigger, setTrigger] = useState('all');
  const [level, setLevel] = useState('all');
  const [priority, setPriority] = useState('all');
  const [status, setStatus] = useState('all');
  const [editing, setEditing] = useState<EscalationRule | 'new' | null>(null);
  const [toggling, setToggling] = useState<EscalationRule | null>(null);
  const [removing, setRemoving] = useState<EscalationRule | null>(null);

  const spocName = (id: string) => data.spocs.find((s) => s.id === id)?.name ?? '—';
  const locationOptions = data.locations.filter((l) => client === 'all' || l.clientId === client);

  const rows = useMemo(() => {
    const q = search.trim().toLowerCase();
    return data.escalations
      .filter((r) => {
        const spoc = data.spocs.find((s) => s.id === r.spocId);
        return (
          (client === 'all' || r.clientId === client) &&
          (location === 'all' || r.locationId === location) &&
          (trigger === 'all' || r.trigger === trigger) &&
          (level === 'all' || r.level === level) &&
          (priority === 'all' || r.priority === priority) &&
          (status === 'all' || r.status === status) &&
          (!q || [clientName(data, r.clientId), r.trigger, spoc?.name ?? '', spoc?.email ?? '', spoc?.designation ?? ''].some((x) => x.toLowerCase().includes(q)))
        );
      })
      .sort((a, b) => clientName(data, a.clientId).localeCompare(clientName(data, b.clientId)) || a.locationId.localeCompare(b.locationId) || a.trigger.localeCompare(b.trigger) || a.level.localeCompare(b.level));
  }, [data, search, client, location, trigger, level, priority, status]);

  const { page, setPage, totalPages, pageItems } = usePaging(rows, `${search}|${client}|${location}|${trigger}|${level}|${priority}|${status}`);

  const activeClients = data.clients.filter((c) => c.status === 'Active');
  const coverage = activeClients.map((c) => clientCoverage(data, c.id));
  const full = coverage.filter((c) => c.status === 'Full').length;
  const none = coverage.filter((c) => c.status === 'None').length;
  const activeRules = data.escalations.filter((r) => r.status === 'Active').length;

  const setRuleStatus = (r: EscalationRule) => {
    const next: MasterStatus = r.status === 'Active' ? 'Inactive' : 'Active';
    const res = clientService.setEscalationStatus(r.id, next, role);
    showToast(res.ok ? `${r.level} rule ${next === 'Active' ? 'activated' : 'deactivated'}.` : res.error);
  };

  return (
    <div className="flex-1 flex flex-col">
      <PageHeader
        icon={Layers}
        title="Client SPOC Manage"
        subtitle="Contacts, departments and escalation matrix for each client and location"
        actions={
          <>
            <button
              type="button"
              className="cc-btn cc-btn-secondary"
              onClick={() =>
                exportRowsCsv(
                  'escalation-matrix.csv',
                  ['Client', 'Location', 'Trigger', 'Level', 'Responsible Contact', 'Designation', 'Email', 'Phone', 'Priority', 'Response SLA (min)', 'Response SLA', 'Status', 'Notes'],
                  rows.map((r) => {
                    const s = data.spocs.find((x) => x.id === r.spocId);
                    return [clientName(data, r.clientId), locationName(data, r.locationId), r.trigger, r.level, s?.name ?? '', s?.designation ?? '', s?.email ?? '', s?.phone ?? '', r.priority, r.responseSlaMins, formatSla(r.responseSlaMins), r.status, r.notes];
                  })
                )
              }
            >
              <Download className="w-3.5 h-3.5" /> Export
            </button>
            {canManage && (
              <button type="button" className="cc-btn cc-btn-primary" onClick={() => setEditing('new')}>
                <Plus className="w-3.5 h-3.5" /> Add Rule
              </button>
            )}
          </>
        }
      />
      <PageBody>
        {tabs}
        {!canManage && <ViewOnlyNote />}
        <KpiGrid>
          <KpiCard label="Escalation rules" value={String(data.escalations.length)} detail={`${activeRules} active`} icon={Layers} tone="info" />
          <KpiCard label="Active rules" value={String(activeRules)} detail="In force" icon={CheckCircle2} tone="good" />
          <KpiCard label="Full L1 to L3 chains" value={`${full}/${activeClients.length}`} detail="Active clients" icon={ShieldAlert} tone="violet" />
          <KpiCard label="Clients with no chain" value={String(none)} detail={none ? 'Add an L1 rule' : 'All have a chain'} icon={AlertTriangle} tone={none ? 'warn' : 'good'} />
        </KpiGrid>

        <SectionCard title="Escalation matrix" subtitle="Who responds at each level, for which trigger, and how fast">
          <FilterBar className="lg:grid-cols-4 xl:grid-cols-7">
            <SearchBox value={search} onChange={setSearch} placeholder="Search matrix" />
            <SelectMenu
              aria-label="Filter by client"
              className="cc-input"
              value={client}
              onChange={(e) => {
                setClient(e.target.value);
                setLocation('all');
              }}
            >
              <option value="all">All clients</option>
              {data.clients.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </SelectMenu>
            <SelectMenu aria-label="Filter by location" className="cc-input" value={location} onChange={(e) => setLocation(e.target.value)}>
              <option value="all">All locations</option>
              {locationOptions.map((l) => (
                <option key={l.id} value={l.id}>
                  {l.name}
                </option>
              ))}
            </SelectMenu>
            <SelectMenu aria-label="Filter by trigger" className="cc-input" value={trigger} onChange={(e) => setTrigger(e.target.value)}>
              <option value="all">All triggers</option>
              {ESCALATION_TRIGGERS.map((t) => (
                <option key={t} value={t}>
                  {t}
                </option>
              ))}
            </SelectMenu>
            <SelectMenu aria-label="Filter by level" className="cc-input" value={level} onChange={(e) => setLevel(e.target.value)}>
              <option value="all">All levels</option>
              {ESCALATION_LEVELS.map((l) => (
                <option key={l} value={l}>
                  {l}
                </option>
              ))}
            </SelectMenu>
            <SelectMenu aria-label="Filter by priority" className="cc-input" value={priority} onChange={(e) => setPriority(e.target.value)}>
              <option value="all">All priorities</option>
              {ESCALATION_PRIORITIES.map((p) => (
                <option key={p} value={p}>
                  {p}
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
            <table className="cc-table min-w-[900px]">
              <thead>
                <tr>
                  <th>Client / Location</th>
                  <th>Trigger</th>
                  <th>Level</th>
                  <th>Responsible contact</th>
                  <th>Priority</th>
                  <th>Response SLA</th>
                  <th>Status</th>
                  {canManage && <th>Action</th>}
                </tr>
              </thead>
              <tbody>
                {pageItems.length === 0 && <EmptyRow cols={canManage ? 8 : 7}>No escalation rules match these filters.</EmptyRow>}
                {pageItems.map((r) => {
                  const s = data.spocs.find((x) => x.id === r.spocId);
                  return (
                    <tr key={r.id}>
                      <td>
                        <p className="cc-title font-semibold">{clientName(data, r.clientId)}</p>
                        <p className="cc-muted text-[11px]">{locationName(data, r.locationId)}</p>
                      </td>
                      <td>
                        <p className="max-w-[170px]">{r.trigger}</p>
                        {r.notes && <p className="cc-muted text-[11px] max-w-[220px] truncate" title={r.notes}>{r.notes}</p>}
                      </td>
                      <td>
                        <Chip tone={LEVEL_TONE[r.level]}>{r.level}</Chip>
                      </td>
                      <td>
                        <p className="cc-title font-semibold">{spocName(r.spocId)}</p>
                        <p className="cc-muted text-[11px]">
                          {s ? `${s.designation} · ${s.phone}` : ''}
                          {s?.status === 'Inactive' && <span className="text-rose-500"> · contact inactive</span>}
                        </p>
                      </td>
                      <td>
                        <Chip tone={PRIORITY_TONE[r.priority]}>{r.priority}</Chip>
                      </td>
                      <td className="whitespace-nowrap">{formatSla(r.responseSlaMins)}</td>
                      <td>
                        <StatusChip status={r.status} />
                      </td>
                      {canManage && (
                        <td>
                          <div className="flex flex-wrap items-center gap-1.5 max-w-[104px]">
                            <ActionBtn icon={<Pencil className="w-3.5 h-3.5" />} label="Edit" onClick={() => setEditing(r)} />
                            {r.status === 'Active' ? (
                              <ActionBtn icon={<PowerOff className="w-3.5 h-3.5" />} label="Deactivate" tone="bad" onClick={() => setToggling(r)} />
                            ) : (
                              <ActionBtn icon={<Power className="w-3.5 h-3.5" />} label="Activate" tone="good" onClick={() => setRuleStatus(r)} />
                            )}
                            <ActionBtn icon={<Trash2 className="w-3.5 h-3.5" />} label="Delete" tone="bad" onClick={() => setRemoving(r)} />
                          </div>
                        </td>
                      )}
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
          <PagerBar page={page} totalPages={totalPages} total={rows.length} label="rules" onPage={setPage} />
          <p className="cc-muted text-[11px]">
            Response SLAs must not shrink as the level goes up. Allowed range: {formatSla(MIN_SLA_MINS)} to {formatSla(MAX_SLA_MINS)}.
          </p>
        </SectionCard>
      </PageBody>

      {editing && <RuleDialog rule={editing === 'new' ? null : editing} presetClient={client !== 'all' ? client : undefined} onClose={() => setEditing(null)} onSaved={showToast} />}
      {toggling && (
        <ConfirmDialog
          title="Deactivate rule?"
          danger
          confirmLabel="Deactivate"
          message={
            <>
              The {toggling.level} step for “{toggling.trigger}” at {clientName(data, toggling.clientId)} will stop applying. The chain will have a gap until it is re-activated.
            </>
          }
          onConfirm={() => setRuleStatus(toggling)}
          onClose={() => setToggling(null)}
        />
      )}
      {removing && (
        <ConfirmDialog
          title="Delete rule?"
          danger
          confirmLabel="Delete"
          message={
            <>
              The {removing.level} rule for “{removing.trigger}” at {clientName(data, removing.clientId)} ({locationName(data, removing.locationId)}) will be removed permanently. Deactivate it instead to keep it on record.
            </>
          }
          onConfirm={() => {
            const res = clientService.removeEscalation(removing.id, role);
            showToast(res.ok ? 'Rule deleted.' : res.error);
          }}
          onClose={() => setRemoving(null)}
        />
      )}
      <Toast message={message} onClose={hideToast} />
    </div>
  );
};
