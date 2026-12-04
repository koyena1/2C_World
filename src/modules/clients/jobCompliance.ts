import { checkEsicApplicability, type EsicClientRule } from '../../data/mockEsicData';
import { resolvePfApplicability, type PfApplicability, type PfClientConfig, type PfRules } from '../../data/mockUanData';
import type { Client, ClientLocation, EmploymentType, Vacancy } from '../../data/mockClientData';
import type { InsurancePlan } from '../../data/mockInsuranceData';
import type { AgreementType } from '../contracts/contractsData';
import { agreementStatus } from '../contracts/contractsLogic';
import { fmtInr, ruleState, ruleValueText } from '../contracts/billingLogic';
import type { BillingState } from '../contracts/billingData';
import type { ContractsState } from '../contracts/contractsData';
import type { LegalState } from '../legal/legalStore';
import { registrationState } from '../legal/legalData';
import { policyHealth } from '../../data/mockInsuranceData';
import { ineligibleReasonsWith } from '../assets-insurance/insurance/insuranceStore';
import type { EmployeeCategory } from '../assets-insurance/employees';
import { resolveLegalEntity } from './locationSite';
import type { JobRules } from './vacancyRules';

/**
 * Live checks for one job opening. Pure: the caller passes every master (clients, locations, legal entities, contracts,
 * billing, PF/ESIC rules, insurance plans, hiring rules). Nothing is hardcoded about who is eligible: PF and ESIC come from
 * the configurable rules in Compliance, and anything that cannot be decided from them is returned as "Unverified" with the reason.
 */

export interface JobDraft {
  clientId: string;
  locationId: string;
  name: string;
  openings: number;
  filled: number;
  employmentType: EmploymentType | '';
  legalEntityId: string;
  ctcAnnual: number;
  salaryMin: number;
  salaryMax: number;
  stipend: number;
  wageStructure: string;
  skillCategory: string;
}

export interface JobContext {
  clients: Client[];
  locations: ClientLocation[];
  legal: LegalState;
  contracts: ContractsState;
  billing: BillingState;
  esicRules: EsicClientRule[];
  pfRules: PfRules;
  pfClients: PfClientConfig[];
  plans: InsurancePlan[];
  rules: JobRules;
  today: string;
}

export type CheckOutcome = 'Applicable' | 'Not applicable' | 'Unverified';
export interface ComplianceCheck {
  key: 'PF' | 'ESIC' | 'GMC';
  outcome: CheckOutcome;
  /** Short result, e.g. "Mandatory". */
  result: string;
  /** Why, in plain words. */
  detail: string;
  /** What must be confirmed when the outcome is Unverified. */
  unverified: string[];
  /** Mismatches and gaps worth attention (do not stop publishing on their own). */
  notes: string[];
}

export interface InheritedRule {
  group: 'Legal entity' | 'Contract' | 'Billing' | 'Pricing' | 'Compliance';
  label: string;
  value: string;
  state: 'ok' | 'missing' | 'warn';
}

export interface JobEvaluation {
  checks: ComplianceCheck[];
  inherited: InheritedRule[];
  /** Missing configuration or invalid values: publishing is blocked. */
  errors: string[];
  /** Worth a look but does not block. */
  warnings: string[];
  /** Why approval is needed before the vacancy can open (empty = it can open straight away). */
  approvalReasons: string[];
  entityName: string;
  entityInherited: boolean;
  /** The insurance employee category this job maps to. */
  category: EmployeeCategory | null;
}

export const categoryOf = (t: EmploymentType | ''): EmployeeCategory | null =>
  t === 'Permanent' ? 'Permanent' : t === 'Fixed-term' || t === 'Contract (third-party payroll)' ? 'Contract' : t === 'Apprentice' || t === 'Intern / Trainee' ? 'NAPS Apprentice' : null;

const billingCategoryOf = (t: EmploymentType | ''): string => (t === 'Apprentice' || t === 'Intern / Trainee' ? 'Apprentice' : t === 'Permanent' ? 'Permanent' : 'Contract');

export const isStipendRole = (t: EmploymentType | '') => t === 'Apprentice' || t === 'Intern / Trainee';

