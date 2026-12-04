import { useSyncExternalStore } from 'react';
import { ACTORS } from '../../../context/RoleContext';
import { safeGetItem, safeSetItem } from '../../../utils/storage';
import { todayIso } from '../../../utils/today';
import type { AppRole } from '../../hr-ops/hrOps.config';
import { getClientData } from '../../clients/clientStore';
import { canManageAssets, canWaiveRecovery, VIEW_ONLY_MESSAGE } from '../access';
import {
  ASSET_CATEGORIES,
  ASSET_CONDITIONS,
  ASSET_OWNERSHIPS,
  SINGLE_HOLDING,
  STATUS_TRANSITIONS,
  buildSeedAssets,
  type AckStatus,
  type Asset,
  type AssetAssignment,
  type AssetEvent,
  type AssetState,
  type AssetStatus,
  type RecoveryStatus,
  type ReturnCondition,
} from './assetData';

/**
 * Assets data layer (frontend only, API-ready): screens read through `useAssetData()` and write through `assetService`.
 * Every action takes the acting role, re-checks permission and returns `{ ok, error? }`, so a real backend can replace
 * this file without touching the UI. Data lives in memory and is mirrored to localStorage.
 */

const STORAGE_KEY = '2coms_assets_v1';

export type Result<T = undefined> = { ok: true; data?: T } | { ok: false; error: string };
const ok = <T,>(data?: T): Result<T> => ({ ok: true, data });
const fail = (error: string): Result<never> => ({ ok: false, error });

const load = (): AssetState => {
  const raw = safeGetItem(STORAGE_KEY);
  if (raw) {
    try {
      const p = JSON.parse(raw) as AssetState;
      if (p && Array.isArray(p.assets) && Array.isArray(p.assignments) && Array.isArray(p.events)) return p;
    } catch {
      // fall back to the demo data
    }
  }
  return buildSeedAssets();
};

let state: AssetState = load();
const listeners = new Set<() => void>();
const commit = (next: AssetState) => {
  state = next;
  safeSetItem(STORAGE_KEY, JSON.stringify(next));
  listeners.forEach((l) => l());
};
const subscribe = (l: () => void) => {
  listeners.add(l);
  return () => listeners.delete(l);
};
export const useAssetData = (): AssetState => useSyncExternalStore(subscribe, () => state);
export const getAssetData = (): AssetState => state;

let seq = 0;
const newId = (p: string) => `${p}-${Date.now().toString(36)}${(seq++).toString(36)}`;
const same = (a: string, b: string) => a.trim().toLowerCase() === b.trim().toLowerCase();
const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;
const actorName = (role: AppRole) => ACTORS[role].name;
const event = (assetId: string, action: string, role: AppRole, details: string, assignmentId?: string): AssetEvent => ({
  id: newId('EVT'),
  assetId,
  assignmentId,
  at: new Date().toISOString(),
  action,
  by: actorName(role),
  details,
});

const guard = (role: AppRole): Result<never> | null => (canManageAssets(role) ? null : fail(VIEW_ONLY_MESSAGE));

/* ------------------------------------------------------------------ */
/* Asset master                                                         */
/* ------------------------------------------------------------------ */

export type AssetInput = Omit<Asset, 'id' | 'status' | 'active' | 'createdOn'> & { status?: AssetStatus };

const validateAsset = (i: AssetInput, id?: string): string | null => {
  if (!i.name.trim()) return 'Asset name is required.';
  if (i.name.trim().length > 80) return 'Asset name must be 80 characters or fewer.';
  if (!ASSET_CATEGORIES.includes(i.category)) return 'Select the asset category.';
  if (!i.assetTag.trim()) return 'Serial number / asset tag is required.';
  if (!/^[A-Za-z0-9][A-Za-z0-9\-_/. ]{1,39}$/.test(i.assetTag.trim())) return 'Serial / tag may use letters, digits and - _ / . only (2 to 40 characters).';
  if (state.assets.some((a) => a.id !== id && same(a.assetTag, i.assetTag))) return 'An asset with this serial / tag already exists.';
  if (!ASSET_OWNERSHIPS.includes(i.ownership)) return 'Select the ownership type.';
  if (i.ownership === 'Client-owned' && !i.clientId) return 'Select the client that owns this asset.';
  if (i.ownership === 'Client-owned' && !getClientData().clients.some((c) => c.id === i.clientId)) return 'Client not found.';
  if (i.ownership === 'Vendor-owned' && !i.vendorName.trim()) return 'Enter the vendor name for a vendor-owned asset.';
  if (i.ownership === 'BYOD' && !i.ownerEmpCode) return 'Select the employee who owns this BYOD device.';
  if (!DATE_RE.test(i.purchaseDate)) return 'Enter the purchase date.';
  if (i.purchaseDate > todayIso()) return 'Purchase date cannot be in the future.';
  if (!Number.isFinite(i.purchaseValue) || i.purchaseValue < 0 || i.purchaseValue > 10_000_000) return 'Purchase value must be between 0 and 1,00,00,000.';
  if (!ASSET_CONDITIONS.includes(i.condition)) return 'Select the condition.';
  if (i.remarks.length > 300) return 'Remarks must be 300 characters or fewer.';
  return null;
};

