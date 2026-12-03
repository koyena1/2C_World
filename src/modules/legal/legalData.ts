import { addDaysIso, todayIso } from '../../utils/today';
import type { AgreementDocument } from '../contracts/contractsData';

/** Legal & Tax Entities: types, constants, validators and demo data (frontend only, API-ready). */

export type EntityType = 'Private Limited' | 'Public Limited' | 'One Person Company' | 'LLP' | 'Partnership' | 'Proprietorship' | 'Trust / Society';
export const ENTITY_TYPES: EntityType[] = ['Private Limited', 'Public Limited', 'One Person Company', 'LLP', 'Partnership', 'Proprietorship', 'Trust / Society'];

/** Fourth letter of a PAN tells the holder's status; it must agree with the entity type. */
export const PAN_HOLDER: Record<EntityType, { letter: string; label: string }> = {
  'Private Limited': { letter: 'C', label: 'company' },
  'Public Limited': { letter: 'C', label: 'company' },
  'One Person Company': { letter: 'C', label: 'company' },
  LLP: { letter: 'F', label: 'firm / LLP' },
  Partnership: { letter: 'F', label: 'firm / LLP' },
  Proprietorship: { letter: 'P', label: 'individual' },
  'Trust / Society': { letter: 'T', label: 'trust' },
};

/** CIN is issued to companies only. */
export const needsCin = (t: EntityType) => t === 'Private Limited' || t === 'Public Limited' || t === 'One Person Company';

export type Lifecycle = 'Active' | 'Inactive';
export type GstRegistrationType = 'Regular' | 'Composition' | 'SEZ Unit' | 'Input Service Distributor';
export const GST_REG_TYPES: GstRegistrationType[] = ['Regular', 'Composition', 'SEZ Unit', 'Input Service Distributor'];

export interface Gstin {
  id: string;
  state: string;
  gstin: string;
  tradeName: string;
  registrationType: GstRegistrationType;
  address: string;
  registeredOn: string;
  status: Lifecycle;
}

export interface LegalEntity {
  id: string;
  name: string;
  type: EntityType;
  pan: string;
  tan: string;
  cin: string;
  address: string;
  state: string;
  city: string;
  pincode: string;
  sez: boolean;
  stpi: boolean;
  status: Lifecycle;
  gstins: Gstin[];
  createdOn: string;
}

export type RegistrationType = 'CLRA' | 'PF' | 'ESIC' | 'NAPS';
export const REGISTRATION_TYPES: RegistrationType[] = ['CLRA', 'PF', 'ESIC', 'NAPS'];

export const REG_INFO: Record<RegistrationType, { full: string; label: string; hint: string; example: string; pattern: RegExp; validity: 'required' | 'optional' }> = {
  CLRA: {
    full: 'CLRA Licence',
    label: 'CLRA registration number',
    hint: 'Contract Labour (Regulation & Abolition) Act licence, 6 to 30 letters, digits, / or -',
    example: 'ALC/MUM/CLRA/2025/04821',
    pattern: /^[A-Z0-9][A-Z0-9/-]{5,29}$/,
    validity: 'required',
  },
  PF: {
    full: 'EPF Establishment Code',
    label: 'PF registration code',
    hint: 'Regional office (5 letters), establishment (7 digits), extension (3 digits)',
    example: 'MHBAN1234567000',
    pattern: /^[A-Z]{5}\d{10}$/,
    validity: 'optional',
  },
  ESIC: {
    full: 'ESIC Employer Code',
    label: 'ESIC registration number',
    hint: '17 digit employer code',
    example: '31000123450000999',
    pattern: /^\d{17}$/,
    validity: 'optional',
  },
  NAPS: {
    full: 'NAPS Establishment ID',
    label: 'NAPS establishment ID',
    hint: 'E followed by 4 letters and 7 digits, from the apprenticeship portal',
    example: 'EMHMU0012345',
    pattern: /^E[A-Z]{4}\d{7}$/,
    validity: 'optional',
  },
};

export interface StatutoryRegistration {
  id: string;
  entityId: string;
  type: RegistrationType;
  number: string;
  state: string;
  city: string;
  establishmentName: string;
  issuedOn: string;
  validTill: string;
  status: Lifecycle;
  document?: AgreementDocument;
  remarks: string;
}

