import { createListStore } from './listStore';

const kyc = (c, t) => c.kycRecords.find((r) => r.documentType === t);

export const BASE_COLUMNS = [
  { key: 'name', label: 'Candidate name', get: (c) => `${c.firstName} ${c.lastName}`.trim() },
  { key: 'client', label: 'Client name', get: (c) => c.clientName },
  { key: 'empCode', label: 'Emp code', get: (c) => c.userId },
  { key: 'clientCode', label: 'Client cand code', get: (c) => c.clientCandidateCode ?? '' },
];

export const TASK_FIELDS = [
  { key: 'firstName', label: 'First name', get: (c) => c.firstName },
  { key: 'lastName', label: 'Last name', get: (c) => c.lastName },
  { key: 'email', label: 'Email', get: (c) => c.email },
  { key: 'contact', label: 'Contact', get: (c) => c.phone },
  { key: 'dob', label: 'Dob', get: (c) => c.dob },
  { key: 'qualification', label: 'Highest qualification', get: (c) => c.highestQualification },
  { key: 'blood', label: 'Blood grp', get: (c) => c.bloodGroup },
  { key: 'gender', label: 'Gender', get: (c) => c.gender },
  { key: 'marital', label: 'Marital status', get: (c) => c.maritalStatus },
  { key: 'emergency', label: 'Emrg cont no', get: (c) => c.emergencyContact },
  { key: 'doi', label: 'Doi (interview)', get: (c) => c.dateOfInterview },
  { key: 'doj', label: 'Doj', get: (c) => c.dateOfJoining },
  { key: 'eof', label: 'Eof (end of contract)', get: (c) => c.endOfContract ?? '' },
  { key: 'department', label: 'Department', get: (c) => c.department },
  { key: 'designation', label: 'Designation', get: (c) => c.designation },
  { key: 'gross', label: 'Gross (monthly)', get: (c) => (c.grossSalaryMonthly ? String(c.grossSalaryMonthly) : '') },
  { key: 'status', label: 'Candidate status', get: (c) => c.candidateStatus ?? c.joiningStatus },
  { key: 'aadhaar', label: 'Aadhaar no', get: (c) => kyc(c, 'Aadhaar')?.documentNumber ?? '' },
  { key: 'pan', label: 'Pan no', get: (c) => kyc(c, 'PAN')?.documentNumber ?? '' },
  { key: 'uan', label: 'Uan no', get: (c) => kyc(c, 'UAN')?.documentNumber ?? '' },
  { key: 'bank', label: 'Bank name', get: (c) => c.bankName },
  { key: 'account', label: 'Account no', get: (c) => c.accountNumber },
  { key: 'ifsc', label: 'Ifsc code', get: (c) => c.ifscCode },
  { key: 'branch', label: 'Bank branch', get: (c) => c.branchName },
  { key: 'source', label: 'Candidate src', get: (c) => c.source },
  { key: 'recruiter', label: 'Recruiter', get: (c) => c.recruiterName },
  { key: 'created', label: 'Created at', get: (c) => c.registrationDate },
];

const hasDoc = (c, t) => kyc(c, t)?.documentAvailability === 'Document Uploaded';
const hasNo = (c, t) => !!kyc(c, t)?.documentNumber;
const docNamed = (c, re) => c.documents.some((d) => re.test(d.name) && d.status !== 'Rejected');

