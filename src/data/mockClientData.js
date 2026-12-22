/**
 * Client Management demo data and domain types.
 *
 * Relationships (all by id, so the data layer can later be swapped for an API without touching the UI):
 *   Industry 1-N Client      (Client.industryId)
 *   Client   1-N Location    (ClientLocation.clientId)
 *   Client   1-N Vacancy     (Vacancy.clientId)  and  Location 1-N Vacancy (Vacancy.locationId)
 *   Client   1-N SPOC        (Spoc.clientId)     and  Location 0-N SPOC    (Spoc.locationId, '' = all locations)
 *   Client   1-N Client      (Client.parentId, entity type "Child")
 * Dates are rolling demo dates (shiftIso) so the sample data always looks current.
 */
import { shiftIso } from '../utils/today';

export const VACANCY_STATUSES = ['Draft', 'Pending Approval', 'Open', 'On Hold', 'Filled', 'Closed'];

export const INDUSTRY_CATEGORIES = ['Services & Technology', 'Financial Services', 'Trade & Distribution', 'Manufacturing & Engineering', 'Healthcare & Life Sciences', 'Infrastructure & Utilities', 'Agriculture & Allied', 'Other'];

export const TEMPLATE_STATUSES = ['Draft', 'Active', 'Inactive'];
export const RECOMMENDATIONS = ['Recommended', 'Optional', 'Not typical'];
export const COMPLIANCE_KEYS = ['PF', 'ESIC', 'GMC'];

export const WORK_MODES = ['On-site', 'Hybrid', 'Remote'];

export const ESIC_APPLICABILITY = ['Applicable', 'Not Applicable', 'Requires Verification'];

/** DEMO DATA ONLY. City -> ESIC applicability used to pre-fill the check. Not verified against any official ESIC notification. */
export const DEMO_ESIC_BY_CITY = {
  Mumbai: 'Applicable',
  Thane: 'Applicable',
  Pune: 'Applicable',
  Bengaluru: 'Applicable',
  Chennai: 'Applicable',
  Hyderabad: 'Applicable',
  Kolkata: 'Applicable',
  Delhi: 'Applicable',
};
export const demoEsicFor = (city) => DEMO_ESIC_BY_CITY[city] ?? 'Requires Verification';
export const DEFAULT_ESIC = (city) => ({
  applicability: demoEsicFor(city),
  verification: 'Unverified',
  source: 'Demo mapping',
  sourceRef: '',
  effectiveDate: '',
  remarks: '',
});

/* ---------------- Site Rules (UI-11): all keyed to one ClientLocation, stored on it ---------------- */

export const BIOMETRIC_MODES = ['Mandatory', 'Optional', 'Fallback only'];
export const BIOMETRIC_DEVICE_TYPES = ['Fingerprint', 'Face Recognition', 'Iris Scan', 'RFID / Smart Card'];

export const WAGE_ZONES = ['Area A', 'Area B', 'Area C', 'State notified'];
export const WAGE_CATEGORIES = ['Unskilled', 'Semi-skilled', 'Skilled', 'Highly skilled'];

export const PICKUP_TYPES = ['Pickup', 'Drop', 'Pickup & Drop'];

export const DEFAULT_SITE_RULES = () => ({
  biometric: {
    enabled: false,
    mode: 'Optional',
    deviceTypes: [],
    requireEnrolment: true,
    livenessCheck: false,
    maxFailedAttempts: 3,
    duplicatePunchGapMins: 5,
    allowManualFallback: true,
    effectiveFrom: '',
  },
  shiftHoliday: { shiftIds: [], defaultShiftId: '', weeklyOffPatternId: '', holidayCalendarId: '', effectiveFrom: '' },
  wageZones: [],
  pickupPoints: [],
});

/** Employment terms, using the same labels as the ESIC applicability rules so the two always line up. */
export const EMPLOYMENT_TYPES = ['Permanent', 'Fixed-term', 'Contract (third-party payroll)', 'Apprentice', 'Intern / Trainee'];
export const WAGE_STRUCTURES = ['Basic + HRA + allowances', 'Consolidated monthly pay', 'Minimum wage + allowances', 'Stipend (apprentice / trainee)'];
export const JOB_DEPARTMENTS = ['Operations', 'Technology', 'Customer Service', 'Sales', 'Finance & Accounts', 'HR & Admin', 'Logistics & Warehouse', 'Manufacturing', 'Quality & Safety', 'Retail'];
export const SKILL_CATEGORIES = ['', 'Unskilled', 'Semi-skilled', 'Skilled', 'Highly skilled'];

export const CONTACT_DEPARTMENTS = ['Hiring', 'Operations', 'Finance', 'Compliance', 'NAPS'];

/** Department used for contacts saved before the field existed, derived from the SPOC type. */
export const DEFAULT_DEPARTMENT = {
  HR: 'Hiring',
  Operations: 'Operations',
  Finance: 'Finance',
  Escalation: 'Operations',
  'Account Manager': 'Operations',
};