export type RegistrationState = 'Active' | 'Expiring Soon' | 'Expired' | 'Inactive';
export const REGISTRATION_STATES: RegistrationState[] = ['Active', 'Expiring Soon', 'Expired', 'Inactive'];
export const EXPIRY_WINDOW_DAYS = 60;

export type SeriesKind = 'Taxable' | 'NAPS';
export const SERIES_KINDS: SeriesKind[] = ['Taxable', 'NAPS'];
export type InvoiceCategory = 'Tax Invoice' | 'Proforma Invoice' | 'Credit Note' | 'Debit Note';
export const INVOICE_CATEGORIES: InvoiceCategory[] = ['Tax Invoice', 'Proforma Invoice', 'Credit Note', 'Debit Note'];
export type NumberFormat = 'PREFIX/FY/SEQ' | 'PREFIX-FY-SEQ' | 'FY/PREFIX/SEQ';
export const NUMBER_FORMATS: NumberFormat[] = ['PREFIX/FY/SEQ', 'PREFIX-FY-SEQ', 'FY/PREFIX/SEQ'];

export interface InvoiceSeries {
  id: string;
  entityId: string;
  gstinId: string;
  kind: SeriesKind;
  category: InvoiceCategory;
  prefix: string;
  format: NumberFormat;
  padding: number;
  startNumber: number;
  /** The next number that will be issued. */
  currentSeq: number;
  /** "2026-27" */
  financialYear: string;
  status: Lifecycle;
}

/** GST rule: an invoice number is at most 16 characters of letters, digits, "/" and "-". */
export const MAX_INVOICE_NO_LENGTH = 16;

/* ------------------------------------------------------------------ */
/* Formats                                                              */
/* ------------------------------------------------------------------ */

export const PAN_RE = /^[A-Z]{5}\d{4}[A-Z]$/;
export const TAN_RE = /^[A-Z]{4}\d{5}[A-Z]$/;
export const CIN_RE = /^[LU]\d{5}[A-Z]{2}\d{4}[A-Z]{3}\d{6}$/;
export const GSTIN_RE = /^\d{2}[A-Z]{5}\d{4}[A-Z][1-9A-Z]Z[0-9A-Z]$/;
export const PINCODE_RE = /^[1-9]\d{5}$/;

export const STATE_GST_CODE: Record<string, string> = {
  Delhi: '07',
  Haryana: '06',
  Rajasthan: '08',
  'Uttar Pradesh': '09',
  'West Bengal': '19',
  Odisha: '21',
  Gujarat: '24',
  Maharashtra: '27',
  Karnataka: '29',
  'Tamil Nadu': '33',
  Telangana: '36',
};

const CHECK_CHARS = '0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZ';
/** The 15th character of a GSTIN, calculated from the first 14. */
export const gstinCheckChar = (first14: string): string => {
  let sum = 0;
  for (let i = 0; i < 14; i += 1) {
    const v = CHECK_CHARS.indexOf(first14[i]) * (i % 2 === 0 ? 1 : 2);
    sum += Math.floor(v / 36) + (v % 36);
  }
  return CHECK_CHARS[(36 - (sum % 36)) % 36];
};
export const buildGstin = (stateCode: string, pan: string, entityNo = '1') => {
  const first14 = `${stateCode}${pan}${entityNo}Z`;
  return first14 + gstinCheckChar(first14);
};

/** "2026-27" for a date: the Indian financial year runs April to March. */
export const financialYearOf = (iso: string): string => {
  const y = Number(iso.slice(0, 4));
  const m = Number(iso.slice(5, 7));
  const start = m >= 4 ? y : y - 1;
  return `${start}-${String((start + 1) % 100).padStart(2, '0')}`;
};
export const currentFinancialYear = () => financialYearOf(todayIso());
export const nextFinancialYear = (fy: string) => {
  const y = Number(fy.slice(0, 4)) + 1;
  return `${y}-${String((y + 1) % 100).padStart(2, '0')}`;
};
export const FY_RE = /^(20\d{2})-(\d{2})$/;
export const isValidFinancialYear = (fy: string) => {
  const m = FY_RE.exec(fy);
  return !!m && (Number(m[1]) + 1) % 100 === Number(m[2]);
};
export const previousFinancialYear = (fy: string) => {
  const y = Number(fy.slice(0, 4)) - 1;
  return `${y}-${String((y + 1) % 100).padStart(2, '0')}`;
};
export const financialYearOptions = () => {
  const cur = currentFinancialYear();
  return [previousFinancialYear(cur), cur, nextFinancialYear(cur)];
};

