import { useSyncExternalStore } from 'react';
import { STATE_CITIES } from '../../data/mockClientData';
import { safeGetItem, safeSetItem } from '../../utils/storage';
import { todayIso } from '../../utils/today';
import {
  CIN_RE,
  ENTITY_TYPES,
  GSTIN_RE,
  GST_REG_TYPES,
  INITIAL_ENTITIES,
  INITIAL_REGISTRATIONS,
  INITIAL_SERIES,
  INVOICE_CATEGORIES,
  MAX_INVOICE_NO_LENGTH,
  MAX_SERIES_NUMBER,
  NUMBER_FORMATS,
  PAN_HOLDER,
  PAN_RE,
  PINCODE_RE,
  REG_INFO,
  REGISTRATION_TYPES,
  SERIES_KINDS,
  STATE_GST_CODE,
  TAN_RE,
  formatInvoiceNo,
  isValidFinancialYear,
  needsCin,
  registrationState,
  type Gstin,
  type InvoiceSeries,
  type LegalEntity,
  type Lifecycle,
  type StatutoryRegistration,
} from './legalData';

/** Legal & Tax Entities data layer (frontend only, API-ready). Kept in memory and mirrored to localStorage. */

export interface LegalState {
  entities: LegalEntity[];
  registrations: StatutoryRegistration[];
  series: InvoiceSeries[];
}

const STORAGE_KEY = '2coms_legal_tax_v1';

const seed = (): LegalState => ({ entities: INITIAL_ENTITIES, registrations: INITIAL_REGISTRATIONS, series: INITIAL_SERIES });

const load = (): LegalState => {
  const raw = safeGetItem(STORAGE_KEY);
  if (raw) {
    try {
      const p = JSON.parse(raw) as Partial<LegalState>;
      if (Array.isArray(p.entities) && Array.isArray(p.registrations) && Array.isArray(p.series)) return p as LegalState;
    } catch {
      // fall back to the demo data
    }
  }
  return seed();
};

let state: LegalState = load();
const listeners = new Set<() => void>();
const commit = (next: LegalState) => {
  state = next;
  safeSetItem(STORAGE_KEY, JSON.stringify(next));
  listeners.forEach((l) => l());
};
const subscribe = (l: () => void) => {
  listeners.add(l);
  return () => listeners.delete(l);
};
export const useLegalData = (): LegalState => useSyncExternalStore(subscribe, () => state);
export const getLegalData = (): LegalState => state;

export type Result = { ok: true } | { ok: false; error: string };
const fail = (error: string): Result => ({ ok: false, error });

export type EntityInput = Omit<LegalEntity, 'id' | 'gstins' | 'createdOn'>;
export type GstinInput = Omit<Gstin, 'id'>;
export type RegistrationInput = Omit<StatutoryRegistration, 'id'>;
export type SeriesInput = Omit<InvoiceSeries, 'id'>;

const same = (a: string, b: string) => a.trim().toLowerCase() === b.trim().toLowerCase();
const up = (s: string) => s.trim().toUpperCase();
let seq = 0;
const newId = (p: string) => `${p}-${Date.now().toString(36)}${seq++}`;

export const entityName = (s: LegalState, id: string) => s.entities.find((e) => e.id === id)?.name ?? '-';
export const gstinLabel = (s: LegalState, entityId: string, gstinId: string) => {
  const g = s.entities.find((e) => e.id === entityId)?.gstins.find((x) => x.id === gstinId);
  return g ? `${g.state} · ${g.gstin}` : '-';
};

/* ------------------------------------------------------------------ */
/* Validation                                                           */
/* ------------------------------------------------------------------ */

const isRealDate = (v: string) => /^\d{4}-\d{2}-\d{2}$/.test(v) && !Number.isNaN(Date.parse(v));

