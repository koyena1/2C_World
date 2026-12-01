import React, { useMemo, useState } from 'react';
import { AlertTriangle, Building2, CheckCircle2, Download, Mail, Pencil, Phone, Plus, Power, PowerOff, UserRound, Users } from 'lucide-react';
import { PageHeader } from '../../components/page/PageHeader';
import { PageBody } from '../../components/page/PageBody';
import { KpiCard } from '../../components/page/KpiCard';
import { SectionCard } from '../../components/page/SectionCard';
import { SelectMenu } from '../../components/ui/SelectMenu';
import { Toast } from '../../components/ui/Toast';
import { useToast } from '../../hooks/useToast';
import { Chip } from '../dashboard/command-center/shared';
import { SPOC_TYPES, type MasterStatus, type Spoc, type SpocType } from '../../data/mockClientData';
import { clientName, clientService, locationName, useClientData, useClientFocus } from './clientStore';
import {
  ActionBtn,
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
  StatusChip,
  usePaging,
} from './ClientUi';

const TYPE_TONE: Record<SpocType, 'info' | 'teal' | 'warn' | 'bad' | 'violet'> = {
  HR: 'info',
  Operations: 'teal',
  Finance: 'warn',
  Escalation: 'bad',
  'Account Manager': 'violet',
};

const SpocDialog: React.FC<{ spoc: Spoc | null; presetClient?: string; onClose: () => void; onSaved: (msg: string) => void }> = ({ spoc, presetClient, onClose, onSaved }) => {
  const data = useClientData();
  const [clientId, setClientId] = useState(spoc?.clientId ?? presetClient ?? '');
  const [locationId, setLocationId] = useState(spoc?.locationId ?? '');
  const [type, setType] = useState<SpocType>(spoc?.type ?? 'HR');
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
    const input = { clientId, locationId, name, email, phone, altPhone, designation, type, status };
    const res = spoc ? clientService.updateSpoc(spoc.id, input) : clientService.addSpoc(input);
    if (!res.ok) return setError(res.error);
    onSaved(spoc ? `SPOC "${name.trim()}" updated.` : `SPOC "${name.trim()}" added.`);
    onClose();
  };

  return (
    <Modal
      title={spoc ? 'Edit Client SPOC' : 'Add Client SPOC'}
      subtitle="Single point of contact for a client or one of its locations"
      icon={<UserRound className="w-4 h-4" />}
      size="lg"
      onClose={onClose}
      footer={
        <>
          <button type="button" className="cc-btn cc-btn-secondary" onClick={onClose}>
            Cancel
          </button>
          <button type="submit" form="spoc-form" className="cc-btn cc-btn-primary">
            {spoc ? 'Save changes' : 'Add SPOC'}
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
          <Field label="SPOC type" required>
            <SelectMenu className="cc-input" value={type} onChange={(e) => setType(e.target.value as SpocType)}>
              {SPOC_TYPES.map((t) => (
                <option key={t} value={t}>
                  {t}
                </option>
              ))}
            </SelectMenu>
          </Field>
          <Field label="Designation" required>
            <input className="cc-input" value={designation} onChange={(e) => setDesignation(e.target.value)} maxLength={60} placeholder="e.g. Regional HR Head" />
          </Field>
          <Field label="SPOC name" required>
            <input className="cc-input" value={name} onChange={(e) => setName(e.target.value)} maxLength={60} placeholder="Full name" />
          </Field>
          <Field label="Email" required>
            <input className="cc-input" type="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="name@company.com" />
          </Field>
          <Field label="Contact number" required hint="10-digit mobile number">
            <input className="cc-input" inputMode="numeric" value={phone} onChange={(e) => setPhone(e.target.value.replace(/\D/g, '').slice(0, 10))} placeholder="9XXXXXXXXX" />
          </Field>
          <Field label="Alternate contact number" hint="Optional">
            <input className="cc-input" inputMode="numeric" value={altPhone} onChange={(e) => setAltPhone(e.target.value.replace(/\D/g, '').slice(0, 10))} placeholder="9XXXXXXXXX" />
          </Field>
          <Field label="Status">
            <SelectMenu className="cc-input" value={status} onChange={(e) => setStatus(e.target.value as MasterStatus)}>
              <option value="Active">Active</option>
              <option value="Inactive">Inactive</option>
            </SelectMenu>
          </Field>
        </div>
      </form>
    </Modal>
  );
};

