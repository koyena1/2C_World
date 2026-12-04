import { useEffect, useState, useSyncExternalStore } from 'react';
import {
  buildSeedState,
  DEFAULT_ATTENDANCE,
  DEFAULT_ESIC,
  DEFAULT_GEOFENCE,
  DEFAULT_SITE_RULES,
  CONTACT_DEPARTMENTS,
  DEFAULT_DEPARTMENT,
  SEED_ESCALATIONS,
  type EscalationRule,
  type BiometricRules,
  type PickupPoint,
  type ShiftHolidayRules,
  type SiteRules,
  type WageZoneEntry,
  type EsicAreaCheck,
  type WorkMode,
  DEFAULT_HOLIDAYS,
  type Announcement,
  type ApprovalStatus,
  type ClientTier,
  type StaffingTrack,
  type AttendanceSettings,
  type Client,
  type ClientLocation,
  type ClientState,
  type GeoFence,
  type Industry,
  type LocationHoliday,
  type LocationImportJob,
  type LocationStatus,
  type MasterStatus,
  type Spoc,
  type Vacancy,
  type VacancyStatus,
} from '../../data/mockClientData';
import { seedIndustryExtras } from '../../data/industryTemplateDefaults';
import { enrichVacancy } from '../../data/vacancyDefaults';
import { safeGetItem, safeSetItem } from '../../utils/storage';
import { todayIso } from '../../utils/today';
import type { AppRole } from '../hr-ops/hrOps.config';
import { INITIAL_SHIFTS, INITIAL_WEEKOFF_PATTERNS } from '../../data/mockAttendanceData';
import { INITIAL_HOLIDAY_CALENDARS } from '../../data/mockHolidayMasterData';
import { siteRulesAccess } from './locationSite';
import { CODE_RE, HEX_RE, WELCOME_MAX, completenessItems, missingForSubmit, overviewPermissions, resolveProfile } from './clientOverview';

/**
 * Client Management data layer (frontend only, API-ready).
 *
 * Every screen reads through `useClientData()` and writes through the `clientService` functions below, so a real
 * backend can later replace this file (same signatures; each action returns `{ ok, error? }`) without touching the
 * UI. Until then the data lives in memory and is mirrored to localStorage so it survives a refresh.
 */

const STORAGE_KEY = '2coms_client_management_v1';

export type Result<T = undefined> = { ok: true; data?: T } | { ok: false; error: string };
const ok = <T,>(data?: T): Result<T> => ({ ok: true, data });
const fail = (error: string): Result<never> => ({ ok: false, error });

/** Approval status is the single source of truth; the Client List's "Verification" column always mirrors it. */
const VERIFICATION_FOR: Record<ApprovalStatus, Client['verification']> = { Draft: 'Unverified', 'Pending Approval': 'Pending', Approved: 'Verified', Rejected: 'Unverified' };
const APPROVAL_FROM_VERIFICATION: Record<Client['verification'], ApprovalStatus> = { Verified: 'Approved', Pending: 'Pending Approval', Unverified: 'Draft' };

const normalize = (s: ClientState): ClientState => ({
  ...s,
  // Vacancies saved before job-opening details existed get starting values and the new status names.
  vacancies: s.vacancies.map((v, i) => enrichVacancy(v, i, s)),
  // Industries saved before templates existed get a category and (for the demo industries) a starting template.
  industries: s.industries.map((i) => ({ ...i, ...seedIndustryExtras(i) })),
  // UI-10: sites saved before the extra fields existed get safe defaults (no data is rewritten otherwise).
  spocs: s.spocs.map((x) => (x.department ? x : { ...x, department: DEFAULT_DEPARTMENT[x.type] })),
  // Data saved before UI-12 has no escalation matrix: start from the demo chains.
  escalations: s.escalations ?? SEED_ESCALATIONS,
  locations: s.locations.map((l) => ({ ...l, workMode: l.workMode ?? 'On-site', esic: l.esic ?? DEFAULT_ESIC(l.city), siteRules: l.siteRules ?? DEFAULT_SITE_RULES() })),
  clients: s.clients.map((c) => {
    const approval = resolveProfile(c).approval;
    return c.verification === VERIFICATION_FOR[approval] ? c : { ...c, verification: VERIFICATION_FOR[approval] };
  }),
});

const load = (): ClientState => {
  const raw = safeGetItem(STORAGE_KEY);
  if (raw) {
    try {
      const parsed = JSON.parse(raw) as ClientState;
      if (parsed && Array.isArray(parsed.clients) && Array.isArray(parsed.locations) && Array.isArray(parsed.industries)) return normalize(parsed);
    } catch {
      // fall through to the demo data
    }
  }
  return normalize(buildSeedState());
};

let state: ClientState = load();
const listeners = new Set<() => void>();

const commit = (next: ClientState) => {
  state = next;
  safeSetItem(STORAGE_KEY, JSON.stringify(next));
  listeners.forEach((l) => l());
};

const subscribe = (l: () => void) => {
  listeners.add(l);
  return () => listeners.delete(l);
};

export const useClientData = (): ClientState => useSyncExternalStore(subscribe, () => state);
export const getClientData = (): ClientState => state;

let seq = 0;
const newId = (prefix: string) => `${prefix}-${Date.now().toString(36)}${(seq++).toString(36)}`;

/* ------------------------------------------------------------------ */
/* Lookups                                                              */
/* ------------------------------------------------------------------ */

export const clientName = (s: ClientState, id: string) => s.clients.find((c) => c.id === id)?.name ?? '—';
export const industryName = (s: ClientState, id: string) => s.industries.find((i) => i.id === id)?.name ?? '—';
export const locationName = (s: ClientState, id: string) => (id ? s.locations.find((l) => l.id === id)?.name ?? '—' : 'All locations');

const same = (a: string, b: string) => a.trim().toLowerCase() === b.trim().toLowerCase();
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const PHONE_RE = /^[6-9]\d{9}$/;

/* ------------------------------------------------------------------ */
/* Industries                                                           */
/* ------------------------------------------------------------------ */

export type IndustryInput = Pick<Industry, 'name' | 'description' | 'status'> & { category?: Industry['category'] };

const validateIndustry = (input: IndustryInput, id?: string): string | null => {
  if (!input.name.trim()) return 'Industry name is required.';
  if (input.name.trim().length < 2) return 'Industry name is too short.';
  if (state.industries.some((i) => i.id !== id && same(i.name, input.name))) return 'An industry with this name already exists.';
  return null;
};

