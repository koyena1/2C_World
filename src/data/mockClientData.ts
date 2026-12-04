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

export type MasterStatus = 'Active' | 'Inactive';
export type LocationStatus = 'Active' | 'Inactive' | 'Dead';
/** 'Active' and 'Inactive' are the old values (saved data is migrated to Open and On Hold when it loads). */
export type VacancyStatus = 'Draft' | 'Pending Approval' | 'Open' | 'On Hold' | 'Filled' | 'Closed' | 'Active' | 'Inactive';
export const VACANCY_STATUSES: VacancyStatus[] = ['Draft', 'Pending Approval', 'Open', 'On Hold', 'Filled', 'Closed'];
export type VerificationStatus = 'Verified' | 'Pending' | 'Unverified';
export type EntityType = 'Parent' | 'Child';
export type CollarType = 'White Collar' | 'Blue Collar' | 'Grey Collar';
export type BoundaryType = 'Circle' | 'Polygon';
export type SpocType = 'HR' | 'Operations' | 'Finance' | 'Escalation' | 'Account Manager';

export const INDUSTRY_CATEGORIES = ['Services & Technology', 'Financial Services', 'Trade & Distribution', 'Manufacturing & Engineering', 'Healthcare & Life Sciences', 'Infrastructure & Utilities', 'Agriculture & Allied', 'Other'] as const;
export type IndustryCategory = (typeof INDUSTRY_CATEGORIES)[number];

/* ---- Industry templates (Clients Industry -> Template). Every value is editable data, not a built-in statutory rule. ---- */
export type TemplateStatus = 'Draft' | 'Active' | 'Inactive';
export const TEMPLATE_STATUSES: TemplateStatus[] = ['Draft', 'Active', 'Inactive'];
/** "Suggested" is a starting point someone configured. "Verified" needs an official reference (notification, circular or portal link). */
export type DefaultBasis = 'Suggested' | 'Verified';
export const RECOMMENDATIONS = ['Recommended', 'Optional', 'Not typical'] as const;
export type Recommendation = (typeof RECOMMENDATIONS)[number];
export type ComplianceKey = 'PF' | 'ESIC' | 'GMC';
export const COMPLIANCE_KEYS: ComplianceKey[] = ['PF', 'ESIC', 'GMC'];

export interface ComplianceDefault {
  key: ComplianceKey;
  recommendation: Recommendation;
  note: string;
  basis: DefaultBasis;
  sourceRef: string;
}
export interface StatutoryDefault {
  id: string;
  /** A registration type from Legal & Tax Entities (CLRA, PF, ESIC, NAPS) or a free-text requirement. */
  label: string;
  basis: DefaultBasis;
  sourceRef: string;
}
export interface SafetyDefaults {
  documents: string[];
  training: string[];
  ppe: string[];
}
export interface OnboardingDefaults {
  documents: string[];
  requirements: string[];
}
export interface IndustryTemplate {
  status: TemplateStatus;
  compliance: ComplianceDefault[];
  statutory: StatutoryDefault[];
  /** Check names are the BGV check types used in Compliance. */
  bgv: { checks: string[]; tatDays: number };
  safety: SafetyDefaults;
  onboarding: OnboardingDefaults;
  updatedBy: string;
  updatedOn: string;
}

/** Client-specific choices. A section that is present here wins over the industry template; absent sections follow it. */
export interface ClientIndustryOverrides {
  statutory?: StatutoryDefault[];
  safety?: SafetyDefaults;
  onboarding?: OnboardingDefaults;
  updatedBy: string;
  updatedOn: string;
}

export interface Industry {
  id: string;
  name: string;
  description: string;
  status: MasterStatus;
  createdOn: string;
  category?: IndustryCategory;
  /** undefined = not set up yet (saved data from before templates; seeded on load). null = removed on purpose. */
  template?: IndustryTemplate | null;
}