export const ESCALATION_LEVELS = ['L1', 'L2', 'L3'];
export const ESCALATION_PRIORITIES = ['Critical', 'High', 'Medium', 'Low'];
export const ESCALATION_TRIGGERS = [
  'Onboarding delay',
  'Attendance dispute',
  'Payroll / payment issue',
  'Compliance breach',
  'NAPS / apprenticeship issue',
  'Contract / billing dispute',
  'Other',
];

/* ------------------------------------------------------------------ */
/* Reference lists                                                      */
/* ------------------------------------------------------------------ */

export const COLLAR_TYPES = ['White Collar', 'Blue Collar', 'Grey Collar'];
export const VERIFICATION_STATUSES = ['Verified', 'Pending', 'Unverified'];
export const CLIENT_TIERS = ['Tier 1', 'Tier 2', 'Tier 3'];
export const APPROVAL_STATUSES = ['Draft', 'Pending Approval', 'Approved', 'Rejected'];
export const CLIENT_OWNERS = ['Ananya Mehta', 'Rohan Iyer', 'Neha Kapoor', 'Sandeep Rao', 'Pooja Nair'];
export const STAFFING_TRACKS = [
  { id: 'it', label: 'IT', hint: 'Software, infrastructure and tech-services hiring' },
  { id: 'nonIt', label: 'Non-IT', hint: 'Operations, sales, support and back-office hiring' },
  { id: 'general', label: 'General', hint: 'General staffing and payroll-based hiring' },
  { id: 'naps', label: 'NAPS', hint: 'National Apprenticeship Promotion Scheme' },
  { id: 'nats', label: 'NATS', hint: 'National Apprenticeship Training Scheme' },
];
export const BRAND_SWATCHES = ['#2563EB', '#0EA5E9', '#14B8A6', '#16A34A', '#F59E0B', '#EF4444', '#8B5CF6', '#EC4899', '#0F172A'];
export const SPOC_TYPES = ['HR', 'Operations', 'Finance', 'Escalation', 'Account Manager'];
export const LOCATION_TYPES = ['Head Office', 'Branch Office', 'Plant', 'Warehouse', 'Retail Store', 'Delivery Hub', 'Campus', 'Call Centre'];
export const WEEKDAYS = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'];

export const BUSINESS_VERTICALS = [
  'Staffing',
  'Payroll & Compliance',
  'Recruitment (RPO)',
  'Facility Management',
  'Technology Services',
  'Retail Operations',
  'Logistics & Supply Chain',
  'Banking Operations',
];

export const LEGAL_ENTITIES = [
  '2COMS Consulting Pvt Ltd',
  '2COMS Staffing Services LLP',
  '2COMS Business Solutions Pvt Ltd',
  'Jobs Academy Pvt Ltd',
];

/** State -> cities (used by the location form; the dev application uses the same cascading pick). */
export const STATE_CITIES = {
  Maharashtra: ['Mumbai', 'Pune', 'Nagpur', 'Thane'],
  Karnataka: ['Bengaluru', 'Mysuru', 'Mangaluru'],
  'Tamil Nadu': ['Chennai', 'Coimbatore', 'Madurai'],
  Telangana: ['Hyderabad', 'Warangal'],
  Delhi: ['New Delhi'],
  Haryana: ['Gurugram', 'Faridabad'],
  'Uttar Pradesh': ['Noida', 'Lucknow', 'Kanpur'],
  'West Bengal': ['Kolkata', 'Howrah'],
  Gujarat: ['Ahmedabad', 'Surat', 'Vadodara'],
  Rajasthan: ['Jaipur', 'Jodhpur'],
  Odisha: ['Bhubaneswar', 'Cuttack'],
};

/** Approximate city centres, used to pre-fill the geo-fence when a location is created. */
export const CITY_COORDS = {
  Mumbai: ['19.0760', '72.8777'],
  Pune: ['18.5204', '73.8567'],
  Nagpur: ['21.1458', '79.0882'],
  Thane: ['19.2183', '72.9781'],
  Bengaluru: ['12.9716', '77.5946'],
  Mysuru: ['12.2958', '76.6394'],
  Mangaluru: ['12.9141', '74.8560'],
  Chennai: ['13.0827', '80.2707'],
  Coimbatore: ['11.0168', '76.9558'],
  Madurai: ['9.9252', '78.1198'],
  Hyderabad: ['17.3850', '78.4867'],
  Warangal: ['17.9689', '79.5941'],
  'New Delhi': ['28.6139', '77.2090'],
  Gurugram: ['28.4595', '77.0266'],
  Faridabad: ['28.4089', '77.3178'],
  Noida: ['28.5355', '77.3910'],
  Lucknow: ['26.8467', '80.9462'],
  Kanpur: ['26.4499', '80.3319'],
  Kolkata: ['22.5726', '88.3639'],
  Howrah: ['22.5958', '88.2636'],
  Ahmedabad: ['23.0225', '72.5714'],
  Surat: ['21.1702', '72.8311'],
  Vadodara: ['22.3072', '73.1812'],
  Jaipur: ['26.9124', '75.7873'],
  Jodhpur: ['26.2389', '73.0243'],
  Bhubaneswar: ['20.2961', '85.8245'],
  Cuttack: ['20.4625', '85.8830'],
};

