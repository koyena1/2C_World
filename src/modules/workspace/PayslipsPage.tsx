import React, { useMemo, useRef, useState } from 'react';
import { Download, FileSpreadsheet, FileText, Receipt, UploadCloud } from 'lucide-react';
import { PageHeader } from '../../components/page/PageHeader';
import { PageBody } from '../../components/page/PageBody';
import { CategoryTabs } from '../../components/page/CategoryTabs';
import { SectionCard } from '../../components/page/SectionCard';
import { KpiCard } from '../../components/page/KpiCard';
import { SelectMenu } from '../../components/ui/SelectMenu';
import { Toast } from '../../components/ui/Toast';
import { useToast } from '../../hooks/useToast';
import { useVisibleTabs } from '../../access/sectionAccess';
import { Chip } from '../dashboard/command-center/shared';
import { CLIENT_LIST } from '../../data/mockOnboardingData';
import type { Candidate } from '../../types/onboarding';
import { downloadCsv } from '../../utils/download';
import { EmptyRow, exportRowsCsv, Field, FilterBar, FormError, KpiGrid, PagerBar, usePaging } from '../clients/ClientUi';
import { MasterSection, type FieldDef } from './MasterSection';
import { createListStore, type MasterStatus } from './listStore';

export interface PayslipTemplate { id: string; client: string; templateName: string; layout: string; description: string; status: MasterStatus }
export interface PayslipJob { id: string; fileName: string; client: string; template: string; month: string; uploadedBy: string; uploadedOn: string; rows: number; progress: number; status: 'Processing' | 'Completed' }

const LAYOUTS = ['Standard', 'Detailed (with employer contributions)', 'Compact (single page)'];
const MONTHS = ['December 2026', 'November 2026', 'October 2026', 'September 2026'];

export const payslipTemplateStore = createListStore<PayslipTemplate>([
  { id: 'PT-0001', client: 'Tata Consultancy Services', templateName: 'TCS Monthly Payslip', layout: 'Detailed (with employer contributions)', description: 'Earnings, deductions and employer PF', status: 'Active' },
  { id: 'PT-0002', client: 'Flipkart Internet Pvt Ltd', templateName: 'Flipkart Standard', layout: 'Standard', description: 'Basic earnings and deductions', status: 'Active' },
  { id: 'PT-0003', client: 'HDFC Bank Ltd', templateName: 'HDFC Compact', layout: 'Compact (single page)', description: 'One-page payslip', status: 'Inactive' },
]);

export const payslipJobStore = createListStore<PayslipJob>([
  { id: 'PJ-0001', fileName: 'TCS_Nov2026_payroll.xlsx', client: 'Tata Consultancy Services', template: 'TCS Monthly Payslip', month: 'November 2026', uploadedBy: 'Ananya (Ops Lead)', uploadedOn: '2026-12-01', rows: 41, progress: 100, status: 'Completed' },
  { id: 'PJ-0002', fileName: 'Flipkart_Nov2026_payroll.xlsx', client: 'Flipkart Internet Pvt Ltd', template: 'Flipkart Standard', month: 'November 2026', uploadedBy: 'Ananya (Ops Lead)', uploadedOn: '2026-12-02', rows: 27, progress: 100, status: 'Completed' },
]);

/** The sheet rows are not parsed in this demo: each upload runs as a timed job that counts rows from the file size. */
const runJob = (id: string) => {
  const step = () => {
    const job = payslipJobStore.get().find((j) => j.id === id);
    if (!job || job.status === 'Completed') return;
    const progress = Math.min(100, job.progress + 20);
    payslipJobStore.update(id, { progress, status: progress >= 100 ? 'Completed' : 'Processing' });
    if (progress < 100) setTimeout(step, 700);
  };
  setTimeout(step, 700);
};

/** Illustrative statutory split for the report: basic 50% of gross, PF 12% of basic (capped at 1,800), ESIC 0.75% up to a 21,000 gross, PT 200. */
export const payslipFor = (gross: number) => {
  const basic = Math.round(gross * 0.5);
  const hra = Math.round(gross * 0.25);
  const pf = Math.min(1800, Math.round(basic * 0.12));
  const esic = gross <= 21000 ? Math.round(gross * 0.0075) : 0;
  const pt = gross > 15000 ? 200 : 0;
  const deductions = pf + esic + pt;
  return { basic, hra, special: gross - basic - hra, gross, pf, esic, pt, deductions, net: gross - deductions };
};