const addIndustry = (input: IndustryInput): Result<Industry> => {
  const error = validateIndustry(input);
  if (error) return fail(error);
  const item: Industry = { id: newId('ind'), name: input.name.trim(), description: input.description.trim(), status: input.status, category: input.category ?? 'Other', template: undefined, createdOn: todayIso() };
  commit({ ...state, industries: [item, ...state.industries] });
  return ok(item);
};

const updateIndustry = (id: string, input: IndustryInput): Result => {
  const error = validateIndustry(input, id);
  if (error) return fail(error);
  commit({ ...state, industries: state.industries.map((i) => (i.id === id ? { ...i, name: input.name.trim(), description: input.description.trim(), status: input.status, category: input.category ?? i.category } : i)) });
  return ok();
};

const setIndustryStatus = (id: string, status: MasterStatus): Result => {
  commit({ ...state, industries: state.industries.map((i) => (i.id === id ? { ...i, status } : i)) });
  return ok();
};

/* ------------------------------------------------------------------ */
/* Clients                                                              */
/* ------------------------------------------------------------------ */

export type ClientInput = Omit<Client, 'id' | 'createdOn'>;

const validateClient = (input: ClientInput, id?: string): string | null => {
  if (!input.name.trim()) return 'Client name is required.';
  if (state.clients.some((c) => c.id !== id && same(c.name, input.name))) return 'A client with this name already exists.';
  if (!input.legalEntity) return 'Select the legal entity.';
  if (input.entityType === 'Child') {
    if (!input.parentId) return 'Select the parent company for a child entity.';
    if (id && input.parentId === id) return 'A client cannot be its own parent.';
  }
  if (!input.industryId) return 'Select an industry.';
  if (input.verticals.length === 0) return 'Select at least one business vertical.';
  const prefix = input.empCodePattern.trim().toUpperCase();
  if (!/^[A-Z0-9]{2,6}$/.test(prefix)) return 'Employee code prefix must be 2 to 6 letters or digits.';
  if (state.clients.some((c) => c.id !== id && c.empCodePattern.toUpperCase() === prefix)) return `Employee code prefix "${prefix}" is already used by another client.`;
  if (!Number.isInteger(input.empCodeStart) || input.empCodeStart < 1) return 'Employee code starting number must be a positive whole number.';
  return null;
};

const addClient = (input: ClientInput): Result<Client> => {
  const error = validateClient(input);
  if (error) return fail(error);
  const item: Client = {
    ...input,
    id: newId('cli'),
    name: input.name.trim(),
    empCodePattern: input.empCodePattern.trim().toUpperCase(),
    parentId: input.entityType === 'Child' ? input.parentId : '',
    createdOn: todayIso(),
  };
  commit({ ...state, clients: [item, ...state.clients] });
  return ok(item);
};

const updateClient = (id: string, input: ClientInput): Result => {
  const error = validateClient(input, id);
  if (error) return fail(error);
  commit({
    ...state,
    clients: state.clients.map((c) => {
      if (c.id !== id) return c;
      const currentApproval = resolveProfile(c).approval;
      // Changing Verification in the edit dialog moves the approval status with it (a rejected profile stays rejected while unverified).
      const approval: ApprovalStatus =
        input.verification === c.verification ? currentApproval : input.verification === 'Unverified' && currentApproval === 'Rejected' ? 'Rejected' : APPROVAL_FROM_VERIFICATION[input.verification];
      return {
        ...c,
        ...input,
        name: input.name.trim(),
        empCodePattern: input.empCodePattern.trim().toUpperCase(),
        parentId: input.entityType === 'Child' ? input.parentId : '',
        verification: VERIFICATION_FOR[approval],
        profile: { ...c.profile, approval },
      };
    }),
  });
  return ok();
};

const setClientStatus = (id: string, status: MasterStatus): Result => {
  commit({ ...state, clients: state.clients.map((c) => (c.id === id ? { ...c, status } : c)) });
  return ok();
};

/* ------------------------------------------------------------------ */
/* Client Overview: profile, staffing tracks, branding and approval      */
/* ------------------------------------------------------------------ */

export type OverviewInput = {
  name: string;
  clientCode: string;
  tier: ClientTier | '';
  industryId: string;
  owner: string;
  tracks: Record<StaffingTrack, boolean>;
  logo?: string;
  brandColor: string;
  welcomeNote: string;
};

const validateOverview = (input: OverviewInput, id: string): string | null => {
  if (!input.name.trim()) return 'Client name is required.';
  if (state.clients.some((c) => c.id !== id && same(c.name, input.name))) return 'A client with this name already exists.';
  const code = input.clientCode.trim().toUpperCase();
  if (!CODE_RE.test(code)) return 'Client code must be 3 to 12 letters, digits or hyphens (e.g. 2C-TCS).';
  if (state.clients.some((c) => c.id !== id && resolveProfile(c).clientCode.toUpperCase() === code)) return `Client code "${code}" is already used by another client.`;
  if (!input.industryId) return 'Select an industry.';
  if (input.brandColor && !HEX_RE.test(input.brandColor)) return 'Brand colour must be a hex value like #2563EB.';
  if (input.welcomeNote.length > WELCOME_MAX) return `Welcome note must be ${WELCOME_MAX} characters or fewer.`;
  return null;
};

const patchClient = (id: string, patch: (c: Client) => Client) => commit({ ...state, clients: state.clients.map((c) => (c.id === id ? patch(c) : c)) });

/**
 * Saves the overview form. An Admin's edit keeps the approval status; an edit by anyone else on an approved or
 * rejected profile sends it back to Draft so it has to be approved again.
 */
const saveOverview = (id: string, input: OverviewInput, role: AppRole): Result<{ revertedToDraft: boolean }> => {
  const isAdmin = role === 'admin';
  const current = state.clients.find((c) => c.id === id);
  if (!current) return fail('Client not found.');
  if (!overviewPermissions(role, resolveProfile(current).approval).canEdit) return fail('You do not have permission to edit this profile right now.');
  const error = validateOverview(input, id);
  if (error) return fail(error);
  const profile = resolveProfile(current);
  const revert = !isAdmin && (profile.approval === 'Approved' || profile.approval === 'Rejected');
  const approval: ApprovalStatus = revert ? 'Draft' : profile.approval;
  patchClient(id, (c) => ({
    ...c,
    name: input.name.trim(),
    industryId: input.industryId,
    logo: input.logo,
    verification: VERIFICATION_FOR[approval],
    profile: {
      ...c.profile,
      clientCode: input.clientCode.trim().toUpperCase(),
      tier: input.tier,
      owner: input.owner,
      tracks: input.tracks,
      brandColor: input.brandColor,
      welcomeNote: input.welcomeNote.trim(),
      approval,
      ...(revert ? { approvalNote: '' } : {}),
    },
  }));
  return ok({ revertedToDraft: revert });
};

