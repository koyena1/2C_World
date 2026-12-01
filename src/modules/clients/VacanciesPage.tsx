import React, { useMemo, useState } from 'react';
import { Briefcase, CheckCircle2, Download, Lock, Pencil, Plus, Power, PowerOff, RotateCcw, Users } from 'lucide-react';
import { PageHeader } from '../../components/page/PageHeader';
import { PageBody } from '../../components/page/PageBody';
import { KpiCard } from '../../components/page/KpiCard';
import { SectionCard } from '../../components/page/SectionCard';
import { SelectMenu } from '../../components/ui/SelectMenu';
import { Toast } from '../../components/ui/Toast';
import { useToast } from '../../hooks/useToast';
import type { Vacancy, VacancyStatus } from '../../data/mockClientData';
import { clientName, clientService, locationName, useClientData, useClientFocus } from './clientStore';
import {
  ActionBtn,
  EmptyRow,
  exportRowsCsv,
  Field,
  FilterBar,
  formatDate,
  FormError,
  KpiGrid,
  Modal,
  PagerBar,
  RowActions,
  SearchBox,
  StatusChip,
  usePaging,
} from './ClientUi';

const VacancyDialog: React.FC<{ vacancy: Vacancy | null; presetClient?: string; onClose: () => void; onSaved: (msg: string) => void }> = ({ vacancy, presetClient, onClose, onSaved }) => {
  const data = useClientData();
  const [clientId, setClientId] = useState(vacancy?.clientId ?? presetClient ?? '');
  const [locationId, setLocationId] = useState(vacancy?.locationId ?? '');
  const [name, setName] = useState(vacancy?.name ?? '');
  const [openings, setOpenings] = useState(String(vacancy?.openings ?? 1));
  const [status, setStatus] = useState<VacancyStatus>(vacancy?.status ?? 'Active');
  const [error, setError] = useState<string | null>(null);

  const clients = data.clients.filter((c) => c.status === 'Active' || c.id === vacancy?.clientId);
  const locations = data.locations.filter((l) => l.clientId === clientId && (l.status === 'Active' || l.id === vacancy?.locationId));

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    const input = { clientId, locationId, name, openings: Number(openings), status };
    const res = vacancy ? clientService.updateVacancy(vacancy.id, input) : clientService.addVacancy(input);
    if (!res.ok) return setError(res.error);
    onSaved(vacancy ? `Vacancy "${name.trim()}" updated.` : `Vacancy "${name.trim()}" created.`);
    onClose();
  };

  return (
    <Modal
      title={vacancy ? 'Edit Vacancy' : 'Add Vacancy'}
      subtitle="A vacancy belongs to one client location"
      icon={<Briefcase className="w-4 h-4" />}
      onClose={onClose}
      footer={
        <>
          <button type="button" className="cc-btn cc-btn-secondary" onClick={onClose}>
            Cancel
          </button>
          <button type="submit" form="vacancy-form" className="cc-btn cc-btn-primary">
            {vacancy ? 'Save changes' : 'Create vacancy'}
          </button>
        </>
      }
    >
      <form id="vacancy-form" onSubmit={submit} className="space-y-3" noValidate>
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
          <Field label="Location" required hint={clientId && locations.length === 0 ? 'This client has no active locations. Add one first.' : undefined}>
            <SelectMenu className="cc-input" value={locationId} onChange={(e) => setLocationId(e.target.value)} disabled={!clientId}>
              <option value="">{clientId ? 'Select location' : 'Select a client first'}</option>
              {locations.map((l) => (
                <option key={l.id} value={l.id}>
                  {l.name} ({l.city})
                </option>
              ))}
            </SelectMenu>
          </Field>
        </div>
        <Field label="Vacancy name" required>
          <input className="cc-input" value={name} onChange={(e) => setName(e.target.value)} maxLength={80} placeholder="e.g. Delivery Executive" />
        </Field>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <Field label="Number of openings" required>
            <input className="cc-input" type="number" min={1} max={10000} value={openings} onChange={(e) => setOpenings(e.target.value)} />
          </Field>
          <Field label="Status">
            <SelectMenu className="cc-input" value={status} onChange={(e) => setStatus(e.target.value as VacancyStatus)}>
              <option value="Active">Active</option>
              <option value="Inactive">Inactive</option>
              <option value="Closed">Closed</option>
            </SelectMenu>
          </Field>
        </div>
      </form>
    </Modal>
  );
};