export const validateEntity = (i: EntityInput, id?: string, s: LegalState = state): string | null => {
  const name = i.name.trim();
  if (name.length < 3) return 'Legal entity name is required (at least 3 characters).';
  if (s.entities.some((e) => e.id !== id && same(e.name, name))) return `A legal entity named "${name}" already exists.`;
  if (!ENTITY_TYPES.includes(i.type)) return 'Select the entity type.';
  const pan = up(i.pan);
  if (!PAN_RE.test(pan)) return 'PAN must be 10 characters: 5 letters, 4 digits, 1 letter (e.g. AABCZ4521K).';
  const holder = PAN_HOLDER[i.type];
  if (pan[3] !== holder.letter) return `The 4th letter of a ${holder.label} PAN is "${holder.letter}", but this PAN has "${pan[3]}". Check the PAN or the entity type.`;
  const dupPan = s.entities.find((e) => e.id !== id && e.pan === pan);
  if (dupPan) return `PAN ${pan} is already registered to "${dupPan.name}".`;
  if (!TAN_RE.test(up(i.tan))) return 'TAN must be 10 characters: 4 letters, 5 digits, 1 letter (e.g. MUMZ12345B).';
  const cin = up(i.cin);
  if (needsCin(i.type) && !cin) return `CIN is required for a ${i.type} company.`;
  if (cin && !CIN_RE.test(cin)) return 'CIN must be 21 characters, e.g. U74140MH2015PTC268734.';
  if (cin && !needsCin(i.type)) return `CIN is issued to companies only; clear it for a ${i.type}.`;
  if (i.address.trim().length < 5) return 'Enter the registered address (at least 5 characters).';
  if (!STATE_GST_CODE[i.state]) return 'Select the state.';
  if (!(STATE_CITIES[i.state] ?? []).includes(i.city)) return 'Select a city in the chosen state.';
  if (!PINCODE_RE.test(i.pincode.trim())) return 'PIN code must be 6 digits and cannot start with 0.';
  if (i.sez && i.stpi) return 'An entity cannot be both an SEZ unit and an STPI unit. Turn one off.';
  const existing = id ? s.entities.find((e) => e.id === id) : undefined;
  if (existing) {
    if (existing.gstins.length > 0 && existing.pan !== pan) return 'The PAN is part of every GSTIN of this entity. Remove or correct the GSTINs before changing the PAN.';
    if (!i.sez && existing.gstins.some((g) => g.registrationType === 'SEZ Unit')) return 'This entity has an SEZ Unit GSTIN. Change that GSTIN registration type before turning SEZ off.';
  }
  return null;
};

export const validateGstin = (entityId: string, i: GstinInput, gid?: string, s: LegalState = state): string | null => {
  const entity = s.entities.find((e) => e.id === entityId);
  if (!entity) return 'The legal entity no longer exists.';
  if (!STATE_GST_CODE[i.state]) return 'Select the state of this GST registration.';
  const g = up(i.gstin);
  if (!GSTIN_RE.test(g)) return 'GSTIN must be 15 characters: state code, PAN, entity number, Z, check digit (e.g. 27AABCZ4521K1Z7).';
  if (g.slice(0, 2) !== STATE_GST_CODE[i.state]) return `GSTIN starts with state code ${g.slice(0, 2)}, but ${i.state} is ${STATE_GST_CODE[i.state]}.`;
  if (g.slice(2, 12) !== entity.pan) return `The PAN inside this GSTIN (${g.slice(2, 12)}) does not match the entity PAN (${entity.pan}).`;
  for (const e of s.entities) {
    const dup = e.gstins.find((x) => x.id !== gid && x.gstin === g);
    if (dup) return `GSTIN ${g} is already registered${e.id === entityId ? ' for this entity' : ` to "${e.name}"`}.`;
  }
  if (i.tradeName.trim().length < 3) return 'Trade name is required (at least 3 characters).';
  if (i.address.trim().length < 5) return 'Enter the principal place of business for this GSTIN.';
  if (!GST_REG_TYPES.includes(i.registrationType)) return 'Select the registration type.';
  if (i.registrationType === 'SEZ Unit' && !entity.sez) return 'An SEZ Unit GSTIN needs the SEZ toggle turned on for the legal entity.';
  if (!isRealDate(i.registeredOn)) return 'Enter the GST registration date.';
  if (i.registeredOn > todayIso()) return 'The registration date cannot be in the future.';
  return null;
};