const submitForApproval = (id: string, actorName: string, role: AppRole): Result => {
  const c = state.clients.find((x) => x.id === id);
  if (!c) return fail('Client not found.');
  if (!overviewPermissions(role, resolveProfile(c).approval).canSubmit) return fail('You do not have permission to submit this profile.');
  const approval = resolveProfile(c).approval;
  if (approval !== 'Draft' && approval !== 'Rejected') return fail('Only a draft or rejected profile can be submitted.');
  const missing = missingForSubmit(c);
  if (missing.length) return fail(`Complete these before submitting: ${missing.join(', ')}.`);
  patchClient(id, (x) => ({ ...x, verification: VERIFICATION_FOR['Pending Approval'], profile: { ...x.profile, approval: 'Pending Approval', approvalNote: '', submittedBy: actorName, submittedOn: todayIso(), reviewedBy: '', reviewedOn: '' } }));
  return ok();
};

const approveClient = (id: string, actorName: string, role: AppRole): Result => {
  const c = state.clients.find((x) => x.id === id);
  if (!c) return fail('Client not found.');
  if (role !== 'admin') return fail('Only an Admin can approve a client profile.');
  if (resolveProfile(c).approval !== 'Pending Approval') return fail('Only a profile that is pending approval can be approved.');
  patchClient(id, (x) => ({ ...x, verification: VERIFICATION_FOR.Approved, profile: { ...x.profile, approval: 'Approved', approvalNote: '', reviewedBy: actorName, reviewedOn: todayIso() } }));
  return ok();
};

const rejectClient = (id: string, reason: string, actorName: string, role: AppRole): Result => {
  const c = state.clients.find((x) => x.id === id);
  if (!c) return fail('Client not found.');
  if (role !== 'admin') return fail('Only an Admin can reject a client profile.');
  if (resolveProfile(c).approval !== 'Pending Approval') return fail('Only a profile that is pending approval can be rejected.');
  if (reason.trim().length < 5) return fail('Enter a reason for the rejection (at least 5 characters).');
  patchClient(id, (x) => ({ ...x, verification: VERIFICATION_FOR.Rejected, profile: { ...x.profile, approval: 'Rejected', approvalNote: reason.trim(), reviewedBy: actorName, reviewedOn: todayIso() } }));
  return ok();
};

/** Completeness checklist for one client (re-exported so pages need a single import). */
export const clientCompleteness = completenessItems;

/* ------------------------------------------------------------------ */
/* Locations                                                            */
/* ------------------------------------------------------------------ */

export type LocationInput = Pick<ClientLocation, 'clientId' | 'name' | 'code' | 'type' | 'address1' | 'address2' | 'state' | 'city' | 'district' | 'info' | 'status'> &
  Partial<Pick<ClientLocation, 'siteCode' | 'legalEntityId' | 'workMode' | 'pincode' | 'effectiveDate' | 'remarks'>> & { esicApplicability?: EsicAreaCheck['applicability'] };

const SITE_CODE_RE = /^[A-Za-z0-9][A-Za-z0-9-]{1,15}$/;
const PINCODE = /^[1-9]\d{5}$/;

/** Extra site fields: normalised copy of the optional input values. */
const siteExtras = (input: LocationInput) => ({
  siteCode: (input.siteCode ?? '').trim().toUpperCase(),
  legalEntityId: input.legalEntityId ?? '',
  workMode: (input.workMode ?? 'On-site') as WorkMode,
  pincode: (input.pincode ?? '').trim(),
  effectiveDate: input.effectiveDate ?? '',
  remarks: (input.remarks ?? '').trim(),
});

const validateLocation = (input: LocationInput, id?: string, pending: ClientLocation[] = []): string | null => {
  const all = [...pending, ...state.locations];
  if (!input.clientId) return 'Select a client.';
  if (!input.name.trim()) return 'Location name is required.';
  if (!/^\d{1,8}$/.test(input.code.trim())) return 'Location code must be a number (up to 8 digits).';
  if (all.some((l) => l.id !== id && l.clientId === input.clientId && l.code.trim() === input.code.trim())) return 'This location code already exists for the selected client.';
  if (all.some((l) => l.id !== id && l.clientId === input.clientId && same(l.name, input.name))) return 'This client already has a location with this name.';
  if (!input.address1.trim()) return 'Address line 1 is required.';
  if (!input.state) return 'Select a state.';
  if (!input.city) return 'Select a city.';
  const sc = (input.siteCode ?? '').trim();
  if (sc && !SITE_CODE_RE.test(sc)) return 'Site code must be 2 to 16 letters, digits or hyphens.';
  if (sc && all.some((l) => l.id !== id && l.clientId === input.clientId && (l.siteCode ?? '').toUpperCase() === sc.toUpperCase())) return 'This site code already exists for the selected client.';
  const pin = (input.pincode ?? '').trim();
  if (pin && !PINCODE.test(pin)) return 'PIN code must be 6 digits and cannot start with 0.';
  if (input.workMode && !['On-site', 'Hybrid', 'Remote'].includes(input.workMode)) return 'Select a valid work mode.';
  if (input.effectiveDate && !/^\d{4}-\d{2}-\d{2}$/.test(input.effectiveDate)) return 'Enter a valid effective date.';
  if ((input.remarks ?? '').length > 300) return 'Remarks must be 300 characters or fewer.';
  return null;
};

const addLocation = (input: LocationInput): Result<ClientLocation> => {
  const error = validateLocation(input);
  if (error) return fail(error);
  const { esicApplicability, ...base } = input;
  const item: ClientLocation = {
    ...base,
    ...siteExtras(input),
    esic: { ...DEFAULT_ESIC(input.city), ...(esicApplicability ? { applicability: esicApplicability } : {}) },
    siteRules: DEFAULT_SITE_RULES(),
    id: newId('loc'),
    name: input.name.trim(),
    code: input.code.trim(),
    createdOn: todayIso(),
    geo: DEFAULT_GEOFENCE(input.city),
    announcements: [],
    holidays: [],
    attendance: { ...DEFAULT_ATTENDANCE },
  };
  commit({ ...state, locations: [item, ...state.locations] });
  return ok(item);
};

