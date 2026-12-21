import React, { useMemo, useState } from 'react';
import { Building, CheckCircle2, Download, Eye, FileBadge, Landmark, Pencil, Plus, Power, PowerOff, ShieldCheck } from 'lucide-react';
import { PageHeader } from '../../components/page/PageHeader';
import { PageBody } from '../../components/page/PageBody';
import { KpiCard } from '../../components/page/KpiCard';
import { SectionCard } from '../../components/page/SectionCard';
import { SelectMenu } from '../../components/ui/SelectMenu';
import { Toast } from '../../components/ui/Toast';
import { useToast } from '../../hooks/useToast';
import { AccessSection } from '../../access/sectionAccess';
import { useRole } from '../../context/RoleContext';
import { useClientData } from '../clients/clientStore';
import { ActionBtn, ConfirmDialog, EmptyRow, exportRowsCsv, FilterBar, formatDate, KpiGrid, PagerBar, RowActions, SearchBox, SidePanel, usePaging } from '../clients/ClientUi';
import { ENTITY_TYPES, REG_INFO, registrationState, type Gstin, type LegalEntity } from './legalData';
import { legalService, useLegalData } from './legalStore';
import { EntityDialog, GstinDialog } from './EntityDialogs';
import { Detail, FlagChip, LifecycleChip } from './LegalUi';

/* ------------------------------------------------------------------ */
/* Detail panel (with state-wise GSTIN management)                      */
/* ------------------------------------------------------------------ */

