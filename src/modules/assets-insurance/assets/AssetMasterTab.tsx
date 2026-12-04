import React, { useMemo, useState } from 'react';
import { AlertTriangle, Boxes, CheckCircle2, Download, Eye, PackageCheck, Pencil, Plus, Power, PowerOff, UserCheck, Wrench } from 'lucide-react';
import { KpiCard } from '../../../components/page/KpiCard';
import { SectionCard } from '../../../components/page/SectionCard';
import { SelectMenu } from '../../../components/ui/SelectMenu';
import { Toast } from '../../../components/ui/Toast';
import { useToast } from '../../../hooks/useToast';
import { useRole } from '../../../context/RoleContext';
import { Chip } from '../../dashboard/command-center/shared';
import { useClientData } from '../../clients/clientStore';
import { useLegalData } from '../../legal/legalStore';
import { ActionBtn, ConfirmDialog, EmptyRow, exportRowsCsv, Field, FilterBar, FormError, KpiGrid, Modal, PagerBar, SearchBox, SidePanel, formatDate, usePaging } from '../../clients/ClientUi';
import { canManageAssets } from '../access';
import { useEmployees } from '../employees';
import { ASSET_STATUS_TONE, ReadOnlyNote, SortTh, formatInr, useSort, ActionCell } from '../ui';
import type { Candidate } from '../../../types/onboarding';
import { todayIso } from '../../../utils/today';
import {
  ASSET_CATEGORIES,
  ASSET_CONDITIONS,
  ASSET_OWNERSHIPS,
  ASSET_STATUSES,
  STATUS_TRANSITIONS,
  type Asset,
  type AssetCategory,
  type AssetCondition,
  type AssetOwnership,
  type AssetStatus,
} from './assetData';
import { activeHolder, assetService, isOverdue, useAssetData, type AssetInput } from './assetStore';
import { ConditionChip, ReturnDialog } from './ReturnDialogs';
import { AssignDialog } from './AssignDialog';

/* ------------------------------------------------------------------ */
/* Add / edit                                                           */
/* ------------------------------------------------------------------ */

