import type { Client, ComplianceDefault, ComplianceKey, Industry, IndustryTemplate, OnboardingDefaults, SafetyDefaults, StatutoryDefault } from '../../data/mockClientData';
import { COMPLIANCE_KEYS } from '../../data/mockClientData';
import type { InsurancePlan } from '../../data/mockInsuranceData';
import type { EsicClientRule } from '../../data/mockEsicData';
import type { PfClientConfig, PfRules } from '../../data/mockUanData';
import { policyHealth } from '../../data/mockInsuranceData';
import { todayIso } from '../../utils/today';
import { getInsuranceData, useInsuranceData } from '../assets-insurance/insurance/insuranceStore';
import { BGV_CHECK_TYPES, ruleFor, useComplianceData, type BgvRule } from '../compliance/complianceStore';
import { getComplianceRules, useComplianceRules } from '../compliance/complianceRuleStore';
import { REGISTRATION_TYPES, registrationState } from '../legal/legalData';
import { useLegalData } from '../legal/legalStore';
import type { LegalState } from '../legal/legalStore';
import { useClientData } from './clientStore';

/**
 * What a client gets from its industry, and where it is overridden. Nothing is written here: the client's own configuration
 * (BGV rule, PF / ESIC rules, insurance plans, client overrides) always wins, and the industry template only fills the gaps.
 */

export type DefaultSource = 'Client-specific' | 'Industry template' | 'Default';

export interface ResolveInput {
  client: Client;
  industries: Industry[];
  bgvRules: BgvRule[];
  esicRules: EsicClientRule[];
  pfRules: PfRules;
  pfClients: PfClientConfig[];
  plans: InsurancePlan[];
  legal: LegalState;
  today?: string;
}

export interface ComplianceLine {
  key: ComplianceKey;
  /** What the industry suggests (undefined when no template applies). */
  suggestion?: ComplianceDefault;
  /** What the client already has configured elsewhere. */
  configured: boolean;
  configuredText: string;
  configuredIn: string;
  source: DefaultSource | 'None';
  /** A difference worth a look between the suggestion and the client's configuration. */
  gap: string;
}

export interface StatutoryLine extends StatutoryDefault {
  /** For items that are registration types in Legal & Tax Entities: does the client's legal entity hold an active one? */
  registration: 'Held' | 'Not held' | 'Not a registration type' | 'No legal entity';
}

export interface ResolvedDefaults {
  industry?: Industry;
  template?: IndustryTemplate;
  /** The template is Active on an Active industry, so its defaults are offered to this client. */
  applies: boolean;
  /** Why it does not apply (empty when it does). */
  reason: string;
  bgv: { source: DefaultSource; checks: string[]; tatDays: number; suggested?: { checks: string[]; tatDays: number } };
  compliance: ComplianceLine[];
  statutory: { source: DefaultSource | 'None'; items: StatutoryLine[] };
  safety: { source: DefaultSource | 'None'; value: SafetyDefaults };
  onboarding: { source: DefaultSource | 'None'; value: OnboardingDefaults };
  overridden: ('statutory' | 'safety' | 'onboarding')[];
}

const EMPTY_SAFETY: SafetyDefaults = { documents: [], training: [], ppe: [] };
const EMPTY_ONB: OnboardingDefaults = { documents: [], requirements: [] };

