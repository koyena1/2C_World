import {
  CONTACT_DEPARTMENTS,
  DEFAULT_DEPARTMENT,
  ESCALATION_LEVELS,
} from '../../data/mockClientData';

/** Department of a contact (older saved contacts fall back to the department implied by their SPOC type). */
export const spocDepartment = (s) => s.department ?? DEFAULT_DEPARTMENT[s.type];

/* ---------------- response SLA ---------------- */

export const SLA_UNITS = ['Minutes', 'Hours', 'Days'];
const UNIT_MINS = { Minutes: 1, Hours: 60, Days: 1440 };

export const slaToMins = (value, unit) => Math.round(value * UNIT_MINS[unit]);

/** Largest unit that divides the SLA evenly, for pre-filling the edit form. */
export const minsToSla = (mins) => {
  if (mins % 1440 === 0) return { value: mins / 1440, unit: 'Days' };
  if (mins % 60 === 0) return { value: mins / 60, unit: 'Hours' };
  return { value: mins, unit: 'Minutes' };
};

export const formatSla = (mins) => {
  const { value, unit } = minsToSla(mins);
  const label = value === 1 ? unit.slice(0, -1).toLowerCase() : unit.toLowerCase();
  return `${value} ${label}`;
};

/* ---------------- coverage ---------------- */

export const ruleIsLive = (data, r) => r.status === 'Active' && data.spocs.find((s) => s.id === r.spocId)?.status === 'Active';

export const clientCoverage = (data, clientId) => {
  const contacts = data.spocs.filter((s) => s.clientId === clientId);
  const active = contacts.filter((s) => s.status === 'Active');
  const departments = Object.fromEntries(CONTACT_DEPARTMENTS.map((d) => [d, active.filter((s) => spocDepartment(s) === d).length]));
  const rules = data.escalations.filter((r) => r.clientId === clientId);
  const live = rules.filter((r) => ruleIsLive(data, r));
  const levels = Object.fromEntries(ESCALATION_LEVELS.map((l) => [l, live.some((r) => r.level === l)]));
  const covered = ESCALATION_LEVELS.filter((l) => levels[l]).length;
  const locIds = new Set([...contacts.map((s) => s.locationId), ...rules.map((r) => r.locationId)].filter(Boolean));
  return {
    activeContacts: active.length,
    totalContacts: contacts.length,
    departments,
    levels,
    activeRules: live.length,
    locationSpecific: locIds.size,
    status: covered === 3 ? 'Full' : covered === 0 ? 'None' : 'Partial',
  };
};