const updateLocation = (id: string, input: LocationInput): Result => {
  const error = validateLocation(input, id);
  if (error) return fail(error);
  const { esicApplicability, ...base } = input;
  commit({
    ...state,
    locations: state.locations.map((l) => {
      if (l.id !== id) return l;
      const cur = l.esic ?? DEFAULT_ESIC(l.city);
      // Changing the applicability by hand invalidates an earlier verification.
      const esic = esicApplicability && esicApplicability !== cur.applicability ? { ...cur, applicability: esicApplicability, verification: 'Unverified' as const, source: 'Demo mapping' as const, sourceRef: '' } : cur;
      return { ...l, ...base, ...siteExtras(input), esic, name: input.name.trim(), code: input.code.trim() };
    }),
  });
  return ok();
};

export type EsicInput = Pick<EsicAreaCheck, 'applicability' | 'verification' | 'sourceRef' | 'effectiveDate' | 'remarks'>;

/** ESIC area check. "Verified" needs an official reference, an effective date and a determinate applicability. */
const saveEsicCheck = (locationId: string, input: EsicInput): Result => {
  const loc = state.locations.find((l) => l.id === locationId);
  if (!loc) return fail('Location not found.');
  if (!loc.pincode) return fail('Add the site PIN code (Edit location) before saving the ESIC area check.');
  if (input.effectiveDate && !/^\d{4}-\d{2}-\d{2}$/.test(input.effectiveDate)) return fail('Enter a valid effective date.');
  if (input.remarks.length > 300) return fail('Remarks must be 300 characters or fewer.');
  if (input.verification === 'Verified') {
    if (input.applicability === 'Requires Verification') return fail('Choose Applicable or Not Applicable before marking the check Verified.');
    if (!input.sourceRef.trim()) return fail('Enter the official source reference (ESIC notification or portal reference) to mark this Verified.');
    if (!input.effectiveDate) return fail('Enter the effective date to mark this Verified.');
  }
  const verified = input.verification === 'Verified';
  patchLocation(locationId, (l) => ({
    ...l,
    esic: { ...input, sourceRef: input.sourceRef.trim(), remarks: input.remarks.trim(), source: verified ? 'Official source' : 'Demo mapping' },
  }));
  return ok();
};

const setLocationStatus = (id: string, status: LocationStatus): Result => {
  commit({ ...state, locations: state.locations.map((l) => (l.id === id ? { ...l, status } : l)) });
  return ok();
};

/** Used by the vacancy workflow (vacancyWorkflow.ts) to save job-opening changes through the same persisted store. */
export const patchVacancies = (fn: (list: Vacancy[]) => Vacancy[]) => commit({ ...state, vacancies: fn(state.vacancies) });

/** Used by the industry template service (industryTemplateStore.ts) to save through the same persisted store. */
export const patchIndustries = (fn: (list: Industry[]) => Industry[]) => commit({ ...state, industries: fn(state.industries) });
export const patchClientProfile = (id: string, fn: (p: NonNullable<Client['profile']>) => NonNullable<Client['profile']>) => commit({ ...state, clients: state.clients.map((c) => (c.id === id ? { ...c, profile: fn(c.profile ?? {}) } : c)) });

const patchLocation = (id: string, patch: (l: ClientLocation) => ClientLocation) =>
  commit({ ...state, locations: state.locations.map((l) => (l.id === id ? patch(l) : l)) });

/** Geo-fencing: validates coordinates, radius and polygon before saving. */
const saveGeoFence = (id: string, geo: GeoFence, role?: AppRole): Result => {
  if (role && siteRulesAccess(role) !== 'manage') return fail(NO_RULES_ACCESS);
  const lat = Number(geo.lat);
  const long = Number(geo.long);
  if (geo.lat === '' || Number.isNaN(lat) || lat < -90 || lat > 90) return fail('Latitude must be a number between -90 and 90.');
  if (geo.long === '' || Number.isNaN(long) || long < -180 || long > 180) return fail('Longitude must be a number between -180 and 180.');
  if (geo.boundaryType === 'Circle') {
    if (!Number.isFinite(geo.radius) || geo.radius < 10 || geo.radius > 5000) return fail('Radius must be between 10 and 5000 metres.');
  } else {
    if (geo.polygon.length < 3) return fail('A polygon boundary needs at least 3 points.');
    const bad = geo.polygon.findIndex((p) => p.lat === '' || p.long === '' || Number.isNaN(Number(p.lat)) || Number.isNaN(Number(p.long)) || Math.abs(Number(p.lat)) > 90 || Math.abs(Number(p.long)) > 180);
    if (bad >= 0) return fail(`Polygon point ${bad + 1} has an invalid latitude or longitude.`);
  }
  patchLocation(id, (l) => ({ ...l, geo }));
  return ok();
};

/* ------------------------------------------------------------------ */
/* Site Rules (UI-11): biometric, shift & holidays, wage zones, pickups  */
/* ------------------------------------------------------------------ */

const NO_RULES_ACCESS = 'Your role has view-only access to Site Rules.';
const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;
const rulesOf = (l: ClientLocation): SiteRules => l.siteRules ?? DEFAULT_SITE_RULES();
const patchRules = (id: string, patch: (r: SiteRules) => SiteRules) => patchLocation(id, (l) => ({ ...l, siteRules: patch(rulesOf(l)) }));
const guardRules = (id: string, role: AppRole): Result<never> | null => {
  if (siteRulesAccess(role) !== 'manage') return fail(NO_RULES_ACCESS);
  if (!state.locations.some((l) => l.id === id)) return fail('Location not found.');
  return null;
};

const saveBiometric = (id: string, b: BiometricRules, role: AppRole): Result => {
  const g = guardRules(id, role);
  if (g) return g;
  if (b.enabled) {
    if (b.deviceTypes.length === 0) return fail('Select at least one applicable biometric device type.');
    if (!b.effectiveFrom || !DATE_RE.test(b.effectiveFrom)) return fail('Enter the effective date for the biometric rules.');
    if (!Number.isInteger(b.maxFailedAttempts) || b.maxFailedAttempts < 1 || b.maxFailedAttempts > 10) return fail('Failed attempts allowed must be a whole number between 1 and 10.');
    if (!Number.isInteger(b.duplicatePunchGapMins) || b.duplicatePunchGapMins < 0 || b.duplicatePunchGapMins > 120) return fail('Duplicate punch gap must be between 0 and 120 minutes.');
    if (b.mode === 'Mandatory' && !b.requireEnrolment) return fail('Mandatory biometric attendance needs enrolment to be required.');
  }
  patchRules(id, (r) => ({ ...r, biometric: b }));
  return ok();
};

