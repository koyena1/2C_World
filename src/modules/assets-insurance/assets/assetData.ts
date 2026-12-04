import { SEED_CLIENTS, SEED_LOCATIONS } from '../../../data/mockClientData';
import { EXIT_CASES } from '../../../data/mockExitData';
import { MOCK_CANDIDATES } from '../../../data/mockOnboardingData';
import { shiftIso } from '../../../utils/today';

/** Assets & Exit Return domain types and demo data. Frontend only, API-ready (all relations are by id). */

export type AssetOwnership = 'Company-owned' | 'Client-owned' | 'Vendor-owned' | 'BYOD';
export const ASSET_OWNERSHIPS: AssetOwnership[] = ['Company-owned', 'Client-owned', 'Vendor-owned', 'BYOD'];

export const ASSET_CATEGORIES = ['Laptop', 'Desktop', 'Mobile Phone', 'Tablet / Scanner', 'SIM Card', 'Access Card', 'ID Card', 'Headset', 'Uniform', 'PPE Kit', 'Two-wheeler', 'Tools & Equipment'] as const;
export type AssetCategory = (typeof ASSET_CATEGORIES)[number];
/** An employee can hold only one of these at a time (uniforms, headsets, PPE and tools can be issued repeatedly). */
export const SINGLE_HOLDING: AssetCategory[] = ['Laptop', 'Desktop', 'Mobile Phone', 'Tablet / Scanner', 'SIM Card', 'Access Card', 'ID Card', 'Two-wheeler'];

export type AssetCondition = 'New' | 'Good' | 'Fair' | 'Poor';
export const ASSET_CONDITIONS: AssetCondition[] = ['New', 'Good', 'Fair', 'Poor'];

export type AssetStatus = 'Available' | 'Assigned' | 'Under Repair' | 'Damaged' | 'Lost' | 'Returned';
export const ASSET_STATUSES: AssetStatus[] = ['Available', 'Assigned', 'Under Repair', 'Damaged', 'Lost', 'Returned'];

/** Manual status changes allowed from each status (Assigned changes only through a return). */
export const STATUS_TRANSITIONS: Record<AssetStatus, AssetStatus[]> = {
  Available: ['Under Repair', 'Damaged', 'Lost'],
  Assigned: [],
  'Under Repair': ['Available', 'Damaged'],
  Damaged: ['Under Repair', 'Available'],
  Lost: ['Available'],
  Returned: ['Available', 'Under Repair', 'Damaged'],
};

export interface Asset {
  id: string;
  /** Serial number or asset tag, unique across all assets. */
  assetTag: string;
  name: string;
  category: AssetCategory;
  ownership: AssetOwnership;
  /** Client-owned assets: owning client (Client Management). */
  clientId: string;
  /** Vendor-owned assets: vendor name. */
  vendorName: string;
  /** BYOD assets: the employee who owns the device. */
  ownerEmpCode: string;
  ownerName: string;
  /** Company-owned assets: owning legal entity (Legal & Tax Entities), optional. */
  legalEntityId: string;
  purchaseDate: string;
  /** Purchase value in INR; caps the recovery amount. 0 for BYOD. */
  purchaseValue: number;
  condition: AssetCondition;
  status: AssetStatus;
  /** false = retired from the master (cannot be assigned). */
  active: boolean;
  remarks: string;
  createdOn: string;
}

export type AckStatus = 'Pending' | 'Acknowledged' | 'Declined';
export const ACK_STATUSES: AckStatus[] = ['Pending', 'Acknowledged', 'Declined'];
export type ReturnCondition = 'Good' | 'Fair' | 'Damaged' | 'Lost';
export const RETURN_CONDITIONS: ReturnCondition[] = ['Good', 'Fair', 'Damaged', 'Lost'];
export type RecoveryStatus = 'None' | 'Pending' | 'Recovered' | 'Waived';
export const RECOVERY_STATUSES: RecoveryStatus[] = ['None', 'Pending', 'Recovered', 'Waived'];

