import React, { useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  ArrowLeft,
  CheckCircle2,
  Download,
  FileSpreadsheet,
  Info,
  Loader2,
  RefreshCw,
  UploadCloud,
  X,
  XCircle,
} from 'lucide-react';
import { PageHeader } from '../../components/page/PageHeader';
import { PageBody } from '../../components/page/PageBody';
import { SectionCard } from '../../components/page/SectionCard';
import { Chip } from '../dashboard/command-center/shared';
import { ImportStatusChip } from './ImportStatusChip';
import type { ExtendedImportLog } from '../../data/mockBulkImportData';
import type { Candidate } from '../../types/onboarding';
import { buildXlsx, readTableFile, type SheetCell } from '../../utils/styledXlsx';
import { serialToIso } from '../../utils/xlsx';
import { downloadBlob } from '../../utils/download';
import { useRole } from '../../context/RoleContext';

// ------------------------------------------------------------------ template columns

type ColKey =
  | 'firstName'
  | 'lastName'
  | 'email'
  | 'mobile'
  | 'gender'
  | 'dob'
  | 'aadhaar'
  | 'pan'
  | 'client'
  | 'designation'
  | 'location'
  | 'doj'
  | 'recruiter';

interface ColDef {
  key: ColKey;
  header: string;
  required: boolean;
  hint: string;
  example: string;
  width: number;
}

const COLUMNS: ColDef[] = [
  { key: 'firstName', header: 'First Name', required: true, hint: 'Letters only', example: 'Rahul', width: 16 },
  { key: 'lastName', header: 'Last Name', required: true, hint: 'Letters only', example: 'Sharma', width: 16 },
  { key: 'email', header: 'Email', required: true, hint: 'Valid, unique email', example: 'rahul.sharma@gmail.com', width: 28 },
  { key: 'mobile', header: 'Mobile Number', required: true, hint: '10 digits, starts with 6-9', example: '9876543210', width: 16 },
  { key: 'gender', header: 'Gender', required: true, hint: 'Male / Female / Other', example: 'Male', width: 10 },
  { key: 'dob', header: 'Date of Birth', required: true, hint: 'DD-MM-YYYY, age 18-60', example: '14-03-1998', width: 14 },
  { key: 'aadhaar', header: 'Aadhaar Number', required: true, hint: '12 digits', example: '456712349876', width: 17 },
  { key: 'pan', header: 'PAN Number', required: false, hint: 'Format ABCDE1234F', example: 'BQRPS4521K', width: 14 },
  { key: 'client', header: 'Client Name', required: true, hint: 'Must exist in Client Master', example: 'Tata Consultancy Services', width: 26 },
  { key: 'designation', header: 'Designation', required: true, hint: 'Job title', example: 'Customer Support Executive', width: 24 },
  { key: 'location', header: 'Work Location', required: true, hint: 'City', example: 'Kolkata', width: 14 },
  { key: 'doj', header: 'Date of Joining', required: true, hint: 'DD-MM-YYYY', example: '05-01-2027', width: 15 },
  { key: 'recruiter', header: 'Recruiter', required: false, hint: 'Recruiter name', example: 'Priya Nandi', width: 16 },
];

const normHeader = (s: string) => s.toLowerCase().replace(/\*/g, '').replace(/[^a-z0-9]/g, '');
const HEADER_ALIASES: Record<string, ColKey> = {
  ...Object.fromEntries(COLUMNS.map((c) => [normHeader(c.header), c.key])),
  mobile: 'mobile',
  phone: 'mobile',
  phonenumber: 'mobile',
  emailid: 'email',
  aadhaar: 'aadhaar',
  aadhar: 'aadhaar',
  aadharnumber: 'aadhaar',
  pan: 'pan',
  client: 'client',
  location: 'location',
  dateofjoin: 'doj',
  doj: 'doj',
  dob: 'dob',
};

const DEFAULT_CLIENTS = [
  'Tata Consultancy Services',
  'Amazon India',
  'Accenture Solutions',
  'Capgemini India',
  'HCL Technologies',
  'Tech Mahindra',
  'Bajaj Finserv',
  'ITC Limited',
  'Mahindra Logistics',
  'Infosys',
  'Wipro',
];

// ------------------------------------------------------------------ validation

type RowValues = Record<ColKey, string>;
interface ParsedRow {
  rowNo: number; // row number in the spreadsheet (header = 1)
  values: RowValues;
  errors: Partial<Record<ColKey, string>>;
}

const pad = (n: number) => String(n).padStart(2, '0');