export const DEFAULT_ATTENDANCE = {
  homeBranch: true,
  geoFenceMandatory: true,
  selfieRequired: false,
  allowOutsideFence: false,
  shiftStart: '09:30',
  shiftEnd: '18:30',
  lateGraceMins: 15,
  fullDayHours: 8,
  halfDayHours: 4,
  weeklyOffs: ['Sunday'],
  allowRegularization: true,
  regularizationWindowDays: 7,
};

export const DEFAULT_GEOFENCE = (city = 'Mumbai') => {
  const [lat, long] = CITY_COORDS[city] ?? ['', ''];
  return { lat, long, boundaryType: 'Circle', radius: 200, polygon: [] };
};

/** National holidays offered by the "Load default calendar" action on a location's Holiday Calendar tab. */
export const DEFAULT_HOLIDAYS = [
  { name: 'New Year', date: '2027-01-01', type: 'Optional' },
  { name: 'Republic Day', date: '2027-01-26', type: 'Mandatory' },
  { name: 'Holi', date: '2027-03-22', type: 'Mandatory' },
  { name: 'Independence Day', date: '2027-08-15', type: 'Mandatory' },
  { name: 'Gandhi Jayanti', date: '2027-10-02', type: 'Mandatory' },
  { name: 'Diwali', date: '2027-10-29', type: 'Mandatory' },
  { name: 'Christmas', date: '2027-12-25', type: 'Mandatory' },
];

/* ------------------------------------------------------------------ */
/* Seed data                                                            */
/* ------------------------------------------------------------------ */

const ind = (id, name, description, status = 'Active', day = '2026-03-02') => ({
  id,
  name,
  description,
  status,
  createdOn: shiftIso(day),
});

export const SEED_INDUSTRIES = [
  ind('ind-aero', 'Aerospace & Aviation', 'Aircraft, airports, ground handling and aviation services'),
  ind('ind-agri', 'Agriculture', 'Farming, agri-inputs and food-grain processing'),
  ind('ind-auto', 'Automotive', 'Vehicle manufacturing, components and dealerships'),
  ind('ind-bfsi', 'Banking & Financial Services', 'Banks, NBFCs, insurance and capital markets'),
  ind('ind-fmcg', 'FMCG & Consumer Goods', 'Packaged goods, household and personal-care products'),
  ind('ind-ecom', 'E-commerce', 'Online marketplaces, fulfilment and last-mile delivery'),
  ind('ind-eng', 'Engineering & Construction', 'EPC, infrastructure and heavy engineering'),
  ind('ind-it', 'IT & ITES', 'Software services, BPO and shared-service centres'),
  ind('ind-logi', 'Logistics & Supply Chain', 'Warehousing, freight and distribution'),
  ind('ind-pharma', 'Pharma & Healthcare', 'Pharmaceuticals, hospitals and diagnostics'),
  ind('ind-retail', 'Retail', 'Organised retail chains and stores'),
  ind('ind-telecom', 'Telecom', 'Telecom operators, towers and infrastructure'),
  ind('ind-apparel', 'Apparel, Made-ups & Home Furnishing', 'Garments, textiles and home furnishing', 'Inactive', '2026-03-09'),
  ind('ind-media', 'Media & Entertainment', 'Broadcast, publishing and digital media', 'Inactive', '2026-03-09'),
];

const cl = (
  id,
  name,
  industryId,
  legalEntity,
  empCodePattern,
  empCodeStart,
  collarType,
  verticals,
  verification,
  status,
  day,
  extra = {}
) => ({
  id,
  name,
  entityType: 'Parent',
  legalEntity,
  parentId: '',
  collarType,
  verticals,
  empCodePattern,
  empCodeStart,
  industryId,
  verification,
  status,
  createdOn: shiftIso(day),
  ...extra,
});

