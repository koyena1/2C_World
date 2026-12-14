import type { ImportContextField, ImportTypeDefinition, TemplateColumn } from './mockBulkImportData';

/**
 * Bulk Statutory & Data Updates: the "update existing candidates from a sheet" imports
 * (UAN, ESIC, CTC, Status & LWD, End of Contract, Client Code, Emp Code, PF Amount); this is the Dev HRMS "Manage Stat Module".
 * Each is keyed on the employee code and changes one field group on candidates that already exist.
 */

const CLIENT_FIELD: ImportContextField = {
  key: 'client',
  label: 'Client Account',
  type: 'select',
  options: ['All Clients', '2COMS Services', 'Tata Consultancy Services', 'Flipkart Internet Pvt Ltd', 'Tech Mahindra'],
  defaultValue: 'All Clients',
  required: true,
  helperText: 'Rows for employees of other clients are rejected.',
};

interface Spec {
  id: string;
  name: string;
  shortName: string;
  description: string;
  badge: string;
  file: string;
  /** Columns after Employee_Code. */
  cols: { key: string; name: string; type: TemplateColumn['type']; sample: string; description: string; rule: string; required?: boolean }[];
  guidelines: string[];
  error?: { row: number; identifier: string; field: string; value: string; reason: string; fix: string };
  ok: number;
  err: number;
}

const build = (s: Spec): ImportTypeDefinition => {
  const empCol: TemplateColumn = { name: 'Employee Code', key: 'Employee_Code', type: 'Text', required: true, sample: 'ED4495', description: 'Existing employee code of the candidate to update', validationRule: 'Must match an existing candidate' };
  const columns: TemplateColumn[] = [
    empCol,
    ...s.cols.map((c) => ({ name: c.name, key: c.key, type: c.type, required: c.required ?? true, sample: c.sample, description: c.description, validationRule: c.rule })),
  ];
  return {
    id: s.id,
    name: s.name,
    shortName: s.shortName,
    category: 'Statutory & Data Updates',
    description: s.description,
    badge: s.badge,
    iconName: 'FileSpreadsheet',
    templateFileName: s.file,
    supportedFileFormats: ['.xlsx', '.csv'],
    templateHeaders: columns.map((c) => c.key),
    sampleRows: [Object.fromEntries(columns.map((c) => [c.key, c.sample]))],
    columns,
    contextFields: [CLIENT_FIELD],
    guidelines: s.guidelines,
    mockErrors: s.error
      ? [{ row: s.error.row, identifier: s.error.identifier, field: s.error.field, value: s.error.value, reason: s.error.reason, severity: 'Critical', suggestedFix: s.error.fix }]
      : [],
    defaultSuccessCount: s.ok,
    defaultErrorCount: s.err,
    defaultWarningCount: 0,
  };
};