const saveShiftHoliday = (id: string, v: ShiftHolidayRules, role: AppRole): Result => {
  const g = guardRules(id, role);
  if (g) return g;
  const known = new Set(INITIAL_SHIFTS.filter((s) => s.status === 'Active').map((s) => s.id));
  if (v.shiftIds.some((s) => !known.has(s))) return fail('One of the selected shifts is no longer available.');
  if (v.shiftIds.length > 0 && !v.defaultShiftId) return fail('Choose the default shift for this site.');
  if (v.defaultShiftId && !v.shiftIds.includes(v.defaultShiftId)) return fail('The default shift must be one of the assigned shifts.');
  if (v.weeklyOffPatternId && !INITIAL_WEEKOFF_PATTERNS.some((w) => w.id === v.weeklyOffPatternId)) return fail('Select a valid weekly-off pattern.');
  if (v.holidayCalendarId && !INITIAL_HOLIDAY_CALENDARS.some((c) => c.id === v.holidayCalendarId)) return fail('Select a valid holiday calendar.');
  const any = v.shiftIds.length > 0 || v.weeklyOffPatternId || v.holidayCalendarId;
  if (any && !DATE_RE.test(v.effectiveFrom)) return fail('Enter the effective date for these assignments.');
  patchRules(id, (r) => ({ ...r, shiftHoliday: v }));
  return ok();
};

export type WageZoneInput = Omit<WageZoneEntry, 'id'>;

const validateWageZone = (loc: ClientLocation, w: WageZoneInput, entryId?: string): string | null => {
  if (!DATE_RE.test(w.effectiveFrom)) return 'Enter the effective-from date.';
  if (w.effectiveTo && !DATE_RE.test(w.effectiveTo)) return 'Enter a valid effective-to date.';
  if (w.effectiveTo && w.effectiveTo < w.effectiveFrom) return 'Effective-to cannot be before effective-from.';
  if (w.referenceRate !== null && (!Number.isFinite(w.referenceRate) || w.referenceRate < 0 || w.referenceRate > 1_000_000)) return 'Reference rate must be between 0 and 10,00,000.';
  if (w.remarks.length > 300) return 'Remarks must be 300 characters or fewer.';
  if (w.status === 'Active') {
    const end = w.effectiveTo || '9999-12-31';
    const clash = rulesOf(loc).wageZones.find((x) => x.id !== entryId && x.status === 'Active' && x.category === w.category && x.effectiveFrom <= end && (x.effectiveTo || '9999-12-31') >= w.effectiveFrom);
    if (clash) return `An active ${w.category} entry (${clash.zone}) already covers these dates. Close or deactivate it first.`;
  }
  return null;
};

const saveWageZone = (locationId: string, w: WageZoneInput, role: AppRole, entryId?: string): Result => {
  const g = guardRules(locationId, role);
  if (g) return g;
  const loc = state.locations.find((l) => l.id === locationId)!;
  const error = validateWageZone(loc, w, entryId);
  if (error) return fail(error);
  const clean: WageZoneEntry = { ...w, id: entryId ?? newId('wz'), reference: w.reference.trim(), remarks: w.remarks.trim() };
  patchRules(locationId, (r) => ({
    ...r,
    wageZones: (entryId ? r.wageZones.map((x) => (x.id === entryId ? clean : x)) : [clean, ...r.wageZones]).sort((a, b) => b.effectiveFrom.localeCompare(a.effectiveFrom)),
  }));
  return ok();
};

const setWageZoneStatus = (locationId: string, entryId: string, status: WageZoneEntry['status'], role: AppRole): Result => {
  const g = guardRules(locationId, role);
  if (g) return g;
  const loc = state.locations.find((l) => l.id === locationId)!;
  const cur = rulesOf(loc).wageZones.find((x) => x.id === entryId);
  if (!cur) return fail('Entry not found.');
  const error = validateWageZone(loc, { ...cur, status }, entryId);
  if (error) return fail(error);
  patchRules(locationId, (r) => ({ ...r, wageZones: r.wageZones.map((x) => (x.id === entryId ? { ...x, status } : x)) }));
  return ok();
};

const removeWageZone = (locationId: string, entryId: string, role: AppRole): Result => {
  const g = guardRules(locationId, role);
  if (g) return g;
  patchRules(locationId, (r) => ({ ...r, wageZones: r.wageZones.filter((x) => x.id !== entryId) }));
  return ok();
};

export type PickupInput = Omit<PickupPoint, 'id'>;

const savePickup = (locationId: string, p: PickupInput, role: AppRole, pickupId?: string): Result => {
  const g = guardRules(locationId, role);
  if (g) return g;
  const loc = state.locations.find((l) => l.id === locationId)!;
  if (!p.name.trim()) return fail('Pickup point name is required.');
  if (p.name.trim().length > 60) return fail('Name must be 60 characters or fewer.');
  if (rulesOf(loc).pickupPoints.some((x) => x.id !== pickupId && same(x.name, p.name))) return fail('This site already has a pickup point with this name.');
  if (!p.address.trim()) return fail('Address is required.');
  const lat = Number(p.lat);
  const long = Number(p.long);
  if (p.lat.trim() === '' || Number.isNaN(lat) || lat < -90 || lat > 90) return fail('Latitude must be a number between -90 and 90.');
  if (p.long.trim() === '' || Number.isNaN(long) || long < -180 || long > 180) return fail('Longitude must be a number between -180 and 180.');
  const clean: PickupPoint = { ...p, id: pickupId ?? newId('pp'), name: p.name.trim(), address: p.address.trim(), landmark: p.landmark.trim(), lat: lat.toFixed(6), long: long.toFixed(6) };
  patchRules(locationId, (r) => ({ ...r, pickupPoints: pickupId ? r.pickupPoints.map((x) => (x.id === pickupId ? clean : x)) : [...r.pickupPoints, clean] }));
  return ok();
};

const setPickupStatus = (locationId: string, pickupId: string, status: PickupPoint['status'], role: AppRole): Result => {
  const g = guardRules(locationId, role);
  if (g) return g;
  patchRules(locationId, (r) => ({ ...r, pickupPoints: r.pickupPoints.map((x) => (x.id === pickupId ? { ...x, status } : x)) }));
  return ok();
};

const removePickup = (locationId: string, pickupId: string, role: AppRole): Result => {
  const g = guardRules(locationId, role);
  if (g) return g;
  patchRules(locationId, (r) => ({ ...r, pickupPoints: r.pickupPoints.filter((x) => x.id !== pickupId) }));
  return ok();
};

export type AnnouncementInput = Omit<Announcement, 'id'>;