const AssetDialog: React.FC<{ asset: Asset | null; candidates: Candidate[]; onClose: () => void; onSaved: (m: string) => void }> = ({ asset, candidates, onClose, onSaved }) => {
  const { role } = useRole();
  const { clients } = useClientData();
  const legal = useLegalData();
  const employees = useEmployees(candidates);
  const [f, setF] = useState({
    name: asset?.name ?? '',
    category: (asset?.category ?? 'Laptop') as AssetCategory,
    assetTag: asset?.assetTag ?? '',
    ownership: (asset?.ownership ?? 'Company-owned') as AssetOwnership,
    clientId: asset?.clientId ?? '',
    vendorName: asset?.vendorName ?? '',
    ownerEmpCode: asset?.ownerEmpCode ?? '',
    legalEntityId: asset?.legalEntityId ?? '',
    purchaseDate: asset?.purchaseDate ?? '',
    purchaseValue: asset ? String(asset.purchaseValue) : '',
    condition: (asset?.condition ?? 'New') as AssetCondition,
    remarks: asset?.remarks ?? '',
  });
  const [error, setError] = useState<string | null>(null);
  const set = <K extends keyof typeof f>(k: K, v: (typeof f)[K]) => setF((x) => ({ ...x, [k]: v }));

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    const owner = employees.find((x) => x.empCode === f.ownerEmpCode);
    const input: AssetInput = {
      name: f.name,
      category: f.category,
      assetTag: f.assetTag,
      ownership: f.ownership,
      clientId: f.clientId,
      vendorName: f.vendorName,
      ownerEmpCode: f.ownerEmpCode,
      ownerName: owner?.name ?? asset?.ownerName ?? '',
      legalEntityId: f.legalEntityId,
      purchaseDate: f.purchaseDate,
      purchaseValue: f.purchaseValue.trim() === '' ? 0 : Number(f.purchaseValue),
      condition: f.condition,
      remarks: f.remarks,
    };
    const res = asset ? assetService.updateAsset(asset.id, input, role) : assetService.addAsset(input, role);
    if (!res.ok) return setError(res.error);
    onSaved(asset ? `Asset ${f.assetTag.trim().toUpperCase()} updated.` : `Asset ${f.assetTag.trim().toUpperCase()} added to the master.`);
    onClose();
  };

  return (
    <Modal
      title={asset ? 'Edit Asset' : 'Add Asset'}
      subtitle="Company, client, vendor-owned or employee-owned (BYOD) equipment"
      icon={<Boxes className="w-4 h-4" />}
      size="lg"
      onClose={onClose}
      footer={
        <>
          <button type="button" className="cc-btn cc-btn-secondary" onClick={onClose}>
            Cancel
          </button>
          <button type="submit" form="asset-form" className="cc-btn cc-btn-primary">
            {asset ? 'Save changes' : 'Add asset'}
          </button>
        </>
      }
    >
      <form id="asset-form" onSubmit={submit} className="space-y-3" noValidate>
        <FormError message={error} />
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <Field label="Asset name" required>
            <input className="cc-input" value={f.name} maxLength={80} onChange={(e) => set('name', e.target.value)} placeholder="e.g. Dell Latitude 5440" />
          </Field>
          <Field label="Category" required>
            <SelectMenu className="cc-input" value={f.category} onChange={(e) => set('category', e.target.value as AssetCategory)}>
              {ASSET_CATEGORIES.map((c) => (
                <option key={c}>{c}</option>
              ))}
            </SelectMenu>
          </Field>
          <Field label="Serial no. / asset tag" required hint="Unique across all assets">
            <input className="cc-input uppercase" value={f.assetTag} maxLength={40} onChange={(e) => set('assetTag', e.target.value)} placeholder="e.g. LAP-2301" />
          </Field>
          <Field label="Ownership" required>
            <SelectMenu className="cc-input" value={f.ownership} onChange={(e) => set('ownership', e.target.value as AssetOwnership)}>
              {ASSET_OWNERSHIPS.map((o) => (
                <option key={o}>{o}</option>
              ))}
            </SelectMenu>
          </Field>
          {f.ownership === 'Client-owned' && (
            <Field label="Owning client" required className="sm:col-span-2">
              <SelectMenu className="cc-input" value={f.clientId} onChange={(e) => set('clientId', e.target.value)}>
                <option value="">Select client</option>
                {clients.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
              </SelectMenu>
            </Field>
          )}
          {f.ownership === 'Vendor-owned' && (
            <Field label="Vendor name" required className="sm:col-span-2">
              <input className="cc-input" value={f.vendorName} maxLength={80} onChange={(e) => set('vendorName', e.target.value)} placeholder="e.g. Cloud Rentals Pvt Ltd" />
            </Field>
          )}
          {f.ownership === 'BYOD' && (
            <Field label="Owner (employee)" required className="sm:col-span-2" hint="BYOD devices can only be registered to their owner">
              <SelectMenu className="cc-input" value={f.ownerEmpCode} onChange={(e) => set('ownerEmpCode', e.target.value)}>
                <option value="">Select employee</option>
                {employees.map((x) => (
                  <option key={x.empCode} value={x.empCode}>
                    {x.name} · {x.empCode}
                  </option>
                ))}
              </SelectMenu>
            </Field>
          )}
          {f.ownership === 'Company-owned' && (
            <Field label="Owning legal entity" hint="Optional, from Legal & Tax Entities" className="sm:col-span-2">
              <SelectMenu className="cc-input" value={f.legalEntityId} onChange={(e) => set('legalEntityId', e.target.value)}>
                <option value="">Not specified</option>
                {legal.entities
                  .filter((x) => x.status === 'Active' || x.id === asset?.legalEntityId)
                  .map((x) => (
                    <option key={x.id} value={x.id}>
                      {x.name}
                    </option>
                  ))}
              </SelectMenu>
            </Field>
          )}
          <Field label="Purchase date" required>
            <input className="cc-input" type="date" max={todayIso()} value={f.purchaseDate} onChange={(e) => set('purchaseDate', e.target.value)} />
          </Field>
          <Field label="Purchase value (₹)" hint={f.ownership === 'BYOD' ? 'Not applicable to BYOD' : 'Caps any recovery amount'}>
            <input className="cc-input" inputMode="decimal" disabled={f.ownership === 'BYOD'} value={f.ownership === 'BYOD' ? '' : f.purchaseValue} onChange={(e) => set('purchaseValue', e.target.value.replace(/[^\d.]/g, ''))} />
          </Field>
          <Field label="Condition" required>
            <SelectMenu className="cc-input" value={f.condition} onChange={(e) => set('condition', e.target.value as AssetCondition)}>
              {ASSET_CONDITIONS.map((c) => (
                <option key={c}>{c}</option>
              ))}
            </SelectMenu>
          </Field>
          <Field label="Remarks" hint={`${f.remarks.length}/300`}>
            <input className="cc-input" value={f.remarks} onChange={(e) => set('remarks', e.target.value.slice(0, 300))} />
          </Field>
        </div>
      </form>
    </Modal>
  );
};

