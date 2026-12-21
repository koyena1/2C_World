import React, { useState } from 'react';
import { BellRing, Calculator, Layers, Link2, Megaphone, Pencil, Send } from 'lucide-react';
import { PageHeader } from '../../components/page/PageHeader';
import { PageBody } from '../../components/page/PageBody';
import { CategoryTabs } from '../../components/page/CategoryTabs';
import { SectionCard } from '../../components/page/SectionCard';
import { Toast } from '../../components/ui/Toast';
import { useToast } from '../../hooks/useToast';
import { AccessSection, useVisibleTabs } from '../../access/sectionAccess';
import { CLIENT_LIST } from '../../data/mockOnboardingData';
import { Chip } from '../dashboard/command-center/shared';
import { ActionBtn, EmptyRow, FilterBar, Modal, PagerBar, RowActions, SearchBox, usePaging } from '../clients/ClientUi';
import { MasterSection, type FieldDef } from './MasterSection';
import { createListStore, type MasterStatus } from './listStore';

/* ---------------------------- Alerts Manager ---------------------------- */

export interface AlertItem { id: string; title: string; badge: string; publishFrom: string; publishTo: string; type: string; message: string; attachment: string; notified: boolean; createdAt: string; status: MasterStatus }

export const alertStore = createListStore<AlertItem>([
  { id: 'AL-0001', title: 'Payroll cut-off moved to the 24th', badge: 'Update', publishFrom: '2026-12-01', publishTo: '2026-12-31', type: 'Internal', message: 'Attendance for December must be regularized by the 23rd.', attachment: '', notified: true, createdAt: '2026-11-29', status: 'Active' },
  { id: 'AL-0002', title: 'New: Task Allocation is live', badge: 'New', publishFrom: '2026-12-05', publishTo: '2027-01-05', type: 'Internal', message: 'Share candidate lists as tasks from Workspace & Setup.', attachment: '', notified: false, createdAt: '2026-12-05', status: 'Active' },
  { id: 'AL-0003', title: 'Insurance enrolment window', badge: 'Notification', publishFrom: '2026-10-01', publishTo: '2026-10-31', type: 'External', message: 'Employees can add dependants until 31 October.', attachment: 'insurance-faq.pdf', notified: true, createdAt: '2026-09-28', status: 'Inactive' },
]);

const ALERT_FIELDS: FieldDef<AlertItem>[] = [
  { key: 'title', label: 'Title', required: true, wide: true, maxLength: 120 },
  { key: 'badge', label: 'Badge', type: 'select', required: true, options: ['Notification', 'New', 'Update', 'Feature'] },
  { key: 'type', label: 'Type', type: 'select', required: true, options: ['Internal', 'External'] },
  { key: 'publishFrom', label: 'Publish from', type: 'date', required: true },
  { key: 'publishTo', label: 'Publish to', type: 'date', required: true },
  { key: 'attachment', label: 'Attachment (file name)', placeholder: 'Optional, e.g. circular.pdf' },
  { key: 'message', label: 'Message', type: 'textarea', maxLength: 400 },
];

export const AlertsPage: React.FC = () => {
  const { message, showToast, hideToast } = useToast(3500);
  return (
    <div className="flex-1 flex flex-col">
      <PageHeader icon={BellRing} title="Alerts Manager" subtitle="Publish banners and alerts for internal users or external users within a date range" />
      <PageBody>
        <AccessSection view="alerts" id="alert-list">
        <MasterSection<AlertItem>
          noun="alert"
          title="Alerts"
          subtitle="Status Active means Published; notify sends the alert as a notification"
          store={alertStore}
          idPrefix="AL"
          fields={ALERT_FIELDS}
          columns={[
            { label: 'Title', render: (r) => <span className="cc-title font-semibold">{r.title}</span>, csv: (r) => r.title, className: 'max-w-[280px]' },
            { label: 'Badge', render: (r) => <Chip tone={r.badge === 'New' ? 'good' : r.badge === 'Update' ? 'info' : r.badge === 'Feature' ? 'violet' : 'muted'}>{r.badge}</Chip>, csv: (r) => r.badge },
            { label: 'Publish from', render: (r) => r.publishFrom, csv: (r) => r.publishFrom },
            { label: 'Publish to', render: (r) => r.publishTo, csv: (r) => r.publishTo },
            { label: 'Type', render: (r) => r.type, csv: (r) => r.type },
            { label: 'Notify status', render: (r) => <Chip tone={r.notified ? 'good' : 'warn'}>{r.notified ? 'Sent' : 'Not sent'}</Chip>, csv: (r) => (r.notified ? 'Sent' : 'Not sent') },
          ]}
          searchText={(r) => `${r.title} ${r.badge} ${r.type} ${r.message}`}
          filterKeys={['badge', 'type']}
          filterLabels={{ badge: 'badges', type: 'types' }}
          uniqueKey="title"
          defaults={() => ({ notified: false, message: '', attachment: '', createdAt: new Date().toISOString().slice(0, 10) })}
          icon={Megaphone}
          addLabel="Add Alert"
          exportName="alerts"
          minWidth={980}
          extraActions={(r) => !r.notified && <ActionBtn icon={<Send className="w-3.5 h-3.5" />} label="Notify" tone="info" onClick={() => { alertStore.update(r.id, { notified: true }); showToast(`Notification sent for "${r.title}".`); }} />}
          onToast={showToast}
        />
        </AccessSection>
      </PageBody>
      <Toast message={message} onClose={hideToast} />
    </div>
  );
};

