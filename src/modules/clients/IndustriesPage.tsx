import React, { useMemo, useState } from 'react';
import { CheckCircle2, ClipboardList, Download, Factory, Layers, Pencil, Plus, Power, PowerOff } from 'lucide-react';
import { PageHeader } from '../../components/page/PageHeader';
import { PageBody } from '../../components/page/PageBody';
import { KpiCard } from '../../components/page/KpiCard';
import { SectionCard } from '../../components/page/SectionCard';
import { SelectMenu } from '../../components/ui/SelectMenu';
import { Toast } from '../../components/ui/Toast';
import { useToast } from '../../hooks/useToast';
import { AccessSection } from '../../access/sectionAccess';
import { INDUSTRY_CATEGORIES, TEMPLATE_STATUSES, type Industry, type IndustryCategory, type MasterStatus } from '../../data/mockClientData';
import { clientService, useClientData } from './clientStore';
import { TemplateDialog, TemplateStatusChip } from './IndustryTemplateParts';
import { TemplatePanel } from './IndustryTemplateViews';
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

const IndustryDialog: React.FC<{ industry: Industry | null; onClose: () => void; onSaved: (msg: string) => void }> = ({ industry, onClose, onSaved }) => {
  const [name, setName] = useState(industry?.name ?? '');
  const [description, setDescription] = useState(industry?.description ?? '');
  const [status, setStatus] = useState<MasterStatus>(industry?.status ?? 'Active');
  const [category, setCategory] = useState<IndustryCategory>(industry?.category ?? 'Other');
  const [error, setError] = useState<string | null>(null);

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    const res = industry ? clientService.updateIndustry(industry.id, { name, description, status, category }) : clientService.addIndustry({ name, description, status, category });
    if (!res.ok) return setError(res.error);
    onSaved(industry ? `Industry "${name.trim()}" updated.` : `Industry "${name.trim()}" added.`);
    onClose();
  };

  return (
    <Modal
      title={industry ? 'Edit Industry' : 'Add New Industry'}
      subtitle="Industries classify clients and can carry default templates"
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
        <Field label="Category">
          <SelectMenu className="cc-input" aria-label="Category" value={category} onChange={(e) => setCategory(e.target.value as IndustryCategory)}>
            {INDUSTRY_CATEGORIES.map((c) => (
              <option key={c} value={c}>
                {c}
              </option>
            ))}
          </SelectMenu>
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
  const [category, setCategory] = useState('all');
  const [tplStatus, setTplStatus] = useState('all');
  const [viewing, setViewing] = useState<string | null>(null);
  const [editingTpl, setEditingTpl] = useState<string | null>(null);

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
    return data.industries.filter(
      (i) =>
        (status === 'all' || i.status === status) &&
        (category === 'all' || i.category === category) &&
        (tplStatus === 'all' || (tplStatus === 'none' ? !i.template : i.template?.status === tplStatus)) &&
        (!q || i.name.toLowerCase().includes(q) || i.description.toLowerCase().includes(q)),
    );
  }, [data.industries, search, status, category, tplStatus]);

  const { page, setPage, totalPages, pageItems } = usePaging(rows, `${search}|${status}|${category}|${tplStatus}`);

  const toggle = (i: Industry) => {
    const next: MasterStatus = i.status === 'Active' ? 'Inactive' : 'Active';
    clientService.setIndustryStatus(i.id, next);
    showToast(`"${i.name}" ${next === 'Active' ? 'activated' : 'deactivated'}.`);
  };

  const active = data.industries.filter((i) => i.status === 'Active').length;
  const mapped = new Set(data.clients.map((c) => c.industryId)).size;
  const activeTpl = data.industries.filter((i) => i.template?.status === 'Active').length;
  const withTpl = data.industries.filter((i) => i.template).length;
  const viewingIndustry = viewing ? data.industries.find((i) => i.id === viewing) : undefined;
  const editingIndustry = editingTpl ? data.industries.find((i) => i.id === editingTpl) : undefined;

  return (
    <div className="flex-1 flex flex-col">
      <PageHeader
        icon={Factory}
        title="Clients Industry"
        subtitle="Industry master and default templates (compliance, BGV, safety, onboarding)"
        actions={
          <>
            <AccessSection view="client-industries" id="export">
            <button
              type="button"
              className="cc-btn cc-btn-secondary"
              onClick={() => exportRowsCsv('client-industries.csv', ['Industry', 'Category', 'Description', 'Clients', 'Status', 'Template', 'BGV checks', 'Created'], rows.map((i) => [i.name, i.category ?? '', i.description, usage[i.id]?.all ?? 0, i.status, i.template?.status ?? 'Not set up', i.template?.bgv.checks.join('; ') ?? '', i.createdOn]))}
            >
              <Download className="w-3.5 h-3.5" /> Export
            </button>
            </AccessSection>
            <AccessSection view="client-industries" id="add-industry">
            <button type="button" className="cc-btn cc-btn-primary" onClick={() => setEditing('new')}>
              <Plus className="w-3.5 h-3.5" /> Add New Industry Type
            </button>
            </AccessSection>
          </>
        }
      />
      <PageBody>
        <AccessSection view="client-industries" id="kpis">
        <KpiGrid>
          <KpiCard label="Total industries" value={String(data.industries.length)} detail="In the master" icon={Layers} tone="info" />
          <KpiCard label="Active" value={String(active)} detail={`${data.industries.length - active} inactive · hidden from client forms`} icon={CheckCircle2} tone="good" />
          <KpiCard label="Templates" value={String(withTpl)} detail={`${activeTpl} active · ${withTpl - activeTpl} draft or inactive`} icon={ClipboardList} tone="warn" />
          <KpiCard label="In use" value={String(mapped)} detail={`${data.clients.length} clients mapped`} icon={Factory} tone="violet" />
        </KpiGrid>
        </AccessSection>

        <AccessSection view="client-industries" id="industry-master">
        <SectionCard title="Industry master" subtitle="Add, edit and activate or deactivate industry types">
          <FilterBar className="lg:grid-cols-4">
            <SearchBox value={search} onChange={setSearch} placeholder="Search industry or description" />
            <SelectMenu aria-label="Filter by status" className="cc-input" value={status} onChange={(e) => setStatus(e.target.value)}>
              <option value="all">All statuses</option>
              <option value="Active">Active</option>
              <option value="Inactive">Inactive</option>
            </SelectMenu>
            <SelectMenu aria-label="Filter by category" className="cc-input" value={category} onChange={(e) => setCategory(e.target.value)}>
              <option value="all">All categories</option>
              {INDUSTRY_CATEGORIES.map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </SelectMenu>
            <SelectMenu aria-label="Filter by template" className="cc-input" value={tplStatus} onChange={(e) => setTplStatus(e.target.value)}>
              <option value="all">All templates</option>
              {TEMPLATE_STATUSES.map((s) => (
                <option key={s} value={s}>
                  {`Template ${s}`}
                </option>
              ))}
              <option value="none">No template</option>
            </SelectMenu>
          </FilterBar>

          <div className="cc-table-wrap">
            <table className="cc-table min-w-[900px]">
              <thead>
                <tr>
                  <th>Industry name</th>
                  <th>Category</th>
                  <th>Industry description</th>
                  <th>Clients</th>
                  <th>Template</th>
                  <th>Status</th>
                  <th>Action</th>
                </tr>
              </thead>
              <tbody>
                {pageItems.length === 0 && <EmptyRow cols={7}>No industries match these filters.</EmptyRow>}
                {pageItems.map((i) => (
                  <tr key={i.id}>
                    <td className="cc-title font-semibold">{i.name}</td>
                    <td className="whitespace-nowrap">{i.category ?? '—'}</td>
                    <td className="max-w-[320px]">{i.description || '—'}</td>
                    <td className="tabular-nums">
                      {usage[i.id]?.all ?? 0}
                      {(usage[i.id]?.active ?? 0) > 0 && <span className="cc-muted"> ({usage[i.id].active} active)</span>}
                    </td>
                    <td>
                      <TemplateStatusChip template={i.template} />
                    </td>
                    <td>
                      <StatusChip status={i.status} />
                    </td>
                    <td>
                      <RowActions>
                        <ActionBtn icon={<Pencil className="w-3.5 h-3.5" />} label="Edit" onClick={() => setEditing(i)} />
                        <ActionBtn icon={<ClipboardList className="w-3.5 h-3.5" />} label="Template" tone="info" onClick={() => setViewing(i.id)} />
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
        </AccessSection>
      </PageBody>

      {editing && <IndustryDialog industry={editing === 'new' ? null : editing} onClose={() => setEditing(null)} onSaved={showToast} />}
      {viewingIndustry && !editingTpl && <TemplatePanel industry={viewingIndustry} onClose={() => setViewing(null)} onEdit={() => setEditingTpl(viewingIndustry.id)} onChanged={showToast} />}
      {editingIndustry && <TemplateDialog industry={editingIndustry} onClose={() => setEditingTpl(null)} onSaved={showToast} />}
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