export const SEED_CLIENTS = [
  cl('cli-tcs', 'Tata Consultancy Services', 'ind-it', LEGAL_ENTITIES[0], 'TCS', 10001, 'White Collar', ['Staffing', 'Technology Services'], 'Verified', 'Active', '2026-03-12', {
    profile: {
      clientCode: '2C-TCS',
      tier: 'Tier 1',
      owner: 'Ananya Mehta',
      approval: 'Approved',
      reviewedBy: 'Ananya (Ops Lead)',
      reviewedOn: shiftIso('2026-03-15'),
      tracks: { it: true, nonIt: true, general: false, naps: true, nats: true },
      brandColor: '#2563EB',
      welcomeNote: 'Welcome to the Tata Consultancy Services family! Your onboarding team is here to help every step of the way.',
    },
  }),
  cl('cli-infy', 'Infosys Technologies', 'ind-it', LEGAL_ENTITIES[0], 'INF', 20001, 'White Collar', ['Staffing', 'Recruitment (RPO)'], 'Verified', 'Active', '2026-03-14'),
  cl('cli-hdfc', 'HDFC Bank Ltd', 'ind-bfsi', LEGAL_ENTITIES[2], 'HDB', 30001, 'White Collar', ['Banking Operations', 'Payroll & Compliance'], 'Verified', 'Active', '2026-03-20'),
  cl('cli-flip', 'Flipkart Internet Pvt Ltd', 'ind-ecom', LEGAL_ENTITIES[1], 'FKT', 40001, 'Blue Collar', ['Logistics & Supply Chain', 'Staffing'], 'Verified', 'Active', '2026-04-02'),
  cl('cli-lnt', 'Larsen & Toubro Ltd', 'ind-eng', LEGAL_ENTITIES[1], 'LNT', 50001, 'Grey Collar', ['Staffing', 'Facility Management'], 'Verified', 'Active', '2026-04-08'),
  cl('cli-wipro', 'Wipro Digital', 'ind-it', LEGAL_ENTITIES[0], 'WPD', 60001, 'White Collar', ['Technology Services'], 'Verified', 'Active', '2026-04-16'),
  cl('cli-rel', 'Reliance Retail Ltd', 'ind-retail', LEGAL_ENTITIES[1], 'RRL', 70001, 'Blue Collar', ['Retail Operations', 'Staffing'], 'Verified', 'Active', '2026-04-22'),
  cl('cli-tbs', 'Tata Business Services Ltd', 'ind-it', LEGAL_ENTITIES[0], 'TBS', 11001, 'White Collar', ['Technology Services'], 'Verified', 'Active', '2026-05-06', { entityType: 'Child', parentId: 'cli-tcs' }),
  cl('cli-airtel', 'Bharti Airtel Ltd', 'ind-telecom', LEGAL_ENTITIES[2], 'AIR', 80001, 'Grey Collar', ['Staffing', 'Recruitment (RPO)'], 'Verified', 'Active', '2026-05-14'),
  cl('cli-asian', 'Asian Paints Ltd', 'ind-fmcg', LEGAL_ENTITIES[1], 'ASP', 90001, 'Blue Collar', ['Staffing', 'Payroll & Compliance'], 'Pending', 'Active', '2026-06-03'),
  cl('cli-mahi', 'Mahindra Logistics Ltd', 'ind-logi', LEGAL_ENTITIES[1], 'MLL', 95001, 'Blue Collar', ['Logistics & Supply Chain'], 'Unverified', 'Inactive', '2026-06-18'),
  cl('cli-hul', 'Hindustan Unilever Ltd', 'ind-fmcg', LEGAL_ENTITIES[2], 'HUL', 96001, 'Grey Collar', ['Staffing'], 'Pending', 'Inactive', '2026-07-01', {
    profile: {
      clientCode: '2C-HUL',
      tier: 'Tier 2',
      owner: 'Neha Kapoor',
      approval: 'Rejected',
      approvalNote: 'Welcome note and brand colour are missing. Please complete the profile and resubmit.',
      submittedBy: 'Vikram (Client HR)',
      submittedOn: shiftIso('2026-07-03'),
      reviewedBy: 'Ananya (Ops Lead)',
      reviewedOn: shiftIso('2026-07-05'),
      tracks: { it: false, nonIt: true, general: true, naps: false, nats: false },
    },
  }),
];

const geo = (city, radius = 200, dLat = 0, dLong = 0) => {
  const [lat, long] = CITY_COORDS[city] ?? ['0', '0'];
  return {
    lat: (Number(lat) + dLat).toFixed(4),
    long: (Number(long) + dLong).toFixed(4),
    boundaryType: 'Circle',
    radius,
    polygon: [],
  };
};

/** DEMO DATA ONLY: a representative PIN per city for seeded sites. */
const DEMO_CITY_PIN = {
  Mumbai: '400076',
  Thane: '400601',
  Pune: '411057',
  Bengaluru: '560100',
  Chennai: '600113',
  Hyderabad: '500081',
  Kolkata: '700091',
  Delhi: '110001',
};

const loc = (
  id,
  clientId,
  name,
  code,
  type,
  state,
  city,
  address1,
  status = 'Active',
  extra = {}
) => ({
  id,
  clientId,
  name,
  code,
  type,
  address1,
  address2: '',
  state,
  city,
  district: city,
  info: '',
  status,
  workMode: 'On-site',
  pincode: DEMO_CITY_PIN[city] ?? '',
  esic: DEFAULT_ESIC(city),
  siteRules: DEFAULT_SITE_RULES(),
  createdOn: shiftIso('2026-05-01'),
  geo: geo(city, 200, (Number(code) % 7) * 0.001, (Number(code) % 5) * 0.001),
  announcements: [],
  holidays: [],
  attendance: { ...DEFAULT_ATTENDANCE },
  ...extra,
});

const ann = (id, title, message, audience, priority, publishDay, expiryDay) => ({
  id,
  title,
  message,
  audience,
  priority,
  publishOn: shiftIso(publishDay),
  expiresOn: shiftIso(expiryDay),
});