const inr = (n: number) => `₹${n.toLocaleString('en-IN')}`;

const TEMPLATE_HEADERS = ['Employee_Code', 'Pay_Month_Year', 'Paid_Days', 'LOP_Days', 'Basic_Salary', 'House_Rent_Allowance', 'Special_Allowance', 'Gross_Earnings', 'Provident_Fund_EE', 'ESI_EE', 'Professional_Tax', 'TDS_Income_Tax', 'Total_Deductions', 'Net_Payable'];

const GenerateTab: React.FC<{ onToast: (m: string) => void }> = ({ onToast }) => {
  const jobs = payslipJobStore.use();
  const templates = payslipTemplateStore.use();
  const [client, setClient] = useState('');
  const [template, setTemplate] = useState('');
  const [month, setMonth] = useState(MONTHS[0]);
  const [file, setFile] = useState<File | null>(null);
  const [error, setError] = useState<string | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);
  const { page, setPage, totalPages, pageItems } = usePaging(jobs, String(jobs.length));
  const options = templates.filter((t) => t.client === client && t.status === 'Active');

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!client) return setError('Select a client.');
    if (!template) return setError('Select a salary template. Create one in the Payslip Templates tab if the client has none.');
    if (!file) return setError('Choose the payroll sheet to upload.');
    if (!/\.(xlsx|csv)$/i.test(file.name)) return setError('Only .xlsx or .csv sheets are accepted.');
    setError(null);
    const id = payslipJobStore.nextId('PJ');
    payslipJobStore.add({ id, fileName: file.name, client, template, month, uploadedBy: 'Ananya (Ops Lead)', uploadedOn: new Date().toISOString().slice(0, 10), rows: Math.max(5, Math.round(file.size / 120)), progress: 0, status: 'Processing' });
    runJob(id);
    setFile(null);
    if (fileRef.current) fileRef.current.value = '';
    onToast(`Payslip generation started for ${client}, ${month}.`);
  };

  return (
    <div className="space-y-4">
      <SectionCard
        title="Generate payslips"
        subtitle="Upload the monthly payroll sheet for one client; payslips are built with the selected salary template"
        action={
          <button type="button" className="cc-btn cc-btn-secondary" onClick={() => downloadCsv(`${TEMPLATE_HEADERS.join(',')}\nED4495,2026-12,31,0,30000,15000,15000,60000,1800,0,200,1500,3500,56500`, 'Template_Monthly_Payslips.csv')}>
            <Download className="w-3.5 h-3.5" /> Download template
          </button>
        }
      >
        <form onSubmit={submit} className="space-y-3" noValidate>
          <FormError message={error} />
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
            <Field label="Client" required>
              <SelectMenu className="cc-input" aria-label="Client" value={client} onChange={(e) => { setClient(e.target.value); setTemplate(''); }}>
                <option value="">Select client</option>
                {CLIENT_LIST.map((c) => (
                  <option key={c} value={c}>{c}</option>
                ))}
              </SelectMenu>
            </Field>
            <Field label="Salary template" required hint={client && options.length === 0 ? 'This client has no active template' : undefined}>
              <SelectMenu className="cc-input" aria-label="Salary template" value={template} onChange={(e) => setTemplate(e.target.value)}>
                <option value="">Select template</option>
                {options.map((t) => (
                  <option key={t.id} value={t.templateName}>{t.templateName}</option>
                ))}
              </SelectMenu>
            </Field>
            <Field label="Pay month" required>
              <SelectMenu className="cc-input" aria-label="Pay month" value={month} onChange={(e) => setMonth(e.target.value)}>
                {MONTHS.map((m) => (
                  <option key={m} value={m}>{m}</option>
                ))}
              </SelectMenu>
            </Field>
            <Field label="Upload sheet to import" required>
              <input ref={fileRef} type="file" accept=".xlsx,.csv" aria-label="Payroll sheet" className="cc-input !py-1.5" onChange={(e) => setFile(e.target.files?.[0] ?? null)} />
            </Field>
          </div>
          <button type="submit" className="cc-btn cc-btn-primary">
            <UploadCloud className="w-3.5 h-3.5" /> Submit
          </button>
        </form>
      </SectionCard>

      <SectionCard title="Generation jobs" subtitle="Each upload runs as a job; progress updates here">
        <div className="cc-table-wrap">
          <table className="cc-table min-w-[900px]">
            <thead>
              <tr>
                <th>S.No.</th><th>File name</th><th>Client</th><th>Template</th><th>Pay month</th><th>Uploaded on</th><th>Rows</th><th>Progress</th><th>Status</th>
              </tr>
            </thead>
            <tbody>
              {pageItems.length === 0 && <EmptyRow cols={9}>No payslip jobs yet.</EmptyRow>}
              {pageItems.map((j, i) => (
                <tr key={j.id}>
                  <td className="tabular-nums cc-muted">{(page - 1) * 10 + i + 1}</td>
                  <td className="cc-title font-semibold">{j.fileName}</td>
                  <td>{j.client}</td>
                  <td>{j.template}</td>
                  <td className="whitespace-nowrap">{j.month}</td>
                  <td className="whitespace-nowrap">{j.uploadedOn}</td>
                  <td className="tabular-nums">{j.rows}</td>
                  <td className="min-w-[120px]">
                    <div className="h-1.5 rounded-full bg-slate-200 dark:bg-slate-700 overflow-hidden" role="progressbar" aria-valuenow={j.progress} aria-valuemin={0} aria-valuemax={100} aria-label={`${j.fileName} progress`}>
                      <div className="h-full rounded-full bg-[var(--cc-accent)] transition-all duration-500" style={{ width: `${j.progress}%` }} />
                    </div>
                    <span className="cc-muted text-[11px] tabular-nums">{j.progress}%</span>
                  </td>
                  <td><Chip tone={j.status === 'Completed' ? 'good' : 'info'}>{j.status}</Chip></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <PagerBar page={page} totalPages={totalPages} total={jobs.length} label="jobs" onPage={setPage} />
      </SectionCard>
    </div>
  );
};

const ReportTab: React.FC<{ candidates: Candidate[] }> = ({ candidates }) => {
  const jobs = payslipJobStore.use();
  const [client, setClient] = useState(CLIENT_LIST[0]);
  const [month, setMonth] = useState(MONTHS[1]);
  const [search, setSearch] = useState('');

  const generated = jobs.some((j) => j.client === client && j.month === month && j.status === 'Completed');
  const rows = useMemo(() => {
    const q = search.trim().toLowerCase();
    return candidates
      .filter((c) => c.clientName === client && c.joiningStatus === 'Joined')
      .filter((c) => !q || `${c.firstName} ${c.lastName} ${c.userId}`.toLowerCase().includes(q))
      .map((c) => ({ c, p: payslipFor(c.grossSalaryMonthly) }));
  }, [candidates, client, search]);
  const { page, setPage, totalPages, pageItems } = usePaging(rows, `${client}|${month}|${search}`);
  const totalNet = rows.reduce((s, r) => s + r.p.net, 0);

  return (
    <div className="space-y-4">
      <KpiGrid>
        <KpiCard label="Employees" value={String(rows.length)} detail="Joined, for this client" icon={Receipt} tone="info" />
        <KpiCard label="Payslips" value={generated ? String(rows.length) : '0'} detail={generated ? 'Generated and published' : 'Not generated for this month'} icon={FileText} tone={generated ? 'good' : 'warn'} />
        <KpiCard label="Gross payout" value={inr(rows.reduce((s, r) => s + r.p.gross, 0))} detail="Sum of monthly gross" icon={FileSpreadsheet} tone="violet" />
        <KpiCard label="Net payout" value={inr(totalNet)} detail="After statutory deductions" icon={Receipt} tone="good" />
      </KpiGrid>
      <SectionCard
        title="Payslip report"
        subtitle="Per-employee earnings and deductions for the month"
        action={
          <button type="button" className="cc-btn cc-btn-secondary" disabled={!rows.length} onClick={() => exportRowsCsv(`payslip-report-${client}-${month}.csv`, ['Employee', 'Code', 'Gross', 'PF', 'ESIC', 'PT', 'Deductions', 'Net', 'Payslip'], rows.map(({ c, p }) => [`${c.firstName} ${c.lastName}`, c.userId, p.gross, p.pf, p.esic, p.pt, p.deductions, p.net, generated ? 'Generated' : 'Not generated']))}>
            <Download className="w-3.5 h-3.5" /> Export
          </button>
        }
      >
        <FilterBar className="lg:grid-cols-3">
          <SelectMenu aria-label="Client" className="cc-input" value={client} onChange={(e) => setClient(e.target.value)}>
            {CLIENT_LIST.map((c) => (
              <option key={c} value={c}>{c}</option>
            ))}
          </SelectMenu>
          <SelectMenu aria-label="Pay month" className="cc-input" value={month} onChange={(e) => setMonth(e.target.value)}>
            {MONTHS.map((m) => (
              <option key={m} value={m}>{m}</option>
            ))}
          </SelectMenu>
          <input type="search" className="cc-input" placeholder="Search employee or code" aria-label="Search employee or code" value={search} onChange={(e) => setSearch(e.target.value)} />
        </FilterBar>
        <div className="cc-table-wrap">
          <table className="cc-table min-w-[900px]">
            <thead>
              <tr>
                <th>Employee</th><th>Code</th><th>Gross</th><th>PF</th><th>ESIC</th><th>PT</th><th>Total deductions</th><th>Net pay</th><th>Payslip</th>
              </tr>
            </thead>
            <tbody>
              {pageItems.length === 0 && <EmptyRow cols={9}>No joined employees for this client.</EmptyRow>}
              {pageItems.map(({ c, p }) => (
                <tr key={c.id}>
                  <td className="cc-title font-semibold">{c.firstName} {c.lastName}</td>
                  <td className="tabular-nums">{c.userId}</td>
                  <td className="tabular-nums">{inr(p.gross)}</td>
                  <td className="tabular-nums">{inr(p.pf)}</td>
                  <td className="tabular-nums">{inr(p.esic)}</td>
                  <td className="tabular-nums">{inr(p.pt)}</td>
                  <td className="tabular-nums">{inr(p.deductions)}</td>
                  <td className="tabular-nums font-semibold cc-title">{inr(p.net)}</td>
                  <td><Chip tone={generated ? 'good' : 'warn'}>{generated ? 'Generated' : 'Not generated'}</Chip></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <PagerBar page={page} totalPages={totalPages} total={rows.length} label="employees" onPage={setPage} />
      </SectionCard>
    </div>
  );
};

const PAYSLIP_TABS = [
  { value: 'templates', label: 'Create Payslip' },
  { value: 'generate', label: 'Generate Payslip' },
  { value: 'report', label: 'Payslip Report' },
];

export const PayslipsPage: React.FC<{ candidates: Candidate[] }> = ({ candidates }) => {
  const [tab, setTab] = useState('templates');
  const tabs = useVisibleTabs('payslips', PAYSLIP_TABS);
  const activeTab = tabs.some((t) => t.value === tab) ? tab : tabs[0]?.value ?? '';
  const { message, showToast, hideToast } = useToast(3500);
  const fields: FieldDef<PayslipTemplate>[] = [
    { key: 'client', label: 'Client', type: 'select', required: true, options: CLIENT_LIST },
    { key: 'templateName', label: 'Template name', required: true },
    { key: 'layout', label: 'Layout', type: 'select', required: true, options: LAYOUTS },
    { key: 'description', label: 'Description', type: 'textarea', maxLength: 200 },
  ];
  return (
    <div className="flex-1 flex flex-col">
      <PageHeader icon={Receipt} title="Payslips" subtitle="Payslip templates per client, bulk generation and the monthly payslip report" />
      <PageBody>
        {tabs.length > 0 && (
        <CategoryTabs
          tabs={tabs}
          value={activeTab}
          onChange={setTab}
        />
        )}
        {activeTab === 'templates' && (
          <MasterSection<PayslipTemplate>
            noun="payslip template"
            title="Payslip templates"
            subtitle="One or more templates per client; generation uses the selected one"
            store={payslipTemplateStore}
            idPrefix="PT"
            fields={fields}
            columns={[
              { label: 'Client name', render: (r) => r.client, csv: (r) => r.client },
              { label: 'Template name', render: (r) => <span className="cc-title font-semibold">{r.templateName}</span>, csv: (r) => r.templateName },
              { label: 'Layout', render: (r) => r.layout, csv: (r) => r.layout },
            ]}
            searchText={(r) => `${r.client} ${r.templateName} ${r.layout}`}
            filterKeys={['client']}
            filterLabels={{ client: 'clients' }}
            uniqueKey="templateName"
            uniqueWithin={['client']}
            defaults={() => ({ description: '' })}
            icon={Receipt}
            addLabel="Add Payslip Template"
            exportName="payslip-templates"
            onToast={showToast}
          />
        )}
        {activeTab === 'generate' && <GenerateTab onToast={showToast} />}
        {activeTab === 'report' && <ReportTab candidates={candidates} />}
      </PageBody>
      <Toast message={message} onClose={hideToast} />
    </div>
  );
};

