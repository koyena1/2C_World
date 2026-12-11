import { createListStore, type MasterStatus } from './listStore';

export interface Vertical { id: string; name: string; description: string; status: MasterStatus }
export interface OrgCategory { id: string; name: string; vertical: string; description: string; status: MasterStatus }
export interface Department { id: string; name: string; vertical: string; category: string; description: string; status: MasterStatus }
export interface JobRole { id: string; name: string; vertical: string; category: string; department: string; description: string; status: MasterStatus }
export interface Designation { id: string; name: string; band: string; status: MasterStatus }

export const BANDS = ['Band 1', 'Band 2', 'Band 3', 'Band 4', 'Band 5', 'Band 6', 'Band 7'];

export const verticalStore = createListStore<Vertical>([
  { id: 'BV-0001', name: 'Staffing & Workforce', description: 'Contract and permanent staffing for client sites', status: 'Active' },
  { id: 'BV-0002', name: 'Information Technology', description: 'IT services and technology placements', status: 'Active' },
  { id: 'BV-0003', name: 'BFSI', description: 'Banking, financial services and insurance operations', status: 'Active' },
  { id: 'BV-0004', name: 'Retail & E-commerce', description: 'Store, warehouse and delivery workforce', status: 'Active' },
  { id: 'BV-0005', name: 'Manufacturing', description: 'Plant and production workforce', status: 'Inactive' },
]);

export const orgCategoryStore = createListStore<OrgCategory>([
  { id: 'CT-0001', name: 'Operations', vertical: 'Staffing & Workforce', description: 'Day-to-day delivery staff', status: 'Active' },
  { id: 'CT-0002', name: 'Back Office', vertical: 'Staffing & Workforce', description: 'Support and administration', status: 'Active' },
  { id: 'CT-0003', name: 'Engineering', vertical: 'Information Technology', description: 'Software and infrastructure', status: 'Active' },
  { id: 'CT-0004', name: 'Customer Service', vertical: 'BFSI', description: 'Contact centre and branch support', status: 'Active' },
  { id: 'CT-0005', name: 'Supply Chain', vertical: 'Retail & E-commerce', description: 'Warehouse and last-mile', status: 'Active' },
]);

export const departmentStore = createListStore<Department>([
  { id: 'DP-0001', name: 'Client Delivery', vertical: 'Staffing & Workforce', category: 'Operations', description: 'Runs client sites', status: 'Active' },
  { id: 'DP-0002', name: 'HR Operations', vertical: 'Staffing & Workforce', category: 'Back Office', description: 'Onboarding, payroll and compliance', status: 'Active' },
  { id: 'DP-0003', name: 'Application Development', vertical: 'Information Technology', category: 'Engineering', description: 'Builds client applications', status: 'Active' },
  { id: 'DP-0004', name: 'Voice Process', vertical: 'BFSI', category: 'Customer Service', description: 'Inbound and outbound calls', status: 'Active' },
  { id: 'DP-0005', name: 'Warehouse', vertical: 'Retail & E-commerce', category: 'Supply Chain', description: 'Pick, pack and dispatch', status: 'Active' },
]);

export const jobRoleStore = createListStore<JobRole>([
  { id: 'JR-0001', name: 'Site Coordinator', vertical: 'Staffing & Workforce', category: 'Operations', department: 'Client Delivery', description: 'Manages a client site team', status: 'Active' },
  { id: 'JR-0002', name: 'Payroll Executive', vertical: 'Staffing & Workforce', category: 'Back Office', department: 'HR Operations', description: 'Runs monthly payroll', status: 'Active' },
  { id: 'JR-0003', name: 'Software Engineer', vertical: 'Information Technology', category: 'Engineering', department: 'Application Development', description: 'Builds and tests features', status: 'Active' },
  { id: 'JR-0004', name: 'Customer Care Associate', vertical: 'BFSI', category: 'Customer Service', department: 'Voice Process', description: 'Handles customer calls', status: 'Active' },
  { id: 'JR-0005', name: 'Warehouse Associate', vertical: 'Retail & E-commerce', category: 'Supply Chain', department: 'Warehouse', description: 'Picks and packs orders', status: 'Active' },
]);

export const designationStore = createListStore<Designation>([
  { id: 'DG-0001', name: 'Trainee', band: 'Band 1', status: 'Active' },
  { id: 'DG-0002', name: 'Associate', band: 'Band 2', status: 'Active' },
  { id: 'DG-0003', name: 'Senior Associate', band: 'Band 3', status: 'Active' },
  { id: 'DG-0004', name: 'Team Lead', band: 'Band 4', status: 'Active' },
  { id: 'DG-0005', name: 'Manager', band: 'Band 5', status: 'Active' },
  { id: 'DG-0006', name: 'Senior Manager', band: 'Band 6', status: 'Active' },
]);

/** Active names only, for dependent dropdowns. */
export const activeNames = (rows: { name: string; status: MasterStatus }[]) => rows.filter((r) => r.status === 'Active').map((r) => r.name);