const hol = (id, name, date, type = 'Mandatory') => ({ id, name, date, type });

const COMMON_HOLIDAYS = (p) => [
  hol(`${p}-h1`, 'Republic Day', '2027-01-26'),
  hol(`${p}-h2`, 'Holi', '2027-03-22'),
  hol(`${p}-h3`, 'Independence Day', '2027-08-15'),
  hol(`${p}-h4`, 'Gandhi Jayanti', '2027-10-02'),
  hol(`${p}-h5`, 'Diwali', '2027-10-29'),
  hol(`${p}-h6`, 'Christmas', '2027-12-25', 'Optional'),
];

export const SEED_LOCATIONS = [
  loc('loc-tcs-mum', 'cli-tcs', 'TCS Powai Campus', '2201', 'Campus', 'Maharashtra', 'Mumbai', 'Hiranandani Gardens, Powai', 'Active', {
    holidays: COMMON_HOLIDAYS('tcsm'),
    announcements: [
      ann('a-tcsm-1', 'Biometric re-enrolment drive', 'All new joiners must complete biometric enrolment at the Gate 2 desk within 3 days of joining.', 'All employees', 'High', '2026-10-01', '2026-12-31'),
      ann('a-tcsm-2', 'Cafeteria timing change', 'The cafeteria will serve lunch from 12:00 to 15:00 from Monday.', 'All employees', 'Normal', '2026-10-04', '2026-11-30'),
    ],
    attendance: { ...DEFAULT_ATTENDANCE, selfieRequired: true, lateGraceMins: 10 },
  }),
  loc('loc-tcs-pune', 'cli-tcs', 'TCS Hinjewadi', '2202', 'Campus', 'Maharashtra', 'Pune', 'Rajiv Gandhi Infotech Park, Hinjewadi', 'Active', { holidays: COMMON_HOLIDAYS('tcsp') }),
  loc('loc-tcs-blr', 'cli-tcs', 'TCS Whitefield', '2203', 'Campus', 'Karnataka', 'Bengaluru', 'ITPL Main Road, Whitefield', 'Active'),
  loc('loc-infy-blr', 'cli-infy', 'Infosys Electronic City', '3101', 'Campus', 'Karnataka', 'Bengaluru', 'Hosur Road, Electronic City Phase 1', 'Active', {
    holidays: COMMON_HOLIDAYS('infb'),
    announcements: [ann('a-infb-1', 'Laptop collection', 'New joiners collect laptops from the IT help desk, Block C, between 10:00 and 17:00.', 'Candidates', 'Normal', '2026-10-02', '2026-12-15')],
  }),
  loc('loc-infy-hyd', 'cli-infy', 'Infosys Pocharam', '3102', 'Campus', 'Telangana', 'Hyderabad', 'Pocharam Village, Ghatkesar', 'Active'),
  loc('loc-hdfc-mum', 'cli-hdfc', 'HDFC House, Lower Parel', '4101', 'Head Office', 'Maharashtra', 'Mumbai', 'Senapati Bapat Marg, Lower Parel', 'Active', { holidays: COMMON_HOLIDAYS('hdm') }),
  loc('loc-hdfc-chn', 'cli-hdfc', 'HDFC Chennai Operations', '4102', 'Branch Office', 'Tamil Nadu', 'Chennai', 'Anna Salai, Teynampet', 'Active'),
  loc('loc-hdfc-delhi', 'cli-hdfc', 'HDFC Connaught Place', '4103', 'Branch Office', 'Delhi', 'New Delhi', 'Barakhamba Road, Connaught Place', 'Inactive'),
  loc('loc-flip-blr', 'cli-flip', 'Flipkart Bellandur Hub', '5101', 'Delivery Hub', 'Karnataka', 'Bengaluru', 'Sarjapur Outer Ring Road, Bellandur', 'Active', {
    attendance: { ...DEFAULT_ATTENDANCE, shiftStart: '07:00', shiftEnd: '16:00', weeklyOffs: ['Sunday'], selfieRequired: true, allowOutsideFence: false },
    holidays: COMMON_HOLIDAYS('flb'),
  }),
  loc('loc-flip-kol', 'cli-flip', 'Flipkart Dankuni Warehouse', '5102', 'Warehouse', 'West Bengal', 'Kolkata', 'NH-2, Dankuni Industrial Area', 'Active', {
    geo: { ...geo('Kolkata', 450, 0.04, -0.06) },
  }),
  loc('loc-flip-gur', 'cli-flip', 'Flipkart Sonipat Fulfilment Centre', '5103', 'Warehouse', 'Haryana', 'Gurugram', 'Kundli Industrial Estate', 'Dead'),
  loc('loc-lnt-mum', 'cli-lnt', 'L&T Powai', '6101', 'Head Office', 'Maharashtra', 'Mumbai', 'Gate 7, Saki Vihar Road, Powai', 'Active', { holidays: COMMON_HOLIDAYS('lnm') }),
  loc('loc-lnt-vad', 'cli-lnt', 'L&T Ranoli Plant', '6102', 'Plant', 'Gujarat', 'Vadodara', 'Ranoli Industrial Estate', 'Active', {
    attendance: { ...DEFAULT_ATTENDANCE, shiftStart: '08:00', shiftEnd: '17:00', weeklyOffs: ['Sunday'], fullDayHours: 9, geoFenceMandatory: true },
  }),
  loc('loc-wipro-blr', 'cli-wipro', 'Wipro Sarjapur Campus', '7101', 'Campus', 'Karnataka', 'Bengaluru', 'Doddakannelli, Sarjapur Road', 'Active', { holidays: COMMON_HOLIDAYS('wpb') }),
  loc('loc-wipro-hyd', 'cli-wipro', 'Wipro Gachibowli', '7102', 'Campus', 'Telangana', 'Hyderabad', 'Wipro Circle, Gachibowli', 'Active'),
  loc('loc-rel-mum', 'cli-rel', 'Reliance Retail West End Hub', '8101', 'Retail Store', 'Maharashtra', 'Mumbai', 'Andheri Kurla Road, Andheri East', 'Active', {
    geo: { ...geo('Mumbai', 150, 0.05, 0.01) },
    attendance: { ...DEFAULT_ATTENDANCE, shiftStart: '10:00', shiftEnd: '20:00', weeklyOffs: ['Monday'], fullDayHours: 9 },
  }),
  loc('loc-rel-delhi', 'cli-rel', 'Reliance Retail Capital Point', '8102', 'Retail Store', 'Delhi', 'New Delhi', 'Janpath, Connaught Place', 'Active'),
  loc('loc-rel-kol', 'cli-rel', 'Reliance Retail Lakeview Center', '8103', 'Retail Store', 'West Bengal', 'Kolkata', 'Salt Lake Sector V', 'Active'),
  loc('loc-tbs-chn', 'cli-tbs', 'Tata Business Services Siruseri', '2301', 'Campus', 'Tamil Nadu', 'Chennai', 'SIPCOT IT Park, Siruseri', 'Active'),
  loc('loc-air-gur', 'cli-airtel', 'Airtel Centre, Gurugram', '9101', 'Head Office', 'Haryana', 'Gurugram', 'Plot 16, Udyog Vihar Phase IV', 'Active', { holidays: COMMON_HOLIDAYS('arg') }),
  loc('loc-air-pune', 'cli-airtel', 'Airtel Pune Call Centre', '9102', 'Call Centre', 'Maharashtra', 'Pune', 'Kharadi IT Park', 'Active', {
    attendance: { ...DEFAULT_ATTENDANCE, shiftStart: '21:00', shiftEnd: '06:00', weeklyOffs: ['Saturday', 'Sunday'] },
  }),
  loc('loc-asian-ank', 'cli-asian', 'Asian Paints Ankleshwar Plant', '1101', 'Plant', 'Gujarat', 'Surat', 'GIDC Ankleshwar', 'Active'),
  loc('loc-mahi-pune', 'cli-mahi', 'Mahindra Logistics Chakan', '1201', 'Warehouse', 'Maharashtra', 'Pune', 'MIDC Chakan Phase 2', 'Inactive'),
];

