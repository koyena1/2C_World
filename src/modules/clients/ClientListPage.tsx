import React, { useMemo, useRef, useState } from 'react';
import { BadgeCheck, Building2, CheckCircle2, ClipboardList, Download, ImagePlus, MapPin, Pencil, Plus, Power, PowerOff, Trash2 } from 'lucide-react';
import { PageHeader } from '../../components/page/PageHeader';
import { PageBody } from '../../components/page/PageBody';
import { KpiCard } from '../../components/page/KpiCard';
import { SectionCard } from '../../components/page/SectionCard';
import { SelectMenu } from '../../components/ui/SelectMenu';
import { Toast } from '../../components/ui/Toast';
import { useToast } from '../../hooks/useToast';
import { cn } from '../../utils/cn';
import { AccessSection } from '../../access/sectionAccess';
import {
  BUSINESS_VERTICALS,
  COLLAR_TYPES,
  LEGAL_ENTITIES,
  VERIFICATION_STATUSES,
  type Client,
  type CollarType,
  type EntityType,
  type MasterStatus,
  type VerificationStatus,
} from '../../data/mockClientData';
import { clientService, industryName, setOverviewClient, useClientData } from './clientStore';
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
  StatusChip,
  usePaging,
} from './ClientUi';

const MAX_LOGO_BYTES = 150 * 1024;

const initials = (name: string) =>
  name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((w) => w[0]?.toUpperCase())
    .join('');

export const ClientAvatar: React.FC<{ client: Pick<Client, 'name' | 'logo'>; size?: 'sm' | 'lg' }> = ({ client, size = 'sm' }) => {
  // Fall back to initials if the stored image cannot be decoded.
  const [broken, setBroken] = useState<string | undefined>();
  const showLogo = !!client.logo && broken !== client.logo;
  return (
    <span className={cn('cc-accent-chip rounded-xl flex items-center justify-center shrink-0 overflow-hidden font-bold', size === 'sm' ? 'w-9 h-9 text-[11px]' : 'w-14 h-14 text-base')}>
      {showLogo ? <img src={client.logo} alt="" className="w-full h-full object-contain bg-white" onError={() => setBroken(client.logo)} /> : initials(client.name)}
    </span>
  );
};

/* ------------------------------------------------------------------ */
/* Add / edit                                                           */
/* ------------------------------------------------------------------ */

