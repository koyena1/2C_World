import { SEED_CLIENTS, SEED_LOCATIONS, type MasterStatus, type WorkMode } from '../../../data/mockClientData';
import { EMPLOYEE_CATEGORIES, type EmployeeCategory } from '../../../data/mockInsuranceData';
import { MOCK_CANDIDATES } from '../../../data/mockOnboardingData';
import { shiftIso } from '../../../utils/today';
import { employeeCategoryOf } from '../employees';

/** Facilities & Perks domain types and demo data. Frontend only, API-ready (relations by id). */

export const FACILITY_TYPES = ['Cab / Transport', 'Night-shift Transport & Escort', 'Uniform', 'PPE', 'Meal Allowance', 'Travel Allowance'] as const;
export type FacilityType = (typeof FACILITY_TYPES)[number];

export type LimitUnit = 'INR' | 'Sets / kits' | 'Trips';
export const LIMIT_UNITS: LimitUnit[] = ['INR', 'Sets / kits', 'Trips'];
export type Frequency = 'Daily' | 'Weekly' | 'Monthly' | 'Quarterly' | 'Yearly' | 'One-time';
export const FREQUENCIES: Frequency[] = ['Daily', 'Weekly', 'Monthly', 'Quarterly', 'Yearly', 'One-time'];

/** Sensible starting unit and frequency when a facility type is picked. */
export const TYPE_DEFAULTS: Record<FacilityType, { unit: LimitUnit; frequency: Frequency; hint: string }> = {
  'Cab / Transport': { unit: 'INR', frequency: 'Monthly', hint: 'Monthly transport spend per employee' },
  'Night-shift Transport & Escort': { unit: 'Trips', frequency: 'Monthly', hint: 'Night-shift trips per employee per month' },
  Uniform: { unit: 'Sets / kits', frequency: 'Yearly', hint: 'Uniform sets issued per year' },
  PPE: { unit: 'Sets / kits', frequency: 'Yearly', hint: 'PPE kits issued per year' },
  'Meal Allowance': { unit: 'INR', frequency: 'Daily', hint: 'Meal allowance per working day' },
  'Travel Allowance': { unit: 'INR', frequency: 'Monthly', hint: 'Travel reimbursement per month' },
};

export type Approver = 'HR' | 'Admin';
export const APPROVERS: Approver[] = ['HR', 'Admin'];

export interface FacilityPolicy {
  id: string;
  name: string;
  type: FacilityType;
  clientId: string;
  /** '' = every location of the client. */
  locationId: string;
  categories: EmployeeCategory[];
  workModes: WorkMode[];
  limitValue: number;
  limitUnit: LimitUnit;
  frequency: Frequency;
  effectiveFrom: string;
  /** '' = open ended. */
  effectiveTo: string;
  approvalRequired: boolean;
  approver: Approver;
  /** Night-shift transport only. */
  escortRequired: boolean;
  /** Night-shift transport only, e.g. "22:00 to 06:00". */
  shiftWindow: string;
  notes: string;
  status: MasterStatus;
  createdOn: string;
}

export interface UsageEntry {
  id: string;
  date: string;
  amount: number;
  note: string;
}

export type AllocationStatus = 'Requested' | 'Active' | 'Rejected' | 'Ended';
export const ALLOCATION_STATUSES: AllocationStatus[] = ['Requested', 'Active', 'Rejected', 'Ended'];

export interface FacilityAllocation {
  id: string;
  policyId: string;
  empCode: string;
  employeeName: string;
  category: EmployeeCategory;
  clientId: string;
  locationId: string;
  allocatedOn: string;
  /** '' = no end date. */
  validTill: string;
  status: AllocationStatus;
  decidedBy: string;
  decidedOn: string;
  decisionNote: string;
  endedOn: string;
  remarks: string;
  usage: UsageEntry[];
}

export interface FacilityState {
  policies: FacilityPolicy[];
  allocations: FacilityAllocation[];
}