export interface AssetAssignment {
  id: string;
  assetId: string;
  /** Employee code (same code the exit workflow uses). */
  empCode: string;
  employeeName: string;
  clientId: string;
  locationId: string;
  issueDate: string;
  expectedReturnDate: string;
  ackStatus: AckStatus;
  ackOn: string;
  status: 'Active' | 'Returned';
  returnDate: string;
  returnedCondition: ReturnCondition | '';
  returnRemarks: string;
  recoveryAmount: number;
  recoveryStatus: RecoveryStatus;
  issuedBy: string;
  returnedBy: string;
}

export interface AssetEvent {
  id: string;
  assetId: string;
  assignmentId?: string;
  /** ISO timestamp. */
  at: string;
  action: string;
  by: string;
  details: string;
}

export interface AssetState {
  assets: Asset[];
  assignments: AssetAssignment[];
  events: AssetEvent[];
}

/* ------------------------------------------------------------------ */
/* Demo data                                                            */
/* ------------------------------------------------------------------ */

const clientIdOf = (name: string) => SEED_CLIENTS.find((c) => c.name === name)?.id ?? '';
const locationOf = (clientId: string) => SEED_LOCATIONS.find((l) => l.clientId === clientId)?.id ?? '';

interface AssetDef {
  tag: string;
  name: string;
  category: AssetCategory;
  ownership: AssetOwnership;
  value: number;
  bought: string;
  condition: AssetCondition;
  status?: AssetStatus;
  client?: string;
  vendor?: string;
  remarks?: string;
}