/** Parse DD-MM-YYYY, DD/MM/YYYY, YYYY-MM-DD or an Excel serial number. Returns ISO or null. */
const parseDate = (raw: string): string | null => {
  const s = raw.trim();
  if (!s) return null;
  if (/^\d{4,5}(\.\d+)?$/.test(s)) {
    const n = Number(s);
    if (n > 1000 && n < 80000) return serialToIso(n);
  }
  let d: number, m: number, y: number;
  let match = s.match(/^(\d{1,2})[-/.](\d{1,2})[-/.](\d{4})$/);
  if (match) [d, m, y] = [Number(match[1]), Number(match[2]), Number(match[3])];
  else {
    match = s.match(/^(\d{4})[-/.](\d{1,2})[-/.](\d{1,2})$/);
    if (!match) return null;
    [y, m, d] = [Number(match[1]), Number(match[2]), Number(match[3])];
  }
  const dt = new Date(Date.UTC(y, m - 1, d));
  if (dt.getUTCFullYear() !== y || dt.getUTCMonth() !== m - 1 || dt.getUTCDate() !== d) return null;
  return `${y}-${pad(m)}-${pad(d)}`;
};

const isoToDisplay = (iso: string) => {
  const [y, m, d] = iso.split('-');
  return `${d}-${m}-${y}`;
};

const ageOn = (isoDob: string, today: Date) => {
  const [y, m, d] = isoDob.split('-').map(Number);
  let age = today.getFullYear() - y;
  if (today.getMonth() + 1 < m || (today.getMonth() + 1 === m && today.getDate() < d)) age--;
  return age;
};

const cleanMobile = (s: string) => s.replace(/[\s\-()]/g, '').replace(/^(\+?91)(?=\d{10}$)/, '').replace(/^0(?=\d{10}$)/, '');

const validateRows = (
  rows: { rowNo: number; values: RowValues }[],
  clients: string[],
  existing: { emails: Set<string>; phones: Set<string> }
): ParsedRow[] => {
  const today = new Date();
  const clientSet = new Set(clients.map((c) => c.toLowerCase()));
  const seen = { email: new Map<string, number>(), mobile: new Map<string, number>(), aadhaar: new Map<string, number>() };

  return rows.map(({ rowNo, values }) => {
    const errors: Partial<Record<ColKey, string>> = {};
    const v = values;

    for (const c of COLUMNS) if (c.required && !v[c.key].trim()) errors[c.key] = `${c.header} is required`;

    const nameRe = /^[A-Za-z][A-Za-z .'-]*$/;
    if (v.firstName && !nameRe.test(v.firstName)) errors.firstName = 'Only letters, spaces, dots and hyphens allowed';
    if (v.lastName && !nameRe.test(v.lastName)) errors.lastName = 'Only letters, spaces, dots and hyphens allowed';

    const email = v.email.trim().toLowerCase();
    if (email) {
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email)) errors.email = 'Invalid email format';
      else if (seen.email.has(email)) errors.email = `Duplicate email (same as row ${seen.email.get(email)})`;
      else if (existing.emails.has(email)) errors.email = 'Email already exists in Candidate List';
      if (!seen.email.has(email)) seen.email.set(email, rowNo);
    }

    const mobile = cleanMobile(v.mobile);
    if (v.mobile) {
      if (!/^[6-9]\d{9}$/.test(mobile)) errors.mobile = 'Must be a 10-digit number starting with 6-9';
      else if (seen.mobile.has(mobile)) errors.mobile = `Duplicate mobile (same as row ${seen.mobile.get(mobile)})`;
      else if (existing.phones.has(mobile)) errors.mobile = 'Mobile already exists in Candidate List';
      if (!seen.mobile.has(mobile)) seen.mobile.set(mobile, rowNo);
    }

    if (v.gender && !['male', 'female', 'other'].includes(v.gender.trim().toLowerCase())) errors.gender = 'Use Male, Female or Other';

    if (v.dob) {
      const iso = parseDate(v.dob);
      if (!iso) errors.dob = 'Invalid date, use DD-MM-YYYY';
      else {
        const age = ageOn(iso, today);
        if (age < 18) errors.dob = `Candidate is under 18 (age ${Math.max(age, 0)})`;
        else if (age > 60) errors.dob = `Age ${age} is above 60`;
      }
    }

    const aadhaar = v.aadhaar.replace(/\s/g, '');
    if (v.aadhaar) {
      if (!/^[2-9]\d{11}$/.test(aadhaar)) errors.aadhaar = 'Must be 12 digits and cannot start with 0 or 1';
      else if (seen.aadhaar.has(aadhaar)) errors.aadhaar = `Duplicate Aadhaar (same as row ${seen.aadhaar.get(aadhaar)})`;
      if (!seen.aadhaar.has(aadhaar)) seen.aadhaar.set(aadhaar, rowNo);
    }

    if (v.pan && !/^[A-Z]{5}\d{4}[A-Z]$/.test(v.pan.trim().toUpperCase())) errors.pan = 'Invalid PAN, format ABCDE1234F';

    if (v.client && !clientSet.has(v.client.trim().toLowerCase())) errors.client = 'Client not found in Client Master';

    if (v.doj && !parseDate(v.doj)) errors.doj = 'Invalid date, use DD-MM-YYYY';

    return { rowNo, values, errors };
  });
};

const errorCount = (r: ParsedRow) => Object.keys(r.errors).length;

// ------------------------------------------------------------------ sheets

