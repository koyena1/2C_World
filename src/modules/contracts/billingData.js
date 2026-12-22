import { addDaysIso, todayIso } from '../../utils/today';

/**
 * Contracts & Billing: Pricing & Subsidy Rules, and Rate Cards, Credit & Invoices.
 * Everything is configured client-wise (by client id from Client Management); the data layer can later be swapped for an API.
 */

export const COLLARS = ['All', 'White Collar', 'Blue Collar', 'Grey Collar'];
export const EMPLOYEE_CATEGORIES = ['All', 'Contract', 'Permanent', 'Apprentice'];

/* ------------------------------------------------------------------ */
/* Pricing & subsidy rules                                              */
/* ------------------------------------------------------------------ */

export const PAYMENT_RESPONSIBILITIES = [
  { value: 'Client', label: 'Client pays the stipend and receives the DBT' },
  { value: '2COMS', label: '2COMS pays the stipend and bills the client net of DBT' },
  { value: 'Shared', label: 'Shared between the client and 2COMS' },
];

export const RULE_TYPES = ['Off-role Markup', 'Per-Employee Fee', 'Replacement Fee', 'NAPS Stipend', 'NAPS Admin Fee', 'DBT Rule'];

export const RULE_INFO = {
  'Off-role Markup': { hint: 'Service markup on the CTC of off-role (contract) employees', valueTypes: ['Percentage', 'Fixed'], basis: { Percentage: '% of monthly CTC', Fixed: 'per employee' }, frequency: 'Monthly', category: 'Contract', capLabel: 'Maximum markup per employee per month' },
  'Per-Employee Fee': { hint: 'Flat management fee charged for every deployed employee', valueTypes: ['Fixed'], basis: { Percentage: '', Fixed: 'per employee / month' }, frequency: 'Monthly', category: 'Contract', capLabel: 'Maximum fee per employee' },
  'Replacement Fee': { hint: 'Fee when 2COMS replaces an employee after the guarantee period', valueTypes: ['Percentage', 'Fixed'], basis: { Percentage: '% of monthly CTC', Fixed: 'per replacement' }, frequency: 'Per hire', category: 'All', capLabel: 'Maximum fee per replacement' },
  'NAPS Stipend': { hint: 'Monthly stipend paid to an apprentice under NAPS', valueTypes: ['Fixed'], basis: { Percentage: '', Fixed: 'per apprentice / month' }, frequency: 'Monthly', category: 'Apprentice', capLabel: 'Maximum stipend' },
  'NAPS Admin Fee': { hint: 'Administration fee 2COMS charges for managing NAPS apprentices', valueTypes: ['Percentage', 'Fixed'], basis: { Percentage: '% of stipend', Fixed: 'per apprentice / month' }, frequency: 'Monthly', category: 'Apprentice', capLabel: 'Maximum fee per apprentice' },
  'DBT Rule': { hint: 'Government stipend reimbursement (Direct Benefit Transfer) and who receives it', valueTypes: ['Percentage'], basis: { Percentage: '% of stipend reimbursed', Fixed: '' }, frequency: 'Monthly', category: 'Apprentice', capLabel: 'Monthly reimbursement cap per apprentice' },
};

export const RULE_STATES = ['Active', 'Scheduled', 'Expired', 'Inactive'];

/* ------------------------------------------------------------------ */
/* Rate cards                                                           */
/* ------------------------------------------------------------------ */

/* ------------------------------------------------------------------ */
/* Wage and increment pass-through                                      */
/* ------------------------------------------------------------------ */

export const PASS_COMPONENTS = ['Wage Revision', 'Annual Increment', 'Minimum Wage Revision', 'Statutory Bonus', 'Leave Encashment', 'Gratuity'];
export const PASS_MODES = ['Full', 'Partial', 'None'];
export const PASS_TIMINGS = ['Immediately', 'From next billing cycle', 'Quarterly true-up'];

/* ------------------------------------------------------------------ */
/* Credit and PO (one per client)                                       */
/* ------------------------------------------------------------------ */

export const BREACH_ACTIONS = ['Warn only', 'Require approval', 'Block invoicing'];

/* ------------------------------------------------------------------ */
/* Invoice grouping (one per client)                                    */
/* ------------------------------------------------------------------ */