const validateAnnouncement = (a: AnnouncementInput): string | null => {
  if (!a.title.trim()) return 'Title is required.';
  if (!a.message.trim()) return 'Message is required.';
  if (!a.publishOn || !a.expiresOn) return 'Publish and expiry dates are required.';
  if (a.expiresOn < a.publishOn) return 'Expiry date cannot be before the publish date.';
  return null;
};

const saveAnnouncement = (locationId: string, a: AnnouncementInput, announcementId?: string): Result => {
  const error = validateAnnouncement(a);
  if (error) return fail(error);
  patchLocation(locationId, (l) => ({
    ...l,
    announcements: announcementId
      ? l.announcements.map((x) => (x.id === announcementId ? { ...x, ...a, title: a.title.trim(), message: a.message.trim() } : x))
      : [{ ...a, id: newId('ann'), title: a.title.trim(), message: a.message.trim() }, ...l.announcements],
  }));
  return ok();
};

const removeAnnouncement = (locationId: string, announcementId: string): Result => {
  patchLocation(locationId, (l) => ({ ...l, announcements: l.announcements.filter((a) => a.id !== announcementId) }));
  return ok();
};

export type HolidayInput = Omit<LocationHoliday, 'id'>;

const saveHoliday = (locationId: string, h: HolidayInput, holidayId?: string): Result => {
  if (!h.name.trim()) return fail('Holiday name is required.');
  if (!h.date) return fail('Holiday date is required.');
  const loc = state.locations.find((l) => l.id === locationId);
  if (loc?.holidays.some((x) => x.id !== holidayId && x.date === h.date)) return fail('A holiday is already set for this date.');
  patchLocation(locationId, (l) => ({
    ...l,
    holidays: (holidayId ? l.holidays.map((x) => (x.id === holidayId ? { ...x, ...h, name: h.name.trim() } : x)) : [...l.holidays, { ...h, id: newId('hol'), name: h.name.trim() }]).sort((a, b) =>
      a.date.localeCompare(b.date)
    ),
  }));
  return ok();
};

const removeHoliday = (locationId: string, holidayId: string): Result => {
  patchLocation(locationId, (l) => ({ ...l, holidays: l.holidays.filter((h) => h.id !== holidayId) }));
  return ok();
};

/** Adds the national holidays that are not already on the calendar. Returns how many were added. */
const loadDefaultHolidays = (locationId: string): Result<number> => {
  const loc = state.locations.find((l) => l.id === locationId);
  if (!loc) return fail('Location not found.');
  const have = new Set(loc.holidays.map((h) => h.date));
  const add = DEFAULT_HOLIDAYS.filter((h) => !have.has(h.date)).map((h) => ({ ...h, id: newId('hol') }));
  patchLocation(locationId, (l) => ({ ...l, holidays: [...l.holidays, ...add].sort((a, b) => a.date.localeCompare(b.date)) }));
  return ok(add.length);
};

const saveAttendanceSettings = (locationId: string, a: AttendanceSettings): Result => {
  if (!/^\d{2}:\d{2}$/.test(a.shiftStart) || !/^\d{2}:\d{2}$/.test(a.shiftEnd)) return fail('Enter valid shift start and end times.');
  if (a.shiftStart === a.shiftEnd) return fail('Shift start and end time cannot be the same.');
  if (!Number.isFinite(a.lateGraceMins) || a.lateGraceMins < 0 || a.lateGraceMins > 120) return fail('Late grace must be between 0 and 120 minutes.');
  if (!Number.isFinite(a.fullDayHours) || a.fullDayHours < 1 || a.fullDayHours > 16) return fail('Full-day hours must be between 1 and 16.');
  if (!Number.isFinite(a.halfDayHours) || a.halfDayHours < 1 || a.halfDayHours >= a.fullDayHours) return fail('Half-day hours must be at least 1 and less than the full-day hours.');
  if (a.allowRegularization && (!Number.isInteger(a.regularizationWindowDays) || a.regularizationWindowDays < 1 || a.regularizationWindowDays > 31)) return fail('Regularization window must be between 1 and 31 days.');
  patchLocation(locationId, (l) => ({ ...l, attendance: a }));
  return ok();
};

/* ------------------------------------------------------------------ */
/* Bulk import of locations (Excel rows)                                */
/* ------------------------------------------------------------------ */

export const LOCATION_IMPORT_HEADERS = ['Client Name', 'Location Name', 'Location Code', 'Location Type', 'Address Line 1', 'Address Line 2', 'State', 'City', 'District', 'Status'];

const norm = (s: string) => s.trim().toLowerCase().replace(/[^a-z0-9]/g, '');

const importLocations = (fileName: string, rows: string[][], uploadedBy = 'Ananya (Ops Lead)'): Result<LocationImportJob> => {
  if (rows.length < 2) return fail('The file has no data rows. Use the sample template.');
  const header = rows[0].map(norm);
  const col = (label: string) => header.indexOf(norm(label));
  const idx = Object.fromEntries(LOCATION_IMPORT_HEADERS.map((h) => [h, col(h)]));
  const missing = LOCATION_IMPORT_HEADERS.filter((h) => !['Address Line 2', 'District', 'Status', 'Location Type'].includes(h) && idx[h] < 0);
  if (missing.length) return fail(`Missing column${missing.length > 1 ? 's' : ''}: ${missing.join(', ')}. Use the sample template.`);

  const errors: string[] = [];
  const added: ClientLocation[] = [];
  const get = (r: string[], h: string) => (idx[h] >= 0 ? (r[idx[h]] ?? '').trim() : '');

  rows.slice(1).forEach((r, i) => {
    if (r.every((c) => !c.trim())) return;
    const rowNo = i + 2;
    const client = state.clients.find((c) => same(c.name, get(r, 'Client Name')));
    if (!client) return void errors.push(`Row ${rowNo}: client "${get(r, 'Client Name')}" does not exist.`);
    const statusRaw = get(r, 'Status') || 'Active';
    const status = (['Active', 'Inactive', 'Dead'] as LocationStatus[]).find((s) => same(s, statusRaw));
    if (!status) return void errors.push(`Row ${rowNo}: status "${statusRaw}" must be Active, Inactive or Dead.`);
    const input: LocationInput = {
      clientId: client.id,
      name: get(r, 'Location Name'),
      code: get(r, 'Location Code'),
      type: get(r, 'Location Type') || 'Branch Office',
      address1: get(r, 'Address Line 1'),
      address2: get(r, 'Address Line 2'),
      state: get(r, 'State'),
      city: get(r, 'City'),
      district: get(r, 'District') || get(r, 'City'),
      info: '',
      status,
    };
    // Validate against the live data plus the rows already accepted from this file.
    const error = validateLocation(input, undefined, added);
    if (error) return void errors.push(`Row ${rowNo}: ${error}`);
    added.push({
      ...input,
      id: newId('loc'),
      name: input.name.trim(),
      code: input.code.trim(),
      createdOn: todayIso(),
      geo: DEFAULT_GEOFENCE(input.city),
      announcements: [],
      holidays: [],
      attendance: { ...DEFAULT_ATTENDANCE },
      ...siteExtras(input),
      esic: DEFAULT_ESIC(input.city),
      siteRules: DEFAULT_SITE_RULES(),
    });
  });

  const job: LocationImportJob = {
    id: newId('imp'),
    fileName,
    uploadedBy,
    status: added.length === 0 ? 'Failed' : errors.length ? 'Completed with errors' : 'Completed',
    insertedRows: added.length,
    failedRows: errors.length,
    uploadedOn: todayIso(),
    errors,
  };
  commit({ ...state, locations: [...added, ...state.locations], imports: [job, ...state.imports] });
  return ok(job);
};