export interface Client {
  id: string;
  name: string;
  entityType: EntityType;
  /** Registered legal entity name. */
  legalEntity: string;
  /** Parent client id when entityType is "Child". */
  parentId: string;
  collarType: CollarType;
  verticals: string[];
  /** Employee code prefix, e.g. "TCS". */
  empCodePattern: string;
  empCodeStart: number;
  industryId: string;
  verification: VerificationStatus;
  /** Small logo as a data URL (optional). */
  logo?: string;
  status: MasterStatus;
  createdOn: string;
  /** Client Overview profile (all optional so data saved before this module existed still loads; see clientOverview.ts for defaults). */
  profile?: ClientProfile;
}

export type ClientTier = 'Tier 1' | 'Tier 2' | 'Tier 3';
export type ApprovalStatus = 'Draft' | 'Pending Approval' | 'Approved' | 'Rejected';
export type StaffingTrack = 'it' | 'nonIt' | 'general' | 'naps' | 'nats';

export interface ClientProfile {
  /** Short unique client code, e.g. "2C-TCS". */
  clientCode?: string;
  tier?: ClientTier | '';
  /** Internal account owner (a 2COMS employee). */
  owner?: string;
  approval?: ApprovalStatus;
  approvalNote?: string;
  submittedBy?: string;
  submittedOn?: string;
  reviewedBy?: string;
  reviewedOn?: string;
  tracks?: Record<StaffingTrack, boolean>;
  /** Brand colour as #RRGGBB. */
  brandColor?: string;
  welcomeNote?: string;
  /** Client-specific safety / onboarding / statutory choices that override the industry template. */
  industryOverrides?: ClientIndustryOverrides;
}

export interface GeoPoint {
  lat: string;
  long: string;
}

export interface GeoFence {
  lat: string;
  long: string;
  boundaryType: BoundaryType;
  /** Circle radius in metres. */
  radius: number;
  polygon: GeoPoint[];
}

export interface Announcement {
  id: string;
  title: string;
  message: string;
  audience: 'All employees' | 'Managers' | 'Candidates';
  priority: 'Normal' | 'High';
  publishOn: string;
  expiresOn: string;
}

export interface LocationHoliday {
  id: string;
  name: string;
  date: string;
  type: 'Mandatory' | 'Optional';
}

export interface AttendanceSettings {
  homeBranch: boolean;
  geoFenceMandatory: boolean;
  selfieRequired: boolean;
  allowOutsideFence: boolean;
  shiftStart: string;
  shiftEnd: string;
  lateGraceMins: number;
  fullDayHours: number;
  halfDayHours: number;
  weeklyOffs: string[];
  allowRegularization: boolean;
  regularizationWindowDays: number;
}

export type WorkMode = 'On-site' | 'Hybrid' | 'Remote';
export const WORK_MODES: WorkMode[] = ['On-site', 'Hybrid', 'Remote'];

export type EsicApplicability = 'Applicable' | 'Not Applicable' | 'Requires Verification';
export const ESIC_APPLICABILITY: EsicApplicability[] = ['Applicable', 'Not Applicable', 'Requires Verification'];

/**
 * ESIC area check for one site. `source` stays "Demo mapping" until someone records an official reference and
 * marks the check Verified; the UI always labels demo mappings as such.
 */
export interface EsicAreaCheck {
  applicability: EsicApplicability;
  verification: VerificationStatus;
  source: 'Demo mapping' | 'Official source';
  /** Notification / circular / portal reference. Required to mark a check Verified. */
  sourceRef: string;
  effectiveDate: string;
  remarks: string;
}

/** DEMO DATA ONLY. City -> ESIC applicability used to pre-fill the check. Not verified against any official ESIC notification. */
export const DEMO_ESIC_BY_CITY: Record<string, EsicApplicability> = {
  Mumbai: 'Applicable',
  Thane: 'Applicable',
  Pune: 'Applicable',
  Bengaluru: 'Applicable',
  Chennai: 'Applicable',
  Hyderabad: 'Applicable',
  Kolkata: 'Applicable',
  Delhi: 'Applicable',
};
export const demoEsicFor = (city: string): EsicApplicability => DEMO_ESIC_BY_CITY[city] ?? 'Requires Verification';
export const DEFAULT_ESIC = (city: string): EsicAreaCheck => ({
  applicability: demoEsicFor(city),
  verification: 'Unverified',
  source: 'Demo mapping',
  sourceRef: '',
  effectiveDate: '',
  remarks: '',
});

