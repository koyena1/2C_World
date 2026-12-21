import React, { useMemo, useState } from 'react';
import { AlertTriangle, Building2, CheckCircle2, Download, Eye, Mail, Pencil, Phone, Plus, Power, PowerOff, UserRound, Users } from 'lucide-react';
import { PageHeader } from '../../components/page/PageHeader';
import { PageBody } from '../../components/page/PageBody';
import { KpiCard } from '../../components/page/KpiCard';
import { SectionCard } from '../../components/page/SectionCard';
import { CategoryTabs } from '../../components/page/CategoryTabs';
import { SelectMenu } from '../../components/ui/SelectMenu';
import { Toast } from '../../components/ui/Toast';
import { useToast } from '../../hooks/useToast';
import { useRole } from '../../context/RoleContext';
import { AccessSection, useVisibleTabs } from '../../access/sectionAccess';
import { Chip } from '../dashboard/command-center/shared';
import { CONTACT_DEPARTMENTS, SPOC_TYPES, type ContactDepartment, type MasterStatus, type Spoc, type SpocType } from '../../data/mockClientData';
import { clientName, clientService, locationName, useClientData, useClientFocus } from './clientStore';
import {
  ActionBtn,
  ConfirmDialog,
  EmptyRow,
  exportRowsCsv,
  Field,
  FilterBar,
  FormError,
  KpiGrid,
  Modal,
  PagerBar,
  RowActions,
  SearchBox,
  SidePanel,
  StatusChip,
  usePaging,
} from './ClientUi';
import { siteRulesAccess } from './locationSite';
import { Detail, ViewOnlyNote } from './locationUi';
import { EscalationMatrixTab } from './EscalationMatrixTab';
import { SpocOverviewTab } from './SpocOverviewTab';
import { formatSla, spocDepartment } from './spocMatrix';

export const TYPE_TONE: Record<SpocType, 'info' | 'teal' | 'warn' | 'bad' | 'violet'> = {
  HR: 'info',
  Operations: 'teal',
  Finance: 'warn',
  Escalation: 'bad',
  'Account Manager': 'violet',
};

export const DEPT_TONE: Record<ContactDepartment, 'info' | 'teal' | 'warn' | 'bad' | 'violet'> = {
  Hiring: 'info',
  Operations: 'teal',
  Finance: 'warn',
  Compliance: 'bad',
  NAPS: 'violet',
};

/* ------------------------------------------------------------------ */
/* Add / edit                                                           */
/* ------------------------------------------------------------------ */