/* ------------------------------------------------------------------ */
/* Vacancies                                                            */
/* ------------------------------------------------------------------ */

export type VacancyInput = Omit<Vacancy, 'id' | 'createdOn'>;

const validateVacancy = (input: VacancyInput, id?: string): string | null => {
  if (!input.clientId) return 'Select a client.';
  if (!input.locationId) return 'Select a location.';
  const location = state.locations.find((l) => l.id === input.locationId);
  if (!location || location.clientId !== input.clientId) return 'The selected location does not belong to this client.';
  if (!input.name.trim()) return 'Vacancy name is required.';
  if (state.vacancies.some((v) => v.id !== id && v.clientId === input.clientId && v.locationId === input.locationId && same(v.name, input.name))) return 'This vacancy already exists for the selected location.';
  if (!Number.isInteger(input.openings) || input.openings < 1 || input.openings > 10000) return 'Openings must be a whole number between 1 and 10000.';
  return null;
};

const addVacancy = (input: VacancyInput): Result<Vacancy> => {
  const error = validateVacancy(input);
  if (error) return fail(error);
  const item: Vacancy = { ...input, id: newId('vac'), name: input.name.trim(), createdOn: todayIso() };
  commit({ ...state, vacancies: [item, ...state.vacancies] });
  return ok(item);
};

const updateVacancy = (id: string, input: VacancyInput): Result => {
  const error = validateVacancy(input, id);
  if (error) return fail(error);
  commit({ ...state, vacancies: state.vacancies.map((v) => (v.id === id ? { ...v, ...input, name: input.name.trim() } : v)) });
  return ok();
};

const setVacancyStatus = (id: string, status: VacancyStatus): Result => {
  commit({ ...state, vacancies: state.vacancies.map((v) => (v.id === id ? { ...v, status } : v)) });
  return ok();
};

/* ------------------------------------------------------------------ */
/* SPOCs                                                                */
/* ------------------------------------------------------------------ */

export type SpocInput = Omit<Spoc, 'id' | 'createdOn'>;

const validateSpoc = (input: SpocInput, id?: string): string | null => {
  if (!input.clientId) return 'Select a client.';
  if (input.locationId) {
    const location = state.locations.find((l) => l.id === input.locationId);
    if (!location || location.clientId !== input.clientId) return 'The selected location does not belong to this client.';
  }
  if (!input.name.trim()) return 'SPOC name is required.';
  if (!EMAIL_RE.test(input.email.trim())) return 'Enter a valid email address.';
  if (state.spocs.some((s) => s.id !== id && s.clientId === input.clientId && same(s.email, input.email))) return 'This email is already registered as a SPOC for the client.';
  if (!PHONE_RE.test(input.phone.trim())) return 'Enter a valid 10-digit mobile number.';
  if (input.altPhone.trim() && !PHONE_RE.test(input.altPhone.trim())) return 'Alternate contact must be a valid 10-digit mobile number.';
  if (!input.designation.trim()) return 'Designation is required.';
  if (!input.department || !CONTACT_DEPARTMENTS.includes(input.department)) return 'Select the department.';
  if (input.altPhone.trim() && input.altPhone.trim() === input.phone.trim()) return 'Alternate contact must differ from the contact number.';
  return null;
};

const NO_SPOC_ACCESS = 'Your role has view-only access to SPOC Manage.';
const spocBlocked = (role?: AppRole) => (role && siteRulesAccess(role) !== 'manage' ? NO_SPOC_ACCESS : null);

const addSpoc = (input: SpocInput, role?: AppRole): Result<Spoc> => {
  const denied = spocBlocked(role);
  if (denied) return fail(denied);
  const error = validateSpoc(input);
  if (error) return fail(error);
  const item: Spoc = { ...input, id: newId('spoc'), name: input.name.trim(), email: input.email.trim(), phone: input.phone.trim(), altPhone: input.altPhone.trim(), designation: input.designation.trim(), createdOn: todayIso() };
  commit({ ...state, spocs: [item, ...state.spocs] });
  return ok(item);
};

/** True when the rule's responsible contact still fits the rule's client and location. */
const spocFitsRule = (spoc: Pick<Spoc, 'clientId' | 'locationId'>, rule: Pick<EscalationRule, 'clientId' | 'locationId'>) =>
  spoc.clientId === rule.clientId && (rule.locationId === '' || spoc.locationId === '' || spoc.locationId === rule.locationId);

const updateSpoc = (id: string, input: SpocInput, role?: AppRole): Result => {
  const denied = spocBlocked(role);
  if (denied) return fail(denied);
  const error = validateSpoc(input, id);
  if (error) return fail(error);
  const broken = state.escalations.find((r) => r.spocId === id && !spocFitsRule(input, r));
  if (broken) return fail('This contact is the responsible person in an escalation rule for a different client or location. Change that rule first.');
  commit({
    ...state,
    spocs: state.spocs.map((s) => (s.id === id ? { ...s, ...input, name: input.name.trim(), email: input.email.trim(), phone: input.phone.trim(), altPhone: input.altPhone.trim(), designation: input.designation.trim() } : s)),
  });
  return ok();
};

const setSpocStatus = (id: string, status: MasterStatus, role?: AppRole): Result => {
  const denied = spocBlocked(role);
  if (denied) return fail(denied);
  commit({ ...state, spocs: state.spocs.map((s) => (s.id === id ? { ...s, status } : s)) });
  return ok();
};