const DEFS: AssetDef[] = [
  { tag: 'LAP-2201', name: 'Dell Latitude 5440', category: 'Laptop', ownership: 'Company-owned', value: 78000, bought: '2025-04-12', condition: 'Good' },
  { tag: 'LAP-2202', name: 'Lenovo ThinkPad E14', category: 'Laptop', ownership: 'Company-owned', value: 64000, bought: '2025-04-12', condition: 'Good' },
  { tag: 'LAP-2203', name: 'HP ProBook 450 G10', category: 'Laptop', ownership: 'Company-owned', value: 69000, bought: '2025-07-03', condition: 'Fair' },
  { tag: 'LAP-2204', name: 'MacBook Air M2', category: 'Laptop', ownership: 'Company-owned', value: 119000, bought: '2025-09-18', condition: 'Good' },
  { tag: 'LAP-2205', name: 'Dell Latitude 3540', category: 'Laptop', ownership: 'Company-owned', value: 58000, bought: '2026-01-20', condition: 'New' },
  { tag: 'LAP-2206', name: 'Lenovo ThinkPad L14', category: 'Laptop', ownership: 'Company-owned', value: 72000, bought: '2025-06-11', condition: 'Fair' },
  { tag: 'LAP-2207', name: 'HP EliteBook 840', category: 'Laptop', ownership: 'Company-owned', value: 94000, bought: '2026-02-09', condition: 'New' },
  { tag: 'LAP-2208', name: 'Dell Latitude 5430', category: 'Laptop', ownership: 'Company-owned', value: 74000, bought: '2024-12-05', condition: 'Poor', status: 'Under Repair', remarks: 'Keyboard replacement with the service vendor' },
  { tag: 'RNT-3101', name: 'Rented Lenovo IdeaPad (24 months)', category: 'Laptop', ownership: 'Vendor-owned', value: 42000, bought: '2025-10-01', condition: 'Good', vendor: 'Cloud Rentals Pvt Ltd' },
  { tag: 'RNT-3102', name: 'Rented HP 250 G9 (24 months)', category: 'Laptop', ownership: 'Vendor-owned', value: 38000, bought: '2025-10-01', condition: 'Good', vendor: 'Cloud Rentals Pvt Ltd' },
  { tag: 'MOB-4101', name: 'Samsung Galaxy A54', category: 'Mobile Phone', ownership: 'Company-owned', value: 32000, bought: '2025-08-22', condition: 'Good' },
  { tag: 'MOB-4102', name: 'Redmi Note 12 Pro', category: 'Mobile Phone', ownership: 'Company-owned', value: 21000, bought: '2025-11-14', condition: 'Good' },
  { tag: 'MOB-4103', name: 'iPhone SE (3rd gen)', category: 'Mobile Phone', ownership: 'Company-owned', value: 49000, bought: '2025-05-30', condition: 'Fair' },
  { tag: 'MOB-4104', name: 'Samsung Galaxy M34', category: 'Mobile Phone', ownership: 'Company-owned', value: 19000, bought: '2026-03-02', condition: 'New' },
  { tag: 'SIM-5001', name: 'Corporate SIM (Airtel postpaid)', category: 'SIM Card', ownership: 'Company-owned', value: 0, bought: '2025-08-22', condition: 'Good' },
  { tag: 'SIM-5002', name: 'Corporate SIM (Jio postpaid)', category: 'SIM Card', ownership: 'Company-owned', value: 0, bought: '2025-11-14', condition: 'Good' },
  { tag: 'HHT-6101', name: 'Zebra TC21 Handheld Scanner', category: 'Tablet / Scanner', ownership: 'Client-owned', value: 46000, bought: '2025-06-02', condition: 'Good', client: 'Flipkart Internet Pvt Ltd' },
  { tag: 'HHT-6102', name: 'Zebra TC21 Handheld Scanner', category: 'Tablet / Scanner', ownership: 'Client-owned', value: 46000, bought: '2025-06-02', condition: 'Fair', client: 'Flipkart Internet Pvt Ltd' },
  { tag: 'HHT-6103', name: 'Honeywell Handheld POS', category: 'Tablet / Scanner', ownership: 'Client-owned', value: 38000, bought: '2025-09-09', condition: 'Good', client: 'Reliance Retail Ltd' },
  { tag: 'HHT-6104', name: 'Honeywell Handheld POS', category: 'Tablet / Scanner', ownership: 'Client-owned', value: 38000, bought: '2025-09-09', condition: 'Good', client: 'Reliance Retail Ltd' },
  { tag: 'ACC-7001', name: 'TCS Campus Access Card', category: 'Access Card', ownership: 'Client-owned', value: 500, bought: '2026-01-05', condition: 'Good', client: 'Tata Consultancy Services' },
  { tag: 'ACC-7002', name: 'TCS Campus Access Card', category: 'Access Card', ownership: 'Client-owned', value: 500, bought: '2026-01-05', condition: 'Good', client: 'Tata Consultancy Services' },
  { tag: 'ACC-7003', name: 'HDFC Branch Access Card', category: 'Access Card', ownership: 'Client-owned', value: 500, bought: '2026-02-11', condition: 'Good', client: 'HDFC Bank Ltd' },
  { tag: 'ACC-7004', name: 'Infosys Campus Access Card', category: 'Access Card', ownership: 'Client-owned', value: 500, bought: '2026-03-04', condition: 'New', client: 'Infosys Technologies' },
  { tag: 'IDC-7101', name: 'Employee ID Card', category: 'ID Card', ownership: 'Company-owned', value: 150, bought: '2026-02-11', condition: 'Good' },
  { tag: 'IDC-7102', name: 'Employee ID Card', category: 'ID Card', ownership: 'Company-owned', value: 150, bought: '2026-03-04', condition: 'Good' },
  { tag: 'UNI-8001', name: 'Retail Uniform Set (M)', category: 'Uniform', ownership: 'Company-owned', value: 1800, bought: '2026-04-10', condition: 'New' },
  { tag: 'UNI-8002', name: 'Warehouse Uniform Set (L)', category: 'Uniform', ownership: 'Company-owned', value: 1600, bought: '2026-04-10', condition: 'New' },
  { tag: 'UNI-8003', name: 'Warehouse Uniform Set (XL)', category: 'Uniform', ownership: 'Company-owned', value: 1600, bought: '2026-04-10', condition: 'New' },
  { tag: 'PPE-8101', name: 'Site PPE Kit (helmet, vest, boots)', category: 'PPE Kit', ownership: 'Company-owned', value: 4200, bought: '2026-03-15', condition: 'Good' },
  { tag: 'PPE-8102', name: 'Site PPE Kit (helmet, vest, boots)', category: 'PPE Kit', ownership: 'Company-owned', value: 4200, bought: '2026-03-15', condition: 'Good' },
  { tag: 'PPE-8103', name: 'Site PPE Kit (helmet, vest, boots)', category: 'PPE Kit', ownership: 'Client-owned', value: 4200, bought: '2026-03-15', condition: 'Good', client: 'Larsen & Toubro Ltd' },
  { tag: 'HDS-9001', name: 'Jabra Evolve 20 Headset', category: 'Headset', ownership: 'Company-owned', value: 5200, bought: '2026-01-12', condition: 'Good' },
  { tag: 'BIK-9101', name: 'Company two-wheeler (Honda Activa)', category: 'Two-wheeler', ownership: 'Company-owned', value: 86000, bought: '2025-03-01', condition: 'Fair', status: 'Damaged', remarks: 'Accident damage reported, insurance claim pending' },
];

