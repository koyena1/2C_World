import React, { useMemo, useState } from 'react';
import { CheckCircle2, Download, Factory, Layers, Pencil, Plus, Power, PowerOff, XCircle } from 'lucide-react';
import { PageHeader } from '../../components/page/PageHeader';
import { PageBody } from '../../components/page/PageBody';
import { KpiCard } from '../../components/page/KpiCard';
import { SectionCard } from '../../components/page/SectionCard';
import { SelectMenu } from '../../components/ui/SelectMenu';
import { Toast } from '../../components/ui/Toast';
import { useToast } from '../../hooks/useToast';
import type { Industry, MasterStatus } from '../../data/mockClientData';
import { clientService, useClientData } from './clientStore';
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
  StatusChip,
  usePaging,
} from './ClientUi';

const IndustryDialog: React.FC<{ industry: Industry | null; onClose: () => void; onSaved: (msg: string) => void }> = ({ industry, onClose, onSaved }) => {
  const [name, setName] = useState(industry?.name ?? '');
  const [description, setDescription] = useState(industry?.description ?? '');
  const [status, setStatus] = useState<MasterStatus>(industry?.status ?? 'Active');
  const [error, setError] = useState<string | null>(null);

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    const res = industry ? clientService.updateIndustry(industry.id, { name, description, status }) : clientService.addIndustry({ name, description, status });
    if (!res.ok) return setError(res.error);
    onSaved(industry ? `Industry "${name.trim()}" updated.` : `Industry "${name.trim()}" added.`);
    onClose();
  };

  return (
    <Modal
      title={industry ? 'Edit Industry' : 'Add New Industry'}
      subtitle="Industries classify clients in the Client List"
      icon={<Factory className="w-4 h-4" />}
      onClose={onClose}
      footer={
        <>
          <button type="button" className="cc-btn cc-btn-secondary" onClick={onClose}>
            Cancel
          </button>
          <button type="submit" form="industry-form" className="cc-btn cc-btn-primary">
            {industry ? 'Save changes' : 'Add industry'}
          </button>
        </>
      }
    >
      <form id="industry-form" onSubmit={submit} className="space-y-3" noValidate>
        <FormError message={error} />
        <Field label="Industry name" required>
          <input className="cc-input" value={name} onChange={(e) => setName(e.target.value)} maxLength={80} placeholder="e.g. Pharma & Healthcare" autoFocus />
        </Field>
        <Field label="Industry description" hint={`${description.length}/200`}>
          <textarea className="cc-input !h-24 !py-2 resize-none" value={description} onChange={(e) => setDescription(e.target.value.slice(0, 200))} placeholder="What kind of businesses belong here?" />
        </Field>
        <Field label="Status">
          <SelectMenu className="cc-input" value={status} onChange={(e) => setStatus(e.target.value as MasterStatus)}>
            <option value="Active">Active</option>
            <option value="Inactive">Inactive</option>
          </SelectMenu>
        </Field>
      </form>
    </Modal>
  );
};