export const GROUP_BY = ['Client', 'Location', 'Business Vertical', 'Vacancy', 'Legal Entity'];
/** Labels used before the grouping options were renamed (older saved data is mapped on load). */
export const LEGACY_GROUP_BY = { 'Client (single invoice)': 'Client', 'Vacancy / Cost centre': 'Vacancy', 'Business vertical': 'Business Vertical', 'Legal entity': 'Legal Entity' };
export const INVOICE_FREQUENCIES = ['Monthly', 'Fortnightly', 'Weekly'];

/* ------------------------------------------------------------------ */
/* Seed data (dates relative to today so the demo never goes stale)     */
/* ------------------------------------------------------------------ */

const rel = (d) => addDaysIso(todayIso(), d);
const UPD = 'Ananya (Ops Lead)';

const pr = (args) => {
  const { from, to, ...a } = args;
  const info = RULE_INFO[a.ruleType];
  return {
    valueType: info.valueTypes[0],
    cap: 0,
    frequency: info.frequency,
    collar: 'All',
    employeeCategory: info.category,
    minHeadcount: 0,
    guaranteeMonths: 0,
    dbtClientSharePct: 0,
    stipendAmount: 0,
    paymentResponsibility: 'Client',
    condition: '',
    status: 'Active',
    updatedOn: rel(-20),
    updatedBy: UPD,
    ...a,
    effectiveFrom: rel(from ?? -200),
    effectiveTo: to === undefined ? '' : rel(to),
  };
};

export const SEED_PRICING = [
  pr({ id: 'pr-1', clientId: 'cli-tcs', ruleType: 'Off-role Markup', name: 'TCS contract staffing markup', valueType: 'Percentage', value: 6.5, cap: 4500, collar: 'White Collar', condition: 'Applies to off-role employees on client payroll codes', from: -300 }),
  pr({ id: 'pr-2', clientId: 'cli-tcs', ruleType: 'Per-Employee Fee', name: 'TCS management fee', valueType: 'Fixed', value: 1800, minHeadcount: 50, condition: 'Charged once 50 or more employees are deployed', from: -300 }),
  pr({ id: 'pr-3', clientId: 'cli-tcs', ruleType: 'Replacement Fee', name: 'TCS replacement', valueType: 'Percentage', value: 50, cap: 30000, guaranteeMonths: 3, condition: 'Free replacement within the guarantee period', from: -300 }),
  pr({ id: 'pr-4', clientId: 'cli-tcs', ruleType: 'NAPS Stipend', name: 'TCS apprentice stipend', valueType: 'Fixed', value: 9000, cap: 12000, from: -90 }),
  pr({ id: 'pr-5', clientId: 'cli-tcs', ruleType: 'NAPS Admin Fee', name: 'TCS NAPS admin fee', valueType: 'Percentage', value: 10, cap: 1200, from: -90 }),
  pr({ id: 'pr-6', clientId: 'cli-tcs', ruleType: 'DBT Rule', name: 'TCS NAPS DBT reimbursement', valueType: 'Percentage', value: 25, cap: 1500, dbtClientSharePct: 100, stipendAmount: 9000, paymentResponsibility: 'Client', condition: 'Subsidy credited to the client on receipt from the government', from: -90 }),
  pr({ id: 'pr-7', clientId: 'cli-infy', ruleType: 'Off-role Markup', name: 'Infosys RPO markup', valueType: 'Percentage', value: 7, collar: 'White Collar', from: -400 }),
  pr({ id: 'pr-8', clientId: 'cli-infy', ruleType: 'Per-Employee Fee', name: 'Infosys management fee', valueType: 'Fixed', value: 1500, from: -400 }),
  pr({ id: 'pr-9', clientId: 'cli-hdfc', ruleType: 'Off-role Markup', name: 'HDFC branch staffing markup', valueType: 'Percentage', value: 8, collar: 'White Collar', cap: 6000, condition: 'Excludes sales incentive from the base', from: -250 }),
  pr({ id: 'pr-10', clientId: 'cli-hdfc', ruleType: 'Replacement Fee', name: 'HDFC replacement', valueType: 'Percentage', value: 8.33, guaranteeMonths: 2, from: -250 }),
  pr({ id: 'pr-11', clientId: 'cli-flip', ruleType: 'Per-Employee Fee', name: 'Flipkart fulfilment fee', valueType: 'Fixed', value: 950, collar: 'Blue Collar', minHeadcount: 200, from: -350 }),
  pr({ id: 'pr-12', clientId: 'cli-flip', ruleType: 'Off-role Markup', name: 'Flipkart festive-season markup', valueType: 'Percentage', value: 5.5, collar: 'Blue Collar', condition: 'Festive surge period only', from: 25, to: 120 }),
  pr({ id: 'pr-13', clientId: 'cli-flip', ruleType: 'Replacement Fee', name: 'Flipkart replacement', valueType: 'Fixed', value: 2500, guaranteeMonths: 1, collar: 'Blue Collar', from: -350 }),
  pr({ id: 'pr-14', clientId: 'cli-lnt', ruleType: 'NAPS Stipend', name: 'L&T trade apprentice stipend', valueType: 'Fixed', value: 8500, from: -60 }),
  pr({ id: 'pr-15', clientId: 'cli-lnt', ruleType: 'NAPS Admin Fee', name: 'L&T NAPS admin fee', valueType: 'Fixed', value: 600, from: -60 }),
  pr({ id: 'pr-16', clientId: 'cli-lnt', ruleType: 'DBT Rule', name: 'L&T NAPS DBT reimbursement', valueType: 'Percentage', value: 25, cap: 1500, dbtClientSharePct: 60, stipendAmount: 8500, paymentResponsibility: 'Shared', condition: '60% of the subsidy is credited to L&T, 40% retained by 2COMS', from: -60 }),
  pr({ id: 'pr-17', clientId: 'cli-rel', ruleType: 'Per-Employee Fee', name: 'Reliance Retail store fee', valueType: 'Fixed', value: 1100, collar: 'Blue Collar', from: -180 }),
  pr({ id: 'pr-18', clientId: 'cli-rel', ruleType: 'Off-role Markup', name: 'Reliance Retail markup', valueType: 'Percentage', value: 5, collar: 'Blue Collar', from: -180, to: -10, status: 'Active' }),
  pr({ id: 'pr-19', clientId: 'cli-airtel', ruleType: 'Off-role Markup', name: 'Airtel field-force markup', valueType: 'Percentage', value: 6, collar: 'Grey Collar', status: 'Inactive', from: -500 }),
];