/* ---------------- Site Rules (UI-11): all keyed to one ClientLocation, stored on it ---------------- */

export type BiometricMode = 'Mandatory' | 'Optional' | 'Fallback only';
export const BIOMETRIC_MODES: BiometricMode[] = ['Mandatory', 'Optional', 'Fallback only'];
export type BiometricDeviceType = 'Fingerprint' | 'Face Recognition' | 'Iris Scan' | 'RFID / Smart Card';
export const BIOMETRIC_DEVICE_TYPES: BiometricDeviceType[] = ['Fingerprint', 'Face Recognition', 'Iris Scan', 'RFID / Smart Card'];

export interface BiometricRules {
  enabled: boolean;
  mode: BiometricMode;
  deviceTypes: BiometricDeviceType[];
  requireEnrolment: boolean;
  livenessCheck: boolean;
  /** Failed matches allowed before the punch is flagged for review. */
  maxFailedAttempts: number;
  /** Minimum gap between two punches from the same employee. */
  duplicatePunchGapMins: number;
  allowManualFallback: boolean;
  effectiveFrom: string;
}

/** Shifts, week-off patterns and holiday calendars are referenced by id from the Attendance / Holiday masters. */
export interface ShiftHolidayRules {
  shiftIds: string[];
  defaultShiftId: string;
  weeklyOffPatternId: string;
  holidayCalendarId: string;
  effectiveFrom: string;
}

export type WageZone = 'Area A' | 'Area B' | 'Area C' | 'State notified';
export const WAGE_ZONES: WageZone[] = ['Area A', 'Area B', 'Area C', 'State notified'];
export type WageCategory = 'Unskilled' | 'Semi-skilled' | 'Skilled' | 'Highly skilled';
export const WAGE_CATEGORIES: WageCategory[] = ['Unskilled', 'Semi-skilled', 'Skilled', 'Highly skilled'];

export interface WageZoneEntry {
  id: string;
  zone: WageZone;
  category: WageCategory;
  effectiveFrom: string;
  /** '' = open ended. */
  effectiveTo: string;
  /** Optional reference rate (INR per month) for compliance cross-checks. Demo value unless a notification reference is given. */
  referenceRate: number | null;
  /** Government notification / gazette reference. */
  reference: string;
  remarks: string;
  status: MasterStatus;
}

export type PickupType = 'Pickup' | 'Drop' | 'Pickup & Drop';
export const PICKUP_TYPES: PickupType[] = ['Pickup', 'Drop', 'Pickup & Drop'];

export interface PickupPoint {
  id: string;
  name: string;
  type: PickupType;
  address: string;
  landmark: string;
  lat: string;
  long: string;
  status: MasterStatus;
}

export interface SiteRules {
  biometric: BiometricRules;
  shiftHoliday: ShiftHolidayRules;
  wageZones: WageZoneEntry[];
  pickupPoints: PickupPoint[];
}