/* ---------------------------- Salary Annexure ---------------------------- */

export interface SalaryComponent { id: string; name: string; code: string; segment: string; status: MasterStatus }
export const componentStore = createListStore<SalaryComponent>([
  { id: 'SC-0001', name: 'Basic Salary', code: 'BASIC', segment: 'Aggregation', status: 'Active' },
  { id: 'SC-0002', name: 'House Rent Allowance', code: 'HRA', segment: 'Aggregation', status: 'Active' },
  { id: 'SC-0003', name: 'Special Allowance', code: 'SPL', segment: 'Aggregation', status: 'Active' },
  { id: 'SC-0004', name: 'Conveyance Allowance', code: 'CONV', segment: 'Aggregation', status: 'Active' },
  { id: 'SC-0005', name: 'Provident Fund (Employee)', code: 'PF_EE', segment: 'Deduction', status: 'Active' },
  { id: 'SC-0006', name: 'ESIC (Employee)', code: 'ESI_EE', segment: 'Deduction', status: 'Active' },
  { id: 'SC-0007', name: 'Professional Tax', code: 'PT', segment: 'Deduction', status: 'Active' },
  { id: 'SC-0008', name: 'Night Shift Allowance', code: 'NSA', segment: 'Aggregation', status: 'Inactive' },
]);

/** Which components each client's salary annexure uses; `null` means "not configured yet". */
export const clientComponentStore = createListStore<{ id: string; client: string; componentIds: string[] }>(
  CLIENT_LIST.slice(0, 4).map((c, i) => ({ id: c, client: c, componentIds: ['SC-0001', 'SC-0002', 'SC-0003', 'SC-0005', ...(i % 2 ? ['SC-0006'] : []), 'SC-0007'] }))
);

const COMPONENT_FIELDS: FieldDef<SalaryComponent>[] = [
  { key: 'name', label: 'Component name', required: true },
  { key: 'code', label: 'Reference code', required: true, maxLength: 16, hint: 'Used in the annexure import sheet and letter variables' },
  { key: 'segment', label: 'Segment', type: 'select', required: true, options: ['Aggregation', 'Deduction'] },
];

const ConfigureDialog: React.FC<{ client: string; onClose: () => void; onSaved: (m: string) => void }> = ({ client, onClose, onSaved }) => {
  const components = componentStore.use().filter((c) => c.status === 'Active');
  const [picked, setPicked] = useState<string[]>(clientComponentStore.get().find((r) => r.client === client)?.componentIds ?? []);
  const toggle = (id: string) => setPicked((p) => (p.includes(id) ? p.filter((x) => x !== id) : [...p, id]));
  const save = () => {
    const exists = clientComponentStore.get().some((r) => r.client === client);
    if (exists) clientComponentStore.update(client, { componentIds: picked });
    else clientComponentStore.add({ id: client, client, componentIds: picked });
    onSaved(`Salary components saved for ${client}.`);
    onClose();
  };
  return (
    <Modal title="Client configuration" subtitle={client} icon={<Link2 className="w-4 h-4" />} onClose={onClose}
      footer={<><button type="button" className="cc-btn cc-btn-secondary" onClick={onClose}>Cancel</button><button type="button" className="cc-btn cc-btn-primary" onClick={save}>Save mapping</button></>}>
      {(['Aggregation', 'Deduction'] as const).map((seg) => (
        <div key={seg} className="mb-3">
          <p className="cc-title text-xs font-semibold mb-1.5">{seg === 'Aggregation' ? 'Earnings (aggregation)' : 'Deductions'}</p>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5">
            {components.filter((c) => c.segment === seg).map((c) => (
              <label key={c.id} className="flex items-center gap-2 text-xs cc-text rounded-md border px-2 py-1.5 [border-color:var(--cc-divider)]">
                <input type="checkbox" checked={picked.includes(c.id)} onChange={() => toggle(c.id)} /> {c.name} <span className="cc-muted">({c.code})</span>
              </label>
            ))}
          </div>
        </div>
      ))}
    </Modal>
  );
};