export const resolveIndustryDefaults = (i: ResolveInput): ResolvedDefaults => {
  const today = i.today ?? todayIso();
  const { client } = i;
  const industry = i.industries.find((x) => x.id === client.industryId);
  const template = industry?.template ?? undefined;
  let reason = '';
  if (!industry) reason = 'This client has no industry assigned.';
  else if (industry.status !== 'Active') reason = `${industry.name} is inactive, so its template is not offered.`;
  else if (!template) reason = `${industry.name} has no template yet.`;
  else if (template.status !== 'Active') reason = `The ${industry.name} template is ${template.status.toLowerCase()}, so its defaults are not offered yet.`;
  const applies = !reason;
  const t = applies ? template : undefined;
  const ov = client.profile?.industryOverrides;

  // BGV: client rule > industry template > default
  const own = i.bgvRules.find((r) => r.client === client.name);
  const fallback = ruleFor(i.bgvRules, client.name, false);
  const tChecks = t ? BGV_CHECK_TYPES.filter((c) => t.bgv.checks.includes(c)) : [];
  const bgv: ResolvedDefaults['bgv'] = own
    ? { source: 'Client-specific', checks: own.checks, tatDays: own.tatDays, suggested: t ? { checks: tChecks, tatDays: t.bgv.tatDays } : undefined }
    : t && tChecks.length
      ? { source: 'Industry template', checks: tChecks, tatDays: t.bgv.tatDays }
      : { source: 'Default', checks: fallback.checks, tatDays: fallback.tatDays };

  // PF / ESIC / GMC
  const pfCfg = i.pfClients.find((c) => c.clientName === client.name);
  const esicRule = i.esicRules.find((r) => r.client === client.name);
  const gmc = i.plans.filter((p) => p.type === 'GMC' && p.client === client.name && p.active !== false && policyHealth(p).status !== 'Expired');
  const configured: Record<ComplianceKey, { on: boolean; text: string; where: string }> = {
    PF: { on: !!pfCfg, text: pfCfg ? `Client default: higher-wage contribution ${pfCfg.higherWageDefault ? 'on' : 'off'} (basic wage ceiling ₹${i.pfRules.wageCeiling.toLocaleString('en-IN')})` : '', where: 'Compliance → PF Configuration' },
    ESIC: { on: !!esicRule, text: esicRule ? `Ceiling ₹${esicRule.wageCeiling.toLocaleString('en-IN')} · ${esicRule.coveredStates.length} covered states` : '', where: 'Compliance → ESIC Validation' },
    GMC: { on: gmc.length > 0, text: gmc.map((p) => p.name).join(', '), where: 'Assets & Insurance → Insurance Cover' },
  };
  const compliance: ComplianceLine[] = COMPLIANCE_KEYS.map((key) => {
    const sug = t?.compliance.find((c) => c.key === key);
    const c = configured[key];
    let gap = '';
    if (sug) {
      if (c.on && sug.recommendation === 'Not typical') gap = `The industry says ${key} is not typical, but this client has it configured. The client setting is used.`;
      else if (!c.on && sug.recommendation === 'Recommended') gap = `Recommended for this industry but not configured for this client yet.`;
    }
    return { key, suggestion: sug, configured: c.on, configuredText: c.text, configuredIn: c.where, source: c.on ? 'Client-specific' : sug ? 'Industry template' : 'None', gap };
  });

  // Statutory requirements, safety, onboarding: client override > industry template
  const entity = i.legal.entities.find((e) => e.name === client.legalEntity);
  const regs = entity ? i.legal.registrations.filter((r) => r.entityId === entity.id && registrationState(r, today) === 'Active') : [];
  const withReg = (list: StatutoryDefault[]): StatutoryLine[] =>
    list.map((s) => {
      const isType = (REGISTRATION_TYPES as string[]).includes(s.label);
      return { ...s, registration: !isType ? 'Not a registration type' : !entity ? 'No legal entity' : regs.some((r) => r.type === s.label) ? 'Held' : 'Not held' };
    });
  const statutory: ResolvedDefaults['statutory'] = ov?.statutory ? { source: 'Client-specific', items: withReg(ov.statutory) } : t ? { source: 'Industry template', items: withReg(t.statutory) } : { source: 'None', items: [] };
  const safety: ResolvedDefaults['safety'] = ov?.safety ? { source: 'Client-specific', value: ov.safety } : t ? { source: 'Industry template', value: t.safety } : { source: 'None', value: EMPTY_SAFETY };
  const onboarding: ResolvedDefaults['onboarding'] = ov?.onboarding ? { source: 'Client-specific', value: ov.onboarding } : t ? { source: 'Industry template', value: t.onboarding } : { source: 'None', value: EMPTY_ONB };
  const overridden = (['statutory', 'safety', 'onboarding'] as const).filter((k) => !!ov?.[k]);

  return { industry, template, applies, reason, bgv, compliance, statutory, safety, onboarding, overridden };
};

/** Live version for the client page: re-renders when the client, industry, Compliance, insurance or legal data change. */
export const useIndustryDefaults = (client: Client): ResolvedDefaults => {
  const data = useClientData();
  const comp = useComplianceData();
  const rules = useComplianceRules();
  const ins = useInsuranceData();
  const legal = useLegalData();
  const live = data.clients.find((c) => c.id === client.id) ?? client;
  return resolveIndustryDefaults({ client: live, industries: data.industries, bgvRules: comp.bgvRules, esicRules: rules.esicRules, pfRules: rules.pfRules, pfClients: rules.pfClients, plans: ins.plans, legal });
};

/** Non-hook version for services and tests. */
export const getIndustryDefaults = (client: Client, industries: Industry[], bgvRules: BgvRule[], legal: LegalState): ResolvedDefaults => {
  const r = getComplianceRules();
  return resolveIndustryDefaults({ client, industries, bgvRules, esicRules: r.esicRules, pfRules: r.pfRules, pfClients: r.pfClients, plans: getInsuranceData().plans, legal });
};