const sl = (a) => ({
  id: a.id,
  clientId: a.clientId,
  rateCardName: a.rateCardName,
  grade: a.grade,
  ctcFrom: a.ctcFrom,
  ctcTo: a.ctcTo,
  feeType: a.feeType,
  feeValue: a.feeValue,
  effectiveFrom: rel(a.from ?? -200),
  effectiveTo: a.to === undefined ? '' : rel(a.to),
  status: a.status ?? 'Active',
  updatedOn: rel(-15),
});

export const SEED_SLABS = [
  sl({ id: 'sl-1', clientId: 'cli-tcs', rateCardName: 'TCS Staffing FY26', grade: 'Associate (L1)', ctcFrom: 0, ctcTo: 20000, feeType: 'Percentage', feeValue: 9, from: -300 }),
  sl({ id: 'sl-2', clientId: 'cli-tcs', rateCardName: 'TCS Staffing FY26', grade: 'Executive (L2)', ctcFrom: 20001, ctcTo: 40000, feeType: 'Percentage', feeValue: 7.5, from: -300 }),
  sl({ id: 'sl-3', clientId: 'cli-tcs', rateCardName: 'TCS Staffing FY26', grade: 'Senior (L3)', ctcFrom: 40001, ctcTo: 80000, feeType: 'Percentage', feeValue: 6, from: -300 }),
  sl({ id: 'sl-4', clientId: 'cli-tcs', rateCardName: 'TCS Staffing FY26', grade: 'Lead (L4+)', ctcFrom: 80001, ctcTo: 0, feeType: 'Percentage', feeValue: 5, from: -300 }),
  sl({ id: 'sl-5', clientId: 'cli-infy', rateCardName: 'Infosys RPO FY26', grade: 'Junior', ctcFrom: 0, ctcTo: 35000, feeType: 'Percentage', feeValue: 8.33, from: -240 }),
  sl({ id: 'sl-6', clientId: 'cli-infy', rateCardName: 'Infosys RPO FY26', grade: 'Mid-level', ctcFrom: 35001, ctcTo: 90000, feeType: 'Percentage', feeValue: 6.5, from: -240 }),
  sl({ id: 'sl-7', clientId: 'cli-infy', rateCardName: 'Infosys RPO FY26', grade: 'Senior', ctcFrom: 90001, ctcTo: 0, feeType: 'Percentage', feeValue: 5, from: -240 }),
  sl({ id: 'sl-8', clientId: 'cli-flip', rateCardName: 'Flipkart Fulfilment FY26', grade: 'Picker / Packer', ctcFrom: 0, ctcTo: 16000, feeType: 'Fixed', feeValue: 800, from: -350 }),
  sl({ id: 'sl-9', clientId: 'cli-flip', rateCardName: 'Flipkart Fulfilment FY26', grade: 'Team Lead', ctcFrom: 16001, ctcTo: 0, feeType: 'Fixed', feeValue: 1200, from: -350 }),
  sl({ id: 'sl-10', clientId: 'cli-hdfc', rateCardName: 'HDFC Branch Ops FY26', grade: 'Operations Executive', ctcFrom: 0, ctcTo: 45000, feeType: 'Percentage', feeValue: 8, from: -150 }),
  sl({ id: 'sl-11', clientId: 'cli-hdfc', rateCardName: 'HDFC Branch Ops FY26', grade: 'Relationship Officer', ctcFrom: 45001, ctcTo: 0, feeType: 'Percentage', feeValue: 6.5, from: -150 }),
  sl({ id: 'sl-12', clientId: 'cli-rel', rateCardName: 'Reliance Retail Q3', grade: 'Sales Associate', ctcFrom: 0, ctcTo: 18000, feeType: 'Fixed', feeValue: 900, from: -120, to: 30 }),
  sl({ id: 'sl-13', clientId: 'cli-rel', rateCardName: 'Reliance Retail Q4', grade: 'Sales Associate', ctcFrom: 0, ctcTo: 18000, feeType: 'Fixed', feeValue: 950, from: 31 }),
  sl({ id: 'sl-14', clientId: 'cli-lnt', rateCardName: 'L&T Site Staffing FY26', grade: 'Skilled Worker', ctcFrom: 0, ctcTo: 25000, feeType: 'Percentage', feeValue: 6, from: -200, status: 'Inactive' }),
];