const normalise = (i: AssetInput) => ({
  ...i,
  name: i.name.trim(),
  assetTag: i.assetTag.trim().toUpperCase(),
  vendorName: i.ownership === 'Vendor-owned' ? i.vendorName.trim() : '',
  clientId: i.ownership === 'Client-owned' ? i.clientId : '',
  ownerEmpCode: i.ownership === 'BYOD' ? i.ownerEmpCode : '',
  ownerName: i.ownership === 'BYOD' ? i.ownerName : '',
  legalEntityId: i.ownership === 'Company-owned' ? i.legalEntityId : '',
  purchaseValue: i.ownership === 'BYOD' ? 0 : i.purchaseValue,
  remarks: i.remarks.trim(),
});

const addAsset = (input: AssetInput, role: AppRole): Result<Asset> => {
  const g = guard(role);
  if (g) return g;
  const error = validateAsset(input);
  if (error) return fail(error);
  const item: Asset = { ...normalise(input), id: newId('AST'), status: 'Available', active: true, createdOn: todayIso() };
  commit({ ...state, assets: [item, ...state.assets], events: [event(item.id, 'Added to master', role, `${item.name} (${item.assetTag})`), ...state.events] });
  return ok(item);
};

const updateAsset = (id: string, input: AssetInput, role: AppRole): Result => {
  const g = guard(role);
  if (g) return g;
  const cur = state.assets.find((a) => a.id === id);
  if (!cur) return fail('Asset not found.');
  const error = validateAsset(input, id);
  if (error) return fail(error);
  const holder = state.assignments.find((a) => a.assetId === id && a.status === 'Active');
  if (holder && input.ownership === 'BYOD' && input.ownerEmpCode !== holder.empCode) return fail('This BYOD device is registered to another employee. Return it first.');
  const next = { ...cur, ...normalise(input), status: cur.status };
  commit({ ...state, assets: state.assets.map((a) => (a.id === id ? next : a)), events: [event(id, 'Details updated', role, `${next.name} (${next.assetTag})`), ...state.events] });
  return ok();
};

const setAssetActive = (id: string, active: boolean, role: AppRole): Result => {
  const g = guard(role);
  if (g) return g;
  const cur = state.assets.find((a) => a.id === id);
  if (!cur) return fail('Asset not found.');
  if (!active && cur.status === 'Assigned') return fail('This asset is assigned. Record its return before deactivating it.');
  commit({ ...state, assets: state.assets.map((a) => (a.id === id ? { ...a, active } : a)), events: [event(id, active ? 'Reactivated' : 'Deactivated (retired from master)', role, cur.assetTag), ...state.events] });
  return ok();
};

const setAssetStatus = (id: string, status: AssetStatus, remarks: string, role: AppRole): Result => {
  const g = guard(role);
  if (g) return g;
  const cur = state.assets.find((a) => a.id === id);
  if (!cur) return fail('Asset not found.');
  if (cur.status === 'Assigned') return fail('An assigned asset changes status only when it is returned.');
  if (!STATUS_TRANSITIONS[cur.status].includes(status)) return fail(`An asset that is ${cur.status} cannot be moved to ${status}.`);
  if ((status === 'Damaged' || status === 'Lost') && remarks.trim().length < 5) return fail(`Enter remarks (at least 5 characters) when marking an asset ${status.toLowerCase()}.`);
  commit({ ...state, assets: state.assets.map((a) => (a.id === id ? { ...a, status } : a)), events: [event(id, `Status: ${cur.status} to ${status}`, role, remarks.trim() || cur.assetTag), ...state.events] });
  return ok();
};

/* ------------------------------------------------------------------ */
/* Assignment                                                           */
/* ------------------------------------------------------------------ */

export interface AssignInput {
  assetId: string;
  empCode: string;
  employeeName: string;
  clientId: string;
  locationId: string;
  issueDate: string;
  expectedReturnDate: string;
}