export const validateRegistration = (i: RegistrationInput, id?: string, s: LegalState = state): string | null => {
  const entity = s.entities.find((e) => e.id === i.entityId);
  if (!entity) return 'Select the applicable legal entity.';
  if (!REGISTRATION_TYPES.includes(i.type)) return 'Select the registration type.';
  const info = REG_INFO[i.type];
  const no = up(i.number);
  if (!no) return `Enter the ${info.label.toLowerCase()}.`;
  if (!info.pattern.test(no)) return `${info.label} is not in the expected format. ${info.hint} (e.g. ${info.example}).`;
  const dup = s.registrations.find((r) => r.id !== id && r.type === i.type && r.number === no);
  if (dup) return `${i.type} number ${no} is already registered to "${entityName(s, dup.entityId)}" (${dup.state}).`;
  if (!STATE_GST_CODE[i.state]) return 'Select the state of this registration.';
  if (!(STATE_CITIES[i.state] ?? []).includes(i.city)) return 'Select a city in the chosen state.';
  if (i.establishmentName.trim().length < 3) return 'Enter the establishment name (at least 3 characters).';
  if (!isRealDate(i.issuedOn)) return 'Enter the date of issue.';
  if (i.issuedOn > todayIso()) return 'The date of issue cannot be in the future.';
  if (info.validity === 'required' && !i.validTill) return `${i.type} licences are time-bound. Enter the "valid till" date.`;
  if (i.validTill && !isRealDate(i.validTill)) return 'Enter a valid "valid till" date.';
  if (i.validTill && i.validTill <= i.issuedOn) return 'The "valid till" date must be after the date of issue.';
  const previous = id ? s.registrations.find((r) => r.id === id) : undefined;
  if (!previous && entity.status !== 'Active') return 'This legal entity is inactive. Activate it before adding registrations.';
  return null;
};

export const validateSeries = (i: SeriesInput, id?: string, s: LegalState = state): string | null => {
  const entity = s.entities.find((e) => e.id === i.entityId);
  if (!entity) return 'Select the applicable legal entity.';
  const gstin = entity.gstins.find((g) => g.id === i.gstinId);
  if (!gstin) return 'Select a GSTIN of this legal entity.';
  const previous = id ? s.series.find((x) => x.id === id) : undefined;
  if (!previous || previous.gstinId !== i.gstinId) {
    if (gstin.status !== 'Active') return 'This GSTIN is inactive. Choose an active GSTIN.';
  }
  if (!SERIES_KINDS.includes(i.kind)) return 'Select Taxable or NAPS.';
  if (!INVOICE_CATEGORIES.includes(i.category)) return 'Select the invoice category.';
  if (!NUMBER_FORMATS.includes(i.format)) return 'Select the numbering format.';
  const prefix = up(i.prefix);
  if (!/^[A-Z0-9]{2,6}$/.test(prefix)) return 'Invoice prefix must be 2 to 6 letters or digits (no spaces or symbols).';
  if (!Number.isInteger(i.padding) || i.padding < 3 || i.padding > 8) return 'Number length must be between 3 and 8 digits.';
  if (!Number.isInteger(i.startNumber) || i.startNumber < 1 || i.startNumber > MAX_SERIES_NUMBER) return 'Starting number must be a whole number of 1 or more.';
  if (!Number.isInteger(i.currentSeq) || i.currentSeq < i.startNumber) return 'The current sequence number cannot be lower than the starting number.';
  if (String(i.currentSeq).length > i.padding) return `The current number has more digits than the ${i.padding}-digit number length. Increase the number length.`;
  if (!isValidFinancialYear(i.financialYear)) return 'Financial year must look like 2026-27 (the second part is the year after the first).';
  const printed = formatInvoiceNo({ prefix, format: i.format, padding: i.padding, financialYear: i.financialYear }, i.currentSeq);
  if (printed.length > MAX_INVOICE_NO_LENGTH) return `Invoice numbers like ${printed} are ${printed.length} characters. GST allows at most ${MAX_INVOICE_NO_LENGTH}: use a shorter prefix or fewer digits.`;
  const clash = s.series.find((x) => x.id !== id && x.entityId === i.entityId && x.financialYear === i.financialYear && x.prefix.toUpperCase() === prefix);
  if (clash) return `Prefix ${prefix} is already used by another invoice series of this legal entity in ${i.financialYear}. Prefixes must be unique per entity and financial year.`;
  const twin = s.series.find((x) => x.id !== id && x.gstinId === i.gstinId && x.kind === i.kind && x.category === i.category && x.financialYear === i.financialYear && x.status === 'Active' && i.status === 'Active');
  if (twin) return `An active ${i.kind} ${i.category} series (${twin.prefix}) already exists for this GSTIN in ${i.financialYear}.`;
  if (i.kind === 'NAPS') {
    const hasNaps = s.registrations.some((r) => r.entityId === i.entityId && r.type === 'NAPS' && ['Active', 'Expiring Soon'].includes(registrationState(r)));
    if (!hasNaps) return 'A NAPS invoice series needs an active NAPS establishment ID for this legal entity. Add it under Statutory Registrations first.';
  }
  if (previous) {
    if (i.currentSeq < previous.currentSeq) return `The sequence cannot go back from ${previous.currentSeq}: those numbers have already been issued.`;
    const issued = previous.currentSeq > previous.startNumber;
    const changed = previous.prefix.toUpperCase() !== prefix || previous.format !== i.format || previous.padding !== i.padding || previous.financialYear !== i.financialYear || previous.kind !== i.kind || previous.gstinId !== i.gstinId || previous.startNumber !== i.startNumber;
    if (issued && changed) return 'Invoices have already been issued from this series. Only the status and a higher current number can change; create a new series instead.';
  }
  return null;
};

