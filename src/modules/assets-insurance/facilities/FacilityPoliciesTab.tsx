import React, { useMemo, useState } from 'react';
import { Bus, CheckCircle2, Download, Eye, Gift, Hourglass, Pencil, Plus, Power, PowerOff, UserPlus, Users } from 'lucide-react';
import { KpiCard } from '../../../components/page/KpiCard';
import { SectionCard } from '../../../components/page/SectionCard';
import { SelectMenu } from '../../../components/ui/SelectMenu';
import { Toast } from '../../../components/ui/Toast';
import { useToast } from '../../../hooks/useToast';
import { useRole } from '../../../context/RoleContext';
import type { Candidate } from '../../../types/onboarding';
import { Chip } from '../../dashboard/command-center/shared';
import { clientName, locationName, useClientData } from '../../clients/clientStore';
import { ActionBtn, ConfirmDialog, EmptyRow, exportRowsCsv, FilterBar, KpiGrid, PagerBar, SearchBox, SidePanel, StatusChip, formatDate, usePaging } from '../../clients/ClientUi';
import { canManageFacilities } from '../access';
import { ReadOnlyNote, SortTh, useSort, ActionCell } from '../ui';
import { FACILITY_TYPES, type FacilityPolicy } from './facilityData';
import { AllocateDialog, FacilityDialog, limitText } from './FacilityDialogs';
import { facilityService, useFacilityData } from './facilityStore';

const TYPE_TONE: Record<string, 'info' | 'violet' | 'teal' | 'warn' | 'good' | 'bad'> = {
  'Cab / Transport': 'info',
  'Night-shift Transport & Escort': 'violet',
  Uniform: 'teal',
  PPE: 'warn',
  'Meal Allowance': 'good',
  'Travel Allowance': 'bad',
};

const Detail: React.FC<{ label: string; children: React.ReactNode }> = ({ label, children }) => (
  <div className="min-w-0">
    <p className="cc-muted text-[10px] font-bold uppercase tracking-wider">{label}</p>
    <div className="cc-title text-xs font-semibold mt-0.5 break-words">{children || '—'}</div>
  </div>
);

const PolicyView: React.FC<{ policyId: string; canManage: boolean; onClose: () => void; onEdit: (p: FacilityPolicy) => void; onAllocate: (p: FacilityPolicy) => void }> = ({ policyId, canManage, onClose, onEdit, onAllocate }) => {
  const { policies, allocations } = useFacilityData();
  const cd = useClientData();
  const p = policies.find((x) => x.id === policyId);
  if (!p) return null;
  const mine = allocations.filter((a) => a.policyId === p.id);
  const count = (s: string) => mine.filter((a) => a.status === s).length;
  const transport = p.type === 'Cab / Transport' || p.type === 'Night-shift Transport & Escort';
  // Pickup points configured in Client Locations -> Site Rules, for the facility's location (or every location of the client).
  const sites = cd.locations.filter((l) => l.clientId === p.clientId && (!p.locationId || l.id === p.locationId));
  const pickups = sites.flatMap((l) => (l.siteRules?.pickupPoints ?? []).filter((x) => x.status === 'Active').map((x) => ({ ...x, site: l.name })));
  return (
    <SidePanel title={p.name} subtitle={`${p.type} · ${clientName(cd, p.clientId)}`} onClose={onClose} wide>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <StatusChip status={p.status} />
        {canManage && (
          <div className="flex gap-1.5">
            {p.status === 'Active' && (
              <button type="button" className="cc-btn cc-btn-primary !h-8" onClick={() => onAllocate(p)}>
                <UserPlus className="w-3.5 h-3.5" /> Allocate
              </button>
            )}
            <button type="button" className="cc-btn cc-btn-secondary !h-8" onClick={() => onEdit(p)}>
              <Pencil className="w-3.5 h-3.5" /> Edit
            </button>
          </div>
        )}
      </div>
      <div className="grid grid-cols-2 gap-3">
        <Detail label="Location">{p.locationId ? locationName(cd, p.locationId) : 'All locations'}</Detail>
        <Detail label="Limit">{limitText(p)}</Detail>
        <Detail label="Employee categories">{p.categories.join(', ')}</Detail>
        <Detail label="Work modes">{p.workModes.join(', ')}</Detail>
        <Detail label="Effective">
          {formatDate(p.effectiveFrom)} to {p.effectiveTo ? formatDate(p.effectiveTo) : 'open ended'}
        </Detail>
        <Detail label="Approval">{p.approvalRequired ? `Required, by ${p.approver}` : 'Not required'}</Detail>
        {p.type === 'Night-shift Transport & Escort' && <Detail label="Night window">{p.shiftWindow}</Detail>}
        {p.type === 'Night-shift Transport & Escort' && <Detail label="Escort">{p.escortRequired ? 'Mandatory' : 'Not mandatory'}</Detail>}
        <Detail label="Notes">{p.notes}</Detail>
      </div>
      <section className="cc-card p-3">
        <h4 className="cc-title text-xs font-bold mb-2">Allocation ({mine.length})</h4>
        <div className="grid grid-cols-4 gap-2 text-center">
          {(['Active', 'Requested', 'Rejected', 'Ended'] as const).map((s) => (
            <div key={s} className="rounded-lg border p-2" style={{ borderColor: 'var(--cc-divider)' }}>
              <p className="cc-title text-lg font-bold tabular-nums">{count(s)}</p>
              <p className="cc-muted text-[10px]">{s}</p>
            </div>
          ))}
        </div>
      </section>
      {transport && (
        <section className="cc-card p-3">
          <h4 className="cc-title text-xs font-bold mb-2 flex items-center gap-1.5">
            <Bus className="w-3.5 h-3.5" /> Pickup points at {p.locationId ? 'this location' : "the client's locations"} ({pickups.length})
          </h4>
          {pickups.length === 0 ? (
            <p className="cc-muted text-[11px]">None configured. Add them in Client Locations, Site Rules, Site Pickup Points.</p>
          ) : (
            <ul className="cc-divide">
              {pickups.map((x) => (
                <li key={x.id} className="py-1.5 text-[11px] cc-text">
                  <strong className="cc-title">{x.name}</strong> · {x.type} · {x.site}
                  <span className="cc-muted block">{x.address}</span>
                </li>
              ))}
            </ul>
          )}
        </section>
      )}
    </SidePanel>
  );
};