export const IndustriesPage: React.FC = () => {
  const data = useClientData();
  const { message, showToast, hideToast } = useToast(3500);
  const [search, setSearch] = useState('');
  const [status, setStatus] = useState('all');
  const [editing, setEditing] = useState<Industry | 'new' | null>(null);
  const [confirm, setConfirm] = useState<Industry | null>(null);

  const usage = useMemo(() => {
    const m: Record<string, { all: number; active: number }> = {};
    data.clients.forEach((c) => {
      const u = (m[c.industryId] ??= { all: 0, active: 0 });
      u.all += 1;
      if (c.status === 'Active') u.active += 1;
    });
    return m;
  }, [data.clients]);

  const rows = useMemo(() => {
    const q = search.trim().toLowerCase();
    return data.industries.filter((i) => (status === 'all' || i.status === status) && (!q || i.name.toLowerCase().includes(q) || i.description.toLowerCase().includes(q)));
  }, [data.industries, search, status]);

  const { page, setPage, totalPages, pageItems } = usePaging(rows, `${search}|${status}`);

  const toggle = (i: Industry) => {
    const next: MasterStatus = i.status === 'Active' ? 'Inactive' : 'Active';
    clientService.setIndustryStatus(i.id, next);
    showToast(`"${i.name}" ${next === 'Active' ? 'activated' : 'deactivated'}.`);
  };

  const active = data.industries.filter((i) => i.status === 'Active').length;
  const mapped = new Set(data.clients.map((c) => c.industryId)).size;

  return (
    <div className="flex-1 flex flex-col">
      <PageHeader
        icon={Factory}
        title="Clients Industry"
        subtitle="Industry master used to classify clients"
        actions={
          <>
            <button
              type="button"
              className="cc-btn cc-btn-secondary"
              onClick={() => exportRowsCsv('client-industries.csv', ['Industry', 'Description', 'Clients', 'Status', 'Created'], rows.map((i) => [i.name, i.description, usage[i.id]?.all ?? 0, i.status, i.createdOn]))}
            >
              <Download className="w-3.5 h-3.5" /> Export
            </button>
            <button type="button" className="cc-btn cc-btn-primary" onClick={() => setEditing('new')}>
              <Plus className="w-3.5 h-3.5" /> Add New Industry Type
            </button>
          </>
        }
      />
      <PageBody>
        <KpiGrid>
          <KpiCard label="Total industries" value={String(data.industries.length)} detail="In the master" icon={Layers} tone="info" />
          <KpiCard label="Active" value={String(active)} detail="Available for new clients" icon={CheckCircle2} tone="good" />
          <KpiCard label="Inactive" value={String(data.industries.length - active)} detail="Hidden from client forms" icon={XCircle} tone="muted" />
          <KpiCard label="In use" value={String(mapped)} detail={`${data.clients.length} clients mapped`} icon={Factory} tone="violet" />
        </KpiGrid>

        <SectionCard title="Industry master" subtitle="Add, edit and activate or deactivate industry types">
          <FilterBar className="lg:grid-cols-3">
            <SearchBox value={search} onChange={setSearch} placeholder="Search industry or description" />
            <SelectMenu aria-label="Filter by status" className="cc-input" value={status} onChange={(e) => setStatus(e.target.value)}>
              <option value="all">All statuses</option>
              <option value="Active">Active</option>
              <option value="Inactive">Inactive</option>
            </SelectMenu>
          </FilterBar>

          <div className="cc-table-wrap">
            <table className="cc-table min-w-[700px]">
              <thead>
                <tr>
                  <th>Industry name</th>
                  <th>Industry description</th>
                  <th>Clients</th>
                  <th>Created</th>
                  <th>Status</th>
                  <th>Action</th>
                </tr>
              </thead>
              <tbody>
                {pageItems.length === 0 && <EmptyRow cols={6}>No industries match these filters.</EmptyRow>}
                {pageItems.map((i) => (
                  <tr key={i.id}>
                    <td className="cc-title font-semibold">{i.name}</td>
                    <td className="max-w-[320px]">{i.description || '—'}</td>
                    <td className="tabular-nums">
                      {usage[i.id]?.all ?? 0}
                      {(usage[i.id]?.active ?? 0) > 0 && <span className="cc-muted"> ({usage[i.id].active} active)</span>}
                    </td>
                    <td className="whitespace-nowrap">{formatDate(i.createdOn)}</td>
                    <td>
                      <StatusChip status={i.status} />
                    </td>
                    <td>
                      <RowActions>
                        <ActionBtn icon={<Pencil className="w-3.5 h-3.5" />} label="Edit" onClick={() => setEditing(i)} />
                        {i.status === 'Active' ? (
                          <ActionBtn icon={<PowerOff className="w-3.5 h-3.5" />} label="Deactivate" tone="bad" onClick={() => ((usage[i.id]?.active ?? 0) > 0 ? setConfirm(i) : toggle(i))} />
                        ) : (
                          <ActionBtn icon={<Power className="w-3.5 h-3.5" />} label="Activate" tone="good" onClick={() => toggle(i)} />
                        )}
                      </RowActions>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <PagerBar page={page} totalPages={totalPages} total={rows.length} label="industries" onPage={setPage} />
        </SectionCard>
      </PageBody>

      {editing && <IndustryDialog industry={editing === 'new' ? null : editing} onClose={() => setEditing(null)} onSaved={showToast} />}
      {confirm && (
        <ConfirmDialog
          title="Deactivate industry?"
          danger
          confirmLabel="Deactivate"
          message={
            <>
              <strong>{confirm.name}</strong> is used by {usage[confirm.id]?.active} active client{usage[confirm.id]?.active === 1 ? '' : 's'}. Existing clients keep this industry, but it will no longer be offered when adding or editing other clients.
            </>
          }
          onConfirm={() => toggle(confirm)}
          onClose={() => setConfirm(null)}
        />
      )}
      <Toast message={message} onClose={hideToast} />
    </div>
  );
};