const headerRow = (extra: string[] = []): SheetCell[] => [
  ...COLUMNS.map((c) => ({ value: c.required ? `${c.header}*` : c.header, style: 'header' as const })),
  ...extra.map((e) => ({ value: e, style: 'header' as const })),
];

/** Error sheet: only rows with problems; bad cells in red, plus a column listing what to fix. */
const buildErrorSheet = (rows: ParsedRow[]): Blob =>
  buildXlsx([
    {
      name: 'Rows to Fix',
      freezeHeader: true,
      widths: [...COLUMNS.map((c) => c.width), 60],
      rows: [
        headerRow(['Error Details (delete this column or leave it, it is ignored on upload)']),
        ...rows.map((r) => [
          ...COLUMNS.map((c) => ({ value: r.values[c.key], style: r.errors[c.key] ? ('error' as const) : ('default' as const) })),
          {
            value: COLUMNS.filter((c) => r.errors[c.key])
              .map((c) => `${c.header}: ${r.errors[c.key]}`)
              .join(' | '),
            style: 'note' as const,
          },
        ]),
      ],
    },
  ]);

/** Template; pass sample rows to get a filled example file instead of a single example row. */
const buildTemplate = (sampleRows?: string[][]): Blob =>
  buildXlsx([
    {
      name: 'Candidates',
      freezeHeader: true,
      widths: COLUMNS.map((c) => c.width),
      rows: [headerRow(), ...(sampleRows ?? [COLUMNS.map((c) => c.example)]).map((r) => r.map((value) => ({ value })))],
    },
    {
      name: 'Instructions',
      widths: [22, 12, 40, 28],
      rows: [
        [
          { value: 'Column', style: 'header' },
          { value: 'Required', style: 'header' },
          { value: 'Rule', style: 'header' },
          { value: 'Example', style: 'header' },
        ],
        ...COLUMNS.map((c) => [{ value: c.header }, { value: c.required ? 'Yes' : 'No' }, { value: c.hint }, { value: c.example }]),
      ],
    },
  ]);

// ------------------------------------------------------------------ sample data

const SAMPLE_ROWS: string[][] = [
  ['Rahul', 'Sharma', 'rahul.sharma92@gmail.com', '9876543210', 'Male', '14-03-1998', '456712349876', 'BQRPS4521K', 'Tata Consultancy Services', 'Customer Support Executive', 'Kolkata', '05-01-2027', 'Priya Nandi'],
  ['Sneha', 'Banerjee', 'sneha.banerjee@outlook.com', '9830012345', 'Female', '22-07-1999', '598732146501', 'CPLPB7712M', 'Amazon India', 'Warehouse Associate', 'Howrah', '05-01-2027', 'Arnab Ghosh'],
  ['Amit', 'Verma', 'amit.verma@gmail', '9123456780', 'Male', '03-11-1996', '723456789012', '', 'Accenture Solutions', 'Process Associate', 'Pune', '12-01-2027', 'Ritu Agarwal'],
  ['Pooja', 'Singh', 'pooja.singh21@gmail.com', '98765', 'Female', '17-05-2000', '612398745632', 'DKSPS9087Q', 'Capgemini India', 'Data Analyst', 'Bengaluru', '12-01-2027', 'Sourav Dutta'],
  ['Arjun', 'Mehta', 'arjun.mehta@yahoo.com', '9988776655', 'Male', '29-02-2001', '845612397845', 'AZXPM1290L', 'HCL Technologies', 'Network Engineer', 'Noida', '19-01-2027', 'Meghna Roy'],
  ['Kavya', 'Nair', 'kavya.nair@gmail.com', '9445566778', 'Female', '08-09-1997', '378945612378', 'EMNPN4563R', 'Tech Mahindra', 'Technical Support', 'Chennai', '19-01-2027', 'Farhan Ali'],
  ['Rohit', 'Das', 'rohit.das@gmail.com', '9831098310', 'Male', '11-12-2009', '934567812345', '', 'Bajaj Finserv', 'Sales Executive', 'Kolkata', '26-01-2027', 'Pallavi Sinha'],
  ['Ananya', 'Iyer', 'ananya.iyer@gmail.com', '9001122334', 'Female', '25-04-1995', '267834591234', 'FGHPI3345T', 'ITC Limited', 'Quality Analyst', 'Kolkata', '26-01-2027', 'Tanmoy Bose'],
  ['Vikram', 'Rao', 'vikram.rao@gmail.com', '9112233445', 'Male', '30-06-1994', '12345678', 'GHJPR7788U', 'Zenith Retail Pvt Ltd', 'Store Manager', 'Hyderabad', '02-02-2027', 'Priya Nandi'],
  ['Neha', 'Gupta', 'neha.gupta@gmail.com', '9334455667', 'Female', '19-01-1998', '489123567890', 'HJKPG2234V', 'Mahindra Logistics', 'Logistics Coordinator', 'Mumbai', '02-02-2027', 'Arnab Ghosh'],
  ['Sourav', 'Paul', 'sneha.banerjee@outlook.com', '9556677889', 'Male', '05-10-1996', '756234189012', 'JKLPP5566W', 'Infosys', 'Systems Engineer', 'Mysuru', '09-02-2027', 'Ritu Agarwal'],
  ['Ishita', 'Kapoor', 'ishita.kapoor@gmail.com', '9667788990', 'F', '13-08-1999', '634512789045', 'KLMPK8899X', 'Wipro', 'Project Engineer', 'Bengaluru', '31-02-2027', 'Sourav Dutta'],
  ['Manish', 'Tiwari', 'manish.tiwari@gmail.com', '9778899001', 'Male', '21-03-1993', '823456123478', 'LMNPT1122Y', 'Tata Consultancy Services', 'Associate Consultant', 'Kolkata', '09-02-2027', 'Meghna Roy'],
  ['Riya', 'Chatterjee', 'riya.chatterjee@gmail.com', '9889900112', 'Female', '02-12-2000', '512378946512', 'MNOPC3344Z', 'Amazon India', 'Customer Service Associate', 'Kolkata', '16-02-2027', 'Farhan Ali'],
];