/* ------------------------------------------------------------------ */
/* Status change                                                        */
/* ------------------------------------------------------------------ */

const StatusDialog: React.FC<{ asset: Asset; onClose: () => void; onSaved: (m: string) => void }> = ({ asset, onClose, onSaved }) => {
  const { role } = useRole();
  const options = STATUS_TRANSITIONS[asset.status];
  const [status, setStatus] = useState<AssetStatus>(options[0]);
  const [remarks, setRemarks] = useState('');
  const [error, setError] = useState<string | null>(null);
  return (
    <Modal
      title="Update asset status"
      subtitle={`${asset.name} · ${asset.assetTag} · now ${asset.status}`}
      icon={<Wrench className="w-4 h-4" />}
      onClose={onClose}
      footer={
        <>
          <button type="button" className="cc-btn cc-btn-secondary" onClick={onClose}>
            Cancel
          </button>
          <button
            type="button"
            className="cc-btn cc-btn-primary"
            onClick={() => {
              const res = assetService.setAssetStatus(asset.id, status, remarks, role);
              if (!res.ok) return setError(res.error);
              onSaved(`${asset.assetTag} marked ${status}.`);
              onClose();
            }}
          >
            Update status
          </button>
        </>
      }
    >
      <FormError message={error} />
      <div className="space-y-3">
        <Field label="New status" required>
          <SelectMenu className="cc-input" value={status} onChange={(e) => setStatus(e.target.value as AssetStatus)}>
            {options.map((s) => (
              <option key={s}>{s}</option>
            ))}
          </SelectMenu>
        </Field>
        <Field label="Remarks" required={status === 'Damaged' || status === 'Lost'} hint={`${remarks.length}/300`}>
          <textarea className="cc-input !h-20 !py-2 resize-none" value={remarks} onChange={(e) => setRemarks(e.target.value.slice(0, 300))} />
        </Field>
      </div>
    </Modal>
  );
};

/* ------------------------------------------------------------------ */
/* View                                                                 */
/* ------------------------------------------------------------------ */

const Detail: React.FC<{ label: string; children: React.ReactNode }> = ({ label, children }) => (
  <div className="min-w-0">
    <p className="cc-muted text-[10px] font-bold uppercase tracking-wider">{label}</p>
    <div className="cc-title text-xs font-semibold mt-0.5 break-words">{children || '—'}</div>
  </div>
);