const EntityPanel: React.FC<{ entityId: string; canManage: boolean; onClose: () => void; onEdit: () => void; onToast: (m: string) => void }> = ({ entityId, canManage, onClose, onEdit, onToast }) => {
  const data = useLegalData();
  const clients = useClientData().clients;
  const entity = data.entities.find((e) => e.id === entityId);
  const [gstinDialog, setGstinDialog] = useState<Gstin | 'new' | null>(null);
  const [toggling, setToggling] = useState<Gstin | null>(null);
  const [error, setError] = useState<string | null>(null);
  if (!entity) return null;

  const regs = data.registrations.filter((r) => r.entityId === entity.id);
  const seriesCount = data.series.filter((s) => s.entityId === entity.id).length;
  const linked = clients.filter((c) => c.legalEntity === entity.name);

  const flip = (g: Gstin) => {
    const res = legalService.setGstinStatus(entity.id, g.id, g.status === 'Active' ? 'Inactive' : 'Active');
    if (!res.ok) return setError(res.error);
    setError(null);
    onToast(`GSTIN ${g.gstin} ${g.status === 'Active' ? 'deactivated' : 'activated'}.`);
  };

  return (
    <SidePanel title={entity.name} subtitle={`${entity.type} · PAN ${entity.pan}`} onClose={onClose} wide>
      <div className="flex flex-wrap items-center gap-2">
        <LifecycleChip status={entity.status} />
        {entity.sez && <FlagChip label="SEZ" />}
        {entity.stpi && <FlagChip label="STPI" />}
        {canManage && (
          <button type="button" className="cc-btn cc-btn-secondary ml-auto" onClick={onEdit}>
            <Pencil className="w-3.5 h-3.5" /> Edit
          </button>
        )}
      </div>

      <div className="grid grid-cols-2 gap-3">
        <Detail label="PAN" mono>
          {entity.pan}
        </Detail>
        <Detail label="TAN" mono>
          {entity.tan}
        </Detail>
        <Detail label="CIN" mono>
          {entity.cin || 'Not applicable'}
        </Detail>
        <Detail label="Registered on">{formatDate(entity.createdOn)}</Detail>
        <div className="col-span-2">
          <Detail label="Registered address">
            {entity.address}, {entity.city}, {entity.state} {entity.pincode}
          </Detail>
        </div>
      </div>

      <section className="cc-card p-3">
        <div className="flex flex-wrap items-center justify-between gap-2 mb-2">
          <h4 className="cc-title text-xs font-bold flex items-center gap-1.5">
            <FileBadge className="w-3.5 h-3.5" /> State-wise GSTINs ({entity.gstins.length})
          </h4>
          {canManage && entity.status === 'Active' && (
            <button type="button" className="cc-btn cc-btn-primary" onClick={() => setGstinDialog('new')}>
              <Plus className="w-3.5 h-3.5" /> Add GSTIN
            </button>
          )}
        </div>
        {error && (
          <p className="tone-bad tone-chip rounded-lg px-3 py-2 text-xs font-medium mb-2" role="alert">
            {error}
          </p>
        )}
        {entity.gstins.length === 0 ? (
          <p className="cc-muted text-[11px]">No GSTIN yet. Add at least one registration to raise tax invoices.</p>
        ) : (
          <div className="cc-table-wrap">
            <table className="cc-table min-w-[620px]">
              <thead>
                <tr>
                  <th>State</th>
                  <th>GSTIN</th>
                  <th>Type</th>
                  <th>Status</th>
                  {canManage && <th>Action</th>}
                </tr>
              </thead>
              <tbody>
                {[...entity.gstins]
                  .sort((a, b) => a.state.localeCompare(b.state))
                  .map((g) => (
                    <tr key={g.id}>
                      <td>
                        <p className="cc-title font-semibold">{g.state}</p>
                        <p className="cc-muted text-[11px] max-w-[220px]">{g.address}</p>
                      </td>
                      <td className="font-mono text-[11px] whitespace-nowrap">{g.gstin}</td>
                      <td className="whitespace-nowrap">{g.registrationType}</td>
                      <td>
                        <LifecycleChip status={g.status} />
                      </td>
                      {canManage && (
                        <td>
                          <RowActions>
                            <ActionBtn icon={<Pencil className="w-3.5 h-3.5" />} label="Edit" onClick={() => setGstinDialog(g)} />
                            <ActionBtn
                              icon={g.status === 'Active' ? <PowerOff className="w-3.5 h-3.5" /> : <Power className="w-3.5 h-3.5" />}
                              label={g.status === 'Active' ? 'Deactivate' : 'Activate'}
                              tone={g.status === 'Active' ? 'bad' : 'good'}
                              onClick={() => (g.status === 'Active' ? setToggling(g) : flip(g))}
                            />
                          </RowActions>
                        </td>
                      )}
                    </tr>
                  ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      <section className="cc-card p-3">
        <h4 className="cc-title text-xs font-bold flex items-center gap-1.5 mb-2">
          <ShieldCheck className="w-3.5 h-3.5" /> Linked records
        </h4>
        <div className="grid grid-cols-3 gap-3">
          <Detail label="Statutory IDs">{regs.length}</Detail>
          <Detail label="Invoice series">{seriesCount}</Detail>
          <Detail label="Clients">{linked.length}</Detail>
        </div>
        {regs.length > 0 && (
          <ul className="cc-divide mt-2">
            {regs.map((r) => (
              <li key={r.id} className="py-1.5 flex items-center justify-between gap-2 text-[11px]">
                <span className="cc-title font-semibold">
                  {r.type} · <span className="font-mono">{r.number}</span>
                </span>
                <span className="cc-muted">{registrationState(r)}</span>
              </li>
            ))}
          </ul>
        )}
        {linked.length > 0 && <p className="cc-muted text-[11px] mt-2">Clients on this entity: {linked.map((c) => c.name).join(', ')}.</p>}
        <p className="cc-muted text-[11px] mt-2">{REG_INFO.NAPS.full}, EPF, ESIC and CLRA records are managed under Statutory IDs & Invoice Series.</p>
      </section>

      {gstinDialog && <GstinDialog entity={entity} gstin={gstinDialog === 'new' ? null : gstinDialog} onClose={() => setGstinDialog(null)} onSaved={onToast} />}
      {toggling && (
        <ConfirmDialog
          title="Deactivate GSTIN"
          message={
            <>
              Deactivate <strong>{toggling.gstin}</strong> ({toggling.state})? No new invoice series can be created on it until it is activated again.
            </>
          }
          confirmLabel="Deactivate"
          danger
          onConfirm={() => flip(toggling)}
          onClose={() => setToggling(null)}
        />
      )}
    </SidePanel>
  );
};

/* ------------------------------------------------------------------ */
/* Page                                                                 */
/* ------------------------------------------------------------------ */

export const EntitiesPage: React.FC = () => {
  const data = useLegalData();
  const clients = useClientData().clients;
  const { role } = useRole();
  const canManage = role !== 'hrbp';
  const { message, showToast, hideToast } = useToast(3500);

  const [search, setSearch] = useState('');
  const [type, setType] = useState('all');
  const [status, setStatus] = useState('all');
  const [flag, setFlag] = useState('all');
  const [editing, setEditing] = useState<LegalEntity | 'new' | null>(null);
  const [viewing, setViewing] = useState<string | null>(null);
  const [toggling, setToggling] = useState<LegalEntity | null>(null);
  const [error, setError] = useState<string | null>(null);

  const rows = useMemo(() => {
    const q = search.trim().toLowerCase();
    return data.entities.filter(
      (e) =>
        (type === 'all' || e.type === type) &&
        (status === 'all' || e.status === status) &&
        (flag === 'all' || (flag === 'sez' && e.sez) || (flag === 'stpi' && e.stpi) || (flag === 'none' && !e.sez && !e.stpi) || (flag === 'nogstin' && !e.gstins.some((g) => g.status === 'Active'))) &&
        (!q || e.name.toLowerCase().includes(q) || e.pan.toLowerCase().includes(q) || e.tan.toLowerCase().includes(q) || e.cin.toLowerCase().includes(q) || e.state.toLowerCase().includes(q) || e.city.toLowerCase().includes(q) || e.gstins.some((g) => g.gstin.toLowerCase().includes(q)))
    );
  }, [data.entities, search, type, status, flag]);

  const { page, setPage, totalPages, pageItems } = usePaging(rows, `${search}|${type}|${status}|${flag}`);

  const activeEntities = data.entities.filter((e) => e.status === 'Active').length;
  const allGstins = data.entities.flatMap((e) => e.gstins);
  const activeGstins = allGstins.filter((g) => g.status === 'Active').length;
  const statesCovered = new Set(allGstins.filter((g) => g.status === 'Active').map((g) => g.state)).size;
  const zoneEntities = data.entities.filter((e) => e.sez || e.stpi).length;
  const clientCount = (name: string) => clients.filter((c) => c.legalEntity === name).length;

  const flip = (e: LegalEntity) => {
    const res = legalService.setEntityStatus(e.id, e.status === 'Active' ? 'Inactive' : 'Active');
    if (!res.ok) return setError(res.error);
    setError(null);
    showToast(`${e.name} ${e.status === 'Active' ? 'deactivated' : 'activated'}.`);
  };

  return (
    <div className="flex-1 flex flex-col">
      <PageHeader
        icon={Landmark}
        title="Legal & Tax Entities"
        subtitle="Entity & Tax IDs: legal entities with PAN, TAN, CIN and state-wise GSTINs"
        actions={
          <>
            <AccessSection view="legal-entities" id="entities-export">
            <button
              type="button"
              className="cc-btn cc-btn-secondary"
              onClick={() =>
                exportRowsCsv(
                  'legal-entities.csv',
                  ['Legal entity', 'Type', 'PAN', 'TAN', 'CIN', 'Registered address', 'City', 'State', 'PIN', 'SEZ', 'STPI', 'GSTINs', 'Status'],
                  rows.map((e) => [e.name, e.type, e.pan, e.tan, e.cin, e.address, e.city, e.state, e.pincode, e.sez ? 'Yes' : 'No', e.stpi ? 'Yes' : 'No', e.gstins.map((g) => `${g.state}: ${g.gstin}`).join(' | '), e.status])
                )
              }
            >
              <Download className="w-3.5 h-3.5" /> Export
            </button>
            </AccessSection>
            {canManage && (
              <AccessSection view="legal-entities" id="entities-add">
              <button type="button" className="cc-btn cc-btn-primary" onClick={() => setEditing('new')}>
                <Plus className="w-3.5 h-3.5" /> Add Legal Entity
              </button>
              </AccessSection>
            )}
          </>
        }
      />
      <PageBody>
        <AccessSection view="legal-entities" id="entities-kpis">
        <KpiGrid>
          <KpiCard label="Legal entities" value={String(data.entities.length)} detail={`${data.entities.length - activeEntities} inactive`} icon={Building} tone="info" />
          <KpiCard label="Active entities" value={String(activeEntities)} detail="Can raise invoices" icon={CheckCircle2} tone="good" onClick={() => setStatus('Active')} active={status === 'Active'} />
          <KpiCard label="Active GSTINs" value={String(activeGstins)} detail={`${statesCovered} states covered`} icon={FileBadge} tone="violet" />
          <KpiCard label="SEZ / STPI entities" value={String(zoneEntities)} detail="Special tax treatment" icon={ShieldCheck} tone="warn" onClick={() => setFlag(flag === 'sez' ? 'all' : 'sez')} active={flag === 'sez'} />
        </KpiGrid>
        </AccessSection>

        <AccessSection view="legal-entities" id="entities-table">
        <SectionCard title="Entity & Tax IDs" subtitle="Register legal entities and manage their GST registrations state by state">
          <FilterBar className="lg:grid-cols-4">
            <SearchBox value={search} onChange={setSearch} placeholder="Search name, PAN, TAN, CIN or GSTIN" />
            <SelectMenu aria-label="Filter by entity type" className="cc-input" value={type} onChange={(e) => setType(e.target.value)}>
              <option value="all">All entity types</option>
              {ENTITY_TYPES.map((t) => (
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
            <SelectMenu aria-label="Filter by zone status" className="cc-input" value={flag} onChange={(e) => setFlag(e.target.value)}>
              <option value="all">Any SEZ / STPI status</option>
              <option value="sez">SEZ units</option>
              <option value="stpi">STPI units</option>
              <option value="none">Neither</option>
              <option value="nogstin">No active GSTIN</option>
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
                  <th>PAN / TAN / CIN</th>
                  <th>Registered office</th>
                  <th>GSTINs</th>
                  <th>SEZ / STPI</th>
                  <th>Status</th>
                  <th>Action</th>
                </tr>
              </thead>
              <tbody>
                {pageItems.length === 0 && <EmptyRow cols={7}>No legal entities match these filters.</EmptyRow>}
                {pageItems.map((e) => {
                  const active = e.gstins.filter((g) => g.status === 'Active');
                  const n = clientCount(e.name);
                  return (
                    <tr key={e.id}>
                      <td>
                        <div className="lg:min-w-[220px]">
                          <p className="cc-title font-semibold">{e.name}</p>
                          <p className="cc-muted text-[11px]">
                            {e.type} · {n} client{n === 1 ? '' : 's'}
                          </p>
                        </div>
                      </td>
                      <td>
                        <p className="font-mono text-[11px] cc-title">{e.pan}</p>
                        <p className="font-mono text-[11px] cc-muted">{e.tan}</p>
                        <p className="font-mono text-[10px] cc-muted">{e.cin || 'No CIN'}</p>
                      </td>
                      <td>
                        <p className="cc-title text-xs font-semibold">{e.city}</p>
                        <p className="cc-muted text-[11px]">{e.state}</p>
                      </td>
                      <td>
                        <p className="cc-title text-xs font-semibold">
                          {active.length} active{e.gstins.length > active.length ? ` of ${e.gstins.length}` : ''}
                        </p>
                        <div className="flex flex-wrap gap-1 mt-1 max-w-[220px]">
                          {active.map((g) => (
                            <span key={g.id} className="cc-accent-chip rounded px-1.5 py-0.5 text-[10px] font-semibold" title={g.gstin}>
                              {g.state}
                            </span>
                          ))}
                          {active.length === 0 && <span className="text-[11px] text-amber-600 dark:text-amber-400 font-semibold">No active GSTIN</span>}
                        </div>
                      </td>
                      <td>
                        <div className="flex flex-wrap gap-1">
                          {e.sez && <FlagChip label="SEZ" />}
                          {e.stpi && <FlagChip label="STPI" />}
                          {!e.sez && !e.stpi && <span className="cc-muted text-[11px]">-</span>}
                        </div>
                      </td>
                      <td>
                        <LifecycleChip status={e.status} />
                      </td>
                      <td>
                        <RowActions>
                          <ActionBtn icon={<Eye className="w-3.5 h-3.5" />} label="View" onClick={() => setViewing(e.id)} />
                          {canManage && <ActionBtn icon={<Pencil className="w-3.5 h-3.5" />} label="Edit" onClick={() => setEditing(e)} />}
                          {canManage && (
                            <ActionBtn
                              icon={e.status === 'Active' ? <PowerOff className="w-3.5 h-3.5" /> : <Power className="w-3.5 h-3.5" />}
                              label={e.status === 'Active' ? 'Deactivate' : 'Activate'}
                              tone={e.status === 'Active' ? 'bad' : 'good'}
                              onClick={() => (e.status === 'Active' ? setToggling(e) : flip(e))}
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
          <PagerBar page={page} totalPages={totalPages} total={rows.length} label="legal entities" onPage={setPage} />
        </SectionCard>
        </AccessSection>
      </PageBody>

      {editing && <EntityDialog entity={editing === 'new' ? null : editing} onClose={() => setEditing(null)} onSaved={showToast} />}
      {viewing && (
        <EntityPanel
          entityId={viewing}
          canManage={canManage}
          onClose={() => setViewing(null)}
          onToast={showToast}
          onEdit={() => {
            const e = data.entities.find((x) => x.id === viewing);
            setViewing(null);
            if (e) setEditing(e);
          }}
        />
      )}
      {toggling && (
        <ConfirmDialog
          title="Deactivate legal entity"
          message={
            <>
              Deactivate <strong>{toggling.name}</strong>? It will no longer be offered for new contracts, GSTINs, registrations or invoice series.
              {clientCount(toggling.name) > 0 && ` ${clientCount(toggling.name)} client(s) are still mapped to it.`}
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