const vac = (id, clientId, locationId, name, openings, status = 'Active', day = '2026-08-10') => ({
  id,
  clientId,
  locationId,
  name,
  openings,
  status,
  createdOn: shiftIso(day),
});

export const SEED_VACANCIES = [
  vac('vac-1', 'cli-tcs', 'loc-tcs-mum', 'Associate Software Engineer', 40, 'Active', '2026-08-04'),
  vac('vac-2', 'cli-tcs', 'loc-tcs-pune', 'Business Process Analyst', 25, 'Active', '2026-08-06'),
  vac('vac-3', 'cli-tcs', 'loc-tcs-blr', 'Systems Engineer', 30, 'Active', '2026-08-12'),
  vac('vac-4', 'cli-infy', 'loc-infy-blr', 'Process Executive - Voice', 60, 'Active', '2026-08-14'),
  vac('vac-5', 'cli-infy', 'loc-infy-hyd', 'Senior Associate - Non-voice', 20, 'Active', '2026-08-18'),
  vac('vac-6', 'cli-hdfc', 'loc-hdfc-mum', 'Relationship Officer', 35, 'Active', '2026-08-20'),
  vac('vac-7', 'cli-hdfc', 'loc-hdfc-chn', 'Customer Service Executive', 28, 'Active', '2026-08-22'),
  vac('vac-8', 'cli-hdfc', 'loc-hdfc-delhi', 'Branch Operations Associate', 12, 'Inactive', '2026-07-30'),
  vac('vac-9', 'cli-flip', 'loc-flip-blr', 'Delivery Executive', 120, 'Active', '2026-09-01'),
  vac('vac-10', 'cli-flip', 'loc-flip-blr', 'Last Mile Supervisor', 15, 'Active', '2026-09-03'),
  vac('vac-11', 'cli-flip', 'loc-flip-kol', 'Warehouse Associate', 90, 'Active', '2026-09-05'),
  vac('vac-12', 'cli-flip', 'loc-flip-kol', 'Inventory Controller', 10, 'Closed', '2026-07-12'),
  vac('vac-13', 'cli-flip', 'loc-flip-gur', 'Packing Associate', 50, 'Closed', '2026-06-28'),
  vac('vac-14', 'cli-lnt', 'loc-lnt-mum', 'Graduate Engineer Trainee', 45, 'Active', '2026-09-08'),
  vac('vac-15', 'cli-lnt', 'loc-lnt-vad', 'Welder - Grade A', 30, 'Active', '2026-09-09'),
  vac('vac-16', 'cli-lnt', 'loc-lnt-vad', 'Site Safety Officer', 8, 'Active', '2026-09-10'),
  vac('vac-17', 'cli-wipro', 'loc-wipro-blr', 'Project Engineer', 50, 'Active', '2026-09-11'),
  vac('vac-18', 'cli-wipro', 'loc-wipro-hyd', 'Technical Support Associate', 24, 'Active', '2026-09-12'),
  vac('vac-19', 'cli-rel', 'loc-rel-mum', 'Store Sales Associate', 80, 'Active', '2026-09-14'),
  vac('vac-20', 'cli-rel', 'loc-rel-mum', 'Cashier', 22, 'Active', '2026-09-14'),
  vac('vac-21', 'cli-rel', 'loc-rel-delhi', 'Store Manager', 5, 'Active', '2026-09-15'),
  vac('vac-22', 'cli-rel', 'loc-rel-kol', 'Visual Merchandiser', 6, 'Inactive', '2026-09-02'),
  vac('vac-23', 'cli-tbs', 'loc-tbs-chn', 'Associate Consultant', 18, 'Active', '2026-09-16'),
  vac('vac-24', 'cli-airtel', 'loc-air-gur', 'Telesales Executive', 70, 'Active', '2026-09-18'),
  vac('vac-25', 'cli-airtel', 'loc-air-pune', 'Customer Care Executive', 55, 'Active', '2026-09-19'),
  vac('vac-26', 'cli-asian', 'loc-asian-ank', 'Production Operator', 40, 'Active', '2026-09-22'),
];

