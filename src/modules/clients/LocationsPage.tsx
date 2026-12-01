import React, { useMemo, useRef, useState } from 'react';
import { CheckCircle2, Crosshair, Download, Eye, FileSpreadsheet, MapPin, Pencil, Plus, Upload, XCircle } from 'lucide-react';
import { PageHeader } from '../../components/page/PageHeader';
import { PageBody } from '../../components/page/PageBody';
import { KpiCard } from '../../components/page/KpiCard';
import { SectionCard } from '../../components/page/SectionCard';
import { SelectMenu } from '../../components/ui/SelectMenu';
import { Toast } from '../../components/ui/Toast';
import { useToast } from '../../hooks/useToast';
import { downloadBlob } from '../../utils/download';
import { readSpreadsheet, writeXlsx } from '../../utils/spreadsheet';
import { LOCATION_TYPES, STATE_CITIES, type ClientLocation, type LocationImportJob, type LocationStatus } from '../../data/mockClientData';
import { clientName, clientService, LOCATION_IMPORT_HEADERS, useClientData, useClientFocus } from './clientStore';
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
import { LocationPanel, type LocationTab } from './LocationPanel';

/* ------------------------------------------------------------------ */
/* Add / edit                                                           */
/* ------------------------------------------------------------------ */

const LocationDialog: React.FC<{ location: ClientLocation | null; presetClient?: string; onClose: () => void; onSaved: (msg: string) => void }> = ({ location, presetClient, onClose, onSaved }) => {
  const data = useClientData();
  const [f, setF] = useState({
    clientId: location?.clientId ?? presetClient ?? '',
    name: location?.name ?? '',
    code: location?.code ?? '',
    type: location?.type ?? 'Branch Office',
    address1: location?.address1 ?? '',
    address2: location?.address2 ?? '',
    state: location?.state ?? '',
    city: location?.city ?? '',
    district: location?.district ?? '',
    info: location?.info ?? '',
    status: (location?.status ?? 'Active') as LocationStatus,
  });
  const [error, setError] = useState<string | null>(null);
  const set = <K extends keyof typeof f>(k: K, v: (typeof f)[K]) => setF((cur) => ({ ...cur, [k]: v }));
  const clients = data.clients.filter((c) => c.status === 'Active' || c.id === location?.clientId);

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    const res = location ? clientService.updateLocation(location.id, f) : clientService.addLocation(f);
    if (!res.ok) return setError(res.error);
    onSaved(location ? `Location "${f.name.trim()}" updated.` : `Location "${f.name.trim()}" added.`);
    onClose();
  };

  return (
    <Modal
      title={location ? 'Edit Client Location' : 'Add New Client Location'}
      subtitle="A location is a site, branch or store of one client"
      icon={<MapPin className="w-4 h-4" />}
      size="lg"
      onClose={onClose}
      footer={
        <>
          <button type="button" className="cc-btn cc-btn-secondary" onClick={onClose}>
            Cancel
          </button>
          <button type="submit" form="location-form" className="cc-btn cc-btn-primary">
            {location ? 'Save changes' : 'Add location'}
          </button>
        </>
      }
    >
      <form id="location-form" onSubmit={submit} className="space-y-3" noValidate>
        <FormError message={error} />
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <Field label="Client" required className="col-span-2">
            <SelectMenu className="cc-input" value={f.clientId} onChange={(e) => set('clientId', e.target.value)}>
              <option value="">Select client</option>
              {clients.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </SelectMenu>
          </Field>
          <Field label="Location name" required>
            <input className="cc-input" value={f.name} onChange={(e) => set('name', e.target.value)} maxLength={80} placeholder="e.g. West End Hub" />
          </Field>
          <Field label="Location code" required hint="Numeric, unique within the client">
            <input className="cc-input" inputMode="numeric" value={f.code} onChange={(e) => set('code', e.target.value.replace(/\D/g, '').slice(0, 8))} placeholder="e.g. 400001" />
          </Field>
          <Field label="Location type">
            <SelectMenu className="cc-input" value={f.type} onChange={(e) => set('type', e.target.value)}>
              {LOCATION_TYPES.map((t) => (
                <option key={t} value={t}>
                  {t}
                </option>
              ))}
            </SelectMenu>
          </Field>
          <Field label="Status">
            <SelectMenu className="cc-input" value={f.status} onChange={(e) => set('status', e.target.value as LocationStatus)}>
              <option value="Active">Active</option>
              <option value="Inactive">Inactive</option>
              <option value="Dead">Dead</option>
            </SelectMenu>
          </Field>
          <Field label="Address line 1" required className="col-span-2">
            <textarea className="cc-input !h-16 !py-2 resize-none" value={f.address1} onChange={(e) => set('address1', e.target.value)} />
          </Field>
          <Field label="Address line 2" className="col-span-2">
            <textarea className="cc-input !h-16 !py-2 resize-none" value={f.address2} onChange={(e) => set('address2', e.target.value)} />
          </Field>
          <Field label="State" required>
            <SelectMenu
              className="cc-input"
              value={f.state}
              onChange={(e) => {
                set('state', e.target.value);
                set('city', '');
              }}
            >
              <option value="">Select state</option>
              {Object.keys(STATE_CITIES).map((s) => (
                <option key={s} value={s}>
                  {s}
                </option>
              ))}
            </SelectMenu>
          </Field>
          <Field label="City" required>
            <SelectMenu className="cc-input" value={f.city} onChange={(e) => set('city', e.target.value)} disabled={!f.state}>
              <option value="">{f.state ? 'Select city' : 'Select a state first'}</option>
              {(STATE_CITIES[f.state] ?? []).map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </SelectMenu>
          </Field>
          <Field label="District">
            <input className="cc-input" value={f.district} onChange={(e) => set('district', e.target.value)} placeholder="Defaults to the city" />
          </Field>
          <Field label="Additional info">
            <input className="cc-input" value={f.info} onChange={(e) => set('info', e.target.value)} maxLength={120} />
          </Field>
        </div>
      </form>
    </Modal>
  );
};

/* ------------------------------------------------------------------ */
/* Bulk import                                                          */
/* ------------------------------------------------------------------ */

const downloadTemplate = (clientNames: string[]) => {
  const blob = writeXlsx([
    {
      name: 'Locations',
      headerRow: true,
      freezeHeader: true,
      widths: [28, 28, 14, 18, 36, 24, 18, 16, 16, 12],
      rows: [
        LOCATION_IMPORT_HEADERS,
        [clientNames[0] ?? 'Client Name', 'Sample Branch', '700001', 'Branch Office', '12, Sample Road', '', 'Maharashtra', 'Mumbai', 'Mumbai', 'Active'],
      ],
    },
    {
      name: 'Instructions',
      wrap: true,
      widths: [110],
      rows: [
        ['Fill one location per row on the "Locations" sheet and upload the file. Do not rename the header row.'],
        ['Client Name must match an existing client exactly. Location Code must be numeric and unique within the client.'],
        ['Status can be Active, Inactive or Dead (blank = Active). State and City should match the lists used in the Add Location form.'],
        ['Rows that fail validation are skipped and reported; valid rows in the same file are still imported.'],
      ],
    },
  ]);
  downloadBlob(blob, 'client-locations-template.xlsx');
};

const BulkImportDialog: React.FC<{ onClose: () => void; onDone: (msg: string) => void }> = ({ onClose, onDone }) => {
  const data = useClientData();
  const fileRef = useRef<HTMLInputElement>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState<LocationImportJob | null>(null);

  const upload = async (file?: File) => {
    if (!file) return;
    setError(null);
    setResult(null);
    if (!/\.xlsx?$/i.test(file.name)) return setError('Upload an Excel file (.xlsx or .xls).');
    if (file.size > 5 * 1024 * 1024) return setError('The file is larger than 5 MB.');
    setBusy(true);
    try {
      const { sheets } = await readSpreadsheet(await file.arrayBuffer());
      const sheet = sheets.find((s) => s.rows.length > 0) ?? sheets[0];
      const res = clientService.importLocations(file.name, sheet?.rows ?? []);
      if (!res.ok) return setError(res.error);
      setResult(res.data ?? null);
      if (res.data && res.data.insertedRows > 0) onDone(`${res.data.insertedRows} location${res.data.insertedRows === 1 ? '' : 's'} imported from ${file.name}.`);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'The file could not be read.');
    } finally {
      setBusy(false);
      if (fileRef.current) fileRef.current.value = '';
    }
  };

  return (
    <Modal
      title="Client Location Bulk Import"
      subtitle="Add many locations at once from an Excel sheet"
      icon={<FileSpreadsheet className="w-4 h-4" />}
      size="xl"
      onClose={onClose}
      footer={
        <button type="button" className="cc-btn cc-btn-secondary" onClick={onClose}>
          Close
        </button>
      }
    >
      <section className="cc-card p-3 space-y-2">
        <h4 className="cc-title text-xs font-bold">Instructions for bulk upload</h4>
        <ol className="list-decimal pl-4 space-y-1 cc-text text-[11px] leading-relaxed">
          <li>Download the sample template and keep its header row as it is.</li>
          <li>Enter one location per row. Client Name must match an existing client; Location Code must be numeric and unique within the client.</li>
          <li>Upload the file. Valid rows are added; invalid rows are skipped and listed below.</li>
        </ol>
        <div className="flex flex-wrap gap-2 pt-1">
          <button type="button" className="cc-btn cc-btn-secondary" onClick={() => downloadTemplate(data.clients.map((c) => c.name))}>
            <Download className="w-3.5 h-3.5" /> Sample template
          </button>
          <input ref={fileRef} type="file" accept=".xlsx,.xls" className="sr-only" aria-label="Upload locations Excel file" onChange={(e) => void upload(e.target.files?.[0])} />
          <button type="button" className="cc-btn cc-btn-primary" disabled={busy} onClick={() => fileRef.current?.click()}>
            <Upload className="w-3.5 h-3.5" /> {busy ? 'Importing...' : 'Upload Excel file'}
          </button>
        </div>
      </section>

      <FormError message={error} />
      {result && (
        <div role="status" className={`${result.failedRows ? 'tone-warn' : 'tone-good'} tone-chip rounded-lg px-3 py-2 text-xs space-y-1`}>
          <p className="font-semibold">
            {result.insertedRows} imported, {result.failedRows} skipped ({result.fileName})
          </p>
          {result.errors.length > 0 && (
            <ul className="list-disc pl-4 max-h-32 overflow-y-auto">
              {result.errors.map((e) => (
                <li key={e}>{e}</li>
              ))}
            </ul>
          )}
        </div>
      )}

      <div>
        <h4 className="cc-title text-xs font-bold mb-2">Import history</h4>
        <div className="cc-table-wrap">
          <table className="cc-table min-w-[640px]">
            <thead>
              <tr>
                <th>File name</th>
                <th>Uploaded by</th>
                <th>Process status</th>
                <th>Inserted rows</th>
                <th>Failed rows</th>
                <th>Uploaded on</th>
              </tr>
            </thead>
            <tbody>
              {data.imports.length === 0 && <EmptyRow cols={6}>No imports yet.</EmptyRow>}
              {data.imports.slice(0, 8).map((j) => (
                <tr key={j.id}>
                  <td className="cc-title font-semibold">{j.fileName}</td>
                  <td>{j.uploadedBy}</td>
                  <td>
                    <StatusChip status={j.status === 'Completed' ? 'Active' : j.status === 'Failed' ? 'Dead' : 'Pending'} />
                    <span className="sr-only">{j.status}</span>
                    <span className="cc-muted text-[11px] ml-1.5">{j.status}</span>
                  </td>
                  <td className="tabular-nums">{j.insertedRows}</td>
                  <td className="tabular-nums">{j.failedRows}</td>
                  <td className="whitespace-nowrap">{formatDate(j.uploadedOn)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </Modal>
  );
};

/* ------------------------------------------------------------------ */
/* Page                                                                 */
/* ------------------------------------------------------------------ */

export const LocationsPage: React.FC = () => {
  const data = useClientData();
  const focusClient = useClientFocus();
  const { message, showToast, hideToast } = useToast(3500);
  const [search, setSearch] = useState('');
  const [client, setClient] = useState(focusClient || 'all');
  const [stateFilter, setStateFilter] = useState('all');
  const [status, setStatus] = useState('all');
  const [editing, setEditing] = useState<ClientLocation | 'new' | null>(null);
  const [panel, setPanel] = useState<{ id: string; tab: LocationTab } | null>(null);
  const [importing, setImporting] = useState(false);

  const states = useMemo(() => [...new Set(data.locations.map((l) => l.state))].sort(), [data.locations]);

  const rows = useMemo(() => {
    const q = search.trim().toLowerCase();
    return data.locations.filter(
      (l) =>
        (client === 'all' || l.clientId === client) &&
        (stateFilter === 'all' || l.state === stateFilter) &&
        (status === 'all' || l.status === status) &&
        (!q || [l.name, l.code, l.city, l.state, l.address1, clientName(data, l.clientId)].some((x) => x.toLowerCase().includes(q)))
    );
  }, [data, search, client, stateFilter, status]);

  const { page, setPage, totalPages, pageItems } = usePaging(rows, `${search}|${client}|${stateFilter}|${status}`);

  const changeStatus = (l: ClientLocation, next: LocationStatus) => {
    if (next === l.status) return;
    clientService.setLocationStatus(l.id, next);
    showToast(`${l.name} marked ${next}.`);
  };

  const active = data.locations.filter((l) => l.status === 'Active').length;
  const geoReady = data.locations.filter((l) => l.geo.lat && l.geo.long).length;

  return (
    <div className="flex-1 flex flex-col">
      <PageHeader
        icon={MapPin}
        title="Client Locations"
        subtitle="Sites, geo-fencing, HR announcements, holidays and attendance settings per client"
        actions={
          <>
            <button
              type="button"
              className="cc-btn cc-btn-secondary"
              onClick={() =>
                exportRowsCsv(
                  'client-locations.csv',
                  ['Client', 'Location', 'Code', 'Type', 'State', 'City', 'Address', 'Status'],
                  rows.map((l) => [clientName(data, l.clientId), l.name, l.code, l.type, l.state, l.city, [l.address1, l.address2].filter(Boolean).join(', '), l.status])
                )
              }
            >
              <Download className="w-3.5 h-3.5" /> Export
            </button>
            <button type="button" className="cc-btn cc-btn-secondary" onClick={() => setImporting(true)}>
              <Upload className="w-3.5 h-3.5" /> Bulk Import
            </button>
            <button type="button" className="cc-btn cc-btn-primary" onClick={() => setEditing('new')}>
              <Plus className="w-3.5 h-3.5" /> Add Client Location
            </button>
          </>
        }
      />
      <PageBody>
        <KpiGrid>
          <KpiCard label="Total locations" value={String(data.locations.length)} detail={`${new Set(data.locations.map((l) => l.clientId)).size} clients`} icon={MapPin} tone="info" />
          <KpiCard label="Active" value={String(active)} detail="Open for onboarding" icon={CheckCircle2} tone="good" />
          <KpiCard label="Inactive / dead" value={String(data.locations.length - active)} detail="Not in use" icon={XCircle} tone="muted" />
          <KpiCard label="Geo-fenced" value={String(geoReady)} detail={`${states.length} states covered`} icon={Crosshair} tone="violet" />
        </KpiGrid>

        <SectionCard title="Locations" subtitle="Open a location to manage its geo-fence, announcements, holidays and attendance rules">
          <FilterBar>
            <SearchBox value={search} onChange={setSearch} placeholder="Search location, code, city or client" />
            <SelectMenu aria-label="Filter by client" className="cc-input" value={client} onChange={(e) => setClient(e.target.value)}>
              <option value="all">All clients</option>
              {data.clients.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </SelectMenu>
            <SelectMenu aria-label="Filter by state" className="cc-input" value={stateFilter} onChange={(e) => setStateFilter(e.target.value)}>
              <option value="all">All states</option>
              {states.map((s) => (
                <option key={s} value={s}>
                  {s}
                </option>
              ))}
            </SelectMenu>
            <SelectMenu aria-label="Filter by status" className="cc-input" value={status} onChange={(e) => setStatus(e.target.value)}>
              <option value="all">All statuses</option>
              <option value="Active">Active</option>
              <option value="Inactive">Inactive</option>
              <option value="Dead">Dead</option>
            </SelectMenu>
          </FilterBar>

          <div className="cc-table-wrap">
            <table className="cc-table min-w-[920px]">
              <thead>
                <tr>
                  <th>Client name</th>
                  <th>Client location</th>
                  <th>State</th>
                  <th>City</th>
                  <th>Geo-fence</th>
                  <th>Status</th>
                  <th>Action</th>
                </tr>
              </thead>
              <tbody>
                {pageItems.length === 0 && <EmptyRow cols={7}>No locations match these filters.</EmptyRow>}
                {pageItems.map((l) => (
                  <tr key={l.id}>
                    <td className="whitespace-nowrap">{clientName(data, l.clientId)}</td>
                    <td>
                      <p className="cc-title font-semibold">{l.name}</p>
                      <p className="cc-muted text-[11px]">
                        {l.type} · Code {l.code}
                      </p>
                    </td>
                    <td>{l.state}</td>
                    <td>{l.city}</td>
                    <td className="whitespace-nowrap">
                      {l.geo.boundaryType === 'Circle' ? `${l.geo.radius} m radius` : `Polygon · ${l.geo.polygon.length} pts`}
                    </td>
                    <td className="min-w-[130px]">
                      <SelectMenu aria-label={`Status of ${l.name}`} className="cc-input !h-8" value={l.status} onChange={(e) => changeStatus(l, e.target.value as LocationStatus)}>
                        <option value="Active">Active</option>
                        <option value="Inactive">Inactive</option>
                        <option value="Dead">Dead</option>
                      </SelectMenu>
                    </td>
                    <td>
                      <RowActions>
                        <ActionBtn icon={<Eye className="w-3.5 h-3.5" />} label="View" onClick={() => setPanel({ id: l.id, tab: 'details' })} />
                        <ActionBtn icon={<Pencil className="w-3.5 h-3.5" />} label="Edit" onClick={() => setEditing(l)} />
                        <ActionBtn icon={<Crosshair className="w-3.5 h-3.5" />} label="Geo-fence" tone="info" onClick={() => setPanel({ id: l.id, tab: 'geo' })} />
                      </RowActions>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <PagerBar page={page} totalPages={totalPages} total={rows.length} label="locations" onPage={setPage} />
        </SectionCard>
      </PageBody>

      {panel && <LocationPanel key={`${panel.id}-${panel.tab}`} locationId={panel.id} initialTab={panel.tab} onClose={() => setPanel(null)} onEdit={(l) => setEditing(l)} />}
      {editing && <LocationDialog location={editing === 'new' ? null : editing} presetClient={client !== 'all' ? client : undefined} onClose={() => setEditing(null)} onSaved={showToast} />}
      {importing && <BulkImportDialog onClose={() => setImporting(false)} onDone={showToast} />}
      <Toast message={message} onClose={hideToast} />
    </div>
  );
};