// ------------------------------------------------------------------ history

const HISTORY_KEY = '2coms_candidate_bulk_upload_history_v1';

interface UploadLog extends ExtendedImportLog {
  /** Rows that failed, kept so the error sheet can be downloaded again later. */
  failedRowData?: ParsedRow[];
}

const SEED_HISTORY: UploadLog[] = [
  {
    id: 'BATCH-2026-904',
    importTypeId: 'candidate-registration',
    importTypeName: 'Candidate Registration',
    category: 'Candidates',
    fileName: 'TCS_Campus_Batch_Sep2026_Final.xlsx',
    clientOrEntity: 'Tata Consultancy Services',
    uploadedBy: 'Ananya Mukherjee (Ops Lead)',
    uploadedOn: '20 Dec 2026, 04:30 PM',
    totalRows: 64,
    insertedRows: 60,
    failedRows: 4,
    status: 'Partially Completed',
    failedRowData: validateRows(
      [SAMPLE_ROWS[2], SAMPLE_ROWS[3], SAMPLE_ROWS[6], SAMPLE_ROWS[8]].map((r, i) => ({
        rowNo: [14, 27, 41, 58][i],
        values: Object.fromEntries(COLUMNS.map((c, j) => [c.key, r[j] ?? ''])) as RowValues,
      })),
      DEFAULT_CLIENTS,
      { emails: new Set(), phones: new Set() }
    ),
  },
  {
    id: 'BATCH-2026-887',
    importTypeId: 'candidate-registration',
    importTypeName: 'Candidate Registration',
    category: 'Candidates',
    fileName: 'Amazon_Warehouse_Hiring_Dec.xlsx',
    clientOrEntity: 'Amazon India',
    uploadedBy: 'Priya Nandi (Recruiter)',
    uploadedOn: '18 Dec 2026, 11:05 AM',
    totalRows: 38,
    insertedRows: 38,
    failedRows: 0,
    status: 'Completed',
  },
  {
    id: 'BATCH-2026-862',
    importTypeId: 'candidate-registration',
    importTypeName: 'Candidate Registration',
    category: 'Candidates',
    fileName: 'Capgemini_Lateral_Joiners.csv',
    clientOrEntity: 'Capgemini India',
    uploadedBy: 'Arnab Ghosh (Recruiter)',
    uploadedOn: '15 Dec 2026, 06:42 PM',
    totalRows: 22,
    insertedRows: 21,
    failedRows: 1,
    status: 'Partially Completed',
    failedRowData: validateRows(
      [{ rowNo: 9, values: Object.fromEntries(COLUMNS.map((c, j) => [c.key, SAMPLE_ROWS[11][j] ?? ''])) as RowValues }],
      DEFAULT_CLIENTS,
      { emails: new Set(), phones: new Set() }
    ),
  },
];

const loadHistory = (): UploadLog[] => {
  try {
    const raw = localStorage.getItem(HISTORY_KEY);
    if (raw) return JSON.parse(raw) as UploadLog[];
  } catch {
    /* ignore */
  }
  return SEED_HISTORY;
};