export const draftOf = (v: Vacancy): JobDraft => ({
  clientId: v.clientId,
  locationId: v.locationId,
  name: v.name,
  openings: v.openings,
  filled: v.filled ?? 0,
  employmentType: v.employmentType ?? '',
  legalEntityId: v.legalEntityId ?? '',
  ctcAnnual: v.ctcAnnual ?? 0,
  salaryMin: v.salaryMin ?? 0,
  salaryMax: v.salaryMax ?? 0,
  stipend: v.stipend ?? 0,
  wageStructure: v.wageStructure ?? '',
  skillCategory: v.skillCategory ?? '',
});

/** Monthly gross used by the checks: the stipend for apprentices and interns, otherwise the salary range. */
const wageRange = (d: JobDraft): [number, number] | null => {
  if (isStipendRole(d.employmentType)) return d.stipend > 0 ? [d.stipend, d.stipend] : null;
  if (d.salaryMax > 0) return [d.salaryMin > 0 ? d.salaryMin : d.salaryMax, d.salaryMax];
  return null;
};

const none = (key: ComplianceCheck['key'], detail: string, unverified: string[]): ComplianceCheck => ({ key, outcome: 'Unverified', result: 'Unverified', detail, unverified, notes: [] });

export const evaluateJob = (d: JobDraft, ctx: JobContext): JobEvaluation => {
  const errors: string[] = [];
  const warnings: string[] = [];
  const approvalReasons: string[] = [];
  const inherited: InheritedRule[] = [];

  const client = ctx.clients.find((c) => c.id === d.clientId);
  const loc = ctx.locations.find((l) => l.id === d.locationId);
  const category = categoryOf(d.employmentType);
  const wage = wageRange(d);

  if (!client) errors.push('Select a client.');
  if (!loc) errors.push('Select a location.');
  else if (client && loc.clientId !== client.id) errors.push('The location does not belong to the selected client.');
  if (loc && loc.status !== 'Active') errors.push(`${loc.name} is ${loc.status.toLowerCase()}, so new vacancies cannot be raised there.`);
  if (client && client.status !== 'Active') errors.push(`${client.name} is inactive.`);
  if (!d.employmentType) errors.push('Select the employment type.');
  if (d.openings < 1) errors.push('Approved headcount must be at least 1.');
  if (d.filled < 0) errors.push('Filled positions cannot be negative.');
  if (d.filled > d.openings) errors.push('Filled positions cannot be more than the approved headcount.');
  if (isStipendRole(d.employmentType)) {
    if (!(d.stipend > 0)) errors.push('Enter the monthly stipend for this apprentice / trainee role.');
  } else {
    if (!(d.salaryMax > 0)) errors.push('Enter the monthly salary range.');
    else if (d.salaryMin > d.salaryMax) errors.push('Minimum salary cannot be more than the maximum salary.');
    if (!(d.ctcAnnual > 0)) errors.push('Enter the annual CTC.');
    else if (d.salaryMax > 0 && d.ctcAnnual < d.salaryMax * 12) errors.push('Annual CTC cannot be less than the maximum monthly salary × 12.');
  }
  if (!d.wageStructure) errors.push('Select the applicable wage structure.');

  /* ---------- legal entity (inherited from the client / location, optionally overridden) ---------- */
  let entityName = '';
  let entityInherited = true;
  let entityId: string | undefined;
  if (client && loc) {
    const base = resolveLegalEntity(ctx.legal, client, loc);
    const chosen = d.legalEntityId ? ctx.legal.entities.find((e) => e.id === d.legalEntityId) : undefined;
    const entity = chosen ?? base.entity;
    entityInherited = !chosen;
    entityId = entity?.id;
    entityName = entity?.name ?? '';
    if (!entity) {
      errors.push(`No legal entity is mapped to ${client.name} or ${loc.name}. Map one in Client Locations or Legal & Tax Entities.`);
      inherited.push({ group: 'Legal entity', label: 'Hiring legal entity', value: 'Not mapped', state: 'missing' });
    } else {
      if (entity.status !== 'Active') errors.push(`${entity.name} is inactive in Legal & Tax Entities.`);
      inherited.push({ group: 'Legal entity', label: 'Hiring legal entity', value: `${entity.name}${chosen ? ' (chosen for this vacancy)' : base.inherited && !loc.legalEntityId ? ' (from the client)' : ' (from the location)'}`, state: entity.status === 'Active' ? 'ok' : 'warn' });
      if (chosen && base.entity && chosen.id !== base.entity.id && ctx.rules.approvalOnEntityChange) {
        approvalReasons.push(`Legal entity differs from the one ${loc.name} is contracted with (${base.entity.name}).`);
      }
    }
  }

  /* ---------- contract (Contracts & Billing) ---------- */
  if (client) {
    const agreements = ctx.contracts.agreements.filter((a) => a.clientId === client.id);
    const live = (t: AgreementType) => agreements.filter((a) => a.type === t).map((a) => ({ a, s: agreementStatus(a, ctx.today) })).filter((x) => x.s === 'Active' || x.s === 'Expiring Soon');
    const msa = live('MSA')[0];
    const sow = live('SOW')[0];
    const naps = live('NAPS Tripartite')[0];
    const need = isStipendRole(d.employmentType) ? (naps ?? msa ?? sow) : (msa ?? sow);
    inherited.push({ group: 'Contract', label: 'MSA', value: msa ? `${msa.a.agreementNo} · ${msa.s}, ends ${msa.a.endDate}` : 'No active MSA', state: msa ? (msa.s === 'Active' ? 'ok' : 'warn') : 'missing' });
    inherited.push({ group: 'Contract', label: 'SOW', value: sow ? `${sow.a.agreementNo} · ${sow.s}, ends ${sow.a.endDate}` : 'No active SOW', state: sow ? (sow.s === 'Active' ? 'ok' : 'warn') : 'missing' });
    if (isStipendRole(d.employmentType)) inherited.push({ group: 'Contract', label: 'NAPS tripartite agreement', value: naps ? `${naps.a.agreementNo} · ${naps.s}` : 'None active', state: naps ? 'ok' : 'warn' });
    if (!need) {
      const msg = `${client.name} has no active ${isStipendRole(d.employmentType) ? 'NAPS, ' : ''}MSA or SOW in Contracts & Billing.`;
      if (ctx.rules.requireActiveAgreement) errors.push(msg);
      else warnings.push(msg);
    } else if (need.s === 'Expiring Soon') warnings.push(`The ${need.a.type} for ${client.name} expires on ${need.a.endDate}. Confirm the renewal before hiring against it.`);
    if (isStipendRole(d.employmentType) && !naps) warnings.push(`No active NAPS tripartite agreement for ${client.name}.`);
  }

  /* ---------- billing and pricing (Contracts & Billing) ---------- */
  if (client) {
    const cat = billingCategoryOf(d.employmentType);
    const collar = client.collarType;
    const pricing = ctx.billing.pricing.filter(
      (r) => r.clientId === client.id && ruleState(r, ctx.today) === 'Active' && (r.employeeCategory === 'All' || r.employeeCategory === cat) && (r.collar === 'All' || r.collar === collar) && (r.minHeadcount === 0 || d.openings >= r.minHeadcount),
    );
    if (pricing.length === 0) {
      inherited.push({ group: 'Pricing', label: 'Pricing rules', value: `No active rule for ${cat} staff`, state: 'missing' });
      const any = ctx.billing.pricing.some((r) => r.clientId === client.id && ruleState(r, ctx.today) === 'Active');
      const msg = any ? `${client.name} has pricing rules, but none applies to ${cat.toLowerCase()} staff${collar ? ` (${collar.toLowerCase()})` : ''}. Billing for this job will need a rule.` : `${client.name} has no active pricing rule in Contracts & Billing.`;
      if (any) warnings.push(msg);
      else errors.push(msg);
    } else {
      pricing.forEach((r) => inherited.push({ group: 'Pricing', label: `${r.ruleType}: ${r.name}`, value: ruleValueText(r), state: 'ok' }));
    }
    const slab = ctx.billing.slabs.find((s) => s.clientId === client.id && ruleState(s, ctx.today) === 'Active' && d.ctcAnnual / 12 >= s.ctcFrom && (s.ctcTo === 0 || d.ctcAnnual / 12 <= s.ctcTo));
    if (slab) inherited.push({ group: 'Pricing', label: `Rate card ${slab.rateCardName} · ${slab.grade}`, value: slab.feeType === 'Percentage' ? `${slab.feeValue}% fee` : `${fmtInr(slab.feeValue)} fee`, state: 'ok' });
    const pass = ctx.billing.passThrough.filter((p) => p.clientId === client.id && p.status === 'Active');
    if (pass.length) inherited.push({ group: 'Billing', label: 'Pass-through rules', value: pass.map((p) => `${p.component}: ${p.mode}`).join(' · '), state: 'ok' });
    const credit = ctx.billing.credit.find((c) => c.clientId === client.id);
    inherited.push({ group: 'Billing', label: 'Credit and PO terms', value: credit ? `${credit.creditDays} days credit, limit ${fmtInr(credit.creditLimit)}${credit.poRequired ? ', PO required' : ''}` : 'Not configured', state: credit ? 'ok' : 'warn' });
    if (!credit) warnings.push(`No credit / PO terms are set for ${client.name} in Contracts & Billing.`);
    const group = ctx.billing.grouping.find((g) => g.clientId === client.id);
    inherited.push({ group: 'Billing', label: 'Invoice grouping', value: group ? `By ${group.groupBy}` : 'Not configured', state: group ? 'ok' : 'warn' });
  }

  /* ---------- PF ---------- */
  let pf: ComplianceCheck;
  const stateName = loc?.state ?? '';
  if (!client || !loc) pf = none('PF', 'Pick a client and location to check PF.', ['Client and location']);
  else if (isStipendRole(d.employmentType)) {
    pf = none('PF', 'Apprentices and trainees are paid a stipend. PF treatment of stipends is not covered by the configured PF rules.', ['Confirm PF treatment of the stipend with Compliance']);
  } else if (!wage) pf = none('PF', 'Enter the salary range to check PF.', ['Salary range']);
  else {
    const cfg = ctx.pfClients.find((c) => c.clientName === client.name);
    const optedIn = cfg?.higherWageDefault ?? false;
    const basic = (g: number) => (g * ctx.pfRules.basicPercentOfGross) / 100;
    let sample = resolvePfApplicability(basic(wage[1]), ctx.pfRules, optedIn, false);
    const notes: string[] = [];
    const covers = (r: PfApplicability) => r !== 'Exempt' && r !== 'Not applicable';
    const lowR = resolvePfApplicability(basic(wage[0]), ctx.pfRules, optedIn, false).result;
    const highNoPrior = resolvePfApplicability(basic(wage[1]), ctx.pfRules, optedIn, false).result;
    const highPrior = resolvePfApplicability(basic(wage[1]), ctx.pfRules, optedIn, true).result;
    if (!cfg) notes.push(`No PF client default for ${client.name} in Compliance, so higher-wage contribution is treated as off.`);
    if (covers(lowR) !== covers(highNoPrior)) pf = { key: 'PF', outcome: 'Unverified', result: 'Depends on final salary', detail: `At ₹${wage[0].toLocaleString('en-IN')} PF is ${lowR.toLowerCase()}; at ₹${wage[1].toLocaleString('en-IN')} it is ${highNoPrior.toLowerCase()}.`, unverified: ['Final salary within the range'], notes };
    else if (covers(highNoPrior) !== covers(highPrior)) pf = { key: 'PF', outcome: 'Unverified', result: 'Depends on candidate', detail: `${highNoPrior} for a new member, ${highPrior} if the candidate already has a UAN. ${sample.note}`, unverified: ['Whether the candidate has earlier PF membership (existing UAN)'], notes };
    else {
      const r = highPrior === 'Mandatory' || lowR === 'Mandatory' ? (covers(highNoPrior) ? highNoPrior : lowR) : highNoPrior;
      sample = resolvePfApplicability(basic(wage[1]), ctx.pfRules, optedIn, false);
      pf = { key: 'PF', outcome: covers(r) ? 'Applicable' : 'Not applicable', result: r, detail: sample.note, unverified: [], notes };
    }
    if (entityId) {
      const regs = ctx.legal.registrations.filter((r) => r.entityId === entityId && r.type === 'PF' && registrationState(r, ctx.today) !== 'Inactive');
      if (regs.length === 0 && pf.outcome === 'Applicable') pf.notes.push(`${entityName} has no PF registration in Legal & Tax Entities.`);
      else if (regs.length && regs.every((r) => r.state !== stateName) && pf.outcome === 'Applicable') pf.notes.push(`${entityName} has no PF registration in ${stateName}.`);
    }
  }

  /* ---------- ESIC ---------- */
  let esic: ComplianceCheck;
  let esicCovered: boolean | null = null;
  if (!client || !loc) esic = none('ESIC', 'Pick a client and location to check ESIC.', ['Client and location']);
  else {
    const rule = ctx.esicRules.find((r) => r.client === client.name);
    if (!rule) esic = none('ESIC', `No ESIC rule is configured for ${client.name}.`, ['Add an ESIC rule for this client in Compliance → ESIC Validation']);
    else if (!d.employmentType) esic = none('ESIC', 'Select the employment type to check ESIC.', ['Employment type']);
    else if (!wage) esic = none('ESIC', 'Enter the salary or stipend to check ESIC.', [isStipendRole(d.employmentType) ? 'Monthly stipend' : 'Salary range']);
    else {
      const at = (g: number, pwd: boolean) => checkEsicApplicability(rule, { client: client.name, grossWage: g, state: stateName, contractType: d.employmentType, pwd });
      const base = [at(wage[0], false), at(wage[1], false)];
      const pwdHi = at(wage[1], true);
      const notes: string[] = [];
      if (base[0].applicable !== base[1].applicable) esic = { key: 'ESIC', outcome: 'Unverified', result: 'Depends on final salary', detail: `ESIC applies at ₹${wage[0].toLocaleString('en-IN')} but not at ₹${wage[1].toLocaleString('en-IN')} (ceiling ₹${rule.wageCeiling.toLocaleString('en-IN')}).`, unverified: ['Final salary within the range'], notes };
      else if (!base[1].applicable && pwdHi.applicable) esic = { key: 'ESIC', outcome: 'Unverified', result: 'Depends on candidate', detail: `Not applicable above ₹${rule.wageCeiling.toLocaleString('en-IN')}, but applies up to ₹${rule.pwdCeiling.toLocaleString('en-IN')} for a person with disability.`, unverified: ['Whether the candidate is a person with disability'], notes };
      else {
        esicCovered = base[1].applicable;
        esic = { key: 'ESIC', outcome: base[1].applicable ? 'Applicable' : 'Not applicable', result: base[1].applicable ? 'Applicable' : 'Not applicable', detail: base[1].reason, unverified: [], notes };
      }
      const area = loc.esic;
      // the area only matters when ESIC would otherwise apply
      if (esic.outcome === 'Applicable' && (!area || area.verification !== 'Verified' || area.source === 'Demo mapping')) {
        esic.unverified.push(`${loc.name}'s ESIC area status is ${area ? `a ${area.source.toLowerCase()} (${area.verification.toLowerCase()})` : 'not recorded'}. Verify it in Client Locations.`);
        esic = { ...esic, outcome: 'Unverified', result: `${esic.result} (area not verified)` };
      }
      if (area && area.applicability === 'Not Applicable' && base[1].applicable) esic.notes.push(`Mismatch: ${loc.name} is recorded as an ESIC "Not Applicable" area, but the client's ESIC rule says it applies.`);
      if (area && area.applicability === 'Applicable' && !base[1].applicable && base[0].applicable === base[1].applicable) esic.notes.push(`Mismatch: ${loc.name} is recorded as an ESIC "Applicable" area, but the client's ESIC rule says it does not apply to this job.`);
      if (entityId && (esic.outcome === 'Applicable' || esicCovered)) {
        const regs = ctx.legal.registrations.filter((r) => r.entityId === entityId && r.type === 'ESIC' && registrationState(r, ctx.today) !== 'Inactive');
        if (regs.length === 0) esic.notes.push(`${entityName} has no ESIC registration in Legal & Tax Entities.`);
        else if (regs.every((r) => r.state !== stateName)) esic.notes.push(`${entityName} has no ESIC registration in ${stateName}.`);
      }
    }
  }

  /* ---------- GMC ---------- */
  let gmc: ComplianceCheck;
  if (!client) gmc = none('GMC', 'Pick a client to check GMC.', ['Client']);
  else if (!category) gmc = none('GMC', 'Select the employment type to check GMC.', ['Employment type']);
  else {
    const plans = ctx.plans.filter((p) => p.type === 'GMC' && p.client === client.name && p.active !== false && policyHealth(p).status !== 'Expired');
    if (plans.length === 0) gmc = { key: 'GMC', outcome: 'Not applicable', result: 'No active GMC plan', detail: `${client.name} has no active group mediclaim plan in Assets & Insurance.`, unverified: [], notes: [] };
    else {
      const covered = esicCovered === null ? false : esicCovered;
      const eligible = plans.filter((p) => ineligibleReasonsWith(p, { clientName: client.name, category }, covered).length === 0);
      const unknownEsic = esicCovered === null && plans.some((p) => ineligibleReasonsWith(p, { clientName: client.name, category }, true).length === 0 !== (ineligibleReasonsWith(p, { clientName: client.name, category }, false).length === 0));
      if (unknownEsic) gmc = { key: 'GMC', outcome: 'Unverified', result: 'Depends on ESIC', detail: `${plans[0].name} depends on whether the employee is covered by ESIC, which is not yet decided.`, unverified: ['Resolve the ESIC check first'], notes: [] };
      else if (eligible.length) gmc = { key: 'GMC', outcome: 'Applicable', result: 'Eligible', detail: `Eligible for ${eligible.map((p) => `${p.name} (sum insured ${fmtInr(p.sumInsured)})`).join(', ')}.`, unverified: [], notes: [] };
      else gmc = { key: 'GMC', outcome: 'Not applicable', result: 'Not eligible', detail: plans.map((p) => `${p.name}: ${ineligibleReasonsWith(p, { clientName: client.name, category }, covered).join('; ')}`).join(' · '), unverified: [], notes: [] };
    }
  }

  const checks = [pf, esic, gmc];
  inherited.push({
    group: 'Compliance',
    label: 'PF rule',
    value: client && ctx.pfClients.some((c) => c.clientName === client.name) ? `Ceiling ₹${ctx.pfRules.wageCeiling.toLocaleString('en-IN')} basic · higher-wage default ${ctx.pfClients.find((c) => c.clientName === client.name)?.higherWageDefault ? 'on' : 'off'}` : `Ceiling ₹${ctx.pfRules.wageCeiling.toLocaleString('en-IN')} basic · no client default`,
    state: client && ctx.pfClients.some((c) => c.clientName === client.name) ? 'ok' : 'warn',
  });
  const er = client ? ctx.esicRules.find((r) => r.client === client.name) : undefined;
  inherited.push({ group: 'Compliance', label: 'ESIC rule', value: er ? `Ceiling ₹${er.wageCeiling.toLocaleString('en-IN')} · ${er.coveredStates.length} covered states` : 'No rule configured', state: er ? 'ok' : 'missing' });

  /* ---------- minimum wage zone (Client Locations → Site Rules) ---------- */
  if (loc && wage && !isStipendRole(d.employmentType)) {
    const zones = (loc.siteRules?.wageZones ?? []).filter((z) => z.status === 'Active' && z.referenceRate && z.effectiveFrom <= ctx.today && (!z.effectiveTo || z.effectiveTo >= ctx.today));
    const zone = zones.find((z) => z.category === d.skillCategory);
    if (d.skillCategory && zone && zone.referenceRate) {
      inherited.push({ group: 'Compliance', label: `Minimum wage (${zone.zone}, ${zone.category})`, value: `${fmtInr(zone.referenceRate)} per month`, state: 'ok' });
      if (wage[0] < zone.referenceRate) {
        const msg = `Minimum salary ₹${wage[0].toLocaleString('en-IN')} is below the ${zone.zone} ${zone.category.toLowerCase()} minimum wage reference of ${fmtInr(zone.referenceRate)} at ${loc.name}.`;
        if (ctx.rules.blockBelowMinWage) errors.push(msg);
        else warnings.push(msg);
      }
    } else if (d.skillCategory) {
      inherited.push({ group: 'Compliance', label: 'Minimum wage zone', value: `No ${d.skillCategory.toLowerCase()} rate at ${loc.name}`, state: 'warn' });
      warnings.push(`${loc.name} has no ${d.skillCategory.toLowerCase()} minimum wage reference in Site Rules, so the salary could not be checked.`);
    }
  }

  /* ---------- approvals ---------- */
  if (d.openings > ctx.rules.headcountApproval) approvalReasons.push(`Headcount ${d.openings} is above the ${ctx.rules.headcountApproval} allowed without approval.`);
  if (!isStipendRole(d.employmentType) && d.ctcAnnual > ctx.rules.ctcApproval) approvalReasons.push(`Annual CTC ${fmtInr(d.ctcAnnual)} is above the ${fmtInr(ctx.rules.ctcApproval)} allowed without approval.`);
  if (ctx.rules.approvalWhenUnverified) {
    for (const c of checks) if (c.outcome === 'Unverified' && c.unverified.length) approvalReasons.push(`${c.key} could not be verified: ${c.unverified[0]}.`);
  }
  for (const c of checks) for (const n of c.notes) warnings.push(`${c.key}: ${n}`);

  return { checks, inherited, errors, warnings, approvalReasons, entityName, entityInherited, category };
};