/** Invoice number as it will be printed, e.g. INV/26-27/00042. */
export const formatInvoiceNo = (s: Pick<InvoiceSeries, 'prefix' | 'format' | 'padding' | 'financialYear'>, n: number): string => {
  const fy = `${s.financialYear.slice(2, 4)}-${s.financialYear.slice(5, 7)}`;
  const seq = String(n).padStart(s.padding, '0');
  const prefix = s.prefix.toUpperCase();
  if (s.format === 'PREFIX-FY-SEQ') return `${prefix}-${fy}-${seq}`;
  if (s.format === 'FY/PREFIX/SEQ') return `${fy}/${prefix}/${seq}`;
  return `${prefix}/${fy}/${seq}`;
};

export const registrationState = (r: StatutoryRegistration, today = todayIso()): RegistrationState => {
  if (r.status === 'Inactive') return 'Inactive';
  if (!r.validTill) return 'Active';
  if (today > r.validTill) return 'Expired';
  return r.validTill <= addDaysIso(today, EXPIRY_WINDOW_DAYS) ? 'Expiring Soon' : 'Active';
};

export const REGISTRATION_TONE: Record<RegistrationState, 'good' | 'warn' | 'bad' | 'muted'> = {
  Active: 'good',
  'Expiring Soon': 'warn',
  Expired: 'bad',
  Inactive: 'muted',
};

export const MAX_SERIES_NUMBER = 99_999_999;

/* ------------------------------------------------------------------ */
/* Demo data                                                            */
/* ------------------------------------------------------------------ */

const doc = (name: string, size: number, by: string, daysAgo: number): AgreementDocument => ({ name, size, uploadedOn: addDaysIso(todayIso(), -daysAgo), uploadedBy: by });

const gst = (id: string, state: string, pan: string, tradeName: string, address: string, registrationType: GstRegistrationType = 'Regular', status: Lifecycle = 'Active', registeredOn = '2019-07-01', entityNo = '1'): Gstin => ({
  id,
  state,
  gstin: buildGstin(STATE_GST_CODE[state], pan, entityNo),
  tradeName,
  registrationType,
  address,
  registeredOn,
  status,
});

const PAN_CONSULTING = 'AABCZ4521K';
const PAN_STAFFING = 'AAFFZ7788M';
const PAN_BUSINESS = 'AACCZ3345L';
const PAN_ACADEMY = 'AAGCJ6612P';
const PAN_LEGACY = 'AAFFL2210R';