const nowLabel = () =>
  new Date().toLocaleString('en-IN', { day: '2-digit', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit', hour12: true });

// ------------------------------------------------------------------ page

interface CandidateBulkUploadPageProps {
  candidates: Candidate[];
  onBack: () => void;
  onImportCandidates: (rows: Partial<Candidate>[]) => void;
  onShowToast: (msg: string) => void;
}

type RowFilter = 'all' | 'valid' | 'errors';
const MAX_BYTES = 10 * 1024 * 1024;

export const CandidateBulkUploadPage: React.FC<CandidateBulkUploadPageProps> = ({
  candidates,
  onBack,
  onImportCandidates,
  onShowToast,
}) => {
  const { actor } = useRole();
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [dragOver, setDragOver] = useState(false);
  const [reading, setReading] = useState(false);
  const [fileError, setFileError] = useState<string | null>(null);
  const [file, setFile] = useState<{ name: string; size: string; demo: boolean } | null>(null);
  const [rows, setRows] = useState<ParsedRow[]>([]);
  const [filter, setFilter] = useState<RowFilter>('all');
  const [history, setHistory] = useState<UploadLog[]>(loadHistory);

  const clients = useMemo(
    () => Array.from(new Set([...DEFAULT_CLIENTS, ...candidates.map((c) => c.clientName).filter(Boolean)])),
    [candidates]
  );
  const existing = useMemo(
    () => ({
      emails: new Set(candidates.map((c) => c.email.toLowerCase())),
      phones: new Set(candidates.map((c) => cleanMobile(c.phone)).filter((p) => p.length === 10)),
    }),
    [candidates]
  );

  const validRows = rows.filter((r) => errorCount(r) === 0);
  const badRows = rows.filter((r) => errorCount(r) > 0);
  const badCells = badRows.reduce((s, r) => s + errorCount(r), 0);
  const shownRows = filter === 'valid' ? validRows : filter === 'errors' ? badRows : rows;

  const saveHistory = (next: UploadLog[]) => {
    setHistory(next);
    try {
      localStorage.setItem(HISTORY_KEY, JSON.stringify(next));
    } catch {
      /* storage full or blocked: keep in memory */
    }
  };

  const loadMatrix = (matrix: string[][], name: string, size: string, demo: boolean) => {
    const headerIdx = matrix.findIndex((r) => r.some((c) => c.trim()));
    if (headerIdx < 0) throw new Error('The file is empty.');
    const header = matrix[headerIdx];
    const map = new Map<ColKey, number>();
    header.forEach((h, i) => {
      const key = HEADER_ALIASES[normHeader(h)];
      if (key && !map.has(key)) map.set(key, i);
    });
    const missing = COLUMNS.filter((c) => c.required && !map.has(c.key)).map((c) => c.header);
    if (missing.length) {
      throw new Error(`Missing required column${missing.length > 1 ? 's' : ''}: ${missing.join(', ')}. Download the template and use its header row.`);
    }

    const data = matrix
      .slice(headerIdx + 1)
      .map((r, i) => ({ rowNo: headerIdx + 2 + i, cells: r }))
      .filter(({ cells }) => cells.some((c) => c && c.trim()))
      .map(({ rowNo, cells }) => ({
        rowNo,
        values: Object.fromEntries(COLUMNS.map((c) => [c.key, map.has(c.key) ? (cells[map.get(c.key)!] ?? '').trim() : ''])) as RowValues,
      }));
    if (!data.length) throw new Error('No candidate rows were found under the header row.');
    if (data.length > 5000) throw new Error('A single file can have at most 5,000 rows. Split the file and upload in parts.');

    // Show dates the way the template asks for them (Excel may hand back serial numbers).
    for (const d of data) {
      for (const k of ['dob', 'doj'] as const) {
        if (/^\d{4,5}(\.\d+)?$/.test(d.values[k])) {
          const iso = parseDate(d.values[k]);
          if (iso) d.values[k] = isoToDisplay(iso);
        }
      }
    }

    const parsed = validateRows(data, clients, existing);
    setRows(parsed);
    setFile({ name, size, demo });
    setFilter(parsed.some((r) => errorCount(r) > 0) ? 'errors' : 'all');
  };

  const handleFile = async (f: File | undefined | null) => {
    if (!f) return;
    setFileError(null);
    if (!/\.(xlsx|xls|csv)$/i.test(f.name)) {
      setFileError('Only .xlsx and .csv files are accepted.');
      return;
    }
    if (f.size > MAX_BYTES) {
      setFileError('The file is larger than 10 MB.');
      return;
    }
    setReading(true);
    try {
      const matrix = await readTableFile(f);
      loadMatrix(matrix, f.name, f.size < 1024 * 1024 ? `${(f.size / 1024).toFixed(1)} KB` : `${(f.size / 1048576).toFixed(1)} MB`, false);
    } catch (e) {
      setRows([]);
      setFile(null);
      setFileError(e instanceof Error ? e.message : 'The file could not be read.');
    } finally {
      setReading(false);
      if (fileInputRef.current) fileInputRef.current.value = '';
    }
  };

  /** A filled example in the exact upload format (only rows that pass validation). */
  const handleDownloadSample = () => {
    downloadBlob(buildTemplate([0, 1, 5, 7, 9, 12, 13].map((i) => SAMPLE_ROWS[i])), 'Candidate_Bulk_Upload_Sample.xlsx');
  };

  const handleClear = () => {
    setRows([]);
    setFile(null);
    setFileError(null);
  };

  const handleDownloadErrors = (list: ParsedRow[], baseName: string) => {
    downloadBlob(buildErrorSheet(list), `${baseName.replace(/\.(xlsx|xls|csv)$/i, '')}_Errors.xlsx`);
  };

  const handleImport = () => {
    if (!file || !validRows.length) return;
    const payload: Partial<Candidate>[] = validRows.map((r, i) => {
      const v = r.values;
      const mobile = cleanMobile(v.mobile);
      return {
        id: `cand-bulk-${Date.now()}-${i}`,
        userId: `2C-2026-${String(5000 + Math.floor(Math.random() * 4999))}`,
        firstName: v.firstName.trim(),
        lastName: v.lastName.trim(),
        email: v.email.trim().toLowerCase(),
        phone: `+91 ${mobile.slice(0, 5)} ${mobile.slice(5)}`,
        whatsappNumber: `+91 ${mobile.slice(0, 5)} ${mobile.slice(5)}`,
        gender: (v.gender.trim()[0].toUpperCase() + v.gender.trim().slice(1).toLowerCase()) as Candidate['gender'],
        dob: parseDate(v.dob) ?? undefined,
        clientName: clients.find((c) => c.toLowerCase() === v.client.trim().toLowerCase()) ?? v.client.trim(),
        designation: v.designation.trim(),
        workLocation: v.location.trim(),
        dateOfJoining: parseDate(v.doj) ?? undefined,
        recruiterName: v.recruiter.trim() || actor.name,
        registrationDate: new Date().toISOString().slice(0, 10),
        joiningStatus: 'Yet to Join',
      };
    });
    onImportCandidates(payload);

    const clientNames = Array.from(new Set(payload.map((p) => p.clientName)));
    const log: UploadLog = {
      id: `BATCH-2026-${String(Math.max(903, ...history.map((h) => Number(h.id.split('-').pop()) || 0)) + 1).padStart(3, '0')}`,
      importTypeId: 'candidate-registration',
      importTypeName: 'Candidate Registration',
      category: 'Candidates',
      fileName: file.name,
      clientOrEntity: clientNames.length === 1 ? clientNames[0]! : `${clientNames.length} clients`,
      uploadedBy: actor.name,
      uploadedOn: nowLabel(),
      totalRows: rows.length,
      insertedRows: validRows.length,
      failedRows: badRows.length,
      status: badRows.length ? 'Partially Completed' : 'Completed',
      failedRowData: badRows.length ? badRows : undefined,
    };
    saveHistory([log, ...history]);
    onShowToast(
      badRows.length
        ? `${validRows.length} candidates added to the Candidate List. ${badRows.length} rows need fixing. Download the error sheet from Import History.`
        : `${validRows.length} candidates added to the Candidate List.`
    );
    handleClear();
  };

  const filterTabs: { id: RowFilter; label: string; count: number }[] = [
    { id: 'all', label: 'All Rows', count: rows.length },
    { id: 'valid', label: 'Ready to Import', count: validRows.length },
    { id: 'errors', label: 'With Errors', count: badRows.length },
  ];

  return (
    <div className="flex flex-col min-h-full">
      <PageHeader
        leading={
          <button
            type="button"
            onClick={onBack}
            title="Back to Candidate List"
            aria-label="Back to Candidate List"
            className="cc-btn cc-btn-secondary !w-9 !h-9 !p-0 justify-center rounded-xl shrink-0"
          >
            <ArrowLeft className="w-4 h-4" />
          </button>
        }
        title="Candidate Bulk Upload"
        subtitle="Upload many candidates at once from an Excel or CSV file"
      />

      <PageBody>
        {/* Upload */}
        <SectionCard
          title="Upload Filled Excel / CSV File"
          subtitle="Accepted formats: .xlsx, .csv · Max file size: 10 MB · Header row must match the template"
          action={
            <button type="button" onClick={handleDownloadSample} className="cc-btn cc-btn-tone tone-info">
              <FileSpreadsheet className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">Download Sample Excel Format</span>
              <span className="sm:hidden">Sample Excel</span>
            </button>
          }
        >
          <input
            ref={fileInputRef}
            type="file"
            accept=".xlsx,.xls,.csv"
            className="hidden"
            onChange={(e) => handleFile(e.target.files?.[0])}
          />

          {!file ? (
            <div
              role="button"
              tabIndex={0}
              aria-label="Upload candidate file"
              onClick={() => !reading && fileInputRef.current?.click()}
              onKeyDown={(e) => {
                if (e.key === 'Enter' || e.key === ' ') {
                  e.preventDefault();
                  fileInputRef.current?.click();
                }
              }}
              onDragOver={(e) => {
                e.preventDefault();
                setDragOver(true);
              }}
              onDragLeave={() => setDragOver(false)}
              onDrop={(e) => {
                e.preventDefault();
                setDragOver(false);
                handleFile(e.dataTransfer.files?.[0]);
              }}
              className={`cc-dropzone ${dragOver ? '!border-[var(--cc-accent)] !bg-[var(--cc-accent-soft)]' : ''}`}
            >
              <span className="cc-accent-chip w-12 h-12 rounded-full flex items-center justify-center">
                {reading ? <Loader2 className="w-6 h-6 animate-spin" /> : <UploadCloud className="w-6 h-6" />}
              </span>
              <div>
                <p className="cc-title text-xs font-bold">{reading ? 'Reading your file…' : 'Click to browse or drag and drop your spreadsheet here'}</p>
                <p className="cc-muted text-[11px] mt-1">Microsoft Excel (.xlsx) and Comma-Separated Values (.csv)</p>
              </div>
              <div className="cc-muted flex items-center gap-2 text-[10px] font-mono">
                <span>Standard UTF-8 Encoding</span>
                <span>·</span>
                <span>Header Row 1 Required</span>
              </div>
            </div>
          ) : (
            <div className="cc-callout tone-info !items-center justify-between flex-col sm:flex-row !gap-4 !p-4">
              <div className="flex items-center gap-3 min-w-0 self-start sm:self-auto">
                <span className="tone-good tone-chip w-10 h-10 rounded-lg flex items-center justify-center shrink-0">
                  <FileSpreadsheet className="w-5 h-5" />
                </span>
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <h4 className="cc-title text-xs font-bold font-mono break-all">{file.name}</h4>
                    {file.demo && <Chip tone="info" className="rounded uppercase tracking-wider !text-[9px]">Sample</Chip>}
                  </div>
                  <div className="cc-muted flex flex-wrap items-center gap-x-3 gap-y-0.5 text-[11px] mt-0.5">
                    <span>Size: <strong className="cc-text">{file.size}</strong></span>
                    <span>Rows: <strong className="cc-title">{rows.length}</strong></span>
                    <span>Uploaded: <strong className="cc-text">Just now</strong></span>
                  </div>
                </div>
              </div>
              <div className="flex items-center gap-2 self-start sm:self-auto">
                <button type="button" onClick={() => fileInputRef.current?.click()} className="cc-btn cc-btn-secondary">
                  <RefreshCw className="w-3.5 h-3.5" />
                  <span>Upload Corrected File</span>
                </button>
                <button type="button" onClick={handleClear} className="cc-btn cc-btn-secondary" aria-label="Remove file">
                  <X className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
          )}

          {fileError && (
            <div className="cc-callout tone-bad mt-3" role="alert">
              <XCircle className="w-4 h-4 shrink-0" />
              <span className="text-xs">{fileError}</span>
            </div>
          )}
        </SectionCard>

        {/* Uploaded data */}
        {file && (
          <SectionCard
            title="Uploaded Data"
            subtitle="Every row is checked before import. Cells in red have a problem. Hover a red cell to see why."
            action={
              <div className="flex flex-wrap items-center gap-2">
                {badRows.length > 0 && (
                  <button type="button" onClick={() => handleDownloadErrors(badRows, file.name)} className="cc-btn cc-btn-tone tone-bad">
                    <Download className="w-3.5 h-3.5" />
                    <span>Download Error Sheet</span>
                  </button>
                )}
                <button type="button" disabled={!validRows.length} onClick={handleImport} className="cc-btn cc-btn-primary disabled:opacity-50 disabled:cursor-not-allowed">
                  <CheckCircle2 className="w-3.5 h-3.5" />
                  <span>Import {validRows.length} Valid Row{validRows.length === 1 ? '' : 's'}</span>
                </button>
              </div>
            }
          >
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 mb-4">
              {[
                { label: 'Total Rows', value: rows.length, tone: 'info' },
                { label: 'Ready to Import', value: validRows.length, tone: 'good' },
                { label: 'Rows with Errors', value: badRows.length, tone: badRows.length ? 'bad' : 'neutral' },
                { label: 'Cells to Fix', value: badCells, tone: badCells ? 'bad' : 'neutral' },
              ].map((s) => (
                <div key={s.label} className="rounded-xl border border-[var(--cc-divider)] px-4 py-3">
                  <p className="cc-muted text-[11px] font-semibold">{s.label}</p>
                  <p className={`text-2xl font-bold mt-0.5 tone-${s.tone} ${s.tone === 'neutral' ? 'cc-title' : 'tone-text'}`}>{s.value}</p>
                </div>
              ))}
            </div>

            {badRows.length > 0 && (
              <div className="cc-callout tone-warn mb-4">
                <Info className="w-4 h-4 shrink-0" />
                <div className="text-xs leading-relaxed">
                  <strong>{badRows.length} row{badRows.length === 1 ? '' : 's'} can't be imported yet.</strong> Click{' '}
                  <strong>Download Error Sheet</strong> to get an Excel file with only these rows, where each wrong cell is
                  marked in red and the last column says what to fix. Correct the red cells, then click{' '}
                  <strong>Upload Corrected File</strong>. You can import the {validRows.length} valid row{validRows.length === 1 ? '' : 's'} now or after.
                </div>
              </div>
            )}

            <div className="cc-tabs mb-3" role="tablist" aria-label="Filter rows">
              {filterTabs.map((t) => (
                <button
                  key={t.id}
                  type="button"
                  role="tab"
                  aria-selected={filter === t.id}
                  onClick={() => setFilter(t.id)}
                  className={`cc-tab ${filter === t.id ? 'cc-tab-active' : ''}`}
                >
                  {t.label} <span className="cc-muted ml-1 font-mono">{t.count}</span>
                </button>
              ))}
            </div>

            {shownRows.length ? (
              <div className="cc-table-wrap max-h-[28rem] overflow-auto overscroll-contain [&_thead_th]:sticky [&_thead_th]:top-0 [&_thead_th]:z-[1]">
                <table className="cc-table">
                  <thead>
                    <tr>
                      <th className="whitespace-nowrap">Row</th>
                      <th className="whitespace-nowrap">Status</th>
                      {COLUMNS.map((c) => (
                        <th key={c.key} className="whitespace-nowrap">
                          {c.header}
                          {c.required && <span className="tone-bad tone-text ml-0.5">*</span>}
                        </th>
                      ))}
                      <th className="whitespace-nowrap">Issues</th>
                    </tr>
                  </thead>
                  <tbody>
                    {shownRows.map((r) => {
                      const n = errorCount(r);
                      return (
                        <tr key={r.rowNo}>
                          <td className="cc-muted font-mono text-[11px]">{r.rowNo}</td>
                          <td>
                            {n ? (
                              <Chip tone="bad" className="gap-1 rounded-full"><AlertTriangle className="w-3 h-3" />{n} error{n > 1 ? 's' : ''}</Chip>
                            ) : (
                              <Chip tone="good" className="gap-1 rounded-full"><CheckCircle2 className="w-3 h-3" />Valid</Chip>
                            )}
                          </td>
                          {COLUMNS.map((c) => {
                            const err = r.errors[c.key];
                            return (
                              <td
                                key={c.key}
                                title={err}
                                className={`whitespace-nowrap text-xs ${err ? 'tone-bad tone-chip !rounded-none font-semibold' : ''}`}
                              >
                                {r.values[c.key] || (err ? <span className="italic opacity-80">(empty)</span> : <span className="cc-muted">-</span>)}
                              </td>
                            );
                          })}
                          <td className="text-[11px] min-w-[260px]">
                            {n ? (
                              <ul className="tone-bad tone-text space-y-0.5">
                                {COLUMNS.filter((c) => r.errors[c.key]).map((c) => (
                                  <li key={c.key}>
                                    <strong>{c.header}:</strong> {r.errors[c.key]}
                                  </li>
                                ))}
                              </ul>
                            ) : (
                              <span className="cc-muted">None</span>
                            )}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            ) : (
              <p className="cc-muted text-xs py-6 text-center">
                {filter === 'errors' ? 'No rows have errors. Everything is ready to import.' : 'No rows are ready to import yet.'}
              </p>
            )}
          </SectionCard>
        )}

        {/* History */}
        <SectionCard
          title="Import Data History"
          subtitle="Past candidate uploads, how many rows went in, and the error sheet for rows that failed"
          action={<span className="cc-muted text-[11px] font-mono whitespace-nowrap">{history.length} Total Batches Recorded</span>}
        >
          {history.length ? (
            <div className="cc-table-wrap">
              <table className="cc-table">
                <thead>
                  <tr>
                    <th>Batch ID</th>
                    <th>File Name</th>
                    <th>Client / Scope</th>
                    <th>Uploaded By</th>
                    <th>Uploaded On</th>
                    <th className="text-right">Total Rows</th>
                    <th className="text-right">Inserted</th>
                    <th className="text-right">Failed</th>
                    <th>Status</th>
                    <th className="text-right">Action</th>
                  </tr>
                </thead>
                <tbody>
                  {history.map((log) => (
                    <tr key={log.id}>
                      <td className="cc-title font-mono font-medium whitespace-nowrap">{log.id}</td>
                      <td className="font-mono text-[11px] max-w-[220px] truncate" title={log.fileName}>{log.fileName}</td>
                      <td className="whitespace-nowrap">{log.clientOrEntity}</td>
                      <td className="whitespace-nowrap">{log.uploadedBy}</td>
                      <td className="cc-muted text-[11px] whitespace-nowrap">{log.uploadedOn}</td>
                      <td className="cc-title text-right font-mono font-semibold">{log.totalRows}</td>
                      <td className="tone-good tone-text text-right font-mono font-semibold">{log.insertedRows}</td>
                      <td className={`text-right font-mono ${log.failedRows > 0 ? 'tone-bad tone-text font-bold' : 'cc-muted'}`}>{log.failedRows}</td>
                      <td><ImportStatusChip status={log.status} /></td>
                      <td className="text-right whitespace-nowrap">
                        {log.failedRowData?.length ? (
                          <button
                            type="button"
                            onClick={() => handleDownloadErrors(log.failedRowData!, log.fileName)}
                            className="tone-bad tone-text px-2.5 py-1 text-xs font-semibold rounded-md inline-flex items-center gap-1 hover:underline"
                          >
                            <Download className="w-3 h-3" />
                            <span>Error Sheet</span>
                          </button>
                        ) : (
                          <span className="cc-muted text-[11px] font-mono">No Errors</span>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : (
            <p className="cc-muted text-xs py-6 text-center">No uploads yet. Upload a file above to create the first batch.</p>
          )}
        </SectionCard>
      </PageBody>
    </div>
  );
};