/* ------------------------------------------------------------------ */
/* Services                                                             */
/* ------------------------------------------------------------------ */

const cleanEntity = (i: EntityInput): EntityInput => ({ ...i, name: i.name.trim(), pan: up(i.pan), tan: up(i.tan), cin: needsCin(i.type) ? up(i.cin) : '', address: i.address.trim(), pincode: i.pincode.trim() });
const cleanGstin = (i: GstinInput): GstinInput => ({ ...i, gstin: up(i.gstin), tradeName: i.tradeName.trim(), address: i.address.trim() });
const cleanReg = (i: RegistrationInput): RegistrationInput => ({ ...i, number: up(i.number), establishmentName: i.establishmentName.trim(), remarks: i.remarks.trim(), validTill: i.validTill || '' });
const cleanSeries = (i: SeriesInput): SeriesInput => ({ ...i, prefix: up(i.prefix) });

const mapEntity = (entityId: string, fn: (e: LegalEntity) => LegalEntity): LegalEntity[] => state.entities.map((e) => (e.id === entityId ? fn(e) : e));

export const legalService = {
  addEntity(input: EntityInput): Result {
    const error = validateEntity(input);
    if (error) return fail(error);
    commit({ ...state, entities: [{ ...cleanEntity(input), id: newId('le'), gstins: [], createdOn: todayIso() }, ...state.entities] });
    return { ok: true };
  },
  updateEntity(id: string, input: EntityInput): Result {
    const error = validateEntity(input, id);
    if (error) return fail(error);
    commit({ ...state, entities: mapEntity(id, (e) => ({ ...e, ...cleanEntity(input) })) });
    return { ok: true };
  },
  setEntityStatus(id: string, status: Lifecycle): Result {
    if (status === 'Inactive') {
      const live = state.series.filter((x) => x.entityId === id && x.status === 'Active').length;
      if (live > 0) return fail(`This entity still has ${live} active invoice series. Deactivate them first so no invoice is raised from an inactive entity.`);
    }
    commit({ ...state, entities: mapEntity(id, (e) => ({ ...e, status })) });
    return { ok: true };
  },

  addGstin(entityId: string, input: GstinInput): Result {
    const error = validateGstin(entityId, input);
    if (error) return fail(error);
    const entity = state.entities.find((e) => e.id === entityId);
    if (entity?.status !== 'Active') return fail('This legal entity is inactive. Activate it before adding GSTINs.');
    commit({ ...state, entities: mapEntity(entityId, (e) => ({ ...e, gstins: [...e.gstins, { ...cleanGstin(input), id: newId('g') }] })) });
    return { ok: true };
  },
  updateGstin(entityId: string, gid: string, input: GstinInput): Result {
    const error = validateGstin(entityId, input, gid);
    if (error) return fail(error);
    const used = state.series.some((x) => x.gstinId === gid && x.currentSeq > x.startNumber);
    const old = state.entities.find((e) => e.id === entityId)?.gstins.find((g) => g.id === gid);
    if (used && old && old.gstin !== up(input.gstin)) return fail('Invoices have been issued against this GSTIN, so the number cannot be changed. Add a new GSTIN instead.');
    commit({ ...state, entities: mapEntity(entityId, (e) => ({ ...e, gstins: e.gstins.map((g) => (g.id === gid ? { ...cleanGstin(input), id: gid } : g)) })) });
    return { ok: true };
  },
  setGstinStatus(entityId: string, gid: string, status: Lifecycle): Result {
    if (status === 'Inactive') {
      const live = state.series.filter((x) => x.gstinId === gid && x.status === 'Active').length;
      if (live > 0) return fail(`${live} active invoice series use this GSTIN. Deactivate them first.`);
    }
    commit({ ...state, entities: mapEntity(entityId, (e) => ({ ...e, gstins: e.gstins.map((g) => (g.id === gid ? { ...g, status } : g)) })) });
    return { ok: true };
  },

  addRegistration(input: RegistrationInput): Result {
    const error = validateRegistration(input);
    if (error) return fail(error);
    commit({ ...state, registrations: [{ ...cleanReg(input), id: newId('sr') }, ...state.registrations] });
    return { ok: true };
  },
  updateRegistration(id: string, input: RegistrationInput): Result {
    const error = validateRegistration(input, id);
    if (error) return fail(error);
    const old = state.registrations.find((r) => r.id === id);
    if (old && old.type === 'NAPS' && input.status === 'Inactive' && old.status === 'Active') {
      const blocked = napsBlocked(old);
      if (blocked) return fail(blocked);
    }
    commit({ ...state, registrations: state.registrations.map((r) => (r.id === id ? { ...cleanReg(input), id } : r)) });
    return { ok: true };
  },
  setRegistrationStatus(id: string, status: Lifecycle): Result {
    const old = state.registrations.find((r) => r.id === id);
    if (old && status === 'Inactive' && old.type === 'NAPS') {
      const blocked = napsBlocked(old);
      if (blocked) return fail(blocked);
    }
    commit({ ...state, registrations: state.registrations.map((r) => (r.id === id ? { ...r, status } : r)) });
    return { ok: true };
  },

  addSeries(input: SeriesInput): Result {
    const error = validateSeries(input);
    if (error) return fail(error);
    commit({ ...state, series: [{ ...cleanSeries(input), id: newId('is') }, ...state.series] });
    return { ok: true };
  },
  updateSeries(id: string, input: SeriesInput): Result {
    const error = validateSeries(input, id);
    if (error) return fail(error);
    commit({ ...state, series: state.series.map((x) => (x.id === id ? { ...cleanSeries(input), id } : x)) });
    return { ok: true };
  },
  setSeriesStatus(id: string, status: Lifecycle): Result {
    const old = state.series.find((x) => x.id === id);
    if (old && status === 'Active') {
      const error = validateSeries({ ...old, status }, id);
      if (error) return fail(error);
    }
    commit({ ...state, series: state.series.map((x) => (x.id === id ? { ...x, status } : x)) });
    return { ok: true };
  },
};

/** The only active NAPS ID of an entity cannot be switched off while active NAPS invoice series depend on it. */
const napsBlocked = (reg: StatutoryRegistration): string | null => {
  const others = state.registrations.some((r) => r.id !== reg.id && r.entityId === reg.entityId && r.type === 'NAPS' && ['Active', 'Expiring Soon'].includes(registrationState(r)));
  if (others) return null;
  const live = state.series.filter((x) => x.entityId === reg.entityId && x.kind === 'NAPS' && x.status === 'Active').length;
  return live > 0 ? `${live} active NAPS invoice series depend on this establishment ID. Deactivate them first.` : null;
};

/** Suggests the next free prefix-friendly code for a new series, e.g. "MUM" from "Maharashtra / Mumbai". */
export const suggestPrefix = (kind: 'Taxable' | 'NAPS', state_: string): string => (kind === 'NAPS' ? 'NAP' : state_.replace(/[^A-Za-z]/g, '').slice(0, 3).toUpperCase());