/* ---------------- demo data ---------------- */

const clientIdOf = (name: string) => SEED_CLIENTS.find((c) => c.name === name)?.id ?? '';
const locationOf = (clientId: string) => SEED_LOCATIONS.find((l) => l.clientId === clientId)?.id ?? '';

const pol = (n: number, p: Partial<FacilityPolicy> & Pick<FacilityPolicy, 'name' | 'type' | 'clientId' | 'limitValue' | 'limitUnit' | 'frequency'>): FacilityPolicy => ({
  id: `FAC-${100 + n}`,
  locationId: '',
  categories: ['Permanent', 'Contract'],
  workModes: ['On-site', 'Hybrid'],
  effectiveFrom: shiftIso('2026-04-01'),
  effectiveTo: '',
  approvalRequired: false,
  approver: 'HR',
  escortRequired: false,
  shiftWindow: '',
  notes: '',
  status: 'Active',
  createdOn: shiftIso('2026-03-20'),
  ...p,
});

const SEED_POLICIES = (): FacilityPolicy[] => [
  pol(1, { name: 'TCS Powai shuttle cab', type: 'Cab / Transport', clientId: 'cli-tcs', locationId: 'loc-tcs-mum', limitValue: 4000, limitUnit: 'INR', frequency: 'Monthly', notes: 'Shared shuttle between Powai metro station and the campus.' }),
  pol(2, { name: 'TCS night-shift drop', type: 'Night-shift Transport & Escort', clientId: 'cli-tcs', limitValue: 22, limitUnit: 'Trips', frequency: 'Monthly', escortRequired: true, shiftWindow: '22:00 to 06:00', approvalRequired: true, approver: 'HR', workModes: ['On-site'], notes: 'Escort is mandatory for women employees on night shifts.' }),
  pol(3, { name: 'Flipkart warehouse uniform', type: 'Uniform', clientId: 'cli-flip', limitValue: 2, limitUnit: 'Sets / kits', frequency: 'Yearly', categories: ['Permanent', 'Contract', 'NAPS Apprentice'], workModes: ['On-site'] }),
  pol(4, { name: 'L&T site PPE kit', type: 'PPE', clientId: 'cli-lnt', locationId: 'loc-lnt-mum', limitValue: 1, limitUnit: 'Sets / kits', frequency: 'Yearly', categories: ['Permanent', 'Contract', 'NAPS Apprentice'], workModes: ['On-site'], approvalRequired: true, approver: 'Admin', notes: 'Replacement within the year needs Admin approval.' }),
  pol(5, { name: 'HDFC meal allowance', type: 'Meal Allowance', clientId: 'cli-hdfc', limitValue: 150, limitUnit: 'INR', frequency: 'Daily', categories: ['Permanent'] }),
  pol(6, { name: 'Infosys travel allowance', type: 'Travel Allowance', clientId: 'cli-infy', limitValue: 5000, limitUnit: 'INR', frequency: 'Monthly', approvalRequired: true, approver: 'HR', workModes: ['On-site', 'Hybrid', 'Remote'] }),
  pol(7, { name: 'Reliance store uniform', type: 'Uniform', clientId: 'cli-rel', limitValue: 2, limitUnit: 'Sets / kits', frequency: 'Yearly', categories: ['Permanent', 'Contract', 'NAPS Apprentice'], workModes: ['On-site'] }),
  pol(8, { name: 'Wipro Bengaluru cab', type: 'Cab / Transport', clientId: 'cli-wipro', locationId: 'loc-wipro-blr', limitValue: 3500, limitUnit: 'INR', frequency: 'Monthly' }),
  pol(9, { name: 'Airtel night-shift transport', type: 'Night-shift Transport & Escort', clientId: 'cli-airtel', limitValue: 20, limitUnit: 'Trips', frequency: 'Monthly', escortRequired: true, shiftWindow: '21:00 to 06:00', workModes: ['On-site'] }),
  pol(10, { name: 'Wipro meal allowance (legacy)', type: 'Meal Allowance', clientId: 'cli-wipro', limitValue: 120, limitUnit: 'INR', frequency: 'Daily', status: 'Inactive', effectiveFrom: shiftIso('2025-04-01'), effectiveTo: shiftIso('2026-03-31'), notes: 'Replaced by the Bengaluru cab facility.' }),
];