const sp = (
  id,
  clientId,
  locationId,
  name,
  email,
  phone,
  designation,
  type,
  status = 'Active',
  altPhone = ''
) => ({ id, clientId, locationId, name, email, phone, altPhone, designation, type, status, createdOn: shiftIso('2026-07-14') });

export const SEED_SPOCS = [
  sp('spoc-1', 'cli-tcs', 'loc-tcs-mum', 'Meera Iyer', 'meera.iyer@tcs.example.com', '9820011101', 'Senior HR Manager', 'HR', 'Active', '9820011199'),
  sp('spoc-2', 'cli-tcs', '', 'Rahul Deshpande', 'rahul.d@tcs.example.com', '9820011102', 'Vendor Management Lead', 'Account Manager'),
  sp('spoc-3', 'cli-tcs', 'loc-tcs-pune', 'Sunita Kulkarni', 'sunita.k@tcs.example.com', '9820011103', 'HR Operations Executive', 'Operations'),
  sp('spoc-4', 'cli-infy', 'loc-infy-blr', 'Arvind Nair', 'arvind.nair@infy.example.com', '9845022201', 'Talent Acquisition Head', 'HR'),
  sp('spoc-5', 'cli-infy', '', 'Kavya Reddy', 'kavya.reddy@infy.example.com', '9845022202', 'Finance Controller', 'Finance'),
  sp('spoc-6', 'cli-hdfc', 'loc-hdfc-mum', 'Nikhil Shah', 'nikhil.shah@hdfc.example.com', '9833033301', 'Regional HR Head', 'HR', 'Active', '9833033388'),
  sp('spoc-7', 'cli-hdfc', 'loc-hdfc-chn', 'Lakshmi Narayanan', 'lakshmi.n@hdfc.example.com', '9840033302', 'Branch Operations Manager', 'Operations'),
  sp('spoc-8', 'cli-hdfc', '', 'Rohit Bansal', 'rohit.bansal@hdfc.example.com', '9833033303', 'Escalation Manager', 'Escalation'),
  sp('spoc-9', 'cli-flip', 'loc-flip-blr', 'Imran Qureshi', 'imran.q@flipkart.example.com', '9900044401', 'Hub Operations Manager', 'Operations'),
  sp('spoc-10', 'cli-flip', 'loc-flip-kol', 'Debasish Roy', 'debasish.roy@flipkart.example.com', '9831044402', 'Warehouse Manager', 'Operations'),
  sp('spoc-11', 'cli-flip', '', 'Pooja Menon', 'pooja.menon@flipkart.example.com', '9900044403', 'Vendor Payments Lead', 'Finance', 'Inactive'),
  sp('spoc-12', 'cli-lnt', 'loc-lnt-mum', 'Sanjay Kamat', 'sanjay.kamat@lnt.example.com', '9821055501', 'Manager - Contract Labour', 'HR'),
  sp('spoc-13', 'cli-lnt', 'loc-lnt-vad', 'Harish Patel', 'harish.patel@lnt.example.com', '9824055502', 'Plant HR', 'HR'),
  sp('spoc-14', 'cli-wipro', 'loc-wipro-blr', 'Divya Krishnan', 'divya.k@wipro.example.com', '9880066601', 'Staffing Partner Manager', 'Account Manager'),
  sp('spoc-15', 'cli-rel', 'loc-rel-mum', 'Faisal Ansari', 'faisal.ansari@rrl.example.com', '9892077701', 'Area Manager', 'Operations'),
  sp('spoc-16', 'cli-rel', '', 'Neha Joshi', 'neha.joshi@rrl.example.com', '9892077702', 'Head - Store HR', 'HR', 'Active', '9892077755'),
  sp('spoc-17', 'cli-airtel', 'loc-air-gur', 'Gaurav Malhotra', 'gaurav.m@airtel.example.com', '9810088801', 'Sourcing Manager', 'HR'),
  sp('spoc-18', 'cli-airtel', '', 'Shruti Verma', 'shruti.verma@airtel.example.com', '9810088802', 'Billing Specialist', 'Finance'),
  sp('spoc-19', 'cli-tbs', 'loc-tbs-chn', 'Ganesh Subramanian', 'ganesh.s@tbs.example.com', '9840099901', 'HR Business Partner', 'HR'),
  sp('spoc-20', 'cli-asian', '', 'Prakash Mehta', 'prakash.mehta@asianpaints.example.com', '9820010001', 'Plant HR Lead', 'HR', 'Inactive'),
];