export const INITIAL_ENTITIES: LegalEntity[] = [
  {
    id: 'le-consulting',
    name: '2COMS Consulting Pvt Ltd',
    type: 'Private Limited',
    pan: PAN_CONSULTING,
    tan: 'MUMZ12345B',
    cin: 'U74140MH2015PTC268734',
    address: 'Tower B, 14th Floor, Peninsula Business Park, Lower Parel',
    state: 'Maharashtra',
    city: 'Mumbai',
    pincode: '400013',
    sez: false,
    stpi: false,
    status: 'Active',
    createdOn: '2015-06-18',
    gstins: [
      gst('g-c-mh', 'Maharashtra', PAN_CONSULTING, '2COMS Consulting Pvt Ltd', 'Peninsula Business Park, Lower Parel, Mumbai 400013', 'Regular', 'Active', '2017-07-01'),
      gst('g-c-ka', 'Karnataka', PAN_CONSULTING, '2COMS Consulting Pvt Ltd', 'Embassy Tech Village, Outer Ring Road, Bengaluru 560103', 'Regular', 'Active', '2018-02-14'),
      gst('g-c-tg', 'Telangana', PAN_CONSULTING, '2COMS Consulting Pvt Ltd', 'Raheja Mindspace, HITEC City, Hyderabad 500081', 'Regular', 'Active', '2018-09-05'),
      gst('g-c-dl', 'Delhi', PAN_CONSULTING, '2COMS Consulting Pvt Ltd', 'Statesman House, Barakhamba Road, New Delhi 110001', 'Regular', 'Active', '2019-04-22'),
    ],
  },
  {
    id: 'le-staffing',
    name: '2COMS Staffing Services LLP',
    type: 'LLP',
    pan: PAN_STAFFING,
    tan: 'PNEZ23456C',
    cin: '',
    address: 'Office 502, Panchshil Tech Park, Viman Nagar',
    state: 'Maharashtra',
    city: 'Pune',
    pincode: '411014',
    sez: false,
    stpi: false,
    status: 'Active',
    createdOn: '2016-11-03',
    gstins: [
      gst('g-s-mh', 'Maharashtra', PAN_STAFFING, '2COMS Staffing Services LLP', 'Panchshil Tech Park, Viman Nagar, Pune 411014', 'Regular', 'Active', '2017-07-01'),
      gst('g-s-tn', 'Tamil Nadu', PAN_STAFFING, '2COMS Staffing Services LLP', 'Prestige Palladium, Anna Salai, Chennai 600006', 'Regular', 'Active', '2019-01-10'),
    ],
  },
  {
    id: 'le-business',
    name: '2COMS Business Solutions Pvt Ltd',
    type: 'Private Limited',
    pan: PAN_BUSINESS,
    tan: 'DELZ34567D',
    cin: 'U72900HR2018PTC074412',
    address: 'Plot 88, Sector 44, Cyber Park, Gurugram',
    state: 'Haryana',
    city: 'Gurugram',
    pincode: '122003',
    sez: false,
    stpi: true,
    status: 'Active',
    createdOn: '2018-03-27',
    gstins: [
      gst('g-b-hr', 'Haryana', PAN_BUSINESS, '2COMS Business Solutions Pvt Ltd', 'Cyber Park, Sector 44, Gurugram 122003', 'Regular', 'Active', '2018-08-01'),
      gst('g-b-up', 'Uttar Pradesh', PAN_BUSINESS, '2COMS Business Solutions Pvt Ltd', 'Logix Technova, Sector 132, Noida 201304', 'Regular', 'Active', '2020-02-11'),
      gst('g-b-ka', 'Karnataka', PAN_BUSINESS, '2COMS Business Solutions Pvt Ltd', 'Bagmane Constellation, Marathahalli, Bengaluru 560037', 'Regular', 'Inactive', '2020-10-19'),
    ],
  },
  {
    id: 'le-academy',
    name: 'Jobs Academy Pvt Ltd',
    type: 'Private Limited',
    pan: PAN_ACADEMY,
    tan: 'HYDJ45678E',
    cin: 'U80904TG2019PTC132906',
    address: 'Skill Park, Plot 12, Hardware Park, Shamshabad',
    state: 'Telangana',
    city: 'Hyderabad',
    pincode: '501218',
    sez: true,
    stpi: false,
    status: 'Active',
    createdOn: '2019-08-09',
    gstins: [
      gst('g-a-tg', 'Telangana', PAN_ACADEMY, 'Jobs Academy Pvt Ltd (SEZ Unit)', 'Skill Park, Hardware Park, Shamshabad, Hyderabad 501218', 'SEZ Unit', 'Active', '2019-12-02'),
      gst('g-a-gj', 'Gujarat', PAN_ACADEMY, 'Jobs Academy Pvt Ltd', 'GIFT City, Gandhinagar (Ahmedabad) 382355', 'Regular', 'Active', '2021-06-15'),
    ],
  },
  {
    id: 'le-legacy',
    name: '2COMS Legacy Manpower Partnership',
    type: 'Partnership',
    pan: PAN_LEGACY,
    tan: 'CALL56789F',
    cin: '',
    address: '27, Camac Street, Park Street Area',
    state: 'West Bengal',
    city: 'Kolkata',
    pincode: '700016',
    sez: false,
    stpi: false,
    status: 'Inactive',
    createdOn: '2012-04-02',
    gstins: [gst('g-l-wb', 'West Bengal', PAN_LEGACY, '2COMS Legacy Manpower Partnership', '27, Camac Street, Kolkata 700016', 'Regular', 'Inactive', '2017-07-01')],
  },
];

const d = (n: number) => addDaysIso(todayIso(), n);