const SpocDialog: React.FC<{ spoc: Spoc | null; presetClient?: string; onClose: () => void; onSaved: (msg: string) => void }> = ({ spoc, presetClient, onClose, onSaved }) => {
  const data = useClientData();
  const { role } = useRole();
  const [clientId, setClientId] = useState(spoc?.clientId ?? presetClient ?? '');
  const [locationId, setLocationId] = useState(spoc?.locationId ?? '');
  const [type, setType] = useState<SpocType>(spoc?.type ?? 'HR');
  const [department, setDepartment] = useState<ContactDepartment>(spoc ? spocDepartment(spoc) : 'Hiring');
  const [name, setName] = useState(spoc?.name ?? '');
  const [email, setEmail] = useState(spoc?.email ?? '');
  const [phone, setPhone] = useState(spoc?.phone ?? '');
  const [altPhone, setAltPhone] = useState(spoc?.altPhone ?? '');
  const [designation, setDesignation] = useState(spoc?.designation ?? '');
  const [status, setStatus] = useState<MasterStatus>(spoc?.status ?? 'Active');
  const [error, setError] = useState<string | null>(null);

  const clients = data.clients.filter((c) => c.status === 'Active' || c.id === spoc?.clientId);
  const locations = data.locations.filter((l) => l.clientId === clientId);

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    const input = { clientId, locationId, name, email, phone, altPhone, designation, type, department, status };
    const res = spoc ? clientService.updateSpoc(spoc.id, input, role) : clientService.addSpoc(input, role);
    if (!res.ok) return setError(res.error);
    onSaved(spoc ? `Contact "${name.trim()}" updated.` : `Contact "${name.trim()}" added.`);
    onClose();
  };

  return (
    <Modal
      title={spoc ? 'Edit Client Contact' : 'Add Client Contact'}
      subtitle="Contact person for a client or one of its locations"
      icon={<UserRound className="w-4 h-4" />}
      size="lg"
      onClose={onClose}
      footer={
        <>
          <button type="button" className="cc-btn cc-btn-secondary" onClick={onClose}>
            Cancel
          </button>
          <button type="submit" form="spoc-form" className="cc-btn cc-btn-primary">
            {spoc ? 'Save changes' : 'Add contact'}
          </button>
        </>
      }
    >
      <form id="spoc-form" onSubmit={submit} className="space-y-3" noValidate>
        <FormError message={error} />
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <Field label="Client" required>
            <SelectMenu
              className="cc-input"
              value={clientId}
              onChange={(e) => {
                setClientId(e.target.value);
                setLocationId('');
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
          <Field label="Location" hint="Leave as “All locations” when this person covers the whole client.">
            <SelectMenu className="cc-input" value={locationId} onChange={(e) => setLocationId(e.target.value)} disabled={!clientId}>
              <option value="">All locations</option>
              {locations.map((l) => (
                <option key={l.id} value={l.id}>
                  {l.name} ({l.city})
                </option>
              ))}
            </SelectMenu>
          </Field>
          <Field label="Department" required>
            <SelectMenu className="cc-input" value={department} onChange={(e) => setDepartment(e.target.value as ContactDepartment)}>
              {CONTACT_DEPARTMENTS.map((d) => (
                <option key={d} value={d}>
                  {d}
                </option>
              ))}
            </SelectMenu>
          </Field>
          <Field label="SPOC type" required>
            <SelectMenu className="cc-input" value={type} onChange={(e) => setType(e.target.value as SpocType)}>
              {SPOC_TYPES.map((t) => (
                <option key={t} value={t}>
                  {t}
                </option>
              ))}
            </SelectMenu>
          </Field>
          <Field label="Contact name" required>
            <input className="cc-input" value={name} onChange={(e) => setName(e.target.value)} maxLength={60} placeholder="Full name" />
          </Field>
          <Field label="Designation" required>
            <input className="cc-input" value={designation} onChange={(e) => setDesignation(e.target.value)} maxLength={60} placeholder="e.g. Regional HR Head" />
          </Field>
          <Field label="Email" required>
            <input className="cc-input" type="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="name@company.com" />
          </Field>
          <Field label="Status">
            <SelectMenu className="cc-input" value={status} onChange={(e) => setStatus(e.target.value as MasterStatus)}>
              <option value="Active">Active</option>
              <option value="Inactive">Inactive</option>
            </SelectMenu>
          </Field>
          <Field label="Contact number" required hint="10-digit mobile number">
            <input className="cc-input" inputMode="numeric" value={phone} onChange={(e) => setPhone(e.target.value.replace(/\D/g, '').slice(0, 10))} placeholder="9XXXXXXXXX" />
          </Field>
          <Field label="Alternate contact number" hint="Optional">
            <input className="cc-input" inputMode="numeric" value={altPhone} onChange={(e) => setAltPhone(e.target.value.replace(/\D/g, '').slice(0, 10))} placeholder="9XXXXXXXXX" />
          </Field>
        </div>
      </form>
    </Modal>
  );
};

/* ------------------------------------------------------------------ */
/* View                                                                 */
/* ------------------------------------------------------------------ */

const SpocView: React.FC<{ spocId: string; canManage: boolean; onClose: () => void; onEdit: (s: Spoc) => void }> = ({ spocId, canManage, onClose, onEdit }) => {
  const data = useClientData();
  const s = data.spocs.find((x) => x.id === spocId);
  if (!s) return null;
  const rules = data.escalations.filter((r) => r.spocId === s.id);
  const colleagues = data.spocs.filter((x) => x.clientId === s.clientId && x.id !== s.id);
  return (
    <SidePanel title={s.name} subtitle={`${s.designation} · ${clientName(data, s.clientId)}`} onClose={onClose}>
      <div className="flex items-center justify-between gap-2">
        <StatusChip status={s.status} />
        {canManage && (
          <button type="button" className="cc-btn cc-btn-secondary" onClick={() => onEdit(s)}>
            <Pencil className="w-3.5 h-3.5" /> Edit contact
          </button>
        )}
      </div>
      <div className="grid grid-cols-2 gap-3">
        <Detail label="Client">{clientName(data, s.clientId)}</Detail>
        <Detail label="Location">{locationName(data, s.locationId)}</Detail>
        <Detail label="Department">{spocDepartment(s)}</Detail>
        <Detail label="SPOC type">{s.type}</Detail>
        <Detail label="Email">
          <a href={`mailto:${s.email}`} className="hover:underline">
            {s.email}
          </a>
        </Detail>
        <Detail label="Contact number">{s.phone}</Detail>
        <Detail label="Alternate number">{s.altPhone}</Detail>
      </div>
      <section className="cc-card p-3">
        <h4 className="cc-title text-xs font-bold mb-2">Escalation responsibilities ({rules.length})</h4>
        {rules.length === 0 ? (
          <p className="cc-muted text-[11px]">Not part of any escalation chain.</p>
        ) : (
          <ul className="cc-divide">
            {rules.map((r) => (
              <li key={r.id} className="py-1.5 flex items-center justify-between gap-2 text-[11px] cc-text">
                <span>
                  <strong>{r.level}</strong> · {r.trigger} · {locationName(data, r.locationId)} · respond in {formatSla(r.responseSlaMins)}
                </span>
                <StatusChip status={r.status} />
              </li>
            ))}
          </ul>
        )}
      </section>
      <section className="cc-card p-3">
        <h4 className="cc-title text-xs font-bold mb-2">Other contacts at this client ({colleagues.length})</h4>
        {colleagues.length === 0 ? (
          <p className="cc-muted text-[11px]">No other contacts.</p>
        ) : (
          <ul className="cc-divide">
            {colleagues.map((c) => (
              <li key={c.id} className="py-1.5 text-[11px] cc-text">
                {c.name} · {spocDepartment(c)} · {locationName(data, c.locationId)}
                {c.status === 'Inactive' && <span className="cc-muted"> (inactive)</span>}
              </li>
            ))}
          </ul>
        )}
      </section>
    </SidePanel>
  );
};

/* ------------------------------------------------------------------ */
/* Contacts tab                                                         */
/* ------------------------------------------------------------------ */

const ContactsTab: React.FC<{ tabs: React.ReactNode }> = ({ tabs }) => {
  const data = useClientData();
  const { role } = useRole();
  const canManage = siteRulesAccess(role) === 'manage';
  const focusClient = useClientFocus();
  const { message, showToast, hideToast } = useToast(3500);
  const [search, setSearch] = useState('');
  const [client, setClient] = useState(focusClient || 'all');
  const [location, setLocation] = useState('all');
  const [department, setDepartment] = useState('all');
  const [type, setType] = useState('all');
  const [status, setStatus] = useState('all');
  const [editing, setEditing] = useState<Spoc | 'new' | null>(null);
  const [viewing, setViewing] = useState<string | null>(null);
  const [toggling, setToggling] = useState<Spoc | null>(null);

  const locationOptions = data.locations.filter((l) => client === 'all' || l.clientId === client);

  const rows = useMemo(() => {
    const q = search.trim().toLowerCase();
    return data.spocs.filter(
      (s) =>
        (client === 'all' || s.clientId === client) &&
        (location === 'all' || s.locationId === location) &&
        (department === 'all' || spocDepartment(s) === department) &&
        (type === 'all' || s.type === type) &&
        (status === 'all' || s.status === status) &&
        (!q || [s.name, s.email, s.phone, s.altPhone, s.designation, spocDepartment(s), clientName(data, s.clientId)].some((x) => x.toLowerCase().includes(q)))
    );
  }, [data, search, client, location, department, type, status]);

  const { page, setPage, totalPages, pageItems } = usePaging(rows, `${search}|${client}|${location}|${department}|${type}|${status}`);

  const apply = (s: Spoc) => {
    const next: MasterStatus = s.status === 'Active' ? 'Inactive' : 'Active';
    const res = clientService.setSpocStatus(s.id, next, role);
    showToast(res.ok ? `${s.name} ${next === 'Active' ? 'activated' : 'deactivated'}.` : res.error);
  };
  const liveRulesOf = (s: Spoc) => data.escalations.filter((r) => r.spocId === s.id && r.status === 'Active').length;

  const active = data.spocs.filter((s) => s.status === 'Active');
  const covered = new Set(active.map((s) => s.clientId));
  const activeClients = data.clients.filter((c) => c.status === 'Active');
  const uncovered = activeClients.filter((c) => !covered.has(c.id)).length;

  return (
    <div className="flex-1 flex flex-col">
      <PageHeader
        icon={Users}
        title="Client SPOC Manage"
        subtitle="Contacts, departments and escalation matrix for each client and location"
        actions={
          <>
            <AccessSection view="client-spocs" id="export">
            <button
              type="button"
              className="cc-btn cc-btn-secondary"
              onClick={() =>
                exportRowsCsv(
                  'client-contacts.csv',
                  ['Client', 'Location', 'Contact', 'Designation', 'Department', 'SPOC Type', 'Email', 'Contact Number', 'Alternate Number', 'Status', 'Escalation Roles'],
                  rows.map((s) => [
                    clientName(data, s.clientId),
                    locationName(data, s.locationId),
                    s.name,
                    s.designation,
                    spocDepartment(s),
                    s.type,
                    s.email,
                    s.phone,
                    s.altPhone,
                    s.status,
                    data.escalations
                      .filter((r) => r.spocId === s.id)
                      .map((r) => `${r.level}: ${r.trigger}`)
                      .join('; '),
                  ])
                )
              }
            >
              <Download className="w-3.5 h-3.5" /> Export
            </button>
            </AccessSection>
            {canManage && (
              <AccessSection view="client-spocs" id="add-contact">
              <button type="button" className="cc-btn cc-btn-primary" onClick={() => setEditing('new')}>
                <Plus className="w-3.5 h-3.5" /> Add Contact
              </button>
              </AccessSection>
            )}
          </>
        }
      />
      <PageBody>
        {tabs}
        {!canManage && <ViewOnlyNote />}
        <AccessSection view="client-spocs" id="contact-kpis">
        <KpiGrid>
          <KpiCard label="Total contacts" value={String(data.spocs.length)} detail={`${new Set(data.spocs.map((s) => s.clientId)).size} clients covered`} icon={Users} tone="info" />
          <KpiCard label="Active contacts" value={String(active.length)} detail="Reachable contacts" icon={CheckCircle2} tone="good" />
          <KpiCard label="Clients with a contact" value={`${activeClients.length - uncovered}/${activeClients.length}`} detail="Active clients" icon={Building2} tone="violet" />
          <KpiCard label="Clients without contact" value={String(uncovered)} detail={uncovered ? 'Add an active contact' : 'All covered'} icon={AlertTriangle} tone={uncovered ? 'warn' : 'good'} />
        </KpiGrid>
        </AccessSection>

        <AccessSection view="client-spocs" id="client-contacts">
        <SectionCard title="Client contacts" subtitle="Name, designation, department, email and phones per client and location">
          <FilterBar className="lg:grid-cols-3 xl:grid-cols-6">
            <SearchBox value={search} onChange={setSearch} placeholder="Search name, email or phone" />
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
            <SelectMenu aria-label="Filter by department" className="cc-input" value={department} onChange={(e) => setDepartment(e.target.value)}>
              <option value="all">All departments</option>
              {CONTACT_DEPARTMENTS.map((d) => (
                <option key={d} value={d}>
                  {d}
                </option>
              ))}
            </SelectMenu>
            <SelectMenu aria-label="Filter by SPOC type" className="cc-input" value={type} onChange={(e) => setType(e.target.value)}>
              <option value="all">All SPOC types</option>
              {SPOC_TYPES.map((t) => (
                <option key={t} value={t}>
                  {t}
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
            <table className="cc-table min-w-[960px]">
              <thead>
                <tr>
                  <th>Contact</th>
                  <th>Client / Location</th>
                  <th>Email</th>
                  <th>Phone</th>
                  <th>Department</th>
                  <th>Status</th>
                  <th>Action</th>
                </tr>
              </thead>
              <tbody>
                {pageItems.length === 0 && <EmptyRow cols={7}>No contacts match these filters.</EmptyRow>}
                {pageItems.map((s) => (
                  <tr key={s.id}>
                    <td>
                      <p className="cc-title font-semibold whitespace-nowrap">{s.name}</p>
                      <p className="cc-muted text-[11px]">{s.designation}</p>
                    </td>
                    <td>
                      <p className="cc-title font-semibold">{clientName(data, s.clientId)}</p>
                      <p className="cc-muted text-[11px]">{locationName(data, s.locationId)}</p>
                    </td>
                    <td>
                      <a href={`mailto:${s.email}`} className="inline-flex items-center gap-1 hover:underline">
                        <Mail className="w-3 h-3 shrink-0" /> {s.email}
                      </a>
                    </td>
                    <td className="whitespace-nowrap">
                      <span className="inline-flex items-center gap-1">
                        <Phone className="w-3 h-3" /> {s.phone}
                      </span>
                      {s.altPhone && <p className="cc-muted text-[11px]">Alt: {s.altPhone}</p>}
                    </td>
                    <td>
                      <div className="flex flex-wrap gap-1">
                        <Chip tone={DEPT_TONE[spocDepartment(s)]}>{spocDepartment(s)}</Chip>
                        <Chip tone={TYPE_TONE[s.type]}>{s.type}</Chip>
                      </div>
                    </td>
                    <td>
                      <StatusChip status={s.status} />
                    </td>
                    <td>
                      <RowActions>
                        <ActionBtn icon={<Eye className="w-3.5 h-3.5" />} label="View" onClick={() => setViewing(s.id)} />
                        {canManage && <ActionBtn icon={<Pencil className="w-3.5 h-3.5" />} label="Edit" onClick={() => setEditing(s)} />}
                        {canManage &&
                          (s.status === 'Active' ? (
                            <ActionBtn icon={<PowerOff className="w-3.5 h-3.5" />} label="Deactivate" tone="bad" onClick={() => setToggling(s)} />
                          ) : (
                            <ActionBtn icon={<Power className="w-3.5 h-3.5" />} label="Activate" tone="good" onClick={() => apply(s)} />
                          ))}
                      </RowActions>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <PagerBar page={page} totalPages={totalPages} total={rows.length} label="contacts" onPage={setPage} />
        </SectionCard>
        </AccessSection>
      </PageBody>

      {viewing && <SpocView spocId={viewing} canManage={canManage} onClose={() => setViewing(null)} onEdit={(s) => setEditing(s)} />}
      {editing && <SpocDialog spoc={editing === 'new' ? null : editing} presetClient={client !== 'all' ? client : undefined} onClose={() => setEditing(null)} onSaved={showToast} />}
      {toggling && (
        <ConfirmDialog
          title="Deactivate contact?"
          danger
          confirmLabel="Deactivate"
          message={
            liveRulesOf(toggling) > 0 ? (
              <>
                <strong>{toggling.name}</strong> is the responsible person in {liveRulesOf(toggling)} active escalation rule{liveRulesOf(toggling) === 1 ? '' : 's'}. Those levels will show as uncovered until you assign someone else.
              </>
            ) : (
              <>
                <strong>{toggling.name}</strong> will be marked inactive and can no longer be assigned to escalation levels.
              </>
            )
          }
          onConfirm={() => apply(toggling)}
          onClose={() => setToggling(null)}
        />
      )}
      <Toast message={message} onClose={hideToast} />
    </div>
  );
};

/* ------------------------------------------------------------------ */
/* Page: contacts, escalation matrix, overview                          */
/* ------------------------------------------------------------------ */

type SpocTab = 'contacts' | 'matrix' | 'overview';
const TABS: { value: SpocTab; label: string }[] = [
  { value: 'contacts', label: 'Contacts' },
  { value: 'matrix', label: 'Escalation Matrix' },
  { value: 'overview', label: 'Coverage Overview' },
];

export const SpocsPage: React.FC = () => {
  const [selectedTab, setTab] = useState<SpocTab>('contacts');
  const [matrixClient, setMatrixClient] = useState('all');
  const visibleTabs = useVisibleTabs('client-spocs', TABS);
  // A tab hidden for this role falls back to the first visible one.
  const tab: SpocTab | undefined = visibleTabs.some((t) => t.value === selectedTab) ? selectedTab : visibleTabs[0]?.value;
  const tabs = <CategoryTabs tabs={visibleTabs} value={tab ?? ''} onChange={(v) => { setMatrixClient('all'); setTab(v as SpocTab); }} />;

  if (!tab)
    return (
      <div className="flex-1 flex flex-col">
        <PageHeader icon={Users} title="Client SPOC Manage" subtitle="Contacts, departments and escalation matrix for each client and location" />
      </div>
    );

  if (tab === 'matrix') return <EscalationMatrixTab tabs={tabs} initialClient={matrixClient} />;
  if (tab === 'overview')
    return (
      <SpocOverviewTab
        tabs={tabs}
        onOpenMatrix={(clientId) => {
          setMatrixClient(clientId);
          setTab('matrix');
        }}
        onOpenContacts={() => setTab('contacts')}
      />
    );
  return <ContactsTab tabs={tabs} />;
};