const assignAsset = (input: AssignInput, role: AppRole): Result<AssetAssignment> => {
  const g = guard(role);
  if (g) return g;
  const asset = state.assets.find((a) => a.id === input.assetId);
  if (!asset) return fail('Select an asset.');
  if (!asset.active) return fail('This asset is deactivated and cannot be assigned.');
  if (asset.status !== 'Available') return fail(`This asset is ${asset.status} and cannot be assigned. Only Available assets can be issued.`);
  if (!input.empCode || !input.employeeName) return fail('Select the employee.');
  if (!input.clientId) return fail('The employee has no client mapping. Pick a client.');
  const data = getClientData();
  if (!data.clients.some((c) => c.id === input.clientId)) return fail('Client not found.');
  if (input.locationId) {
    const loc = data.locations.find((l) => l.id === input.locationId);
    if (!loc || loc.clientId !== input.clientId) return fail('The selected location does not belong to this client.');
  }
  if (asset.ownership === 'Client-owned' && asset.clientId !== input.clientId) return fail('A client-owned asset can be issued only to that client\'s employees.');
  if (asset.ownership === 'BYOD' && asset.ownerEmpCode !== input.empCode) return fail('A BYOD device can be registered only to its owner.');
  if (!DATE_RE.test(input.issueDate)) return fail('Enter the issue date.');
  if (input.issueDate > todayIso()) return fail('Issue date cannot be in the future.');
  if (input.expectedReturnDate) {
    if (!DATE_RE.test(input.expectedReturnDate)) return fail('Enter a valid expected return date.');
    if (input.expectedReturnDate < input.issueDate) return fail('Expected return date cannot be before the issue date.');
  }
  if (SINGLE_HOLDING.includes(asset.category)) {
    const dup = state.assignments.find((a) => a.status === 'Active' && a.empCode === input.empCode && state.assets.find((x) => x.id === a.assetId)?.category === asset.category);
    if (dup) return fail(`${input.employeeName} already holds a ${asset.category} (${state.assets.find((x) => x.id === dup.assetId)?.assetTag}). Return it before issuing another.`);
  }
  const item: AssetAssignment = {
    id: newId('ASG'),
    assetId: asset.id,
    empCode: input.empCode,
    employeeName: input.employeeName,
    clientId: input.clientId,
    locationId: input.locationId,
    issueDate: input.issueDate,
    expectedReturnDate: input.expectedReturnDate,
    ackStatus: 'Pending',
    ackOn: '',
    status: 'Active',
    returnDate: '',
    returnedCondition: '',
    returnRemarks: '',
    recoveryAmount: 0,
    recoveryStatus: 'None',
    issuedBy: actorName(role),
    returnedBy: '',
  };
  commit({
    ...state,
    assets: state.assets.map((a) => (a.id === asset.id ? { ...a, status: 'Assigned' } : a)),
    assignments: [item, ...state.assignments],
    events: [event(asset.id, 'Assigned', role, `Issued to ${input.employeeName} (${input.empCode})`, item.id), ...state.events],
  });
  return ok(item);
};

const setAcknowledgement = (assignmentId: string, ack: AckStatus, role: AppRole): Result => {
  const g = guard(role);
  if (g) return g;
  const cur = state.assignments.find((a) => a.id === assignmentId);
  if (!cur) return fail('Assignment not found.');
  if (cur.status !== 'Active') return fail('This assignment is already closed.');
  commit({
    ...state,
    assignments: state.assignments.map((a) => (a.id === assignmentId ? { ...a, ackStatus: ack, ackOn: ack === 'Pending' ? '' : todayIso() } : a)),
    events: [event(cur.assetId, `Acknowledgement: ${ack}`, role, `${cur.employeeName} (${cur.empCode})`, assignmentId), ...state.events],
  });
  return ok();
};

/* ------------------------------------------------------------------ */
/* Return                                                               */
/* ------------------------------------------------------------------ */

export interface ReturnInput {
  returnDate: string;
  condition: ReturnCondition;
  remarks: string;
  recoveryAmount: number;
}