/** Registration dialog: opened for "Add New Client" here, and for registration details from the Client Overview page. */
export const ClientDialog: React.FC<{ client: Client | null; onClose: () => void; onSaved: (msg: string) => void; onCreated?: (id: string) => void }> = ({ client, onClose, onSaved, onCreated }) => {
  const data = useClientData();
  const fileRef = useRef<HTMLInputElement>(null);
  const [entityType, setEntityType] = useState<EntityType>(client?.entityType ?? 'Parent');
  const [legalEntity, setLegalEntity] = useState(client?.legalEntity ?? '');
  const [parentId, setParentId] = useState(client?.parentId ?? '');
  const [name, setName] = useState(client?.name ?? '');
  const [collarType, setCollarType] = useState<CollarType>(client?.collarType ?? 'White Collar');
  const [verticals, setVerticals] = useState<string[]>(client?.verticals ?? []);
  const [empCodePattern, setEmpCodePattern] = useState(client?.empCodePattern ?? '');
  const [empCodeStart, setEmpCodeStart] = useState(String(client?.empCodeStart ?? 1001));
  const [industryId, setIndustryId] = useState(client?.industryId ?? '');
  const [verification, setVerification] = useState<VerificationStatus>(client?.verification ?? 'Pending');
  const [status, setStatus] = useState<MasterStatus>(client?.status ?? 'Active');
  const [logo, setLogo] = useState<string | undefined>(client?.logo);
  const [error, setError] = useState<string | null>(null);

  const industries = data.industries.filter((i) => i.status === 'Active' || i.id === client?.industryId);
  const parents = data.clients.filter((c) => c.entityType === 'Parent' && c.id !== client?.id);

  const toggleVertical = (v: string) => setVerticals((cur) => (cur.includes(v) ? cur.filter((x) => x !== v) : [...cur, v]));

  const pickLogo = (file?: File) => {
    if (!file) return;
    if (!/^image\/(png|jpe?g|svg\+xml|webp)$/.test(file.type)) return setError('Logo must be a PNG, JPG, SVG or WebP image.');
    if (file.size > MAX_LOGO_BYTES) return setError('Logo must be 150 KB or smaller.');
    const reader = new FileReader();
    reader.onload = () => {
      setLogo(String(reader.result));
      setError(null);
    };
    reader.readAsDataURL(file);
  };

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    const input = {
      name,
      entityType,
      legalEntity,
      parentId,
      collarType,
      verticals,
      empCodePattern,
      empCodeStart: Number(empCodeStart),
      industryId,
      verification,
      logo,
      status,
    };
    const res = client ? clientService.updateClient(client.id, input) : clientService.addClient(input);
    if (!res.ok) return setError(res.error);
    onSaved(client ? `Client "${name.trim()}" updated.` : `Client "${name.trim()}" registered. Complete its profile next.`);
    onClose();
    if (!client && res.data) onCreated?.(res.data.id);
  };

  return (
    <Modal
      title={client ? 'Edit Client' : 'Add New Client'}
      subtitle="Client registration"
      icon={<Building2 className="w-4 h-4" />}
      size="lg"
      onClose={onClose}
      footer={
        <>
          <button type="button" className="cc-btn cc-btn-secondary" onClick={onClose}>
            Cancel
          </button>
          <button type="submit" form="client-form" className="cc-btn cc-btn-primary">
            {client ? 'Save changes' : 'Register client'}
          </button>
        </>
      }
    >
      <form id="client-form" onSubmit={submit} className="space-y-3" noValidate>
        <FormError message={error} />

        <Field label="Client entity status" required>
          <div className="flex flex-wrap gap-2" role="radiogroup" aria-label="Client entity status">
            {(['Parent', 'Child'] as EntityType[]).map((t) => (
              <label key={t} className={cn('cc-btn cc-btn-secondary cursor-pointer gap-2', entityType === t && '!border-[var(--cc-accent)] !text-[var(--cc-accent)]')}>
                <input type="radio" name="entity" className="sr-only" checked={entityType === t} onChange={() => setEntityType(t)} />
                {t} company
              </label>
            ))}
          </div>
        </Field>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <Field label="Legal entity" required>
            <SelectMenu className="cc-input" value={legalEntity} onChange={(e) => setLegalEntity(e.target.value)}>
              <option value="">Select legal entity</option>
              {LEGAL_ENTITIES.map((l) => (
                <option key={l} value={l}>
                  {l}
                </option>
              ))}
            </SelectMenu>
          </Field>
          {entityType === 'Child' && (
            <Field label="Parent company" required>
              <SelectMenu className="cc-input" value={parentId} onChange={(e) => setParentId(e.target.value)}>
                <option value="">Select parent company</option>
                {parents.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.name}
                  </option>
                ))}
              </SelectMenu>
            </Field>
          )}
          <Field label="Client name" required>
            <input className="cc-input" value={name} onChange={(e) => setName(e.target.value)} maxLength={80} placeholder="Registered client name" />
          </Field>
          <Field label="Collar type" required>
            <SelectMenu className="cc-input" value={collarType} onChange={(e) => setCollarType(e.target.value as CollarType)}>
              {COLLAR_TYPES.map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </SelectMenu>
          </Field>
          <Field label="Industry" required>
            <SelectMenu className="cc-input" value={industryId} onChange={(e) => setIndustryId(e.target.value)}>
              <option value="">Select industry</option>
              {industries.map((i) => (
                <option key={i.id} value={i.id}>
                  {i.name}
                </option>
              ))}
            </SelectMenu>
          </Field>
          <Field label="Client verification">
            <SelectMenu className="cc-input" value={verification} onChange={(e) => setVerification(e.target.value as VerificationStatus)}>
              {VERIFICATION_STATUSES.map((v) => (
                <option key={v} value={v}>
                  {v}
                </option>
              ))}
            </SelectMenu>
          </Field>
          <Field label="Employee code prefix" required hint="Employee codes look like TCS10001">
            <input className="cc-input uppercase" value={empCodePattern} onChange={(e) => setEmpCodePattern(e.target.value.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 6))} placeholder="e.g. TCS" />
          </Field>
          <Field label="Employee code starts from" required>
            <input className="cc-input" type="number" min={1} value={empCodeStart} onChange={(e) => setEmpCodeStart(e.target.value)} />
          </Field>
        </div>

        <Field label="Business verticals" required>
          <div className="flex flex-wrap gap-1.5">
            {BUSINESS_VERTICALS.map((v) => {
              const on = verticals.includes(v);
              return (
                <button
                  key={v}
                  type="button"
                  aria-pressed={on}
                  onClick={() => toggleVertical(v)}
                  className={cn('cc-btn cc-btn-secondary !h-7 !px-2.5 !text-[11px]', on && '!border-[var(--cc-accent)] !text-[var(--cc-accent)] font-bold')}
                >
                  {on && <CheckCircle2 className="w-3 h-3" />} {v}
                </button>
              );
            })}
          </div>
        </Field>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <Field label="Client logo" hint="PNG, JPG, SVG or WebP, up to 150 KB">
            <div className="flex items-center gap-2">
              {logo ? <ClientAvatar client={{ name, logo }} /> : <span className="w-9 h-9 rounded-xl border border-dashed cc-muted flex items-center justify-center" style={{ borderColor: 'var(--cc-card-border)' }}><ImagePlus className="w-4 h-4" /></span>}
              <input ref={fileRef} type="file" accept="image/png,image/jpeg,image/svg+xml,image/webp" className="sr-only" onChange={(e) => pickLogo(e.target.files?.[0])} aria-label="Upload client logo" />
              <button type="button" className="cc-btn cc-btn-secondary" onClick={() => fileRef.current?.click()}>
                {logo ? 'Change' : 'Upload'}
              </button>
              {logo && (
                <button
                  type="button"
                  className="cc-btn cc-btn-secondary !px-2"
                  aria-label="Remove logo"
                  onClick={() => {
                    setLogo(undefined);
                    if (fileRef.current) fileRef.current.value = '';
                  }}
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              )}
            </div>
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

