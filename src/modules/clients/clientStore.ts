import { useEffect, useState, useSyncExternalStore } from 'react';
import {
  buildSeedState,
  DEFAULT_ATTENDANCE,
  DEFAULT_GEOFENCE,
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
import { safeGetItem, safeSetItem } from '../../utils/storage';
import { todayIso } from '../../utils/today';
import type { AppRole } from '../hr-ops/hrOps.config';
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

export type IndustryInput = Pick<Industry, 'name' | 'description' | 'status'>;

const validateIndustry = (input: IndustryInput, id?: string): string | null => {
  if (!input.name.trim()) return 'Industry name is required.';
  if (input.name.trim().length < 2) return 'Industry name is too short.';
  if (state.industries.some((i) => i.id !== id && same(i.name, input.name))) return 'An industry with this name already exists.';
  return null;
};

const addIndustry = (input: IndustryInput): Result<Industry> => {
  const error = validateIndustry(input);
  if (error) return fail(error);
  const item: Industry = { id: newId('ind'), name: input.name.trim(), description: input.description.trim(), status: input.status, createdOn: todayIso() };
  commit({ ...state, industries: [item, ...state.industries] });
  return ok(item);
};

const updateIndustry = (id: string, input: IndustryInput): Result => {
  const error = validateIndustry(input, id);
  if (error) return fail(error);
  commit({ ...state, industries: state.industries.map((i) => (i.id === id ? { ...i, name: input.name.trim(), description: input.description.trim(), status: input.status } : i)) });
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

export type LocationInput = Pick<
  ClientLocation,
  'clientId' | 'name' | 'code' | 'type' | 'address1' | 'address2' | 'state' | 'city' | 'district' | 'info' | 'status'
>;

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
  return null;
};

const addLocation = (input: LocationInput): Result<ClientLocation> => {
  const error = validateLocation(input);
  if (error) return fail(error);
  const item: ClientLocation = {
    ...input,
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
  commit({ ...state, locations: state.locations.map((l) => (l.id === id ? { ...l, ...input, name: input.name.trim(), code: input.code.trim() } : l)) });
  return ok();
};

const setLocationStatus = (id: string, status: LocationStatus): Result => {
  commit({ ...state, locations: state.locations.map((l) => (l.id === id ? { ...l, status } : l)) });
  return ok();
};

const patchLocation = (id: string, patch: (l: ClientLocation) => ClientLocation) =>
  commit({ ...state, locations: state.locations.map((l) => (l.id === id ? patch(l) : l)) });

/** Geo-fencing: validates coordinates, radius and polygon before saving. */
const saveGeoFence = (id: string, geo: GeoFence): Result => {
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
  return null;
};

const addSpoc = (input: SpocInput): Result<Spoc> => {
  const error = validateSpoc(input);
  if (error) return fail(error);
  const item: Spoc = { ...input, id: newId('spoc'), name: input.name.trim(), email: input.email.trim(), phone: input.phone.trim(), altPhone: input.altPhone.trim(), designation: input.designation.trim(), createdOn: todayIso() };
  commit({ ...state, spocs: [item, ...state.spocs] });
  return ok(item);
};

const updateSpoc = (id: string, input: SpocInput): Result => {
  const error = validateSpoc(input, id);
  if (error) return fail(error);
  commit({
    ...state,
    spocs: state.spocs.map((s) => (s.id === id ? { ...s, ...input, name: input.name.trim(), email: input.email.trim(), phone: input.phone.trim(), altPhone: input.altPhone.trim(), designation: input.designation.trim() } : s)),
  });
  return ok();
};

const setSpocStatus = (id: string, status: MasterStatus): Result => {
  commit({ ...state, spocs: state.spocs.map((s) => (s.id === id ? { ...s, status } : s)) });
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