export const DEFAULT_SITE_RULES = (): SiteRules => ({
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

export interface ClientLocation {
  id: string;
  clientId: string;
  name: string;
  code: string;
  /** Site Rules & Geofence configuration (geofence itself stays in `geo`). */
  siteRules?: SiteRules;
  /** Site / plant / branch type (one of LOCATION_TYPES). */
  type: string;
  /** Optional alphanumeric site code, unique within the client (the numeric `code` is kept for existing flows). */
  siteCode?: string;
  /** Legal & Tax Entities id. '' / undefined = inherit the client's legal entity. */
  legalEntityId?: string;
  workMode?: WorkMode;
  pincode?: string;
  /** Date this site's details apply from. */
  effectiveDate?: string;
  remarks?: string;
  esic?: EsicAreaCheck;
  address1: string;
  address2: string;
  state: string;
  city: string;
  district: string;
  info: string;
  status: LocationStatus;
  createdOn: string;
  geo: GeoFence;
  announcements: Announcement[];
  holidays: LocationHoliday[];
  attendance: AttendanceSettings;
}

/** Employment terms, using the same labels as the ESIC applicability rules so the two always line up. */
export const EMPLOYMENT_TYPES = ['Permanent', 'Fixed-term', 'Contract (third-party payroll)', 'Apprentice', 'Intern / Trainee'] as const;
export type EmploymentType = (typeof EMPLOYMENT_TYPES)[number];
export const WAGE_STRUCTURES = ['Basic + HRA + allowances', 'Consolidated monthly pay', 'Minimum wage + allowances', 'Stipend (apprentice / trainee)'] as const;
export type WageStructure = (typeof WAGE_STRUCTURES)[number];
export const JOB_DEPARTMENTS = ['Operations', 'Technology', 'Customer Service', 'Sales', 'Finance & Accounts', 'HR & Admin', 'Logistics & Warehouse', 'Manufacturing', 'Quality & Safety', 'Retail'] as const;
export const SKILL_CATEGORIES = ['', 'Unskilled', 'Semi-skilled', 'Skilled', 'Highly skilled'] as const;
export type SkillCategory = (typeof SKILL_CATEGORIES)[number];

export type VacancyApprovalStatus = 'Not submitted' | 'Pending' | 'Approved' | 'Auto-approved' | 'Rejected';
export interface VacancyApproval {
  status: VacancyApprovalStatus;
  /** Why approval is needed (from the hiring rules and the live compliance checks). */
  reasons: string[];
  by: string;
  at: string;
  note: string;
}

export interface VacancyEvent {
  id: string;
  at: string;
  by: string;
  action: string;
  note: string;
}

/**
 * A vacancy is a job opening at one client location. `name` is the job title and `openings` is the approved headcount.
 * Everything after `createdOn` is optional so vacancies saved before Role & Live PF/ESIC Check still load (see vacancyDefaults.ts).
 */
export interface Vacancy {
  id: string;
  clientId: string;
  locationId: string;
  name: string;
  openings: number;
  status: VacancyStatus;
  createdOn: string;
  code?: string;
  designation?: string;
  department?: string;
  description?: string;
  skills?: string[];
  employmentType?: EmploymentType;
  /** Legal & Tax Entities id. '' = the entity the client and location already map to. */
  legalEntityId?: string;
  /** Positions already filled. */
  filled?: number;
  /** Annual CTC per employee, INR. */
  ctcAnnual?: number;
  /** Monthly gross salary range, INR (not used for apprentices and interns). */
  salaryMin?: number;
  salaryMax?: number;
  /** Monthly stipend, INR (apprentices and interns). */
  stipend?: number;
  wageStructure?: WageStructure;
  /** Skill category used to check the site's minimum wage zone. */
  skillCategory?: SkillCategory;
  approval?: VacancyApproval;
  holdReason?: string;
  closeReason?: string;
  events?: VacancyEvent[];
}

/** Business department a client contact belongs to (UI-12). */
export type ContactDepartment = 'Hiring' | 'Operations' | 'Finance' | 'Compliance' | 'NAPS';
export const CONTACT_DEPARTMENTS: ContactDepartment[] = ['Hiring', 'Operations', 'Finance', 'Compliance', 'NAPS'];

/** Department used for contacts saved before the field existed, derived from the SPOC type. */
export const DEFAULT_DEPARTMENT: Record<SpocType, ContactDepartment> = {
  HR: 'Hiring',
  Operations: 'Operations',
  Finance: 'Finance',
  Escalation: 'Operations',
  'Account Manager': 'Operations',
};

export type EscalationLevel = 'L1' | 'L2' | 'L3';
export const ESCALATION_LEVELS: EscalationLevel[] = ['L1', 'L2', 'L3'];
export type EscalationPriority = 'Critical' | 'High' | 'Medium' | 'Low';
export const ESCALATION_PRIORITIES: EscalationPriority[] = ['Critical', 'High', 'Medium', 'Low'];
export const ESCALATION_TRIGGERS = [
  'Onboarding delay',
  'Attendance dispute',
  'Payroll / payment issue',
  'Compliance breach',
  'NAPS / apprenticeship issue',
  'Contract / billing dispute',
  'Other',
] as const;
export type EscalationTrigger = (typeof ESCALATION_TRIGGERS)[number];

/**
 * One step of a client's escalation chain. A chain is the set of rules that share (clientId, locationId, trigger);
 * locationId '' means the chain applies to every location of the client unless a location-specific chain exists.
 */
export interface EscalationRule {
  id: string;
  clientId: string;
  /** '' = all locations of the client. */
  locationId: string;
  trigger: EscalationTrigger;
  level: EscalationLevel;
  /** Responsible contact (Spoc.id). */
  spocId: string;
  priority: EscalationPriority;
  /** Response SLA in minutes. */
  responseSlaMins: number;
  notes: string;
  status: MasterStatus;
  createdOn: string;
}

export interface Spoc {
  id: string;
  clientId: string;
  /** Department (Hiring, Operations, Finance, Compliance, NAPS). Optional so older saved data still loads. */
  department?: ContactDepartment;
  /** '' = applies to every location of the client. */
  locationId: string;
  name: string;
  email: string;
  phone: string;
  altPhone: string;
  designation: string;
  type: SpocType;
  status: MasterStatus;
  createdOn: string;
}

export interface LocationImportJob {
  id: string;
  fileName: string;
  uploadedBy: string;
  status: 'Completed' | 'Completed with errors' | 'Failed';
  insertedRows: number;
  failedRows: number;
  uploadedOn: string;
  errors: string[];
}

export interface ClientState {
  industries: Industry[];
  clients: Client[];
  locations: ClientLocation[];
  vacancies: Vacancy[];
  spocs: Spoc[];
  imports: LocationImportJob[];
  escalations: EscalationRule[];
}

/* ------------------------------------------------------------------ */
/* Reference lists                                                      */
/* ------------------------------------------------------------------ */

export const COLLAR_TYPES: CollarType[] = ['White Collar', 'Blue Collar', 'Grey Collar'];
export const VERIFICATION_STATUSES: VerificationStatus[] = ['Verified', 'Pending', 'Unverified'];
export const CLIENT_TIERS: ClientTier[] = ['Tier 1', 'Tier 2', 'Tier 3'];
export const APPROVAL_STATUSES: ApprovalStatus[] = ['Draft', 'Pending Approval', 'Approved', 'Rejected'];
export const CLIENT_OWNERS = ['Ananya Mehta', 'Rohan Iyer', 'Neha Kapoor', 'Sandeep Rao', 'Pooja Nair'];
export const STAFFING_TRACKS: { id: StaffingTrack; label: string; hint: string }[] = [
  { id: 'it', label: 'IT', hint: 'Software, infrastructure and tech-services hiring' },
  { id: 'nonIt', label: 'Non-IT', hint: 'Operations, sales, support and back-office hiring' },
  { id: 'general', label: 'General', hint: 'General staffing and payroll-based hiring' },
  { id: 'naps', label: 'NAPS', hint: 'National Apprenticeship Promotion Scheme' },
  { id: 'nats', label: 'NATS', hint: 'National Apprenticeship Training Scheme' },
];
export const BRAND_SWATCHES = ['#2563EB', '#0EA5E9', '#14B8A6', '#16A34A', '#F59E0B', '#EF4444', '#8B5CF6', '#EC4899', '#0F172A'];
export const SPOC_TYPES: SpocType[] = ['HR', 'Operations', 'Finance', 'Escalation', 'Account Manager'];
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
export const STATE_CITIES: Record<string, string[]> = {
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
export const CITY_COORDS: Record<string, [string, string]> = {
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

export const DEFAULT_ATTENDANCE: AttendanceSettings = {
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

export const DEFAULT_GEOFENCE = (city = 'Mumbai'): GeoFence => {
  const [lat, long] = CITY_COORDS[city] ?? ['', ''];
  return { lat, long, boundaryType: 'Circle', radius: 200, polygon: [] };
};

/** National holidays offered by the "Load default calendar" action on a location's Holiday Calendar tab. */
export const DEFAULT_HOLIDAYS: Omit<LocationHoliday, 'id'>[] = [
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

const ind = (id: string, name: string, description: string, status: MasterStatus = 'Active', day = '2026-03-02'): Industry => ({
  id,
  name,
  description,
  status,
  createdOn: shiftIso(day),
});

export const SEED_INDUSTRIES: Industry[] = [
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
  id: string,
  name: string,
  industryId: string,
  legalEntity: string,
  empCodePattern: string,
  empCodeStart: number,
  collarType: CollarType,
  verticals: string[],
  verification: VerificationStatus,
  status: MasterStatus,
  day: string,
  extra: Partial<Client> = {}
): Client => ({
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

export const SEED_CLIENTS: Client[] = [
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

const geo = (city: string, radius = 200, dLat = 0, dLong = 0): GeoFence => {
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
const DEMO_CITY_PIN: Record<string, string> = {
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
  id: string,
  clientId: string,
  name: string,
  code: string,
  type: string,
  state: string,
  city: string,
  address1: string,
  status: LocationStatus = 'Active',
  extra: Partial<ClientLocation> = {}
): ClientLocation => ({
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

const ann = (id: string, title: string, message: string, audience: Announcement['audience'], priority: Announcement['priority'], publishDay: string, expiryDay: string): Announcement => ({
  id,
  title,
  message,
  audience,
  priority,
  publishOn: shiftIso(publishDay),
  expiresOn: shiftIso(expiryDay),
});

const hol = (id: string, name: string, date: string, type: LocationHoliday['type'] = 'Mandatory'): LocationHoliday => ({ id, name, date, type });

const COMMON_HOLIDAYS = (p: string): LocationHoliday[] => [
  hol(`${p}-h1`, 'Republic Day', '2027-01-26'),
  hol(`${p}-h2`, 'Holi', '2027-03-22'),
  hol(`${p}-h3`, 'Independence Day', '2027-08-15'),
  hol(`${p}-h4`, 'Gandhi Jayanti', '2027-10-02'),
  hol(`${p}-h5`, 'Diwali', '2027-10-29'),
  hol(`${p}-h6`, 'Christmas', '2027-12-25', 'Optional'),
];

export const SEED_LOCATIONS: ClientLocation[] = [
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

const vac = (id: string, clientId: string, locationId: string, name: string, openings: number, status: VacancyStatus = 'Active', day = '2026-08-10'): Vacancy => ({
  id,
  clientId,
  locationId,
  name,
  openings,
  status,
  createdOn: shiftIso(day),
});

export const SEED_VACANCIES: Vacancy[] = [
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
  id: string,
  clientId: string,
  locationId: string,
  name: string,
  email: string,
  phone: string,
  designation: string,
  type: SpocType,
  status: MasterStatus = 'Active',
  altPhone = ''
): Spoc => ({ id, clientId, locationId, name, email, phone, altPhone, designation, type, status, createdOn: shiftIso('2026-07-14') });

export const SEED_SPOCS: Spoc[] = [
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

const SPOC_DEPT_OVERRIDE: Record<string, ContactDepartment> = { 'spoc-12': 'Compliance', 'spoc-13': 'Compliance', 'spoc-19': 'NAPS', 'spoc-18': 'Finance', 'spoc-16': 'Hiring' };
SEED_SPOCS.forEach((x, i) => {
  SEED_SPOCS[i] = { ...x, department: SPOC_DEPT_OVERRIDE[x.id] ?? DEFAULT_DEPARTMENT[x.type] };
});

const esc = (
  id: string,
  clientId: string,
  locationId: string,
  trigger: EscalationTrigger,
  level: EscalationLevel,
  spocId: string,
  priority: EscalationPriority,
  responseSlaMins: number,
  status: MasterStatus = 'Active',
  notes = ''
): EscalationRule => ({ id, clientId, locationId, trigger, level, spocId, priority, responseSlaMins, notes, status, createdOn: shiftIso('2026-08-02') });

/** Demo escalation chains; clients not listed here show up as gaps in the overview. */
export const SEED_ESCALATIONS: EscalationRule[] = [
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

export const SEED_IMPORTS: LocationImportJob[] = [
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

export const buildSeedState = (): ClientState => ({
  industries: SEED_INDUSTRIES,
  clients: SEED_CLIENTS,
  locations: SEED_LOCATIONS,
  vacancies: SEED_VACANCIES,
  spocs: SEED_SPOCS,
  imports: SEED_IMPORTS,
  escalations: SEED_ESCALATIONS,
});