const pt = (args) => {
  const { from, ...a } = args;
  return {
  ...a,
  effectiveFrom: rel(from ?? -200),
  status: a.status ?? 'Active',
  updatedOn: rel(-12),
  };
};

export const SEED_PASS_THROUGH = [
  pt({ id: 'pt-1', clientId: 'cli-tcs', component: 'Wage Revision', mode: 'Full', partialPct: 0, markupPct: 6.5, timing: 'From next billing cycle', requiresApproval: false, from: -300 }),
  pt({ id: 'pt-2', clientId: 'cli-tcs', component: 'Annual Increment', mode: 'Full', partialPct: 0, markupPct: 6.5, timing: 'Quarterly true-up', requiresApproval: true, from: -300 }),
  pt({ id: 'pt-3', clientId: 'cli-tcs', component: 'Statutory Bonus', mode: 'Full', partialPct: 0, markupPct: 0, timing: 'Immediately', requiresApproval: false, from: -300 }),
  pt({ id: 'pt-4', clientId: 'cli-infy', component: 'Annual Increment', mode: 'Partial', partialPct: 70, markupPct: 7, timing: 'Quarterly true-up', requiresApproval: true, from: -400 }),
  pt({ id: 'pt-5', clientId: 'cli-infy', component: 'Wage Revision', mode: 'Full', partialPct: 0, markupPct: 7, timing: 'From next billing cycle', requiresApproval: false, from: -400 }),
  pt({ id: 'pt-6', clientId: 'cli-flip', component: 'Minimum Wage Revision', mode: 'Full', partialPct: 0, markupPct: 0, timing: 'Immediately', requiresApproval: false, from: -350 }),
  pt({ id: 'pt-7', clientId: 'cli-flip', component: 'Leave Encashment', mode: 'Partial', partialPct: 50, markupPct: 0, timing: 'From next billing cycle', requiresApproval: false, from: -350 }),
  pt({ id: 'pt-8', clientId: 'cli-hdfc', component: 'Annual Increment', mode: 'None', partialPct: 0, markupPct: 0, timing: 'From next billing cycle', requiresApproval: true, from: -250 }),
  pt({ id: 'pt-9', clientId: 'cli-hdfc', component: 'Gratuity', mode: 'Full', partialPct: 0, markupPct: 8, timing: 'Quarterly true-up', requiresApproval: false, from: -250 }),
  pt({ id: 'pt-10', clientId: 'cli-lnt', component: 'Minimum Wage Revision', mode: 'Full', partialPct: 0, markupPct: 6, timing: 'Immediately', requiresApproval: false, from: -200, status: 'Inactive' }),
];

const cr = (a) => ({ ...a, status: a.status ?? 'Active', updatedOn: rel(-10) });

