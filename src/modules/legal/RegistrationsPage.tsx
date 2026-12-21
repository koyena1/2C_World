import React, { useMemo, useState } from 'react';
import { AlertTriangle, CalendarClock, CheckCircle2, Download, Eye, FileText, FileWarning, Pencil, Plus, Power, PowerOff, ShieldCheck } from 'lucide-react';
import { PageHeader } from '../../components/page/PageHeader';
import { PageBody } from '../../components/page/PageBody';
import { KpiCard } from '../../components/page/KpiCard';
import { SectionCard } from '../../components/page/SectionCard';
import { SelectMenu } from '../../components/ui/SelectMenu';
import { Toast } from '../../components/ui/Toast';
import { useToast } from '../../hooks/useToast';
import { AccessSection } from '../../access/sectionAccess';
import { useRole } from '../../context/RoleContext';
import { STATE_CITIES } from '../../data/mockClientData';
import { todayIso } from '../../utils/today';
import { daysBetween } from '../contracts/contractsLogic';
import { formatSize } from '../contracts/contractsLogic';
import { DocumentUpload } from '../contracts/AgreementDialogs';
import { ActionBtn, ConfirmDialog, EmptyRow, exportRowsCsv, Field, FilterBar, formatDate, FormError, KpiGrid, Modal, PagerBar, RowActions, SearchBox, SidePanel, usePaging } from '../clients/ClientUi';
import { EXPIRY_WINDOW_DAYS, REGISTRATION_STATES, REGISTRATION_TYPES, REG_INFO, STATE_GST_CODE, registrationState, type Lifecycle, type RegistrationType, type StatutoryRegistration } from './legalData';
import { entityName, legalService, useLegalData } from './legalStore';
import { CertificateBadge, Detail, LifecycleChip, RegistrationChip } from './LegalUi';

const STATES = Object.keys(STATE_GST_CODE).sort();

const TypeBadge: React.FC<{ type: RegistrationType }> = ({ type }) => (
  <span className="cc-accent-chip rounded-md px-2 py-0.5 text-[10px] font-bold whitespace-nowrap" title={REG_INFO[type].full}>
    {type}
  </span>
);

/* ------------------------------------------------------------------ */
/* Add / edit                                                           */
/* ------------------------------------------------------------------ */