export const VacanciesPage: React.FC = () => {
  const focusClient = useClientFocus();
  const data = useClientData();
  const { message, showToast, hideToast } = useToast(3500);
  const [search, setSearch] = useState('');
  const [client, setClient] = useState(focusClient || 'all');
  const [location, setLocation] = useState('all');
  const [status, setStatus] = useState('all');
  const [editing, setEditing] = useState<Vacancy | 'new' | null>(null);

  const locationOptions = data.locations.filter((l) => client === 'all' || l.clientId === client);

  const rows = useMemo(() => {
    const q = search.trim().toLowerCase();
    return data.vacancies.filter(
      (v) =>
        (client === 'all' || v.clientId === client) &&
        (location === 'all' || v.locationId === location) &&
        (status === 'all' || v.status === status) &&
        (!q || v.name.toLowerCase().includes(q) || clientName(data, v.clientId).toLowerCase().includes(q) || locationName(data, v.locationId).toLowerCase().includes(q))
    );
  }, [data, search, client, location, status]);

  const { page, setPage, totalPages, pageItems } = usePaging(rows, `${search}|${client}|${location}|${status}`);

  const setVacancyStatus = (v: Vacancy, next: VacancyStatus, verb: string) => {
    clientService.setVacancyStatus(v.id, next);
    showToast(`"${v.name}" ${verb}.`);
  };

  const active = data.vacancies.filter((v) => v.status === 'Active');
  const openings = active.reduce((sum, v) => sum + v.openings, 0);

  return (
    <div className="flex-1 flex flex-col">
      <PageHeader
        icon={Briefcase}
        title="Vacancy Manage"
        subtitle="Client-wise vacancies mapped to client locations"
        actions={
          <>
            <button
              type="button"
              className="cc-btn cc-btn-secondary"
              onClick={() =>
                exportRowsCsv('client-vacancies.csv', ['Client', 'Location', 'Vacancy', 'Openings', 'Status', 'Created'], rows.map((v) => [clientName(data, v.clientId), locationName(data, v.locationId), v.name, v.openings, v.status, v.createdOn]))
              }
            >
              <Download className="w-3.5 h-3.5" /> Export
            </button>
            <button type="button" className="cc-btn cc-btn-primary" onClick={() => setEditing('new')}>
              <Plus className="w-3.5 h-3.5" /> Add Client Vacancy
            </button>
          </>
        }
      />
      <PageBody>
        <KpiGrid>
          <KpiCard label="Total vacancies" value={String(data.vacancies.length)} detail={`${new Set(data.vacancies.map((v) => v.clientId)).size} clients`} icon={Briefcase} tone="info" />
          <KpiCard label="Active vacancies" value={String(active.length)} detail="Open for onboarding" icon={CheckCircle2} tone="good" />
          <KpiCard label="Open positions" value={openings.toLocaleString('en-IN')} detail="Across active vacancies" icon={Users} tone="violet" />
          <KpiCard label="Closed / inactive" value={String(data.vacancies.length - active.length)} detail="Not accepting candidates" icon={Lock} tone="muted" />
        </KpiGrid>

        <SectionCard title="Vacancies" subtitle="Create, edit and manage the status of client vacancies">
          <FilterBar>
            <SearchBox value={search} onChange={setSearch} placeholder="Search vacancy, client or location" />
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
            <SelectMenu aria-label="Filter by status" className="cc-input" value={status} onChange={(e) => setStatus(e.target.value)}>
              <option value="all">All statuses</option>
              <option value="Active">Active</option>
              <option value="Inactive">Inactive</option>
              <option value="Closed">Closed</option>
            </SelectMenu>
          </FilterBar>

          <div className="cc-table-wrap">
            <table className="cc-table min-w-[820px]">
              <thead>
                <tr>
                  <th>Client name</th>
                  <th>Location</th>
                  <th>Vacancy name</th>
                  <th>Openings</th>
                  <th>Created</th>
                  <th>Status</th>
                  <th>Action</th>
                </tr>
              </thead>
              <tbody>
                {pageItems.length === 0 && <EmptyRow cols={7}>No vacancies match these filters.</EmptyRow>}
                {pageItems.map((v) => (
                  <tr key={v.id}>
                    <td className="whitespace-nowrap">{clientName(data, v.clientId)}</td>
                    <td className="whitespace-nowrap">{locationName(data, v.locationId)}</td>
                    <td className="cc-title font-semibold">{v.name}</td>
                    <td className="tabular-nums">{v.openings}</td>
                    <td className="whitespace-nowrap">{formatDate(v.createdOn)}</td>
                    <td>
                      <StatusChip status={v.status} />
                    </td>
                    <td>
                      <RowActions>
                        <ActionBtn icon={<Pencil className="w-3.5 h-3.5" />} label="Edit" onClick={() => setEditing(v)} />
                        {v.status === 'Active' && <ActionBtn icon={<PowerOff className="w-3.5 h-3.5" />} label="Deactivate" tone="bad" onClick={() => setVacancyStatus(v, 'Inactive', 'deactivated')} />}
                        {v.status === 'Inactive' && <ActionBtn icon={<Power className="w-3.5 h-3.5" />} label="Activate" tone="good" onClick={() => setVacancyStatus(v, 'Active', 'activated')} />}
                        {v.status !== 'Closed' ? (
                          <ActionBtn icon={<Lock className="w-3.5 h-3.5" />} label="Close" onClick={() => setVacancyStatus(v, 'Closed', 'closed')} />
                        ) : (
                          <ActionBtn icon={<RotateCcw className="w-3.5 h-3.5" />} label="Reopen" tone="info" onClick={() => setVacancyStatus(v, 'Active', 'reopened')} />
                        )}
                      </RowActions>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <PagerBar page={page} totalPages={totalPages} total={rows.length} label="vacancies" onPage={setPage} />
        </SectionCard>
      </PageBody>

      {editing && <VacancyDialog vacancy={editing === 'new' ? null : editing} presetClient={client !== 'all' ? client : undefined} onClose={() => setEditing(null)} onSaved={showToast} />}
      <Toast message={message} onClose={hideToast} />
    </div>
  );
};