export const SEED_CREDIT = [
  cr({ id: 'cr-1', clientId: 'cli-tcs', creditDays: 45, creditLimit: 50000000, creditUsed: 31200000, poRequired: true, poCap: 24000000, poUsed: 15800000, alertPct: 80, onBreach: 'Require approval' }),
  cr({ id: 'cr-2', clientId: 'cli-infy', creditDays: 60, creditLimit: 35000000, creditUsed: 29400000, poRequired: true, poCap: 18000000, poUsed: 16100000, alertPct: 80, onBreach: 'Require approval' }),
  cr({ id: 'cr-3', clientId: 'cli-hdfc', creditDays: 30, creditLimit: 40000000, creditUsed: 12600000, poRequired: true, poCap: 22000000, poUsed: 7400000, alertPct: 85, onBreach: 'Block invoicing' }),
  cr({ id: 'cr-4', clientId: 'cli-flip', creditDays: 30, creditLimit: 25000000, creditUsed: 26300000, poRequired: false, poCap: 0, poUsed: 0, alertPct: 75, onBreach: 'Block invoicing' }),
  cr({ id: 'cr-5', clientId: 'cli-lnt', creditDays: 60, creditLimit: 20000000, creditUsed: 9100000, poRequired: true, poCap: 12000000, poUsed: 11200000, alertPct: 90, onBreach: 'Warn only' }),
  cr({ id: 'cr-6', clientId: 'cli-wipro', creditDays: 45, creditLimit: 15000000, creditUsed: 4200000, poRequired: false, poCap: 0, poUsed: 0, alertPct: 80, onBreach: 'Warn only' }),
  cr({ id: 'cr-7', clientId: 'cli-rel', creditDays: 30, creditLimit: 30000000, creditUsed: 21500000, poRequired: true, poCap: 16000000, poUsed: 10200000, alertPct: 80, onBreach: 'Require approval' }),
  cr({ id: 'cr-8', clientId: 'cli-airtel', creditDays: 45, creditLimit: 18000000, creditUsed: 0, poRequired: true, poCap: 9000000, poUsed: 0, alertPct: 80, onBreach: 'Warn only', status: 'Inactive' }),
];

const ig = (a) => ({ ...a, status: a.status ?? 'Active', updatedOn: rel(-8) });

export const SEED_GROUPING = [
  ig({ id: 'ig-1', clientId: 'cli-tcs', groupBy: 'Legal Entity', frequency: 'Monthly', billingDay: 1, prefix: 'INV-TCS', separateNaps: true, separateReimbursements: true, annexure: true }),
  ig({ id: 'ig-2', clientId: 'cli-infy', groupBy: 'Business Vertical', frequency: 'Monthly', billingDay: 3, prefix: 'INV-INF', separateNaps: false, separateReimbursements: true, annexure: true }),
  ig({ id: 'ig-3', clientId: 'cli-hdfc', groupBy: 'Location', frequency: 'Monthly', billingDay: 5, prefix: 'INV-HDB', separateNaps: false, separateReimbursements: false, annexure: true }),
  ig({ id: 'ig-4', clientId: 'cli-flip', groupBy: 'Location', frequency: 'Fortnightly', billingDay: 1, prefix: 'INV-FKT', separateNaps: false, separateReimbursements: true, annexure: false }),
  ig({ id: 'ig-5', clientId: 'cli-lnt', groupBy: 'Vacancy', frequency: 'Monthly', billingDay: 7, prefix: 'INV-LNT', separateNaps: true, separateReimbursements: false, annexure: true }),
  ig({ id: 'ig-6', clientId: 'cli-wipro', groupBy: 'Client', frequency: 'Monthly', billingDay: 2, prefix: 'INV-WPD', separateNaps: false, separateReimbursements: false, annexure: false }),
  ig({ id: 'ig-7', clientId: 'cli-rel', groupBy: 'Location', frequency: 'Weekly', billingDay: 1, prefix: 'INV-RRL', separateNaps: false, separateReimbursements: true, annexure: false }),
  ig({ id: 'ig-8', clientId: 'cli-airtel', groupBy: 'Client', frequency: 'Monthly', billingDay: 4, prefix: 'INV-AIR', separateNaps: false, separateReimbursements: false, annexure: false, status: 'Inactive' }),
];

export const buildSeedBilling = () => ({ pricing: SEED_PRICING, slabs: SEED_SLABS, passThrough: SEED_PASS_THROUGH, credit: SEED_CREDIT, grouping: SEED_GROUPING });