const RegistrationDialog: React.FC<{ reg: StatutoryRegistration | null; onClose: () => void; onSaved: (m: string) => void }> = ({ reg, onClose, onSaved }) => {
  const data = useLegalData();
  const { actor } = useRole();
  const isNew = !reg;
  const [error, setError] = useState<string | null>(null);
  const [f, setF] = useState({
    entityId: reg?.entityId ?? '',
    type: (reg?.type ?? 'CLRA') as RegistrationType,
    number: reg?.number ?? '',
    state: reg?.state ?? '',
    city: reg?.city ?? '',
    establishmentName: reg?.establishmentName ?? '',
    issuedOn: reg?.issuedOn ?? todayIso(),
    validTill: reg?.validTill ?? '',
    status: (reg?.status ?? 'Active') as Lifecycle,
    remarks: reg?.remarks ?? '',
    document: reg?.document,
  });
  const set = (p: Partial<typeof f>) => setF((c) => ({ ...c, ...p }));
  const info = REG_INFO[f.type];
  const entities = data.entities.filter((e) => e.status === 'Active' || e.id === reg?.entityId);

  const pickEntity = (entityId: string) => {
    const e = data.entities.find((x) => x.id === entityId);
    // Suggest the entity's registered state and city; both can still be changed.
    set({ entityId, ...(e && !reg ? { state: e.state, city: e.city } : {}) });
  };

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    const res = reg ? legalService.updateRegistration(reg.id, f) : legalService.addRegistration(f);
    if (!res.ok) return setError(res.error);
    onSaved(`${f.type} registration ${f.number.trim().toUpperCase()} ${reg ? 'updated' : 'added'}.`);
    onClose();
  };

  return (
    <Modal
      title={isNew ? 'Add Statutory Registration' : 'Edit Statutory Registration'}
      subtitle={`${info.full} · ${info.hint}`}
      icon={<ShieldCheck className="w-4 h-4" />}
      size="xl"
      onClose={onClose}
      footer={
        <>
          <button type="button" className="cc-btn cc-btn-secondary" onClick={onClose}>
            Cancel
          </button>
          <button type="submit" form="registration-form" className="cc-btn cc-btn-primary">
            {isNew ? 'Save registration' : 'Save changes'}
          </button>
        </>
      }
    >
      <form id="registration-form" onSubmit={submit} className="space-y-3" noValidate>
        <FormError message={error} />
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <Field label="Applicable legal entity" required>
            <SelectMenu className="cc-input" value={f.entityId} onChange={(e) => pickEntity(e.target.value)} disabled={!isNew}>
              <option value="">Select legal entity</option>
              {entities.map((e) => (
                <option key={e.id} value={e.id}>
                  {e.name}
                </option>
              ))}
            </SelectMenu>
          </Field>
          <Field label="Registration type" required>
            <SelectMenu className="cc-input" value={f.type} onChange={(e) => set({ type: e.target.value as RegistrationType })}>
              {REGISTRATION_TYPES.map((t) => (
                <option key={t} value={t}>
                  {t} - {REG_INFO[t].full}
                </option>
              ))}
            </SelectMenu>
          </Field>
          <Field label={info.label} required hint={`e.g. ${info.example}`}>
            <input className="cc-input font-mono uppercase" value={f.number} onChange={(e) => set({ number: e.target.value.toUpperCase().replace(/\s/g, '') })} maxLength={30} placeholder={info.example} />
          </Field>
          <Field label="Establishment name" required>
            <input className="cc-input" value={f.establishmentName} onChange={(e) => set({ establishmentName: e.target.value })} maxLength={100} placeholder="Branch or establishment covered" />
          </Field>
          <Field label="State" required>
            <SelectMenu className="cc-input" value={f.state} onChange={(e) => set({ state: e.target.value, city: '' })}>
              <option value="">Select state</option>
              {STATES.map((s) => (
                <option key={s} value={s}>
                  {s}
                </option>
              ))}
            </SelectMenu>
          </Field>
          <Field label="City" required>
            <SelectMenu className="cc-input" value={f.city} onChange={(e) => set({ city: e.target.value })} disabled={!f.state}>
              <option value="">{f.state ? 'Select city' : 'Select a state first'}</option>
              {(STATE_CITIES[f.state] ?? []).map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </SelectMenu>
          </Field>
          <Field label="Date of issue" required>
            <input type="date" className="cc-input" value={f.issuedOn} max={todayIso()} onChange={(e) => set({ issuedOn: e.target.value })} />
          </Field>
          <Field label="Valid till" required={info.validity === 'required'} hint={info.validity === 'required' ? 'Licences expire and must be renewed' : 'Leave blank if the registration does not expire'}>
            <input type="date" className="cc-input" value={f.validTill} min={f.issuedOn} onChange={(e) => set({ validTill: e.target.value })} />
          </Field>
          <Field label="Status">
            <SelectMenu className="cc-input" value={f.status} onChange={(e) => set({ status: e.target.value as Lifecycle })}>
              <option value="Active">Active</option>
              <option value="Inactive">Inactive</option>
            </SelectMenu>
          </Field>
        </div>
        <Field label="Remarks" hint={`${f.remarks.length}/200`}>
          <textarea className="cc-input !h-16 !py-2 resize-none" value={f.remarks} onChange={(e) => set({ remarks: e.target.value.slice(0, 200) })} placeholder="Coverage, renewal status or other notes" />
        </Field>
        <Field label="Registration certificate">
          <DocumentUpload value={f.document} onChange={(document) => set({ document })} onError={setError} uploadedBy={actor.name} />
          <p className="cc-muted text-[11px] mt-1.5">
            Document state: <strong className="cc-title">{f.document ? 'Uploaded' : 'Missing'}</strong>
          </p>
        </Field>
      </form>
    </Modal>
  );
};

/* ------------------------------------------------------------------ */
/* View panel                                                           */
/* ------------------------------------------------------------------ */