/* ------------------------------------------------------------------ */
/* Escalation matrix (UI-12)                                            */
/* ------------------------------------------------------------------ */

export type EscalationInput = Omit<EscalationRule, 'id' | 'createdOn'>;
export const MIN_SLA_MINS = 5;
export const MAX_SLA_MINS = 30 * 24 * 60;
const LEVEL_NO = { L1: 1, L2: 2, L3: 3 } as const;

const validateEscalation = (input: EscalationInput, id?: string): string | null => {
  if (!input.clientId) return 'Select a client.';
  if (!state.clients.some((c) => c.id === input.clientId)) return 'Client not found.';
  if (input.locationId) {
    const loc = state.locations.find((l) => l.id === input.locationId);
    if (!loc || loc.clientId !== input.clientId) return 'The selected location does not belong to this client.';
  }
  if (!input.trigger) return 'Select the escalation trigger.';
  if (!input.level) return 'Select the escalation level.';
  const spoc = state.spocs.find((x) => x.id === input.spocId);
  if (!spoc) return 'Select the responsible contact.';
  if (!spocFitsRule(spoc, input)) return 'The responsible contact must belong to this client and cover this location.';
  if (input.status === 'Active' && spoc.status !== 'Active') return 'The responsible contact is inactive. Choose an active contact or activate this one first.';
  if (!input.priority) return 'Select the priority.';
  if (!Number.isInteger(input.responseSlaMins) || input.responseSlaMins < MIN_SLA_MINS || input.responseSlaMins > MAX_SLA_MINS) return 'Response SLA must be a whole number of minutes between 5 minutes and 30 days.';
  if (input.notes.length > 300) return 'Notes must be 300 characters or fewer.';
  const chain = state.escalations.filter((r) => r.id !== id && r.clientId === input.clientId && r.locationId === input.locationId && r.trigger === input.trigger);
  if (chain.some((r) => r.level === input.level)) return `This chain already has an ${input.level} rule for "${input.trigger}". Edit that rule instead.`;
  if (chain.some((r) => r.spocId === input.spocId)) return 'The same contact cannot appear twice in one escalation chain. Pick a different person for this level.';
  const lower = chain.find((r) => LEVEL_NO[r.level] < LEVEL_NO[input.level] && r.responseSlaMins > input.responseSlaMins);
  if (lower) return `${input.level} must allow at least as much time as ${lower.level} (${lower.responseSlaMins} min). Raise this SLA or lower the ${lower.level} SLA.`;
  const higher = chain.find((r) => LEVEL_NO[r.level] > LEVEL_NO[input.level] && r.responseSlaMins < input.responseSlaMins);
  if (higher) return `${higher.level} allows only ${higher.responseSlaMins} min, less than this ${input.level} SLA. Lower this SLA or raise ${higher.level}.`;
  return null;
};

const saveEscalation = (input: EscalationInput, role: AppRole, id?: string): Result<EscalationRule> => {
  if (siteRulesAccess(role) !== 'manage') return fail('Your role has view-only access to the escalation matrix.');
  const error = validateEscalation(input, id);
  if (error) return fail(error);
  const base = { ...input, notes: input.notes.trim() };
  if (id) {
    if (!state.escalations.some((r) => r.id === id)) return fail('Rule not found.');
    let saved!: EscalationRule;
    commit({ ...state, escalations: state.escalations.map((r) => (r.id === id ? (saved = { ...r, ...base }) : r)) });
    return ok(saved);
  }
  const item: EscalationRule = { ...base, id: newId('esc'), createdOn: todayIso() };
  commit({ ...state, escalations: [item, ...state.escalations] });
  return ok(item);
};

const setEscalationStatus = (id: string, status: MasterStatus, role: AppRole): Result => {
  if (siteRulesAccess(role) !== 'manage') return fail('Your role has view-only access to the escalation matrix.');
  const cur = state.escalations.find((r) => r.id === id);
  if (!cur) return fail('Rule not found.');
  const error = validateEscalation({ ...cur, status }, id);
  if (error) return fail(error);
  commit({ ...state, escalations: state.escalations.map((r) => (r.id === id ? { ...r, status } : r)) });
  return ok();
};

const removeEscalation = (id: string, role: AppRole): Result => {
  if (siteRulesAccess(role) !== 'manage') return fail('Your role has view-only access to the escalation matrix.');
  commit({ ...state, escalations: state.escalations.filter((r) => r.id !== id) });
  return ok();
};

/** Restores the demo data (used by the "Reset demo data" link). */
const resetDemoData = (): Result => {
  commit(normalize(buildSeedState()));
  return ok();
};

export const clientService = {
  addIndustry,
  updateIndustry,
  setIndustryStatus,
  addClient,
  updateClient,
  setClientStatus,
  saveOverview,
  submitForApproval,
  approveClient,
  rejectClient,
  addLocation,
  updateLocation,
  setLocationStatus,
  saveGeoFence,
  saveEsicCheck,
  saveBiometric,
  saveShiftHoliday,
  saveWageZone,
  setWageZoneStatus,
  removeWageZone,
  savePickup,
  setPickupStatus,
  removePickup,
  saveAnnouncement,
  removeAnnouncement,
  saveHoliday,
  removeHoliday,
  loadDefaultHolidays,
  saveAttendanceSettings,
  importLocations,
  addVacancy,
  updateVacancy,
  setVacancyStatus,
  addSpoc,
  updateSpoc,
  setSpocStatus,
  saveEscalation,
  setEscalationStatus,
  removeEscalation,
  resetDemoData,
};

/* ------------------------------------------------------------------ */
/* Cross-page focus: "View vacancies" on a client opens that page filtered to the client. */
/* ------------------------------------------------------------------ */

let focusClientId = '';
export const setClientFocus = (clientId: string) => {
  focusClientId = clientId;
};
/** Client id to pre-select on first render of a list page (one-shot, cleared once the page has mounted). */
export const useClientFocus = (): string => {
  const [initial] = useState(() => focusClientId);
  useEffect(() => {
    focusClientId = '';
  }, []);
  return initial;
};

/* ------------------------------------------------------------------ */
/* Client Overview target: which client the overview page opens on.     */
/* ------------------------------------------------------------------ */

let overviewClientId = '';
let overviewMode: 'view' | 'edit' = 'view';
/** Sets which client the overview page opens on, and whether it opens read-only or ready to edit. */
export const setOverviewClient = (clientId: string, mode: 'view' | 'edit' = 'view') => {
  overviewClientId = clientId;
  overviewMode = mode;
};
export const getOverviewClient = () => overviewClientId;
export const getOverviewMode = () => overviewMode;