export const buildSeedFacilities = (): FacilityState => {
  const policies = SEED_POLICIES();
  const joined = MOCK_CANDIDATES.filter((c) => c.joiningStatus === 'Joined');
  let n = 0;
  const allocations: FacilityAllocation[] = [];
  const add = (policyId: string, pick: number, status: AllocationStatus, usage: [string, number, string][] = [], extra: Partial<FacilityAllocation> = {}) => {
    const p = policies.find((x) => x.id === policyId)!;
    const client = SEED_CLIENTS.find((c) => c.id === p.clientId)!;
    const pool = joined.filter((c) => c.clientName === client.name);
    const c = pool[pick % Math.max(pool.length, 1)];
    if (!c) return;
    allocations.push({
      id: `ALC-${3000 + ++n}`,
      policyId,
      empCode: c.clientCandidateCode || c.id,
      employeeName: `${c.firstName} ${c.lastName}`.trim(),
      category: p.categories.includes(employeeCategoryOf(c)) ? employeeCategoryOf(c) : p.categories[0],
      clientId: p.clientId,
      locationId: p.locationId || locationOf(p.clientId),
      allocatedOn: shiftIso('2026-06-01'),
      validTill: '',
      status,
      decidedBy: p.approvalRequired && status !== 'Requested' ? 'Ananya (Ops Lead)' : '',
      decidedOn: p.approvalRequired && status !== 'Requested' ? shiftIso('2026-06-02') : '',
      decisionNote: '',
      endedOn: status === 'Ended' ? shiftIso('2026-09-30') : '',
      remarks: '',
      usage: usage.map(([d, amount, note], i) => ({ id: `USE-${n}-${i}`, date: shiftIso(d), amount, note })),
      ...extra,
    });
  };
  add('FAC-101', 0, 'Active', [['2026-10-02', 1800, 'September pass'], ['2026-10-03', 900, 'Shuttle top-up']]);
  add('FAC-101', 1, 'Active', [['2026-10-02', 3900, 'Monthly pass']]);
  add('FAC-102', 2, 'Active', [['2026-10-01', 4, 'Week 1 drops'], ['2026-10-04', 5, 'Week 2 drops']]);
  add('FAC-102', 3, 'Requested');
  add('FAC-103', 0, 'Active', [['2026-06-05', 1, 'First set issued']]);
  add('FAC-103', 1, 'Active', [['2026-06-05', 2, 'Both sets issued']]);
  add('FAC-104', 0, 'Active', [['2026-06-03', 1, 'Kit issued']]);
  add('FAC-104', 1, 'Requested', [], { remarks: 'Replacement kit after damage on site' });
  add('FAC-105', 0, 'Active', [['2026-10-04', 150, 'Meal allowance']]);
  add('FAC-106', 0, 'Active', [['2026-10-03', 3200, 'Client visits']]);
  add('FAC-106', 1, 'Rejected', [], { decisionNote: 'Remote employee, travel not applicable', decidedBy: 'Ananya (Ops Lead)', decidedOn: shiftIso('2026-09-10') });
  add('FAC-107', 0, 'Active', [['2026-06-08', 2, 'Two sets issued']]);
  add('FAC-108', 0, 'Active', [['2026-10-02', 2200, 'Monthly cab']]);
  add('FAC-109', 0, 'Ended', [['2026-08-02', 12, 'Aug trips']]);
  return { policies, allocations };
};

export const ALL_CATEGORIES = EMPLOYEE_CATEGORIES;
export { clientIdOf };