const RegistrationPanel: React.FC<{ reg: StatutoryRegistration; canManage: boolean; onClose: () => void; onEdit: () => void }> = ({ reg, canManage, onClose, onEdit }) => {
  const data = useLegalData();
  const state = registrationState(reg);
  const days = reg.validTill ? daysBetween(todayIso(), reg.validTill) : null;
  return (
    <SidePanel title={reg.number} subtitle={`${REG_INFO[reg.type].full} · ${entityName(data, reg.entityId)}`} onClose={onClose}>
      <div className="flex flex-wrap items-center gap-2">
        <RegistrationChip reg={reg} />
        <TypeBadge type={reg.type} />
        {canManage && (
          <button type="button" className="cc-btn cc-btn-secondary ml-auto" onClick={onEdit}>
            <Pencil className="w-3.5 h-3.5" /> Edit
          </button>
        )}
      </div>
      {(state === 'Expiring Soon' || state === 'Expired') && days !== null && (
        <p className={`tone-chip rounded-lg px-3 py-2 text-xs font-medium flex items-start gap-2 ${state === 'Expired' ? 'tone-bad' : 'tone-warn'}`} role="status">
          <AlertTriangle className="w-3.5 h-3.5 mt-0.5 shrink-0" />
          <span>{state === 'Expired' ? `Expired ${-days} day${days === -1 ? '' : 's'} ago. Renew it and update the valid-till date.` : `Expires in ${days} day${days === 1 ? '' : 's'} (${formatDate(reg.validTill)}). Start the renewal.`}</span>
        </p>
      )}
      <div className="grid grid-cols-2 gap-3">
        <Detail label="Legal entity">{entityName(data, reg.entityId)}</Detail>
        <Detail label="Registration type">{REG_INFO[reg.type].full}</Detail>
        <Detail label="Number" mono>
          {reg.number}
        </Detail>
        <Detail label="Establishment">{reg.establishmentName}</Detail>
        <Detail label="State">{reg.state}</Detail>
        <Detail label="City">{reg.city}</Detail>
        <Detail label="Date of issue">{formatDate(reg.issuedOn)}</Detail>
        <Detail label="Valid till">{reg.validTill ? formatDate(reg.validTill) : 'No expiry'}</Detail>
      </div>
      {reg.remarks && (
        <div>
          <p className="cc-muted text-[10px] font-bold uppercase tracking-wider">Remarks</p>
          <p className="cc-text text-xs mt-0.5 leading-relaxed">{reg.remarks}</p>
        </div>
      )}
      <section className="cc-card p-3">
        <h4 className="cc-title text-xs font-bold flex items-center gap-1.5 mb-2">
          <FileText className="w-3.5 h-3.5" /> Certificate <CertificateBadge reg={reg} />
        </h4>
        {reg.document ? (
          <div className="flex items-center gap-3">
            <span className="tone-info tone-chip w-9 h-9 rounded-lg flex items-center justify-center shrink-0">
              <FileText className="w-4 h-4" />
            </span>
            <div className="min-w-0">
              <p className="cc-title text-xs font-semibold truncate">{reg.document.name}</p>
              <p className="cc-muted text-[11px]">
                {formatSize(reg.document.size)} · uploaded {formatDate(reg.document.uploadedOn)} by {reg.document.uploadedBy}
              </p>
            </div>
          </div>
        ) : (
          <p className="cc-muted text-[11px] flex items-center gap-1.5">
            <FileWarning className="w-3.5 h-3.5" /> No certificate uploaded yet. Use Edit to upload it.
          </p>
        )}
      </section>
    </SidePanel>
  );
};

/* ------------------------------------------------------------------ */
/* Page                                                                 */
/* ------------------------------------------------------------------ */