/** Facility register: the eligibility, limit, frequency, dates and approval rules per client and location. */
export const FacilityPoliciesTab: React.FC<{ candidates: Candidate[] }> = ({ candidates }) => {
  const { policies, allocations } = useFacilityData();
  const cd = useClientData();
  const { role } = useRole();
  const canManage = canManageFacilities(role);
  const { message, showToast, hideToast } = useToast(3500);
  const [search, setSearch] = useState('');
  const [type, setType] = useState('all');
  const [client, setClient] = useState('all');
  const [location, setLocation] = useState('all');
  const [status, setStatus] = useState('all');
  const [approval, setApproval] = useState('all');
  const [editing, setEditing] = useState<FacilityPolicy | 'new' | null>(null);
  const [viewing, setViewing] = useState<string | null>(null);
  const [allocating, setAllocating] = useState<string | null>(null);
  const [toggling, setToggling] = useState<FacilityPolicy | null>(null);

  const locationOptions = cd.locations.filter((l) => client === 'all' || l.clientId === client);
  const active = (p: FacilityPolicy) => allocations.filter((a) => a.policyId === p.id && a.status === 'Active').length;

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return policies.filter(
      (p) =>
        (type === 'all' || p.type === type) &&
        (client === 'all' || p.clientId === client) &&
        (location === 'all' || p.locationId === location) &&
        (status === 'all' || p.status === status) &&
        (approval === 'all' || (approval === 'yes' ? p.approvalRequired : !p.approvalRequired)) &&
        (!q || [p.name, p.type, clientName(cd, p.clientId)].some((x) => x.toLowerCase().includes(q)))
    );
  }, [policies, search, type, client, location, status, approval, cd]);

  const { sort, toggle, apply } = useSort<FacilityPolicy>(
    { key: 'client', dir: 'asc' },
    {
      name: (p) => p.name,
      client: (p) => clientName(cd, p.clientId),
      limit: (p) => p.limitValue,
      effective: (p) => p.effectiveFrom,
      alloc: (p) => active(p),
      status: (p) => p.status,
    }
  );
  const rows = apply(filtered);
  const { page, setPage, totalPages, pageItems } = usePaging(rows, `${search}|${type}|${client}|${location}|${status}|${approval}|${sort.key}|${sort.dir}`);

  const activePolicies = policies.filter((p) => p.status === 'Active').length;
  const pending = allocations.filter((a) => a.status === 'Requested').length;
  const activeAllocs = allocations.filter((a) => a.status === 'Active').length;

  return (
    <div className="space-y-4">
      {!canManage && <ReadOnlyNote />}
      <KpiGrid>
        <KpiCard label="Active facilities" value={String(activePolicies)} detail={`${policies.length} configured`} icon={Gift} tone="info" />
        <KpiCard label="Active allocations" value={String(activeAllocs)} detail="Employees using a facility" icon={Users} tone="good" />
        <KpiCard label="Pending requests" value={String(pending)} detail={pending ? 'Waiting for approval' : 'Nothing waiting'} icon={Hourglass} tone={pending ? 'warn' : 'good'} />
        <KpiCard label="Clients covered" value={String(new Set(policies.filter((p) => p.status === 'Active').map((p) => p.clientId)).size)} detail={`of ${cd.clients.filter((c) => c.status === 'Active').length} active clients`} icon={CheckCircle2} tone="violet" />
      </KpiGrid>

      <SectionCard
        title="Facilities and perks"
        subtitle="Transport, uniform, PPE and allowances by client and location"
        action={
          <div className="flex gap-2">
            <button
              type="button"
              className="cc-btn cc-btn-secondary"
              onClick={() =>
                exportRowsCsv(
                  'facilities.csv',
                  ['Facility', 'Type', 'Client', 'Location', 'Categories', 'Work Modes', 'Limit', 'Unit', 'Frequency', 'Effective From', 'Effective To', 'Approval Required', 'Approver', 'Escort Required', 'Night Window', 'Active Allocations', 'Status'],
                  rows.map((p) => [p.name, p.type, clientName(cd, p.clientId), p.locationId ? locationName(cd, p.locationId) : 'All locations', p.categories.join(' / '), p.workModes.join(' / '), p.limitValue, p.limitUnit, p.frequency, p.effectiveFrom, p.effectiveTo, p.approvalRequired ? 'Yes' : 'No', p.approvalRequired ? p.approver : '', p.escortRequired ? 'Yes' : 'No', p.shiftWindow, active(p), p.status])
                )
              }
            >
              <Download className="w-3.5 h-3.5" /> Export
            </button>
            {canManage && (
              <button type="button" className="cc-btn cc-btn-primary" onClick={() => setEditing('new')}>
                <Plus className="w-3.5 h-3.5" /> Add Facility
              </button>
            )}
          </div>
        }
      >
        <FilterBar className="lg:grid-cols-3 xl:grid-cols-6">
          <SearchBox value={search} onChange={setSearch} placeholder="Search facility, type or client" />
          <SelectMenu aria-label="Filter by facility type" className="cc-input" value={type} onChange={(e) => setType(e.target.value)}>
            <option value="all">All types</option>
            {FACILITY_TYPES.map((t) => (
              <option key={t}>{t}</option>
            ))}
          </SelectMenu>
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
            {cd.clients.map((c) => (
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
          <SelectMenu aria-label="Filter by approval" className="cc-input" value={approval} onChange={(e) => setApproval(e.target.value)}>
            <option value="all">Approval: any</option>
            <option value="yes">Approval required</option>
            <option value="no">No approval</option>
          </SelectMenu>
          <SelectMenu aria-label="Filter by status" className="cc-input" value={status} onChange={(e) => setStatus(e.target.value)}>
            <option value="all">All statuses</option>
            <option>Active</option>
            <option>Inactive</option>
          </SelectMenu>
        </FilterBar>

        <div className="cc-table-wrap">
          <table className="cc-table min-w-[1000px]">
            <thead>
              <tr>
                <SortTh label="Facility" k="name" sort={sort} onSort={toggle} />
                <SortTh label="Client / Location" k="client" sort={sort} onSort={toggle} />
                <th>Eligibility</th>
                <SortTh label="Limit" k="limit" sort={sort} onSort={toggle} />
                <SortTh label="Effective" k="effective" sort={sort} onSort={toggle} />
                <th>Approval</th>
                <SortTh label="Allocated" k="alloc" sort={sort} onSort={toggle} />
                <SortTh label="Status" k="status" sort={sort} onSort={toggle} />
                <th>Action</th>
              </tr>
            </thead>
            <tbody>
              {pageItems.length === 0 && <EmptyRow cols={9}>No facilities match these filters.</EmptyRow>}
              {pageItems.map((p) => (
                <tr key={p.id} className={p.status === 'Active' ? '' : 'opacity-60'}>
                  <td>
                    <p className="cc-title font-semibold">{p.name}</p>
                    <Chip tone={TYPE_TONE[p.type]}>{p.type}</Chip>
                  </td>
                  <td>
                    <p>{clientName(cd, p.clientId)}</p>
                    <p className="cc-muted text-[11px]">{p.locationId ? locationName(cd, p.locationId) : 'All locations'}</p>
                  </td>
                  <td className="text-[11px] max-w-[190px]">
                    <p>{p.categories.join(', ')}</p>
                    <p className="cc-muted">{p.workModes.join(', ')}</p>
                  </td>
                  <td className="whitespace-nowrap">{limitText(p)}</td>
                  <td className="whitespace-nowrap text-[11px]">
                    {formatDate(p.effectiveFrom)}
                    <br />
                    to {p.effectiveTo ? formatDate(p.effectiveTo) : 'open ended'}
                  </td>
                  <td>{p.approvalRequired ? <Chip tone="warn">{p.approver} approves</Chip> : <span className="cc-muted text-[11px]">Not needed</span>}</td>
                  <td className="tabular-nums">{active(p)}</td>
                  <td>
                    <StatusChip status={p.status} />
                  </td>
                  <td>
                    <ActionCell>
                      <ActionBtn icon={<Eye className="w-3.5 h-3.5" />} label="View" onClick={() => setViewing(p.id)} />
                      {canManage && <ActionBtn icon={<Pencil className="w-3.5 h-3.5" />} label="Edit" onClick={() => setEditing(p)} />}
                      {canManage && p.status === 'Active' && <ActionBtn icon={<UserPlus className="w-3.5 h-3.5" />} label="Allocate" tone="info" onClick={() => setAllocating(p.id)} />}
                      {canManage &&
                        (p.status === 'Active' ? (
                          <ActionBtn icon={<PowerOff className="w-3.5 h-3.5" />} label="Deactivate" tone="bad" onClick={() => setToggling(p)} />
                        ) : (
                          <ActionBtn icon={<Power className="w-3.5 h-3.5" />} label="Activate" tone="good" onClick={() => setToggling(p)} />
                        ))}
                    </ActionCell>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <PagerBar page={page} totalPages={totalPages} total={rows.length} label="facilities" onPage={setPage} />
      </SectionCard>

      {viewing && <PolicyView policyId={viewing} canManage={canManage} onClose={() => setViewing(null)} onEdit={setEditing} onAllocate={(p) => setAllocating(p.id)} />}
      {editing && <FacilityDialog policy={editing === 'new' ? null : editing} presetClient={client !== 'all' ? client : undefined} onClose={() => setEditing(null)} onSaved={showToast} />}
      {allocating && <AllocateDialog presetPolicyId={allocating} candidates={candidates} onClose={() => setAllocating(null)} onDone={showToast} />}
      {toggling && (
        <ConfirmDialog
          title={toggling.status === 'Active' ? 'Deactivate facility?' : 'Activate facility?'}
          danger={toggling.status === 'Active'}
          confirmLabel={toggling.status === 'Active' ? 'Deactivate' : 'Activate'}
          message={
            toggling.status === 'Active' ? (
              <>
                <strong>{toggling.name}</strong> will stop accepting new allocations. {active(toggling)} active allocation{active(toggling) === 1 ? '' : 's'} stay in place until ended.
              </>
            ) : (
              <>
                <strong>{toggling.name}</strong> will accept new allocations again.
              </>
            )
          }
          onConfirm={() => {
            const res = facilityService.setPolicyStatus(toggling.id, toggling.status === 'Active' ? 'Inactive' : 'Active', role);
            showToast(res.ok ? `${toggling.name} ${toggling.status === 'Active' ? 'deactivated' : 'activated'}.` : res.error);
          }}
          onClose={() => setToggling(null)}
        />
      )}
      <Toast message={message} onClose={hideToast} />
    </div>
  );
};
