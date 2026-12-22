export const DOCUMENT_SIZE_RULES = [
  { id: 'aadhaar', docType: 'Aadhaar', formats: ['PDF', 'JPG', 'PNG'], maxMb: 2 },
  { id: 'pan', docType: 'PAN', formats: ['PDF', 'JPG', 'PNG'], maxMb: 2 },
  { id: 'bank', docType: 'Bank proof', formats: ['PDF', 'JPG', 'PNG'], maxMb: 2 },
  { id: 'education', docType: 'Education certificate', formats: ['PDF'], maxMb: 5 },
  { id: 'experience', docType: 'Experience letter', formats: ['PDF'], maxMb: 5 },
  { id: 'photo', docType: 'Passport photo', formats: ['JPG', 'PNG'], maxMb: 1 },
  { id: 'signature', docType: 'Signature', formats: ['JPG', 'PNG'], maxMb: 1 },
  { id: 'bulk', docType: 'Bulk import file', formats: ['XLSX', 'CSV'], maxMb: 10 },
];