export const RegistrationsPage: React.FC = () => {
  const data = useLegalData();
  const { role } = useRole();
  const canManage = role !== 'hrbp';
  const { message, showToast, hideToast } = useToast(3500);

  const [search, setSearch] = useState('');
  const [entity, setEntity] = useState('all');
  const [type, setType] = useState('all');
  const [stateF, setStateF] = useState('all');
  const [status, setStatus] = useState('all');
  const [doc, setDoc] = useState('all');
  const [editing, setEditing] = useState<StatutoryRegistration | 'new' | null>(null);
  const [viewing, setViewing] = useState<string | null>(null);
  const [toggling, setToggling] = useState<StatutoryRegistration | null>(null);
  const [error, setError] = useState<string | null>(null);

  const today = todayIso();
  const withState = useMemo(() => data.registrations.map((r) => ({ r, s: registrationState(r, today) })), [data.registrations, today]);

  const rows = useMemo(() => {
    const q = search.trim().toLowerCase();
    return withState.filter(
      ({ r, s }) =>
        (entity === 'all' || r.entityId === entity) &&
        (type === 'all' || r.type === type) &&
        (stateF === 'all' || r.state === stateF) &&
        (status === 'all' || s === status) &&
        (doc === 'all' || (doc === 'uploaded' ? !!r.document : !r.document)) &&
        (!q || r.number.toLowerCase().includes(q) || r.establishmentName.toLowerCase().includes(q) || entityName(data, r.entityId).toLowerCase().includes(q) || r.city.toLowerCase().includes(q))
    );
  }, [withState, search, entity, type, stateF, status, doc, data]);

  const { page, setPage, totalPages, pageItems } = usePaging(rows, `${search}|${entity}|${type}|${stateF}|${status}|${doc}`);

  const count = (s: string) => withState.filter((x) => x.s === s).length;
  const missingDocs = data.registrations.filter((r) => !r.document && r.status === 'Active').length;
  const statesUsed = Array.from(new Set(data.registrations.map((r) => r.state))).sort();
  const viewed = viewing ? data.registrations.find((r) => r.id === viewing) : undefined;

  const flip = (r: StatutoryRegistration) => {
    const res = legalService.setRegistrationStatus(r.id, r.status === 'Active' ? 'Inactive' : 'Active');
    if (!res.ok) return setError(res.error);
    setError(null);
    showToast(`${r.type} registration ${r.number} ${r.status === 'Active' ? 'deactivated' : 'activated'}.`);
  };

  return (
    <div className="flex-1 flex flex-col">
      <PageHeader
        icon={ShieldCheck}
        title="Legal & Tax Entities"
        subtitle="Statutory Registrations: CLRA, PF, ESIC and NAPS establishment IDs by legal entity and state"
        actions={
          <>
            <AccessSection view="legal-entities" id="registrations-export">
            <button
              type="button"
              className="cc-btn cc-btn-secondary"
              onClick={() =>
                exportRowsCsv(
                  'statutory-registrations.csv',
                  ['Legal entity', 'Type', 'Number', 'Establishment', 'State', 'City', 'Issued on', 'Valid till', 'Status', 'Certificate'],
                  rows.map(({ r, s }) => [entityName(data, r.entityId), r.type, r.number, r.establishmentName, r.state, r.city, r.issuedOn, r.validTill, s, r.document?.name ?? 'Missing'])
                )
              }
            >
              <Download className="w-3.5 h-3.5" /> Export
            </button>
            </AccessSection>
            {canManage && (
              <AccessSection view="legal-entities" id="registrations-add">
              <button type="button" className="cc-btn cc-btn-primary" onClick={() => setEditing('new')}>
                <Plus className="w-3.5 h-3.5" /> Add Registration
              </button>
              </AccessSection>
            )}
          </>
        }
      />
      <PageBody>
        <AccessSection view="legal-entities" id="registrations-kpis">
        <KpiGrid>
          <KpiCard label="Registrations" value={String(data.registrations.length)} detail={`${statesUsed.length} states · ${REGISTRATION_TYPES.length} types`} icon={ShieldCheck} tone="info" />
          <KpiCard label="Active" value={String(count('Active'))} detail={`${count('Inactive')} inactive`} icon={CheckCircle2} tone="good" onClick={() => setStatus('Active')} active={status === 'Active'} />
          <KpiCard label="Expiring / expired" value={String(count('Expiring Soon') + count('Expired'))} detail={`${count('Expiring Soon')} due in ${EXPIRY_WINDOW_DAYS} days · ${count('Expired')} expired`} icon={CalendarClock} tone="warn" onClick={() => setStatus(count('Expired') > 0 ? 'Expired' : 'Expiring Soon')} active={status === 'Expired' || status === 'Expiring Soon'} />
          <KpiCard label="Certificates missing" value={String(missingDocs)} detail="Active registrations" icon={FileWarning} tone="bad" onClick={() => setDoc(doc === 'missing' ? 'all' : 'missing')} active={doc === 'missing'} />
        </KpiGrid>
        </AccessSection>

        <AccessSection view="legal-entities" id="registrations-table">
        <SectionCard title="Statutory Registrations" subtitle="One entity can hold several registrations in each state; every number is unique within its type">
          <FilterBar className="lg:grid-cols-6">
            <SearchBox value={search} onChange={setSearch} placeholder="Search number, entity or city" />
            <SelectMenu aria-label="Filter by legal entity" className="cc-input" value={entity} onChange={(e) => setEntity(e.target.value)}>
              <option value="all">All legal entities</option>
              {data.entities.map((e) => (
                <option key={e.id} value={e.id}>
                  {e.name}
                </option>
              ))}
            </SelectMenu>
            <SelectMenu aria-label="Filter by type" className="cc-input" value={type} onChange={(e) => setType(e.target.value)}>
              <option value="all">All types</option>
              {REGISTRATION_TYPES.map((t) => (
                <option key={t} value={t}>
                  {t}
                </option>
              ))}
            </SelectMenu>
            <SelectMenu aria-label="Filter by state" className="cc-input" value={stateF} onChange={(e) => setStateF(e.target.value)}>
              <option value="all">All states</option>
              {statesUsed.map((s) => (
                <option key={s} value={s}>
                  {s}
                </option>
              ))}
            </SelectMenu>
            <SelectMenu aria-label="Filter by status" className="cc-input" value={status} onChange={(e) => setStatus(e.target.value)}>
              <option value="all">All statuses</option>
              {REGISTRATION_STATES.map((s) => (
                <option key={s} value={s}>
                  {s}
                </option>
              ))}
            </SelectMenu>
            <SelectMenu aria-label="Filter by certificate" className="cc-input" value={doc} onChange={(e) => setDoc(e.target.value)}>
              <option value="all">Any certificate state</option>
              <option value="uploaded">Certificate uploaded</option>
              <option value="missing">Certificate missing</option>
            </SelectMenu>
          </FilterBar>

          {error && (
            <p className="tone-bad tone-chip rounded-lg px-3 py-2 text-xs font-medium mb-2" role="alert">
              {error}
            </p>
          )}

          <div className="cc-table-wrap">
            <table className="cc-table min-w-[1000px]">
              <thead>
                <tr>
                  <th>Legal entity</th>
                  <th>Registration</th>
                  <th>State</th>
                  <th>Validity</th>
                  <th>Status</th>
                  <th>Certificate</th>
                  <th>Action</th>
                </tr>
              </thead>
              <tbody>
                {pageItems.length === 0 && <EmptyRow cols={7}>No registrations match these filters.</EmptyRow>}
                {pageItems.map(({ r, s }) => {
                  const days = r.validTill ? daysBetween(today, r.validTill) : null;
                  return (
                    <tr key={r.id}>
                      <td>
                        <p className="cc-title font-semibold lg:min-w-[190px]">{entityName(data, r.entityId)}</p>
                      </td>
                      <td>
                        <div className="flex items-center gap-2">
                          <TypeBadge type={r.type} />
                          <span className="font-mono text-[11px] cc-title">{r.number}</span>
                        </div>
                        <p className="cc-muted text-[11px] mt-1">{r.establishmentName}</p>
                      </td>
                      <td className="whitespace-nowrap">
                        <p className="cc-title text-xs font-semibold">{r.state}</p>
                        <p className="cc-muted text-[11px]">{r.city}</p>
                      </td>
                      <td className="whitespace-nowrap">
                        <p className="cc-title text-xs font-semibold">{r.validTill ? formatDate(r.validTill) : 'No expiry'}</p>
                        <p className={`text-[11px] ${s === 'Expired' ? 'text-rose-500 font-semibold' : s === 'Expiring Soon' ? 'text-amber-600 dark:text-amber-400 font-semibold' : 'cc-muted'}`}>
                          {days === null ? `Issued ${formatDate(r.issuedOn)}` : days < 0 ? `Expired ${-days} day${days === -1 ? '' : 's'} ago` : `${days} day${days === 1 ? '' : 's'} left`}
                        </p>
                      </td>
                      <td>{r.status === 'Inactive' ? <LifecycleChip status="Inactive" /> : <RegistrationChip reg={r} />}</td>
                      <td>
                        <CertificateBadge reg={r} />
                      </td>
                      <td>
                        <RowActions>
                          <ActionBtn icon={<Eye className="w-3.5 h-3.5" />} label="View" onClick={() => setViewing(r.id)} />
                          {canManage && <ActionBtn icon={<Pencil className="w-3.5 h-3.5" />} label="Edit" onClick={() => setEditing(r)} />}
                          {canManage && (
                            <ActionBtn
                              icon={r.status === 'Active' ? <PowerOff className="w-3.5 h-3.5" /> : <Power className="w-3.5 h-3.5" />}
                              label={r.status === 'Active' ? 'Deactivate' : 'Activate'}
                              tone={r.status === 'Active' ? 'bad' : 'good'}
                              onClick={() => (r.status === 'Active' ? setToggling(r) : flip(r))}
                            />
                          )}
                        </RowActions>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
          <PagerBar page={page} totalPages={totalPages} total={rows.length} label="registrations" onPage={setPage} />
        </SectionCard>
        </AccessSection>
      </PageBody>

      {editing && <RegistrationDialog reg={editing === 'new' ? null : editing} onClose={() => setEditing(null)} onSaved={showToast} />}
      {viewed && (
        <RegistrationPanel
          reg={viewed}
          canManage={canManage}
          onClose={() => setViewing(null)}
          onEdit={() => {
            setViewing(null);
            setEditing(viewed);
          }}
        />
      )}
      {toggling && (
        <ConfirmDialog
          title="Deactivate registration"
          message={
            <>
              Deactivate {toggling.type} registration <strong>{toggling.number}</strong> ({toggling.state})? It will stop counting as an active registration for {entityName(data, toggling.entityId)}.
            </>
          }
          confirmLabel="Deactivate"
          danger
          onConfirm={() => flip(toggling)}
          onClose={() => setToggling(null)}
        />
      )}
      <Toast message={message} onClose={hideToast} />
    </div>
  );
};