interface AssignDef {
  tag: string;
  /** Exit case number (empCode = EMP-(20410 + n)) or a joined-candidate index. */
  exit?: number;
  cand?: number;
  issue: string;
  expected?: string;
  ack?: 'Pending' | 'Acknowledged' | 'Declined';
  ret?: { date: string; cond: ReturnCondition; remarks?: string; recovery?: number; rec?: RecoveryStatus };
}

const ASSIGNS: AssignDef[] = [
  // Employees who are in an exit case: the Exit & Returns view reads these.
  { tag: 'LAP-2201', exit: 1, issue: '2025-05-02', expected: '2026-10-19', ack: 'Acknowledged' },
  { tag: 'MOB-4101', exit: 1, issue: '2025-09-01', expected: '2026-10-19', ack: 'Acknowledged' },
  { tag: 'LAP-2202', exit: 2, issue: '2025-05-02', expected: '2026-09-24', ack: 'Acknowledged' },
  { tag: 'ACC-7003', exit: 3, issue: '2026-02-12', ack: 'Acknowledged', ret: { date: '2026-09-29', cond: 'Good' } },
  { tag: 'IDC-7101', exit: 3, issue: '2026-02-12', ack: 'Acknowledged' },
  { tag: 'LAP-2206', exit: 5, issue: '2025-07-01', ack: 'Acknowledged' },
  { tag: 'PPE-8103', exit: 5, issue: '2026-03-20', ack: 'Acknowledged' },
  { tag: 'LAP-2203', exit: 6, issue: '2025-08-11', ack: 'Acknowledged', ret: { date: '2026-08-13', cond: 'Fair', remarks: 'Normal wear, scratched lid' } },
  { tag: 'HHT-6103', exit: 7, issue: '2025-10-01', ack: 'Acknowledged', ret: { date: '2026-07-08', cond: 'Good' } },
  { tag: 'LAP-2204', exit: 9, issue: '2025-10-01', ack: 'Acknowledged', ret: { date: '2026-09-29', cond: 'Damaged', remarks: 'Cracked display, spill damage on keyboard', recovery: 18000, rec: 'Pending' } },
  { tag: 'LAP-2205', exit: 10, issue: '2026-02-02', ack: 'Acknowledged' },
  { tag: 'MOB-4102', exit: 12, issue: '2025-12-01', ack: 'Acknowledged' },
  { tag: 'SIM-5002', exit: 12, issue: '2025-12-01', ack: 'Acknowledged' },
  { tag: 'LAP-2207', exit: 14, issue: '2026-02-20', ack: 'Acknowledged' },
  { tag: 'HHT-6101', exit: 15, issue: '2025-07-01', ack: 'Acknowledged' },
  { tag: 'UNI-8002', exit: 15, issue: '2026-04-15', ack: 'Acknowledged' },
  { tag: 'HHT-6104', exit: 17, issue: '2025-10-01', ack: 'Acknowledged' },
  { tag: 'UNI-8001', exit: 17, issue: '2026-04-15', ack: 'Pending' },
  // Current employees.
  { tag: 'LAP-2204', cand: 0, issue: '2026-10-05', expected: '2027-10-04', ack: 'Acknowledged' },
  { tag: 'MOB-4103', cand: 0, issue: '2025-07-01', ack: 'Acknowledged' },
  { tag: 'RNT-3101', cand: 1, issue: '2025-10-15', expected: '2027-09-30', ack: 'Acknowledged' },
  { tag: 'RNT-3102', cand: 2, issue: '2025-10-15', expected: '2027-09-30', ack: 'Acknowledged' },
  { tag: 'ACC-7001', cand: 3, issue: '2026-01-10', ack: 'Acknowledged' },
  { tag: 'ACC-7002', cand: 4, issue: '2026-01-10', ack: 'Pending' },
  { tag: 'PPE-8101', cand: 5, issue: '2026-03-20', expected: '2026-12-31', ack: 'Acknowledged' },
  { tag: 'HDS-9001', cand: 6, issue: '2026-01-15', ack: 'Acknowledged' },
  { tag: 'MOB-4104', cand: 7, issue: '2026-03-05', ack: 'Declined' },
];