/* ------------------------------------------------------------------ */
/* Page                                                                 */
/* ------------------------------------------------------------------ */

export const ClientListPage: React.FC<{ onNavigate: (view: string) => void }> = ({ onNavigate }) => {
  const data = useClientData();
  const { message, showToast, hideToast } = useToast(3500);
  const [search, setSearch] = useState('');
  const [status, setStatus] = useState('all');
  const [verification, setVerification] = useState('all');
  const [industry, setIndustry] = useState('all');
  const [collar, setCollar] = useState('all');
  const [editing, setEditing] = useState<Client | 'new' | null>(null);
  const [confirm, setConfirm] = useState<{ client: Client; next: MasterStatus } | null>(null);

  const counts = useMemo(() => {
    const m: Record<string, { loc: number; vac: number; spoc: number }> = {};
    const at = (id: string) => (m[id] ??= { loc: 0, vac: 0, spoc: 0 });
    data.locations.forEach((l) => (at(l.clientId).loc += 1));
    data.vacancies.forEach((v) => (at(v.clientId).vac += 1));
    data.spocs.forEach((s) => (at(s.clientId).spoc += 1));
    return m;
  }, [data]);

  const rows = useMemo(() => {
    const q = search.trim().toLowerCase();
    return data.clients.filter(
      (c) =>
        (status === 'all' || c.status === status) &&
        (verification === 'all' || c.verification === verification) &&
        (industry === 'all' || c.industryId === industry) &&
        (collar === 'all' || c.collarType === collar) &&
        (!q || c.name.toLowerCase().includes(q) || c.empCodePattern.toLowerCase().includes(q) || c.legalEntity.toLowerCase().includes(q))
    );
  }, [data.clients, search, status, verification, industry, collar]);

  const { page, setPage, totalPages, pageItems } = usePaging(rows, `${search}|${status}|${verification}|${industry}|${collar}`);

  const openOverview = (id: string, mode: 'view' | 'edit' = 'view') => {
    setOverviewClient(id, mode);
    onNavigate('client-overview');
  };

  const apply = (c: Client, next: MasterStatus) => {
    clientService.setClientStatus(c.id, next);
    showToast(`${c.name} ${next === 'Active' ? 'activated' : 'deactivated'}.`);
  };


  const active = data.clients.filter((c) => c.status === 'Active').length;
  const verified = data.clients.filter((c) => c.verification === 'Verified').length;

  return (
    <div className="flex-1 flex flex-col">
      <PageHeader
        icon={Building2}
        title="Client List"
        subtitle="Register and manage clients"
        actions={
          <>
            <AccessSection view="clients" id="export">
            <button
              type="button"
              className="cc-btn cc-btn-secondary"
              onClick={() =>
                exportRowsCsv(
                  'clients.csv',
                  ['Client', 'Entity', 'Legal entity', 'Industry', 'Collar', 'Employee code prefix', 'Verification', 'Locations', 'Vacancies', 'SPOCs', 'Status'],
                  rows.map((c) => [c.name, c.entityType, c.legalEntity, industryName(data, c.industryId), c.collarType, c.empCodePattern, c.verification, counts[c.id]?.loc ?? 0, counts[c.id]?.vac ?? 0, counts[c.id]?.spoc ?? 0, c.status])
                )
              }
            >
              <Download className="w-3.5 h-3.5" /> Export
            </button>
            </AccessSection>
            <AccessSection view="clients" id="add-client">
            <button type="button" className="cc-btn cc-btn-primary" onClick={() => setEditing('new')}>
              <Plus className="w-3.5 h-3.5" /> Add New Client
            </button>
            </AccessSection>
          </>
        }
      />
      <PageBody>
        <AccessSection view="clients" id="kpis">
        <KpiGrid>
          <KpiCard label="Total clients" value={String(data.clients.length)} detail={`${data.clients.filter((c) => c.entityType === 'Child').length} child entities`} icon={Building2} tone="info" />
          <KpiCard label="Active clients" value={String(active)} detail={`${data.clients.length - active} inactive`} icon={CheckCircle2} tone="good" />
          <KpiCard label="Verified" value={String(verified)} detail={`${data.clients.length - verified} awaiting verification`} icon={BadgeCheck} tone="violet" />
          <KpiCard label="Client locations" value={String(data.locations.length)} detail={`${data.vacancies.length} vacancies · ${data.spocs.length} SPOCs`} icon={MapPin} tone="teal" />
        </KpiGrid>
        </AccessSection>

        <AccessSection view="clients" id="registered-clients">
        <SectionCard title="Registered clients" subtitle="Search, filter, view, edit and activate or deactivate clients">
          <FilterBar className="lg:grid-cols-5">
            <SearchBox value={search} onChange={setSearch} placeholder="Search client, entity or code" />
            <SelectMenu aria-label="Filter by industry" className="cc-input" value={industry} onChange={(e) => setIndustry(e.target.value)}>
              <option value="all">All industries</option>
              {data.industries.map((i) => (
                <option key={i.id} value={i.id}>
                  {i.name}
                </option>
              ))}
            </SelectMenu>
            <SelectMenu aria-label="Filter by collar type" className="cc-input" value={collar} onChange={(e) => setCollar(e.target.value)}>
              <option value="all">All collar types</option>
              {COLLAR_TYPES.map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </SelectMenu>
            <SelectMenu aria-label="Filter by verification" className="cc-input" value={verification} onChange={(e) => setVerification(e.target.value)}>
              <option value="all">All verification</option>
              {VERIFICATION_STATUSES.map((v) => (
                <option key={v} value={v}>
                  {v}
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
                  <th>Client name</th>
                  <th>Verification</th>
                  <th>Code prefix</th>
                  <th>Industry</th>
                  <th title="Locations / Vacancies / SPOCs">Loc / Vac / SPOC</th>
                  <th>Status</th>
                  <th>Action</th>
                </tr>
              </thead>
              <tbody>
                {pageItems.length === 0 && <EmptyRow cols={7}>No clients match these filters.</EmptyRow>}
                {pageItems.map((c) => (
                  <tr key={c.id}>
                    <td>
                      <div className="flex items-center gap-2.5 lg:min-w-[210px]">
                        <ClientAvatar client={c} />
                        <div className="min-w-0">
                          <p className="cc-title font-semibold">{c.name}</p>
                          <p className="cc-muted text-[11px]">
                            {c.entityType}
                            {c.parentId ? ` of ${data.clients.find((p) => p.id === c.parentId)?.name ?? '—'}` : ''} · {c.collarType}
                          </p>
                        </div>
                      </div>
                    </td>
                    <td>
                      <StatusChip status={c.verification} />
                    </td>
                    <td className="font-mono">{c.empCodePattern}</td>
                    <td>{industryName(data, c.industryId)}</td>
                    <td className="tabular-nums whitespace-nowrap">
                      {counts[c.id]?.loc ?? 0} / {counts[c.id]?.vac ?? 0} / {counts[c.id]?.spoc ?? 0}
                    </td>
                    <td>
                      <StatusChip status={c.status} />
                    </td>
                    <td>
                      <RowActions>
                        <ActionBtn icon={<ClipboardList className="w-3.5 h-3.5" />} label="Overview" onClick={() => openOverview(c.id, 'view')} />
                        <ActionBtn icon={<Pencil className="w-3.5 h-3.5" />} label="Edit" onClick={() => setEditing(c)} />
                        {c.status === 'Active' ? (
                          <ActionBtn icon={<PowerOff className="w-3.5 h-3.5" />} label="Deactivate" tone="bad" onClick={() => setConfirm({ client: c, next: 'Inactive' })} />
                        ) : (
                          <ActionBtn icon={<Power className="w-3.5 h-3.5" />} label="Activate" tone="good" onClick={() => setConfirm({ client: c, next: 'Active' })} />
                        )}
                      </RowActions>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <PagerBar page={page} totalPages={totalPages} total={rows.length} label="clients" onPage={setPage} />
        </SectionCard>
        </AccessSection>
      </PageBody>

      {editing && <ClientDialog client={editing === 'new' ? null : editing} onClose={() => setEditing(null)} onSaved={showToast} onCreated={(id) => openOverview(id, 'edit')} />}
      {confirm && (
        <ConfirmDialog
          title={confirm.next === 'Inactive' ? 'Deactivate client?' : 'Activate client?'}
          danger={confirm.next === 'Inactive'}
          confirmLabel={confirm.next === 'Inactive' ? 'Deactivate' : 'Activate'}
          message={
            confirm.next === 'Inactive' ? (
              <>
                <strong>{confirm.client.name}</strong> has {counts[confirm.client.id]?.loc ?? 0} location(s), {counts[confirm.client.id]?.vac ?? 0} vacancy(ies) and {counts[confirm.client.id]?.spoc ?? 0} SPOC(s)
                {data.clients.some((x) => x.parentId === confirm.client.id) ? ', and child entities' : ''}. Their records stay as they are, but this client will no longer be offered when adding new locations, vacancies or SPOCs.
              </>
            ) : (
              <>
                <strong>{confirm.client.name}</strong> will be active again and offered when adding new locations, vacancies and SPOCs.
              </>
            )
          }
          onConfirm={() => apply(confirm.client, confirm.next)}
          onClose={() => setConfirm(null)}
        />
      )}
      <Toast message={message} onClose={hideToast} />
    </div>
  );
};