const AssetView: React.FC<{
  assetId: string;
  canManage: boolean;
  onClose: () => void;
  onEdit: (a: Asset) => void;
  onAssign: (a: Asset) => void;
  onReturn: (assignmentId: string) => void;
}> = ({ assetId, canManage, onClose, onEdit, onAssign, onReturn }) => {
  const data = useAssetData();
  const { clients } = useClientData();
  const legal = useLegalData();
  const asset = data.assets.find((a) => a.id === assetId);
  if (!asset) return null;
  const holder = activeHolder(data, asset.id);
  const history = data.assignments.filter((a) => a.assetId === asset.id);
  const events = data.events.filter((e) => e.assetId === asset.id);
  const owner =
    asset.ownership === 'Client-owned'
      ? clients.find((c) => c.id === asset.clientId)?.name
      : asset.ownership === 'Vendor-owned'
        ? asset.vendorName
        : asset.ownership === 'BYOD'
          ? asset.ownerName
          : legal.entities.find((e) => e.id === asset.legalEntityId)?.name;
  return (
    <SidePanel title={asset.name} subtitle={`${asset.assetTag} · ${asset.category}`} onClose={onClose} wide>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex gap-1.5">
          <Chip tone={ASSET_STATUS_TONE[asset.status]}>{asset.status}</Chip>
          {!asset.active && <Chip tone="muted">Deactivated</Chip>}
        </div>
        {canManage && (
          <div className="flex flex-wrap gap-1.5">
            {asset.status === 'Available' && asset.active && (
              <button type="button" className="cc-btn cc-btn-primary !h-8" onClick={() => onAssign(asset)}>
                <UserCheck className="w-3.5 h-3.5" /> Assign
              </button>
            )}
            {holder && (
              <button type="button" className="cc-btn cc-btn-primary !h-8" onClick={() => onReturn(holder.id)}>
                <PackageCheck className="w-3.5 h-3.5" /> Record return
              </button>
            )}
            <button type="button" className="cc-btn cc-btn-secondary !h-8" onClick={() => onEdit(asset)}>
              <Pencil className="w-3.5 h-3.5" /> Edit
            </button>
          </div>
        )}
      </div>
      <div className="grid grid-cols-2 gap-3">
        <Detail label="Ownership">{asset.ownership}</Detail>
        <Detail label={asset.ownership === 'Client-owned' ? 'Client' : asset.ownership === 'Vendor-owned' ? 'Vendor' : asset.ownership === 'BYOD' ? 'Owner' : 'Legal entity'}>{owner}</Detail>
        <Detail label="Purchase date">{formatDate(asset.purchaseDate)}</Detail>
        <Detail label="Purchase value">{asset.purchaseValue ? formatInr(asset.purchaseValue) : ''}</Detail>
        <Detail label="Condition">
          <ConditionChip condition={asset.condition} />
        </Detail>
        <Detail label="Held by">{holder ? `${holder.employeeName} (${holder.empCode})` : ''}</Detail>
        <Detail label="Remarks">{asset.remarks}</Detail>
      </div>

      <section className="cc-card p-3">
        <h4 className="cc-title text-xs font-bold mb-2">Assignment and return history ({history.length})</h4>
        {history.length === 0 ? (
          <p className="cc-muted text-[11px]">This asset has not been assigned yet.</p>
        ) : (
          <ul className="cc-divide">
            {history.map((a) => (
              <li key={a.id} className="py-2 text-[11px] cc-text">
                <p>
                  <strong className="cc-title">{a.employeeName}</strong> ({a.empCode}) · issued {formatDate(a.issueDate)}
                  {a.status === 'Returned' ? ` · returned ${formatDate(a.returnDate)} (${a.returnedCondition})` : isOverdue(a) ? ' · overdue' : ' · currently held'}
                </p>
                {a.returnRemarks && <p className="cc-muted">“{a.returnRemarks}”</p>}
                {a.recoveryAmount > 0 && (
                  <p className="cc-muted">
                    Recovery {formatInr(a.recoveryAmount)} · {a.recoveryStatus}
                  </p>
                )}
              </li>
            ))}
          </ul>
        )}
      </section>

      <section className="cc-card p-3">
        <h4 className="cc-title text-xs font-bold mb-2">Activity log ({events.length})</h4>
        <ol className="cc-divide max-h-64 overflow-y-auto">
          {events.map((e) => (
            <li key={e.id} className="py-1.5 text-[11px] cc-text">
              <strong className="cc-title">{e.action}</strong> · {e.details}
              <span className="cc-muted block">
                {new Date(e.at).toLocaleString('en-GB', { day: '2-digit', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' })} · {e.by}
              </span>
            </li>
          ))}
        </ol>
      </section>
    </SidePanel>
  );
};

/* ------------------------------------------------------------------ */
/* Tab                                                                  */
/* ------------------------------------------------------------------ */

export const AssetMasterTab: React.FC<{ candidates: Candidate[] }> = ({ candidates }) => {
  const data = useAssetData();
  const { role } = useRole();
  const canManage = canManageAssets(role);
  const { clients } = useClientData();
  const { message, showToast, hideToast } = useToast(3500);
  const [search, setSearch] = useState('');
  const [category, setCategory] = useState('all');
  const [ownership, setOwnership] = useState('all');
  const [status, setStatus] = useState('all');
  const [active, setActive] = useState('all');
  const [editing, setEditing] = useState<Asset | 'new' | null>(null);
  const [viewing, setViewing] = useState<string | null>(null);
  const [assigning, setAssigning] = useState<Asset | null>(null);
  const [statusFor, setStatusFor] = useState<Asset | null>(null);
  const [toggling, setToggling] = useState<Asset | null>(null);
  const [returning, setReturning] = useState<string | null>(null);

  const holderName = (id: string) => activeHolder(data, id)?.employeeName ?? '';
  const ownerLabel = (a: Asset) => (a.ownership === 'Client-owned' ? clients.find((c) => c.id === a.clientId)?.name ?? '' : a.ownership === 'Vendor-owned' ? a.vendorName : a.ownership === 'BYOD' ? a.ownerName : '');

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return data.assets.filter(
      (a) =>
        (category === 'all' || a.category === category) &&
        (ownership === 'all' || a.ownership === ownership) &&
        (status === 'all' || a.status === status) &&
        (active === 'all' || (active === 'active' ? a.active : !a.active)) &&
        (!q || [a.assetTag, a.name, a.category, ownerLabel(a), holderName(a.id)].some((x) => x.toLowerCase().includes(q)))
    );
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [data, search, category, ownership, status, active, clients]);

  const { sort, toggle, apply } = useSort<Asset>(
    { key: 'tag', dir: 'asc' },
    {
      tag: (a) => a.assetTag,
      name: (a) => a.name,
      ownership: (a) => a.ownership,
      purchase: (a) => a.purchaseDate,
      condition: (a) => ASSET_CONDITIONS.indexOf(a.condition),
      status: (a) => a.status,
      holder: (a) => holderName(a.id),
    }
  );
  const rows = apply(filtered);
  const { page, setPage, totalPages, pageItems } = usePaging(rows, `${search}|${category}|${ownership}|${status}|${active}|${sort.key}|${sort.dir}`);

  const count = (s: AssetStatus) => data.assets.filter((a) => a.status === s).length;
  const attention = count('Under Repair') + count('Damaged') + count('Lost');

  return (
    <div className="space-y-4">
      {!canManage && <ReadOnlyNote />}
      <KpiGrid>
        <KpiCard label="Total assets" value={String(data.assets.length)} detail={`${data.assets.filter((a) => !a.active).length} deactivated`} icon={Boxes} tone="info" />
        <KpiCard label="Assigned" value={String(count('Assigned'))} detail="With employees" icon={UserCheck} tone="violet" />
        <KpiCard label="Available" value={String(count('Available'))} detail="Ready to issue" icon={CheckCircle2} tone="good" />
        <KpiCard label="Needs attention" value={String(attention)} detail="Repair, damaged or lost" icon={AlertTriangle} tone={attention ? 'warn' : 'good'} />
      </KpiGrid>

      <SectionCard
        title="Asset master"
        subtitle="Every asset with its owner, condition and current status"
        action={
          <div className="flex gap-2">
            <button
              type="button"
              className="cc-btn cc-btn-secondary"
              onClick={() =>
                exportRowsCsv(
                  'asset-master.csv',
                  ['Asset Tag', 'Name', 'Category', 'Ownership', 'Owner / Client / Vendor', 'Purchase Date', 'Purchase Value', 'Condition', 'Status', 'Held By', 'Active', 'Remarks'],
                  rows.map((a) => [a.assetTag, a.name, a.category, a.ownership, ownerLabel(a), a.purchaseDate, a.purchaseValue, a.condition, a.status, holderName(a.id), a.active ? 'Yes' : 'No', a.remarks])
                )
              }
            >
              <Download className="w-3.5 h-3.5" /> Export
            </button>
            {canManage && (
              <button type="button" className="cc-btn cc-btn-primary" onClick={() => setEditing('new')}>
                <Plus className="w-3.5 h-3.5" /> Add Asset
              </button>
            )}
          </div>
        }
      >
        <FilterBar className="lg:grid-cols-3 xl:grid-cols-5">
          <SearchBox value={search} onChange={setSearch} placeholder="Search tag, name, owner or holder" />
          <SelectMenu aria-label="Filter by category" className="cc-input" value={category} onChange={(e) => setCategory(e.target.value)}>
            <option value="all">All categories</option>
            {ASSET_CATEGORIES.map((c) => (
              <option key={c}>{c}</option>
            ))}
          </SelectMenu>
          <SelectMenu aria-label="Filter by ownership" className="cc-input" value={ownership} onChange={(e) => setOwnership(e.target.value)}>
            <option value="all">All ownership</option>
            {ASSET_OWNERSHIPS.map((o) => (
              <option key={o}>{o}</option>
            ))}
          </SelectMenu>
          <SelectMenu aria-label="Filter by status" className="cc-input" value={status} onChange={(e) => setStatus(e.target.value)}>
            <option value="all">All statuses</option>
            {ASSET_STATUSES.map((s) => (
              <option key={s}>{s}</option>
            ))}
          </SelectMenu>
          <SelectMenu aria-label="Filter by master status" className="cc-input" value={active} onChange={(e) => setActive(e.target.value)}>
            <option value="all">Active and deactivated</option>
            <option value="active">Active only</option>
            <option value="inactive">Deactivated only</option>
          </SelectMenu>
        </FilterBar>

        <div className="cc-table-wrap">
          <table className="cc-table min-w-[980px]">
            <thead>
              <tr>
                <SortTh label="Tag" k="tag" sort={sort} onSort={toggle} />
                <SortTh label="Asset" k="name" sort={sort} onSort={toggle} />
                <SortTh label="Ownership" k="ownership" sort={sort} onSort={toggle} />
                <SortTh label="Purchased" k="purchase" sort={sort} onSort={toggle} />
                <SortTh label="Condition" k="condition" sort={sort} onSort={toggle} />
                <SortTh label="Status" k="status" sort={sort} onSort={toggle} />
                <SortTh label="Held by" k="holder" sort={sort} onSort={toggle} />
                <th>Action</th>
              </tr>
            </thead>
            <tbody>
              {pageItems.length === 0 && <EmptyRow cols={8}>No assets match these filters.</EmptyRow>}
              {pageItems.map((a) => {
                const holder = activeHolder(data, a.id);
                return (
                  <tr key={a.id} className={a.active ? '' : 'opacity-60'}>
                    <td className="cc-title font-semibold whitespace-nowrap">{a.assetTag}</td>
                    <td>
                      <p className="cc-title font-semibold">{a.name}</p>
                      <p className="cc-muted text-[11px]">{a.category}</p>
                    </td>
                    <td>
                      <p>{a.ownership}</p>
                      <p className="cc-muted text-[11px]">{ownerLabel(a)}</p>
                    </td>
                    <td className="whitespace-nowrap">{formatDate(a.purchaseDate)}</td>
                    <td>
                      <ConditionChip condition={a.condition} />
                    </td>
                    <td>
                      <div className="flex flex-wrap gap-1">
                        <Chip tone={ASSET_STATUS_TONE[a.status]}>{a.status}</Chip>
                        {!a.active && <Chip tone="muted">Deactivated</Chip>}
                        {holder && isOverdue(holder) && <Chip tone="bad">Overdue</Chip>}
                      </div>
                    </td>
                    <td>{holder ? holder.employeeName : <span className="cc-muted">—</span>}</td>
                    <td>
                      <ActionCell>
                        <ActionBtn icon={<Eye className="w-3.5 h-3.5" />} label="View" onClick={() => setViewing(a.id)} />
                        {canManage && <ActionBtn icon={<Pencil className="w-3.5 h-3.5" />} label="Edit" onClick={() => setEditing(a)} />}
                        {canManage && a.status === 'Available' && a.active && <ActionBtn icon={<UserCheck className="w-3.5 h-3.5" />} label="Assign" tone="info" onClick={() => setAssigning(a)} />}
                        {canManage && STATUS_TRANSITIONS[a.status].length > 0 && <ActionBtn icon={<Wrench className="w-3.5 h-3.5" />} label="Status" tone="warn" onClick={() => setStatusFor(a)} />}
                        {canManage &&
                          (a.active ? (
                            <ActionBtn icon={<PowerOff className="w-3.5 h-3.5" />} label="Deactivate" tone="bad" onClick={() => setToggling(a)} />
                          ) : (
                            <ActionBtn icon={<Power className="w-3.5 h-3.5" />} label="Activate" tone="good" onClick={() => setToggling(a)} />
                          ))}
                      </ActionCell>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
        <PagerBar page={page} totalPages={totalPages} total={rows.length} label="assets" onPage={setPage} />
      </SectionCard>

      {viewing && (
        <AssetView
          assetId={viewing}
          canManage={canManage}
          onClose={() => setViewing(null)}
          onEdit={(a) => setEditing(a)}
          onAssign={(a) => setAssigning(a)}
          onReturn={(id) => setReturning(id)}
        />
      )}
      {editing && <AssetDialog asset={editing === 'new' ? null : editing} candidates={candidates} onClose={() => setEditing(null)} onSaved={showToast} />}
      {assigning && <AssignDialog presetAssetId={assigning.id} candidates={candidates} onClose={() => setAssigning(null)} onDone={showToast} />}
      {statusFor && <StatusDialog asset={statusFor} onClose={() => setStatusFor(null)} onSaved={showToast} />}
      {returning && <ReturnDialog assignmentId={returning} onClose={() => setReturning(null)} onDone={showToast} />}
      {toggling && (
        <ConfirmDialog
          title={toggling.active ? 'Deactivate asset?' : 'Activate asset?'}
          danger={toggling.active}
          confirmLabel={toggling.active ? 'Deactivate' : 'Activate'}
          message={
            toggling.active ? (
              <>
                <strong>{toggling.assetTag}</strong> will be retired from the master and can no longer be assigned. Its history is kept.
              </>
            ) : (
              <>
                <strong>{toggling.assetTag}</strong> will be available for assignment again.
              </>
            )
          }
          onConfirm={() => {
            const res = assetService.setAssetActive(toggling.id, !toggling.active, role);
            showToast(res.ok ? `${toggling.assetTag} ${toggling.active ? 'deactivated' : 'activated'}.` : res.error);
          }}
          onClose={() => setToggling(null)}
        />
      )}
      <Toast message={message} onClose={hideToast} />
    </div>
  );
};