const BYOD: { tag: string; name: string; cand: number; category: AssetCategory; bought: string }[] = [
  { tag: 'BYOD-LAP-01', name: 'Personal MacBook Pro (BYOD)', cand: 8, category: 'Laptop', bought: '2024-08-10' },
  { tag: 'BYOD-MOB-01', name: 'Personal iPhone 13 (BYOD)', cand: 9, category: 'Mobile Phone', bought: '2024-05-22' },
];

export const buildSeedAssets = (): AssetState => {
  const joined = MOCK_CANDIDATES.filter((c) => c.joiningStatus === 'Joined' && !EXIT_CASES.some((e) => e.employee === `${c.firstName} ${c.lastName}`.trim()));
  const person = (d: { exit?: number; cand?: number }) => {
    if (d.exit) {
      const e = EXIT_CASES[d.exit - 1];
      return { empCode: e.empCode, name: e.employee, client: e.client };
    }
    const c = joined[d.cand ?? 0];
    return { empCode: c.clientCandidateCode || c.id, name: `${c.firstName} ${c.lastName}`.trim(), client: c.clientName };
  };

  const assets: Asset[] = DEFS.map((d, i) => ({
    id: `AST-${1001 + i}`,
    assetTag: d.tag,
    name: d.name,
    category: d.category,
    ownership: d.ownership,
    clientId: d.ownership === 'Client-owned' ? clientIdOf(d.client ?? '') : '',
    vendorName: d.vendor ?? '',
    ownerEmpCode: '',
    ownerName: '',
    legalEntityId: d.ownership === 'Company-owned' ? 'le-consulting' : '',
    purchaseDate: shiftIso(d.bought),
    purchaseValue: d.value,
    condition: d.condition,
    status: d.status ?? 'Available',
    active: true,
    remarks: d.remarks ?? '',
    createdOn: shiftIso('2026-04-01'),
  }));
  BYOD.forEach((b, i) => {
    const p = person({ cand: b.cand });
    assets.push({
      id: `AST-${1001 + DEFS.length + i}`,
      assetTag: b.tag,
      name: b.name,
      category: b.category,
      ownership: 'BYOD',
      clientId: '',
      vendorName: '',
      ownerEmpCode: p.empCode,
      ownerName: p.name,
      legalEntityId: '',
      purchaseDate: shiftIso(b.bought),
      purchaseValue: 0,
      condition: 'Good',
      status: 'Available',
      active: true,
      remarks: 'Employee-owned device registered for work use',
      createdOn: shiftIso('2026-04-01'),
    });
  });

  const events: AssetEvent[] = assets.map((a) => ({ id: `EVT-A-${a.id}`, assetId: a.id, at: `${a.createdOn}T09:00:00.000Z`, action: 'Added to master', by: 'Ananya (Ops Lead)', details: `${a.name} (${a.assetTag})` }));
  const assignments: AssetAssignment[] = [];
  ASSIGNS.forEach((d, i) => {
    const asset = assets.find((a) => a.assetTag === d.tag);
    if (!asset) return;
    const p = person(d);
    const clientId = clientIdOf(p.client);
    const issue = shiftIso(d.issue);
    const returned = !!d.ret;
    const id = `ASG-${2001 + i}`;
    const ret = d.ret;
    assignments.push({
      id,
      assetId: asset.id,
      empCode: p.empCode,
      employeeName: p.name,
      clientId,
      locationId: locationOf(clientId),
      issueDate: issue,
      expectedReturnDate: d.expected ? shiftIso(d.expected) : '',
      ackStatus: d.ack ?? 'Pending',
      ackOn: d.ack && d.ack !== 'Pending' ? issue : '',
      status: returned ? 'Returned' : 'Active',
      returnDate: ret ? shiftIso(ret.date) : '',
      returnedCondition: ret?.cond ?? '',
      returnRemarks: ret?.remarks ?? '',
      recoveryAmount: ret?.recovery ?? 0,
      recoveryStatus: ret?.rec ?? 'None',
      issuedBy: 'Sunita Rao',
      returnedBy: returned ? 'Manoj Kulkarni' : '',
    });
    asset.status = returned ? (ret!.cond === 'Damaged' ? 'Damaged' : ret!.cond === 'Lost' ? 'Lost' : 'Returned') : 'Assigned';
    events.push({ id: `EVT-I-${id}`, assetId: asset.id, assignmentId: id, at: `${issue}T10:30:00.000Z`, action: 'Assigned', by: 'Sunita Rao', details: `Issued to ${p.name} (${p.empCode})` });
    if (returned && ret) events.push({ id: `EVT-R-${id}`, assetId: asset.id, assignmentId: id, at: `${shiftIso(ret.date)}T16:00:00.000Z`, action: `Returned (${ret.cond})`, by: 'Manoj Kulkarni', details: ret.remarks || `Returned by ${p.name}` });
  });
  // BYOD devices are registered to their owner as an active assignment.
  assets
    .filter((a) => a.ownership === 'BYOD')
    .forEach((a, i) => {
      const id = `ASG-${2500 + i}`;
      const emp = joined.find((c) => (c.clientCandidateCode || c.id) === a.ownerEmpCode)!;
      const clientId = clientIdOf(emp.clientName);
      assignments.push({
        id,
        assetId: a.id,
        empCode: a.ownerEmpCode,
        employeeName: a.ownerName,
        clientId,
        locationId: locationOf(clientId),
        issueDate: shiftIso('2026-05-04'),
        expectedReturnDate: '',
        ackStatus: 'Acknowledged',
        ackOn: shiftIso('2026-05-04'),
        status: 'Active',
        returnDate: '',
        returnedCondition: '',
        returnRemarks: '',
        recoveryAmount: 0,
        recoveryStatus: 'None',
        issuedBy: 'Sunita Rao',
        returnedBy: '',
      });
      a.status = 'Assigned';
      events.push({ id: `EVT-I-${id}`, assetId: a.id, assignmentId: id, at: `${shiftIso('2026-05-04')}T10:30:00.000Z`, action: 'Assigned', by: 'Sunita Rao', details: `Registered to ${a.ownerName}` });
    });
  events.sort((a, b) => b.at.localeCompare(a.at));
  return { assets, assignments, events };
};