export const INITIAL_REGISTRATIONS: StatutoryRegistration[] = [
  { id: 'sr-1', entityId: 'le-consulting', type: 'CLRA', number: 'ALC/MUM/CLRA/2025/04821', state: 'Maharashtra', city: 'Mumbai', establishmentName: 'Principal Employer Licence, Mumbai', issuedOn: d(-300), validTill: d(65), status: 'Active', document: doc('CLRA-licence-Mumbai.pdf', 482_000, 'Anita Rao', 290), remarks: 'Covers up to 500 contract workers.' },
  { id: 'sr-2', entityId: 'le-consulting', type: 'CLRA', number: 'ALC/BLR/CLRA/2025/01177', state: 'Karnataka', city: 'Bengaluru', establishmentName: 'Contractor Licence, Bengaluru', issuedOn: d(-340), validTill: d(25), status: 'Active', document: doc('CLRA-licence-Bengaluru.pdf', 455_000, 'Anita Rao', 330), remarks: 'Renewal application to be filed this month.' },
  { id: 'sr-3', entityId: 'le-consulting', type: 'PF', number: 'MHBAN1234567000', state: 'Maharashtra', city: 'Mumbai', establishmentName: '2COMS Consulting, Mumbai', issuedOn: '2016-02-01', validTill: '', status: 'Active', document: doc('EPFO-allotment-letter.pdf', 210_000, 'Anita Rao', 700), remarks: '' },
  { id: 'sr-4', entityId: 'le-consulting', type: 'PF', number: 'KNBLR0098765000', state: 'Karnataka', city: 'Bengaluru', establishmentName: '2COMS Consulting, Bengaluru', issuedOn: '2018-04-10', validTill: '', status: 'Active', document: doc('EPFO-allotment-letter-BLR.pdf', 198_000, 'Anita Rao', 640), remarks: '' },
  { id: 'sr-5', entityId: 'le-consulting', type: 'ESIC', number: '31000123450000999', state: 'Maharashtra', city: 'Mumbai', establishmentName: '2COMS Consulting, Mumbai', issuedOn: '2016-03-15', validTill: '', status: 'Active', document: doc('ESIC-code-letter.pdf', 150_000, 'Anita Rao', 700), remarks: '' },
  { id: 'sr-6', entityId: 'le-staffing', type: 'CLRA', number: 'ALC/PUN/CLRA/2024/00934', state: 'Maharashtra', city: 'Pune', establishmentName: 'Contractor Licence, Pune', issuedOn: d(-720), validTill: d(-12), status: 'Active', remarks: 'Expired: renewal pending with the licensing officer.' },
  { id: 'sr-7', entityId: 'le-staffing', type: 'PF', number: 'MHPUN0456123000', state: 'Maharashtra', city: 'Pune', establishmentName: '2COMS Staffing Services, Pune', issuedOn: '2017-01-20', validTill: '', status: 'Active', document: doc('EPFO-allotment-Pune.pdf', 205_000, 'Rohan Mehta', 500), remarks: '' },
  { id: 'sr-8', entityId: 'le-staffing', type: 'ESIC', number: '33000456780001002', state: 'Tamil Nadu', city: 'Chennai', establishmentName: '2COMS Staffing Services, Chennai', issuedOn: '2019-02-05', validTill: '', status: 'Active', remarks: 'Certificate copy awaited from the regional office.' },
  { id: 'sr-9', entityId: 'le-staffing', type: 'NAPS', number: 'EMHPN0044120', state: 'Maharashtra', city: 'Pune', establishmentName: 'NAPS establishment, Pune', issuedOn: d(-400), validTill: '', status: 'Active', document: doc('NAPS-establishment-Pune.pdf', 176_000, 'Rohan Mehta', 390), remarks: 'Hosts apprentices for client establishments in Maharashtra.' },
  { id: 'sr-10', entityId: 'le-business', type: 'CLRA', number: 'ALC/GGN/CLRA/2025/00268', state: 'Haryana', city: 'Gurugram', establishmentName: 'Contractor Licence, Gurugram', issuedOn: d(-200), validTill: d(165), status: 'Active', document: doc('CLRA-licence-Gurugram.pdf', 430_000, 'Anita Rao', 190), remarks: '' },
  { id: 'sr-11', entityId: 'le-business', type: 'PF', number: 'HRGGN0223344000', state: 'Haryana', city: 'Gurugram', establishmentName: '2COMS Business Solutions, Gurugram', issuedOn: '2018-06-12', validTill: '', status: 'Active', document: doc('EPFO-allotment-Gurugram.pdf', 190_000, 'Anita Rao', 610), remarks: '' },
  { id: 'sr-12', entityId: 'le-business', type: 'NAPS', number: 'EHRGG0027788', state: 'Haryana', city: 'Gurugram', establishmentName: 'NAPS establishment, Gurugram', issuedOn: d(-150), validTill: '', status: 'Active', document: doc('NAPS-establishment-Gurugram.pdf', 168_000, 'Anita Rao', 140), remarks: '' },
  { id: 'sr-13', entityId: 'le-academy', type: 'NAPS', number: 'ETGHY0031259', state: 'Telangana', city: 'Hyderabad', establishmentName: 'Skill Park, Hyderabad', issuedOn: d(-500), validTill: '', status: 'Active', document: doc('NAPS-establishment-Hyderabad.pdf', 181_000, 'Rohan Mehta', 480), remarks: 'Primary NAPS establishment for the skill academy.' },
  { id: 'sr-14', entityId: 'le-academy', type: 'ESIC', number: '52000778990000101', state: 'Telangana', city: 'Hyderabad', establishmentName: 'Jobs Academy, Hyderabad', issuedOn: '2020-01-18', validTill: '', status: 'Active', document: doc('ESIC-code-Hyderabad.pdf', 144_000, 'Rohan Mehta', 520), remarks: '' },
  { id: 'sr-15', entityId: 'le-legacy', type: 'PF', number: 'WBKOL0111222000', state: 'West Bengal', city: 'Kolkata', establishmentName: 'Legacy Manpower, Kolkata', issuedOn: '2013-05-09', validTill: '', status: 'Inactive', remarks: 'Entity wound down; code retained for closure filings.' },
];

