import React, { useMemo, useRef, useState } from 'react';
import { Download, UploadCloud } from 'lucide-react';
import { SectionCard } from '../../components/page/SectionCard';
import { SelectMenu } from '../../components/ui/SelectMenu';
import { Toast } from '../../components/ui/Toast';
import { useToast } from '../../hooks/useToast';
import { Chip } from '../dashboard/command-center/shared';
import { downloadCsv } from '../../utils/download';
import { EmptyRow, Field, FilterBar, FormError, PagerBar, SearchBox, usePaging } from '../clients/ClientUi';
import { createListStore, today } from '../workspace/listStore';
import { letterSetupStore } from '../workspace/TemplateSetupPanels';

export interface BulkLetterBatch { id: string; fileName: string; letter: string; client: string; rows: number; generatedOn: string; progress: number; status: 'Processing' | 'Completed' }

export const bulkLetterStore = createListStore<BulkLetterBatch>([
  { id: 'BL-0001', fileName: 'Flipkart_bulk_offers_Nov.xlsx', letter: 'Flipkart Bulk Offer', client: 'Flipkart Internet Pvt Ltd', rows: 64, generatedOn: '2026-11-24', progress: 100, status: 'Completed' },
  { id: 'BL-0002', fileName: 'TCS_appraisal_annexures.xlsx', letter: 'TCS Offer Letter FY27', client: 'Tata Consultancy Services', rows: 112, generatedOn: '2026-12-02', progress: 100, status: 'Completed' },
]);

const TEMPLATE_HEADERS = ['Employee_Code', 'Candidate_Name', 'Designation', 'Date_Of_Joining', 'Annual_CTC', 'Work_Location'];

/** The sheet rows are not parsed in this demo: each upload runs as a timed job that counts rows from the file size. */
const runBatch = (id: string) => {
  const step = () => {
    const b = bulkLetterStore.get().find((x) => x.id === id);
    if (!b || b.status === 'Completed') return;
    const progress = Math.min(100, b.progress + 25);
    bulkLetterStore.update(id, { progress, status: progress >= 100 ? 'Completed' : 'Processing' });
    if (progress < 100) setTimeout(step, 700);
  };
  setTimeout(step, 700);
};

/** Bulk Letter Generation (Dev HRMS: Letters Builder > Bulk Letter Generation): build many letters from one sheet using a Letter Setup entry. */
export const BulkLetterGenerationPanel: React.FC = () => {
  const { message, showToast, hideToast } = useToast(3500);
  const setups = letterSetupStore.use().filter((s) => s.status === 'Active' && (s.category === 'Bulk Offer Letter' || s.usedFor === 'Includes Annexure'));
  const batches = bulkLetterStore.use();
  const [setupId, setSetupId] = useState('');
  const [file, setFile] = useState<File | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [search, setSearch] = useState('');
  const fileRef = useRef<HTMLInputElement>(null);

  const rows = useMemo(() => {
    const q = search.trim().toLowerCase();
    return batches.filter((b) => !q || `${b.fileName} ${b.letter} ${b.client}`.toLowerCase().includes(q));
  }, [batches, search]);
  const { page, setPage, totalPages, pageItems } = usePaging(rows, search);

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    const setup = setups.find((s) => s.id === setupId);
    if (!setup) return setError('Choose the letter to generate.');
    if (!file) return setError('Upload the sheet with one row per candidate.');
    if (!/\.(xlsx|csv)$/i.test(file.name)) return setError('The sheet must be an .xlsx or .csv file.');
    setError(null);
    const id = bulkLetterStore.nextId('BL');
    bulkLetterStore.add({ id, fileName: file.name, letter: setup.docName, client: setup.client, rows: Math.max(5, Math.round(file.size / 120)), generatedOn: today(), progress: 0, status: 'Processing' });
    runBatch(id);
    setFile(null);
    setSetupId('');
    if (fileRef.current) fileRef.current.value = '';
    showToast(`Generating letters from ${file.name}.`);
  };

  return (
    <div className="space-y-4">
      <SectionCard
        title="Generate letters in bulk"
        subtitle="Pick a letter from Letter Setup, upload one sheet, and a letter is built for every row"
        action={
          <button type="button" className="cc-btn cc-btn-secondary" onClick={() => downloadCsv(`${TEMPLATE_HEADERS.join(',')}\nED4495,Priya Sharma,Software Engineer,2026-12-15,600000,Bangalore - Whitefield`, 'Template_Bulk_Letters.csv')}>
            <Download className="w-3.5 h-3.5" /> Download template
          </button>
        }
      >
        <form onSubmit={submit} className="space-y-3" noValidate>
          <FormError message={error} />
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <Field label="Letter" required hint={setups.length === 0 ? 'No active bulk or annexure letter in Letter Setup' : undefined}>
              <SelectMenu className="cc-input" aria-label="Letter" value={setupId} onChange={(e) => setSetupId(e.target.value)}>
                <option value="">Select letter</option>
                {setups.map((s) => (
                  <option key={s.id} value={s.id}>{`${s.docName} (${s.client})`}</option>
                ))}
              </SelectMenu>
            </Field>
            <Field label="Upload sheet" required>
              <input ref={fileRef} type="file" accept=".xlsx,.csv" aria-label="Bulk letter sheet" className="cc-input !py-1.5" onChange={(e) => setFile(e.target.files?.[0] ?? null)} />
            </Field>
          </div>
          <button type="submit" className="cc-btn cc-btn-primary">
            <UploadCloud className="w-3.5 h-3.5" /> Generate letters
          </button>
        </form>
      </SectionCard>

      <SectionCard title="Generated batches" subtitle="Each upload runs as a batch; progress updates here">
        <FilterBar className="lg:grid-cols-3"><SearchBox value={search} onChange={setSearch} placeholder="Search file, letter or client" /></FilterBar>
        <div className="cc-table-wrap">
          <table className="cc-table min-w-[860px]">
            <thead><tr><th>S.No.</th><th>File name</th><th>Letter</th><th>Client</th><th>Rows</th><th>Generated on</th><th>Progress</th><th>Status</th></tr></thead>
            <tbody>
              {pageItems.length === 0 && <EmptyRow cols={8}>No bulk letters generated yet.</EmptyRow>}
              {pageItems.map((b, i) => (
                <tr key={b.id}>
                  <td className="tabular-nums cc-muted">{(page - 1) * 10 + i + 1}</td>
                  <td className="cc-title font-semibold">{b.fileName}</td>
                  <td>{b.letter}</td>
                  <td>{b.client}</td>
                  <td className="tabular-nums">{b.rows}</td>
                  <td className="whitespace-nowrap">{b.generatedOn}</td>
                  <td className="min-w-[120px]">
                    <div className="h-1.5 rounded-full bg-slate-200 dark:bg-slate-700 overflow-hidden" role="progressbar" aria-valuenow={b.progress} aria-valuemin={0} aria-valuemax={100} aria-label={`${b.fileName} progress`}>
                      <div className="h-full rounded-full bg-[var(--cc-accent)] transition-all duration-500" style={{ width: `${b.progress}%` }} />
                    </div>
                    <span className="cc-muted text-[11px] tabular-nums">{b.progress}%</span>
                  </td>
                  <td><Chip tone={b.status === 'Completed' ? 'good' : 'info'}>{b.status}</Chip></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <PagerBar page={page} totalPages={totalPages} total={rows.length} label="batches" onPage={setPage} />
      </SectionCard>
      <Toast message={message} onClose={hideToast} />
    </div>
  );
};