const SPOC_DEPT_OVERRIDE = { 'spoc-12': 'Compliance', 'spoc-13': 'Compliance', 'spoc-19': 'NAPS', 'spoc-18': 'Finance', 'spoc-16': 'Hiring' };
SEED_SPOCS.forEach((x, i) => {
  SEED_SPOCS[i] = { ...x, department: SPOC_DEPT_OVERRIDE[x.id] ?? DEFAULT_DEPARTMENT[x.type] };
});

const esc = (
  id,
  clientId,
  locationId,
  trigger,
  level,
  spocId,
  priority,
  responseSlaMins,
  status = 'Active',
  notes = ''
) => ({ id, clientId, locationId, trigger, level, spocId, priority, responseSlaMins, notes, status, createdOn: shiftIso('2026-08-02') });

/** Demo escalation chains; clients not listed here show up as gaps in the overview. */
export const SEED_ESCALATIONS = [
  esc('esc-1', 'cli-hdfc', '', 'Onboarding delay', 'L1', 'spoc-7', 'Medium', 240),
  esc('esc-2', 'cli-hdfc', '', 'Onboarding delay', 'L2', 'spoc-6', 'High', 480),
  esc('esc-3', 'cli-hdfc', '', 'Onboarding delay', 'L3', 'spoc-8', 'Critical', 1440, 'Active', 'Escalate to the regional head if onboarding is blocked for more than 3 days.'),
  esc('esc-4', 'cli-tcs', '', 'Payroll / payment issue', 'L1', 'spoc-1', 'High', 120),
  esc('esc-5', 'cli-tcs', '', 'Payroll / payment issue', 'L2', 'spoc-2', 'Critical', 360),
  esc('esc-6', 'cli-tcs', 'loc-tcs-pune', 'Attendance dispute', 'L1', 'spoc-3', 'Medium', 240),
  esc('esc-7', 'cli-infy', '', 'Onboarding delay', 'L1', 'spoc-4', 'Medium', 480),
  esc('esc-8', 'cli-flip', '', 'Attendance dispute', 'L1', 'spoc-9', 'High', 120),
  esc('esc-9', 'cli-flip', '', 'Attendance dispute', 'L2', 'spoc-10', 'High', 480),
];

export const SEED_IMPORTS = [
  {
    id: 'imp-1',
    fileName: 'client_locations_batch_q3.xlsx',
    uploadedBy: 'Ananya (Ops Lead)',
    status: 'Completed',
    insertedRows: 8,
    failedRows: 0,
    uploadedOn: shiftIso('2026-09-12'),
    errors: [],
  },
  {
    id: 'imp-2',
    fileName: 'retail_stores_oct.xlsx',
    uploadedBy: 'Ananya (Ops Lead)',
    status: 'Completed with errors',
    insertedRows: 3,
    failedRows: 2,
    uploadedOn: shiftIso('2026-10-02'),
    errors: ['Row 4: client "Reliance Retail Pvt" does not exist.', 'Row 6: location code 8101 already exists for this client.'],
  },
];

export const buildSeedState = () => ({
  industries: SEED_INDUSTRIES,
  clients: SEED_CLIENTS,
  locations: SEED_LOCATIONS,
  vacancies: SEED_VACANCIES,
  spocs: SEED_SPOCS,
  imports: SEED_IMPORTS,
  escalations: SEED_ESCALATIONS,
});
