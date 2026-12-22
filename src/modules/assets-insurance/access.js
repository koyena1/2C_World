import { accessFor } from '../hr-ops/hrOps.config';

/**
 * Assets & Insurance permissions (existing roles only).
 *  - Admin and HR manage assets, assignments, returns, facilities and (via the existing Insurance feature) policies.
 *  - HRBP can view and export everything but cannot change anything.
 *  - Only Admin can waive a recovery amount; facility requests that need approval follow the policy's approver level.
 */
export const canManageAssets = (role) => role === 'admin' || role === 'hr';
export const canManageFacilities = (role) => role === 'admin' || role === 'hr';
/** Same rule as Compliance -> Insurance, so both screens always agree. */
export const canManageInsurance = (role) => accessFor('insurance', role) === 'manage';
export const canWaiveRecovery = (role) => role === 'admin';
export const canApproveFacility = (role, approver) => role === 'admin' || (role === 'hr' && approver === 'HR');

export const VIEW_ONLY_MESSAGE = 'Your role has view-only access here. Ask an Admin or HR user to make changes.';