/** Document groups (Dev "Group List"): a candidate is Completed for a group when everything in it is on file. */
export const TASK_DOC_GROUPS = [
  { key: 'aadhar_doc_and_no', label: 'Aadhaar document and number', done: (c) => hasDoc(c, 'Aadhaar') && hasNo(c, 'Aadhaar') },
  { key: 'aadhaar_no_only', label: 'Aadhaar number only', done: (c) => hasNo(c, 'Aadhaar') },
  { key: 'aadhaar_doc_only', label: 'Aadhaar document only', done: (c) => hasDoc(c, 'Aadhaar') },
  { key: 'pan_doc_and_no', label: 'PAN document and number', done: (c) => hasDoc(c, 'PAN') && hasNo(c, 'PAN') },
  { key: 'pan_no_only', label: 'PAN number only', done: (c) => hasNo(c, 'PAN') },
  { key: 'pan_doc_only', label: 'PAN document only', done: (c) => hasDoc(c, 'PAN') },
  { key: 'uan_no_only', label: 'UAN number only', done: (c) => hasNo(c, 'UAN') },
  { key: 'bank_details', label: 'Bank details', done: (c) => !!(c.accountNumber && c.ifscCode && c.bankName) },
  { key: 'bank_passbook_doc', label: 'Bank passbook document', done: (c) => hasDoc(c, 'Bank') },
  { key: 'emergency_contact', label: 'Emergency contact', done: (c) => !!c.emergencyContact },
  { key: 'blood_group', label: 'Blood group', done: (c) => !!c.bloodGroup },
  { key: 'form_11_doc_only', label: 'Form 11 document only', done: (c) => docNamed(c, /form.?11/i) },
  { key: 'offer_letter_ack', label: 'Offer letter acknowledgement', done: (c) => c.letters.some((l) => l.status === 'Accepted') },
];

export const OPERATORS = ['=', '!=', '>', '<', '>=', '<='];

export const ALL_COLUMNS = [...BASE_COLUMNS, ...TASK_FIELDS];
const colOf = (key) => ALL_COLUMNS.find((f) => f.key === key);

const compare = (a, op, b) => {
  const na = Number(a);
  const nb = Number(b);
  const numeric = a !== '' && b !== '' && !Number.isNaN(na) && !Number.isNaN(nb);
  const x = numeric ? na : a.toLowerCase();
  const y = numeric ? nb : b.toLowerCase();
  switch (op) {
    case '=': return x === y;
    case '!=': return x !== y;
    case '>': return x > y;
    case '<': return x < y;
    case '>=': return x >= y;
    default: return x <= y;
  }
};

export const applyFilters = (candidates, filters) =>
  candidates.filter((c) => filters.every((f) => { const col = colOf(f.column); return !col || !f.value.trim() || compare(col.get(c), f.operator, f.value.trim()); }));

/** Candidate is Completed when every chosen field has a value and every chosen document group is on file. */
export const isDone = (c, columns, docs) =>
  columns.every((k) => !!colOf(k)?.get(c)) && docs.every((k) => TASK_DOC_GROUPS.find((g) => g.key === k)?.done(c) ?? true);

export const TASK_USERS = ['Ananya (Ops Lead)', 'Vikram (Client HR)', 'Meera Nair (HRBP)', 'Rohit Sen (Compliance)', 'Niladri Dutta', 'Kamalika Banerjee'];
export const ME = 'Ananya (Ops Lead)';

export const taskStore = createListStore([
  { id: 'TK-0042', title: 'UAN Missing: joined this quarter', description: 'Collect UAN numbers for candidates who have joined.', start: '2026-12-01', end: '2026-12-20', priority: 'Priority 1', assignee: 'Kamalika Banerjee', allocatedBy: ME, columns: ['uan'], docs: ['uan_no_only'], filters: [{ column: 'status', operator: '=', value: 'Joined' }], candidateIds: null },
  { id: 'TK-0041', title: 'Bank details pending', description: 'Fill bank details and passbook for new joiners.', start: '2026-12-05', end: '2026-12-15', priority: 'Priority 1', assignee: 'Niladri Dutta', allocatedBy: ME, columns: ['bank', 'account', 'ifsc'], docs: ['bank_details', 'bank_passbook_doc'], filters: [{ column: 'status', operator: '!=', value: 'Dropout' }], candidateIds: null },
  { id: 'TK-0040', title: 'Emergency contact and blood group', description: 'Update personal safety details.', start: '2026-11-20', end: '2026-12-02', priority: 'Priority 2', assignee: 'Meera Nair (HRBP)', allocatedBy: 'Vikram (Client HR)', columns: ['blood', 'emergency'], docs: ['emergency_contact', 'blood_group'], filters: [{ column: 'client', operator: '=', value: 'Tata Consultancy Services' }], candidateIds: null },
]);