export const SpocsPage: React.FC = () => {
  const data = useClientData();
  const focusClient = useClientFocus();
  const { message, showToast, hideToast } = useToast(3500);
  const [search, setSearch] = useState('');
  const [client, setClient] = useState(focusClient || 'all');
  const [location, setLocation] = useState('all');
  const [type, setType] = useState('all');
  const [status, setStatus] = useState('all');
  const [editing, setEditing] = useState<Spoc | 'new' | null>(null);

  const locationOptions = data.locations.filter((l) => client === 'all' || l.clientId === client);

  const rows = useMemo(() => {
    const q = search.trim().toLowerCase();
    return data.spocs.filter(
      (s) =>
        (client === 'all' || s.clientId === client) &&
        (location === 'all' || s.locationId === location) &&
        (type === 'all' || s.type === type) &&
        (status === 'all' || s.status === status) &&
        (!q || [s.name, s.email, s.phone, s.designation, clientName(data, s.clientId)].some((x) => x.toLowerCase().includes(q)))
    );
  }, [data, search, client, location, type, status]);

  const { page, setPage, totalPages, pageItems } = usePaging(rows, `${search}|${client}|${location}|${type}|${status}`);

  const toggle = (s: Spoc) => {
    const next: MasterStatus = s.status === 'Active' ? 'Inactive' : 'Active';
    clientService.setSpocStatus(s.id, next);
    showToast(`${s.name} ${next === 'Active' ? 'activated' : 'deactivated'}.`);
  };

  const active = data.spocs.filter((s) => s.status === 'Active');
  const covered = new Set(active.map((s) => s.clientId));
  const activeClients = data.clients.filter((c) => c.status === 'Active');
  const uncovered = activeClients.filter((c) => !covered.has(c.id)).length;

  return (
    <div className="flex-1 flex flex-col">
      <PageHeader
        icon={Users}
        title="Client SPOC Manage"
        subtitle="Contact persons for each client and location"
        actions={
          <>
            <button
              type="button"
              className="cc-btn cc-btn-secondary"
              onClick={() =>
                exportRowsCsv(
                  'client-spocs.csv',
                  ['Client', 'Location', 'SPOC', 'Designation', 'Type', 'Email', 'Contact', 'Alternate', 'Status'],
                  rows.map((s) => [clientName(data, s.clientId), locationName(data, s.locationId), s.name, s.designation, s.type, s.email, s.phone, s.altPhone, s.status])
                )
              }
            >
              <Download className="w-3.5 h-3.5" /> Export
            </button>
            <button type="button" className="cc-btn cc-btn-primary" onClick={() => setEditing('new')}>
              <Plus className="w-3.5 h-3.5" /> Add New Spoc
            </button>
          </>
        }
      />
      <PageBody>
        <KpiGrid>
          <KpiCard label="Total SPOCs" value={String(data.spocs.length)} detail={`${new Set(data.spocs.map((s) => s.clientId)).size} clients covered`} icon={Users} tone="info" />
          <KpiCard label="Active SPOCs" value={String(active.length)} detail="Reachable contacts" icon={CheckCircle2} tone="good" />
          <KpiCard label="Clients with a SPOC" value={`${activeClients.length - uncovered}/${activeClients.length}`} detail="Active clients" icon={Building2} tone="violet" />
          <KpiCard label="Clients without SPOC" value={String(uncovered)} detail={uncovered ? 'Add an active contact' : 'All covered'} icon={AlertTriangle} tone={uncovered ? 'warn' : 'good'} />
        </KpiGrid>

        <SectionCard title="Client SPOCs" subtitle="Name, email, phone, designation and SPOC type per client">
          <FilterBar className="lg:grid-cols-5">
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
            <table className="cc-table min-w-[900px]">
              <thead>
                <tr>
                  <th>SPOC</th>
                  <th>Client / Location</th>
                  <th>Email</th>
                  <th>Contact</th>
                  <th>SPOC type</th>
                  <th>Status</th>
                  <th>Action</th>
                </tr>
              </thead>
              <tbody>
                {pageItems.length === 0 && <EmptyRow cols={7}>No SPOCs match these filters.</EmptyRow>}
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
                      <Chip tone={TYPE_TONE[s.type]}>{s.type}</Chip>
                    </td>
                    <td>
                      <StatusChip status={s.status} />
                    </td>
                    <td>
                      <RowActions>
                        <ActionBtn icon={<Pencil className="w-3.5 h-3.5" />} label="Edit" onClick={() => setEditing(s)} />
                        {s.status === 'Active' ? (
                          <ActionBtn icon={<PowerOff className="w-3.5 h-3.5" />} label="Deactivate" tone="bad" onClick={() => toggle(s)} />
                        ) : (
                          <ActionBtn icon={<Power className="w-3.5 h-3.5" />} label="Activate" tone="good" onClick={() => toggle(s)} />
                        )}
                      </RowActions>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <PagerBar page={page} totalPages={totalPages} total={rows.length} label="SPOCs" onPage={setPage} />
        </SectionCard>
      </PageBody>

      {editing && <SpocDialog spoc={editing === 'new' ? null : editing} presetClient={client !== 'all' ? client : undefined} onClose={() => setEditing(null)} onSaved={showToast} />}
      <Toast message={message} onClose={hideToast} />
    </div>
  );
};