const fy = currentFinancialYear();
const prevFyFixed = previousFinancialYear(fy);

const series = (id: string, entityId: string, gstinId: string, kind: SeriesKind, category: InvoiceCategory, prefix: string, format: NumberFormat, startNumber: number, currentSeq: number, financialYear = fy, status: Lifecycle = 'Active', padding = 5): InvoiceSeries => ({
  id,
  entityId,
  gstinId,
  kind,
  category,
  prefix,
  format,
  padding,
  startNumber,
  currentSeq,
  financialYear,
  status,
});

export const INITIAL_SERIES: InvoiceSeries[] = [
  series('is-1', 'le-consulting', 'g-c-mh', 'Taxable', 'Tax Invoice', 'MUM', 'PREFIX/FY/SEQ', 1, 1284),
  series('is-2', 'le-consulting', 'g-c-mh', 'Taxable', 'Credit Note', 'MCN', 'PREFIX/FY/SEQ', 1, 37),
  series('is-3', 'le-consulting', 'g-c-ka', 'Taxable', 'Tax Invoice', 'BLR', 'PREFIX/FY/SEQ', 1, 846),
  series('is-4', 'le-consulting', 'g-c-tg', 'Taxable', 'Tax Invoice', 'HYD', 'PREFIX/FY/SEQ', 1, 512),
  series('is-5', 'le-consulting', 'g-c-dl', 'Taxable', 'Tax Invoice', 'DEL', 'PREFIX-FY-SEQ', 1, 391),
  series('is-6', 'le-consulting', 'g-c-mh', 'Taxable', 'Tax Invoice', 'MUM', 'PREFIX/FY/SEQ', 1, 15920, prevFyFixed, 'Inactive'),
  series('is-7', 'le-staffing', 'g-s-mh', 'Taxable', 'Tax Invoice', 'PUN', 'PREFIX/FY/SEQ', 1, 702),
  series('is-8', 'le-staffing', 'g-s-mh', 'NAPS', 'Tax Invoice', 'NAPS', 'PREFIX/FY/SEQ', 1, 148),
  series('is-9', 'le-staffing', 'g-s-tn', 'Taxable', 'Tax Invoice', 'CHN', 'PREFIX/FY/SEQ', 1, 233),
  series('is-10', 'le-business', 'g-b-hr', 'Taxable', 'Tax Invoice', 'GGN', 'FY/PREFIX/SEQ', 1, 468),
  series('is-11', 'le-business', 'g-b-up', 'Taxable', 'Proforma Invoice', 'NPF', 'PREFIX-FY-SEQ', 1, 64),
  series('is-12', 'le-business', 'g-b-hr', 'NAPS', 'Tax Invoice', 'NAPG', 'PREFIX/FY/SEQ', 1, 52),
  series('is-13', 'le-academy', 'g-a-tg', 'NAPS', 'Tax Invoice', 'NAPH', 'PREFIX/FY/SEQ', 1, 96),
  series('is-14', 'le-academy', 'g-a-gj', 'Taxable', 'Tax Invoice', 'GIF', 'PREFIX/FY/SEQ', 1, 41),
];