export const STATUTORY_IMPORT_TYPES: ImportTypeDefinition[] = [
  build({
    id: 'uan-bulk-update',
    name: 'UAN Bulk Update',
    shortName: 'UAN Update',
    description: 'Update the Universal Account Number (UAN) of many candidates at once, for example after the PF portal generates numbers in bulk.',
    badge: 'Statutory',
    file: 'Template_UAN_Bulk_Update.xlsx',
    cols: [
      { key: 'UAN', name: 'UAN', type: 'Text', sample: '101234567890', description: '12-digit UAN', rule: 'Exactly 12 digits' },
      { key: 'UAN_Remark', name: 'UAN Remark', type: 'Text', sample: 'Generated on portal', description: 'Optional note', rule: 'Max 100 chars', required: false },
    ],
    guidelines: ['A UAN already linked to another candidate is rejected as a duplicate.', 'Updating a UAN moves the candidate out of the UAN Pending list in Compliance.'],
    error: { row: 7, identifier: 'ED7013', field: 'UAN', value: '1012345', reason: 'UAN must be exactly 12 digits.', fix: 'Enter the full 12-digit UAN' },
    ok: 118,
    err: 1,
  }),
  build({
    id: 'esic-bulk-update',
    name: 'ESIC Bulk Update',
    shortName: 'ESIC Update',
    description: 'Update the ESIC insurance number of many candidates at once from the ESIC portal export.',
    badge: 'Statutory',
    file: 'Template_ESIC_Bulk_Update.xlsx',
    cols: [
      { key: 'ESIC_Number', name: 'ESIC Number', type: 'Text', sample: '3312345678901234', description: '17-digit ESIC IP number', rule: '10 to 17 digits' },
      { key: 'ESIC_Remark', name: 'ESIC Remark', type: 'Text', sample: 'IP number issued', description: 'Optional note', rule: 'Max 100 chars', required: false },
    ],
    guidelines: ['Candidates whose gross is above the ESIC wage ceiling are flagged as a warning.', 'A duplicate ESIC number is rejected.'],
    ok: 74,
    err: 0,
  }),
  build({
    id: 'ctc-bulk-update',
    name: 'CTC Bulk Update',
    shortName: 'CTC Update',
    description: 'Revise the CTC and monthly gross of many candidates from one sheet.',
    badge: 'Compensation',
    file: 'Template_CTC_Bulk_Update.xlsx',
    cols: [
      { key: 'Annual_CTC', name: 'Annual CTC', type: 'Number', sample: '480000', description: 'Annual cost to company in INR', rule: 'Greater than 0' },
      { key: 'Monthly_Gross', name: 'Monthly Gross', type: 'Number', sample: '36000', description: 'Monthly gross salary in INR', rule: 'Not more than CTC / 12' },
      { key: 'Effective_From', name: 'Effective From', type: 'Date', sample: '2026-12-01', description: 'Date the new CTC applies from', rule: 'YYYY-MM-DD' },
    ],
    guidelines: ['Monthly gross cannot exceed Annual CTC divided by 12.', 'Changes are logged in the candidate timeline with the uploader name.'],
    error: { row: 12, identifier: 'ED3265', field: 'Monthly_Gross', value: '60000', reason: 'Monthly gross (60,000) is more than CTC / 12 (40,000).', fix: 'Correct the gross or the annual CTC' },
    ok: 52,
    err: 1,
  }),
  build({
    id: 'status-lwd-bulk-update',
    name: 'Status & LWD Bulk Update',
    shortName: 'Status & LWD',
    description: 'Change the candidate status and last working date (LWD) of many candidates, for example when a batch resigns or is terminated.',
    badge: 'Lifecycle',
    file: 'Template_Status_LWD_Bulk_Update.xlsx',
    cols: [
      { key: 'Candidate_Status', name: 'Candidate Status', type: 'Enum', sample: 'Resigned', description: 'New status', rule: 'Joined, Resigned, Terminated, Absconded, Contract Ended' },
      { key: 'Last_Working_Date', name: 'Last Working Date', type: 'Date', sample: '2026-12-31', description: 'Last day of work', rule: 'YYYY-MM-DD, not before date of joining' },
    ],
    guidelines: ['A last working date before the date of joining is rejected.', 'Setting an exit status starts the exit checklist in Contract & Exit.'],
    error: { row: 4, identifier: 'ED5400', field: 'Last_Working_Date', value: '2026-01-02', reason: 'Last working date is before the date of joining (2026-03-10).', fix: 'Use a date on or after the date of joining' },
    ok: 33,
    err: 1,
  }),
  build({
    id: 'end-of-contract-bulk-update',
    name: 'End of Contract Update',
    shortName: 'End of Contract',
    description: 'Set or extend the end-of-contract date of many contract candidates at once.',
    badge: 'Contract',
    file: 'Template_End_Of_Contract_Update.xlsx',
    cols: [
      { key: 'End_Of_Contract_Date', name: 'End of Contract Date', type: 'Date', sample: '2027-03-31', description: 'New end-of-contract date', rule: 'YYYY-MM-DD, after date of joining' },
    ],
    guidelines: ['Contract Closure alerts in Contract & Exit use the new date straight away.'],
    ok: 61,
    err: 0,
  }),
  build({
    id: 'client-code-bulk-update',
    name: 'Candidate Client Code Update',
    shortName: 'Client Code',
    description: 'Update the code a client uses for each candidate (client employee or candidate id).',
    badge: 'Identity',
    file: 'Template_Candidate_Client_Code_Update.xlsx',
    cols: [{ key: 'Client_Candidate_Code', name: 'Client Candidate Code', type: 'Text', sample: 'TCS-998812', description: 'Code assigned by the client', rule: 'Unique within the client' }],
    guidelines: ['The client code must be unique inside the same client.'],
    ok: 88,
    err: 0,
  }),
  build({
    id: 'emp-code-bulk-update',
    name: 'Emp Code Bulk Update',
    shortName: 'Emp Code',
    description: 'Replace the employee code of many candidates at once, for example after the client re-issues codes.',
    badge: 'Identity',
    file: 'Template_Emp_Code_Bulk_Update.xlsx',
    cols: [{ key: 'New_Employee_Code', name: 'New Employee Code', type: 'Text', sample: 'ED5001', description: 'Employee code to set for the candidate', rule: 'Unique across all candidates' }],
    guidelines: ['The new employee code must not already belong to another candidate.', 'The Employee Code column holds the current code; New Employee Code holds the replacement.'],
    error: { row: 6, identifier: 'ED0412', field: 'New_Employee_Code', value: 'ED4495', reason: 'This employee code is already used by another candidate.', fix: 'Use an unused employee code' },
    ok: 52,
    err: 1,
  }),
  build({
    id: 'pf-amount-bulk-update',
    name: 'PF Amount Bulk Update',
    shortName: 'PF Amount',
    description: 'Update the monthly PF amount of many candidates, with PF applicability.',
    badge: 'Statutory',
    file: 'Template_PF_Amount_Bulk_Update.xlsx',
    cols: [
      { key: 'PF_Applicable', name: 'PF Applicable', type: 'Boolean', sample: 'Yes', description: 'Whether PF applies', rule: 'Yes or No' },
      { key: 'PF_Amount', name: 'PF Amount', type: 'Number', sample: '1800', description: 'Monthly employee PF in INR', rule: 'Zero when PF Applicable is No' },
    ],
    guidelines: ['PF Amount must be 0 when PF Applicable is No.'],
    error: { row: 9, identifier: 'ED0924', field: 'PF_Amount', value: '1800', reason: 'PF Applicable is No but PF Amount is not 0.', fix: 'Set PF Amount to 0 or PF Applicable to Yes' },
    ok: 40,
    err: 1,
  }),
];