const ClientConfiguration: React.FC<{ onToast: (m: string) => void }> = ({ onToast }) => {
  const mapped = clientComponentStore.use();
  const components = componentStore.use();
  const [search, setSearch] = useState('');
  const [editing, setEditing] = useState<string | null>(null);
  const rows = CLIENT_LIST.filter((c) => !search.trim() || c.toLowerCase().includes(search.trim().toLowerCase()));
  const { page, setPage, totalPages, pageItems } = usePaging(rows, search);
  return (
    <SectionCard title="Client salary component configuration" subtitle="Choose which components appear in each client's salary annexure">
      <FilterBar className="lg:grid-cols-3"><SearchBox value={search} onChange={setSearch} placeholder="Search client" /></FilterBar>
      <div className="cc-table-wrap">
        <table className="cc-table min-w-[700px]">
          <thead><tr><th>S. No.</th><th>Client name</th><th>Mapped components</th><th>Action</th></tr></thead>
          <tbody>
            {pageItems.length === 0 && <EmptyRow cols={4}>No clients match.</EmptyRow>}
            {pageItems.map((client, i) => {
              const ids = mapped.find((m) => m.client === client)?.componentIds ?? [];
              return (
                <tr key={client}>
                  <td className="tabular-nums cc-muted">{(page - 1) * 10 + i + 1}</td>
                  <td className="cc-title font-semibold">{client}</td>
                  <td>
                    {ids.length === 0 ? <Chip tone="warn">Not configured</Chip> : <div className="flex flex-wrap gap-1">{ids.map((id) => { const c = components.find((x) => x.id === id); return c ? <Chip key={id} tone={c.segment === 'Deduction' ? 'bad' : 'info'}>{c.code}</Chip> : null; })}</div>}
                  </td>
                  <td><RowActions><ActionBtn icon={<Pencil className="w-3.5 h-3.5" />} label="Client Configuration" onClick={() => setEditing(client)} /></RowActions></td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
      <PagerBar page={page} totalPages={totalPages} total={rows.length} label="clients" onPage={setPage} />
      {editing && <ConfigureDialog client={editing} onClose={() => setEditing(null)} onSaved={onToast} />}
    </SectionCard>
  );
};

const SALARY_TABS = [{ value: 'components', label: 'Component Master' }, { value: 'clients', label: 'Client Configuration' }];

export const SalaryAnnexurePage: React.FC = () => {
  const [tab, setTab] = useState('components');
  const tabs = useVisibleTabs('salary-annexure', SALARY_TABS);
  const activeTab = tabs.some((t) => t.value === tab) ? tab : tabs[0]?.value ?? '';
  const { message, showToast, hideToast } = useToast(3500);
  return (
    <div className="flex-1 flex flex-col">
      <PageHeader icon={Calculator} title="Salary Annexure" subtitle="Salary component master and which components each client uses" />
      <PageBody>
        {tabs.length > 0 && <CategoryTabs tabs={tabs} value={activeTab} onChange={setTab} />}
        {activeTab === 'components' ? (
          <MasterSection<SalaryComponent>
            noun="component"
            title="Salary components"
            subtitle="Earnings (aggregation) and deductions available for annexures and payslips"
            store={componentStore}
            idPrefix="SC"
            fields={COMPONENT_FIELDS}
            columns={[
              { label: 'Component name', render: (r) => <span className="cc-title font-semibold">{r.name}</span>, csv: (r) => r.name },
              { label: 'Reference code', render: (r) => <span className="tabular-nums">{r.code}</span>, csv: (r) => r.code },
              { label: 'Segment', render: (r) => <Chip tone={r.segment === 'Deduction' ? 'bad' : 'info'}>{r.segment}</Chip>, csv: (r) => r.segment },
            ]}
            searchText={(r) => `${r.name} ${r.code} ${r.segment}`}
            filterKeys={['segment']}
            filterLabels={{ segment: 'segments' }}
            uniqueKey="code"
            defaults={() => ({})}
            icon={Layers}
            addLabel="Add Salary Component"
            exportName="salary-components"
            onToast={showToast}
          />
        ) : activeTab === 'clients' ? (
          <ClientConfiguration onToast={showToast} />
        ) : null}
      </PageBody>
      <Toast message={message} onClose={hideToast} />
    </div>
  );
};