const returnAsset = (assignmentId: string, input: ReturnInput, role: AppRole): Result => {
  const g = guard(role);
  if (g) return g;
  const asg = state.assignments.find((a) => a.id === assignmentId);
  if (!asg) return fail('Assignment not found.');
  if (asg.status !== 'Active') return fail('This asset has already been returned.');
  const asset = state.assets.find((a) => a.id === asg.assetId);
  if (!asset) return fail('Asset not found.');
  if (!DATE_RE.test(input.returnDate)) return fail('Enter the actual return date.');
  if (input.returnDate < asg.issueDate) return fail('Return date cannot be before the issue date.');
  if (input.returnDate > todayIso()) return fail('Return date cannot be in the future.');
  if (!RETURN_COND.includes(input.condition)) return fail('Select the condition on return.');
  const bad = input.condition === 'Damaged' || input.condition === 'Lost';
  if (bad && input.remarks.trim().length < 5) return fail(`Enter remarks (at least 5 characters) describing the ${input.condition === 'Lost' ? 'loss' : 'damage'}.`);
  if (input.remarks.length > 300) return fail('Remarks must be 300 characters or fewer.');
  const amount = bad ? input.recoveryAmount : 0;
  if (!Number.isFinite(amount) || amount < 0) return fail('Recovery amount cannot be negative.');
  if (amount > asset.purchaseValue) return fail(`Recovery amount cannot exceed the asset value (₹${asset.purchaseValue.toLocaleString('en-IN')}).`);
  if (asset.ownership === 'BYOD' && amount > 0) return fail('No recovery applies to an employee-owned (BYOD) device.');
  const status: AssetStatus = input.condition === 'Damaged' ? 'Damaged' : input.condition === 'Lost' ? 'Lost' : 'Returned';
  const recovery: RecoveryStatus = amount > 0 ? 'Pending' : 'None';
  commit({
    ...state,
    assets: state.assets.map((a) => (a.id === asset.id ? { ...a, status, condition: input.condition === 'Damaged' ? 'Poor' : input.condition === 'Fair' ? 'Fair' : a.condition } : a)),
    assignments: state.assignments.map((a) =>
      a.id === assignmentId
        ? { ...a, status: 'Returned', returnDate: input.returnDate, returnedCondition: input.condition, returnRemarks: input.remarks.trim(), recoveryAmount: amount, recoveryStatus: recovery, returnedBy: actorName(role) }
        : a
    ),
    events: [event(asset.id, `Returned (${input.condition})`, role, [input.remarks.trim(), amount > 0 ? `Recovery ₹${amount.toLocaleString('en-IN')}` : ''].filter(Boolean).join(' · ') || `Returned by ${asg.employeeName}`, assignmentId), ...state.events],
  });
  return ok();
};
const RETURN_COND: ReturnCondition[] = ['Good', 'Fair', 'Damaged', 'Lost'];

const setRecoveryStatus = (assignmentId: string, status: RecoveryStatus, role: AppRole): Result => {
  const g = guard(role);
  if (g) return g;
  const cur = state.assignments.find((a) => a.id === assignmentId);
  if (!cur) return fail('Assignment not found.');
  if (cur.recoveryAmount <= 0) return fail('There is no recovery amount on this return.');
  if (status === 'None') return fail('Choose Pending, Recovered or Waived.');
  if (status === 'Waived' && !canWaiveRecovery(role)) return fail('Only an Admin can waive a recovery amount.');
  commit({
    ...state,
    assignments: state.assignments.map((a) => (a.id === assignmentId ? { ...a, recoveryStatus: status } : a)),
    events: [event(cur.assetId, `Recovery ${status}`, role, `₹${cur.recoveryAmount.toLocaleString('en-IN')} from ${cur.employeeName}`, assignmentId), ...state.events],
  });
  return ok();
};

/** Re-maps the client and location of an employee's issued assets (used when the employee is transferred or redeployed). */
const reassignEmployee = (empCode: string, clientId: string, locationId: string, role: AppRole): Result<number> => {
  const g = guard(role);
  if (g) return g;
  const mine = state.assignments.filter((a) => a.empCode === empCode && a.status === 'Active');
  if (mine.length === 0) return ok(0);
  commit({
    ...state,
    assignments: state.assignments.map((a) => (a.empCode === empCode && a.status === 'Active' ? { ...a, clientId, locationId } : a)),
    events: [...mine.map((a) => event(a.assetId, 'Client and location updated', role, 'Employee transferred or redeployed', a.id)), ...state.events],
  });
  return ok(mine.length);
};

const resetAssetData = (): Result => {
  commit(buildSeedAssets());
  return ok();
};

export const assetService = { reassignEmployee, addAsset, updateAsset, setAssetActive, setAssetStatus, assignAsset, setAcknowledgement, returnAsset, setRecoveryStatus, resetAssetData };

/* ------------------------------------------------------------------ */
/* Derived helpers                                                      */
/* ------------------------------------------------------------------ */

export const assetOf = (s: AssetState, id: string) => s.assets.find((a) => a.id === id);
export const activeHolder = (s: AssetState, assetId: string) => s.assignments.find((a) => a.assetId === assetId && a.status === 'Active');
export const isOverdue = (a: AssetAssignment) => a.status === 'Active' && !!a.expectedReturnDate && a.expectedReturnDate < todayIso();

/** Cross-page focus: the Exit drawer's "open in Assets" link sets where the module should open. */
export interface AssetsFocus {
  tab?: 'overview' | 'assets' | 'insurance' | 'facilities';
  section?: string;
}
let focus: AssetsFocus = {};
export const setAssetsFocus = (f: AssetsFocus) => {
  focus = f;
};
export const takeAssetsFocus = (): AssetsFocus => {
  const f = focus;
  focus = {};
  return f;
};
