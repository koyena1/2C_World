import React, { useMemo, useRef, useState } from 'react';
import { BadgeCheck, Briefcase, Building2, CheckCircle2, Download, Eye, ImagePlus, MapPin, Pencil, Plus, Power, PowerOff, Trash2, Users } from 'lucide-react';
import { PageHeader } from '../../components/page/PageHeader';
import { PageBody } from '../../components/page/PageBody';
import { KpiCard } from '../../components/page/KpiCard';
import { SectionCard } from '../../components/page/SectionCard';
import { SelectMenu } from '../../components/ui/SelectMenu';
import { Toast } from '../../components/ui/Toast';
import { useToast } from '../../hooks/useToast';
import { cn } from '../../utils/cn';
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
import { clientService, industryName, setClientFocus, useClientData } from './clientStore';
import {
  ActionBtn,
  ConfirmDialog,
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
  SidePanel,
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

export const ClientAvatar: React.FC<{ client: Pick<Client, 'name' | 'logo'>; size?: 'sm' | 'lg' }> = ({ client, size = 'sm' }) => (
  <span className={cn('cc-accent-chip rounded-xl flex items-center justify-center shrink-0 overflow-hidden font-bold', size === 'sm' ? 'w-9 h-9 text-[11px]' : 'w-14 h-14 text-base')}>
    {client.logo ? <img src={client.logo} alt="" className="w-full h-full object-contain bg-white" /> : initials(client.name)}
  </span>
);

/* ------------------------------------------------------------------ */
/* Add / edit                                                           */
/* ------------------------------------------------------------------ */

const ClientDialog: React.FC<{ client: Client | null; onClose: () => void; onSaved: (msg: string) => void }> = ({ client, onClose, onSaved }) => {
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
    onSaved(client ? `Client "${name.trim()}" updated.` : `Client "${name.trim()}" registered.`);
    onClose();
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
/* View panel                                                           */
/* ------------------------------------------------------------------ */

const Detail: React.FC<{ label: string; children: React.ReactNode }> = ({ label, children }) => (
  <div className="min-w-0">
    <p className="cc-muted text-[10px] font-bold uppercase tracking-wider">{label}</p>
    <div className="cc-title text-xs font-semibold mt-0.5 break-words">{children}</div>
  </div>
);

const ClientViewPanel: React.FC<{ client: Client; onClose: () => void; onEdit: () => void; onOpen: (view: string) => void }> = ({ client, onClose, onEdit, onOpen }) => {
  const data = useClientData();
  const locations = data.locations.filter((l) => l.clientId === client.id);
  const vacancies = data.vacancies.filter((v) => v.clientId === client.id);
  const spocs = data.spocs.filter((s) => s.clientId === client.id);
  const parent = data.clients.find((c) => c.id === client.parentId);
  const children = data.clients.filter((c) => c.parentId === client.id);

  const open = (view: string) => {
    setClientFocus(client.id);
    onOpen(view);
  };

  return (
    <SidePanel title={client.name} subtitle={`${client.entityType} company · Registered ${formatDate(client.createdOn)}`} onClose={onClose}>
      <div className="flex items-center gap-3">
        <ClientAvatar client={client} size="lg" />
        <div className="min-w-0">
          <div className="flex flex-wrap gap-1.5">
            <StatusChip status={client.status} />
            <StatusChip status={client.verification} />
          </div>
          <p className="cc-muted text-[11px] mt-1.5">{client.legalEntity}</p>
        </div>
        <button type="button" className="cc-btn cc-btn-secondary ml-auto" onClick={onEdit}>
          <Pencil className="w-3.5 h-3.5" /> Edit
        </button>
      </div>

      <div className="grid grid-cols-2 gap-3">
        <Detail label="Industry">{industryName(data, client.industryId)}</Detail>
        <Detail label="Collar type">{client.collarType}</Detail>
        <Detail label="Employee code">
          {client.empCodePattern}
          {client.empCodeStart} onwards
        </Detail>
        <Detail label="Parent company">{parent ? parent.name : client.entityType === 'Parent' ? 'This is a parent company' : '—'}</Detail>
        <Detail label="Business verticals">{client.verticals.join(', ') || '—'}</Detail>
        {children.length > 0 && <Detail label="Child entities">{children.map((c) => c.name).join(', ')}</Detail>}
      </div>

      {(
        [
          { title: 'Locations', icon: MapPin, view: 'client-locations', items: locations.map((l) => `${l.name} · ${l.city} (${l.status})`) },
          { title: 'Vacancies', icon: Briefcase, view: 'client-vacancies', items: vacancies.map((v) => `${v.name} · ${v.openings} openings (${v.status})`) },
          { title: 'SPOCs', icon: Users, view: 'client-spocs', items: spocs.map((s) => `${s.name} · ${s.type}`) },
        ] as const
      ).map((g) => (
        <section key={g.title} className="cc-card p-3">
          <header className="flex items-center justify-between gap-2 mb-2">
            <h4 className="cc-title text-xs font-bold flex items-center gap-1.5">
              <g.icon className="w-3.5 h-3.5" /> {g.title} ({g.items.length})
            </h4>
            <button type="button" className="text-[11px] font-semibold text-[var(--cc-accent)] hover:underline" onClick={() => open(g.view)}>
              Manage
            </button>
          </header>
          {g.items.length === 0 ? (
            <p className="cc-muted text-[11px]">None yet.</p>
          ) : (
            <ul className="cc-divide max-h-40 overflow-y-auto">
              {g.items.map((t) => (
                <li key={t} className="py-1.5 text-[11px] cc-text">
                  {t}
                </li>
              ))}
            </ul>
          )}
        </section>
      ))}
    </SidePanel>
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
  const [viewing, setViewing] = useState<string | null>(null);
  const [confirm, setConfirm] = useState<Client | null>(null);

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

  const apply = (c: Client, next: MasterStatus) => {
    clientService.setClientStatus(c.id, next);
    showToast(`${c.name} ${next === 'Active' ? 'activated' : 'deactivated'}.`);
  };

  const requestDeactivate = (c: Client) => (counts[c.id] || data.clients.some((x) => x.parentId === c.id) ? setConfirm(c) : apply(c, 'Inactive'));

  const viewed = viewing ? data.clients.find((c) => c.id === viewing) : undefined;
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
            <button type="button" className="cc-btn cc-btn-primary" onClick={() => setEditing('new')}>
              <Plus className="w-3.5 h-3.5" /> Add New Client
            </button>
          </>
        }
      />
      <PageBody>
        <KpiGrid>
          <KpiCard label="Total clients" value={String(data.clients.length)} detail={`${data.clients.filter((c) => c.entityType === 'Child').length} child entities`} icon={Building2} tone="info" />
          <KpiCard label="Active clients" value={String(active)} detail={`${data.clients.length - active} inactive`} icon={CheckCircle2} tone="good" />
          <KpiCard label="Verified" value={String(verified)} detail={`${data.clients.length - verified} awaiting verification`} icon={BadgeCheck} tone="violet" />
          <KpiCard label="Client locations" value={String(data.locations.length)} detail={`${data.vacancies.length} vacancies · ${data.spocs.length} SPOCs`} icon={MapPin} tone="teal" />
        </KpiGrid>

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
                        <ActionBtn icon={<Eye className="w-3.5 h-3.5" />} label="View" onClick={() => setViewing(c.id)} />
                        <ActionBtn icon={<Pencil className="w-3.5 h-3.5" />} label="Edit" onClick={() => setEditing(c)} />
                        {c.status === 'Active' ? (
                          <ActionBtn icon={<PowerOff className="w-3.5 h-3.5" />} label="Deactivate" tone="bad" onClick={() => requestDeactivate(c)} />
                        ) : (
                          <ActionBtn icon={<Power className="w-3.5 h-3.5" />} label="Activate" tone="good" onClick={() => apply(c, 'Active')} />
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
      </PageBody>

      {editing && <ClientDialog client={editing === 'new' ? null : editing} onClose={() => setEditing(null)} onSaved={showToast} />}
      {viewed && (
        <ClientViewPanel
          client={viewed}
          onClose={() => setViewing(null)}
          onEdit={() => {
            setViewing(null);
            setEditing(viewed);
          }}
          onOpen={(view) => {
            setViewing(null);
            onNavigate(view);
          }}
        />
      )}
      {confirm && (
        <ConfirmDialog
          title="Deactivate client?"
          danger
          confirmLabel="Deactivate"
          message={
            <>
              <strong>{confirm.name}</strong> has {counts[confirm.id]?.loc ?? 0} location(s), {counts[confirm.id]?.vac ?? 0} vacancy(ies) and {counts[confirm.id]?.spoc ?? 0} SPOC(s)
              {data.clients.some((x) => x.parentId === confirm.id) ? ', and child entities' : ''}. Their records stay as they are, but this client will no longer be offered when adding new locations, vacancies or SPOCs.
            </>
          }
          onConfirm={() => apply(confirm, 'Inactive')}
          onClose={() => setConfirm(null)}
        />
      )}
      <Toast message={message} onClose={hideToast} />
    </div>
  );
};
