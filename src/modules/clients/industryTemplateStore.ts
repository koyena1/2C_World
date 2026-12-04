import { ACTORS } from '../../context/RoleContext';
import { blankTemplate } from '../../data/industryTemplateDefaults';
import { COMPLIANCE_KEYS, RECOMMENDATIONS, TEMPLATE_STATUSES, type ClientIndustryOverrides, type IndustryTemplate, type OnboardingDefaults, type SafetyDefaults, type StatutoryDefault, type TemplateStatus } from '../../data/mockClientData';
import { todayIso } from '../../utils/today';
import type { AppRole } from '../hr-ops/hrOps.config';
import { BGV_CHECK_TYPES } from '../compliance/complianceStore';
import { getClientData, patchClientProfile, patchIndustries } from './clientStore';

/** Industry template services. Each one re-checks the role: Admin and HR manage, HRBP views, only an Admin can mark a default Verified. */

export type Result<T = undefined> = { ok: true; data?: T } | { ok: false; error: string };
const ok = <T,>(data?: T): Result<T> => ({ ok: true, data });
const fail = (error: string): Result<never> => ({ ok: false, error });

export const canManageTemplates = (role: AppRole) => role === 'admin' || role === 'hr';
export const canVerifyDefaults = (role: AppRole) => role === 'admin';
const NO_MANAGE = 'Your role can view industry templates but not change them.';
const NO_VERIFY = 'Only an Admin can mark a default as officially verified.';

const MAX_ITEMS = 15;
const MAX_LEN = 90;

const checkList = (label: string, items: string[]): string | null => {
  if (items.length > MAX_ITEMS) return `${label}: at most ${MAX_ITEMS} items.`;
  const seen = new Set<string>();
  for (const raw of items) {
    const v = raw.trim();
    if (!v) return `${label}: remove the empty item.`;
    if (v.length > MAX_LEN) return `${label}: "${v.slice(0, 20)}..." is longer than ${MAX_LEN} characters.`;
    if (seen.has(v.toLowerCase())) return `${label}: "${v}" is listed twice.`;
    seen.add(v.toLowerCase());
  }
  return null;
};

const checkStatutory = (list: StatutoryDefault[], previous: StatutoryDefault[], role: AppRole): string | null => {
  if (list.length > 12) return 'Statutory requirements: at most 12 items.';
  const seen = new Set<string>();
  for (const s of list) {
    const label = s.label.trim();
    if (!label) return 'Statutory requirements: remove the empty item.';
    if (label.length > 120) return `Statutory requirements: "${label.slice(0, 20)}..." is too long.`;
    if (seen.has(label.toLowerCase())) return `Statutory requirements: "${label}" is listed twice.`;
    seen.add(label.toLowerCase());
    const was = previous.find((p) => p.id === s.id);
    if (s.basis === 'Verified') {
      if (s.sourceRef.trim().length < 3) return `"${label}" cannot be marked Verified without an official reference (notification, circular or portal link).`;
      if (!was || was.basis !== 'Verified' || was.sourceRef !== s.sourceRef) if (!canVerifyDefaults(role)) return NO_VERIFY;
    }
    if (was?.basis === 'Verified' && (was.label !== s.label || s.basis !== 'Verified') && !canVerifyDefaults(role)) return `"${was.label}" is officially verified. Only an Admin can change it.`;
  }
  return null;
};

const validateTemplate = (t: IndustryTemplate, previous: IndustryTemplate | null | undefined, role: AppRole): string | null => {
  if (!TEMPLATE_STATUSES.includes(t.status)) return 'Select a valid template status.';
  for (const key of COMPLIANCE_KEYS) {
    const c = t.compliance.find((x) => x.key === key);
    if (!c) return `${key} default is missing.`;
    if (!RECOMMENDATIONS.includes(c.recommendation)) return `Select a recommendation for ${key}.`;
    if (c.note.length > 240) return `${key} note is longer than 240 characters.`;
    const was = previous?.compliance.find((x) => x.key === key);
    if (c.basis === 'Verified') {
      if (c.sourceRef.trim().length < 3) return `${key} cannot be marked Verified without an official reference (notification, circular or portal link).`;
      if ((!was || was.basis !== 'Verified' || was.sourceRef !== c.sourceRef) && !canVerifyDefaults(role)) return NO_VERIFY;
    }
    if (was?.basis === 'Verified' && !canVerifyDefaults(role) && (was.recommendation !== c.recommendation || c.basis !== 'Verified')) return `${key} is officially verified. Only an Admin can change it.`;
  }
  const st = checkStatutory(t.statutory, previous?.statutory ?? [], role);
  if (st) return st;
  if (t.bgv.checks.length === 0) return 'Select at least one background verification check.';
  const bad = t.bgv.checks.find((c) => !(BGV_CHECK_TYPES as readonly string[]).includes(c));
  if (bad) return `"${bad}" is not a known BGV check.`;
  if (!Number.isInteger(t.bgv.tatDays) || t.bgv.tatDays < 1 || t.bgv.tatDays > 60) return 'BGV turnaround must be a whole number from 1 to 60 days.';
  return (
    checkList('Safety documents', t.safety.documents) ??
    checkList('Safety training', t.safety.training) ??
    checkList('PPE', t.safety.ppe) ??
    checkList('Onboarding documents', t.onboarding.documents) ??
    checkList('Onboarding requirements', t.onboarding.requirements)
  );
};

const clean = (t: IndustryTemplate): IndustryTemplate => ({
  ...t,
  compliance: t.compliance.map((c) => ({ ...c, note: c.note.trim(), sourceRef: c.basis === 'Verified' ? c.sourceRef.trim() : '' })),
  statutory: t.statutory.map((s) => ({ ...s, label: s.label.trim(), sourceRef: s.basis === 'Verified' ? s.sourceRef.trim() : '' })),
  safety: { documents: t.safety.documents.map((x) => x.trim()), training: t.safety.training.map((x) => x.trim()), ppe: t.safety.ppe.map((x) => x.trim()) },
  onboarding: { documents: t.onboarding.documents.map((x) => x.trim()), requirements: t.onboarding.requirements.map((x) => x.trim()) },
});

const stamp = (t: IndustryTemplate, role: AppRole): IndustryTemplate => ({ ...t, updatedBy: ACTORS[role].name, updatedOn: todayIso() });
const findIndustry = (id: string) => getClientData().industries.find((i) => i.id === id);

/** Create the template (when the industry has none) or replace it. */
const saveTemplate = (industryId: string, input: IndustryTemplate, role: AppRole): Result => {
  if (!canManageTemplates(role)) return fail(NO_MANAGE);
  const ind = findIndustry(industryId);
  if (!ind) return fail('This industry no longer exists.');
  const error = validateTemplate(input, ind.template, role);
  if (error) return fail(error);
  const next = stamp(clean(input), role);
  patchIndustries((list) => list.map((i) => (i.id === industryId ? { ...i, template: next } : i)));
  return ok();
};

const setTemplateStatus = (industryId: string, status: TemplateStatus, role: AppRole): Result => {
  if (!canManageTemplates(role)) return fail(NO_MANAGE);
  const ind = findIndustry(industryId);
  if (!ind?.template) return fail('This industry has no template yet.');
  patchIndustries((list) => list.map((i) => (i.id === industryId && i.template ? { ...i, template: stamp({ ...i.template, status }, role) } : i)));
  return ok();
};

/** Start a template from another industry's (always as a Draft; verified marks are NOT copied). */
const copyTemplate = (fromId: string, toId: string, role: AppRole): Result => {
  if (!canManageTemplates(role)) return fail(NO_MANAGE);
  const from = findIndustry(fromId)?.template;
  const to = findIndustry(toId);
  if (!from) return fail('The industry to copy from has no template.');
  if (!to) return fail('This industry no longer exists.');
  if (to.template) return fail('This industry already has a template. Edit it instead.');
  const copy = stamp(clean({ ...JSON.parse(JSON.stringify(from)), status: 'Draft' } as IndustryTemplate), role);
  copy.compliance = copy.compliance.map((c) => ({ ...c, basis: 'Suggested', sourceRef: '' }));
  copy.statutory = copy.statutory.map((s) => ({ ...s, basis: 'Suggested', sourceRef: '' }));
  patchIndustries((list) => list.map((i) => (i.id === toId ? { ...i, template: copy } : i)));
  return ok();
};

const createBlank = (industryId: string, role: AppRole): Result => {
  if (!canManageTemplates(role)) return fail(NO_MANAGE);
  const ind = findIndustry(industryId);
  if (!ind) return fail('This industry no longer exists.');
  if (ind.template) return fail('This industry already has a template. Edit it instead.');
  patchIndustries((list) => list.map((i) => (i.id === industryId ? { ...i, template: stamp(blankTemplate(), role) } : i)));
  return ok();
};

const removeTemplate = (industryId: string, role: AppRole): Result => {
  if (!canManageTemplates(role)) return fail(NO_MANAGE);
  const ind = findIndustry(industryId);
  if (!ind?.template) return fail('This industry has no template.');
  patchIndustries((list) => list.map((i) => (i.id === industryId ? { ...i, template: null } : i)));
  return ok();
};

/* ---------------- client-specific overrides ---------------- */

export type OverrideSection = 'statutory' | 'safety' | 'onboarding';

const saveClientOverride = (clientId: string, section: OverrideSection, value: StatutoryDefault[] | SafetyDefaults | OnboardingDefaults, role: AppRole): Result => {
  if (!canManageTemplates(role)) return fail(NO_MANAGE);
  const client = getClientData().clients.find((c) => c.id === clientId);
  if (!client) return fail('This client no longer exists.');
  const prev = client.profile?.industryOverrides;
  let error: string | null = null;
  if (section === 'statutory') error = checkStatutory(value as StatutoryDefault[], prev?.statutory ?? getClientData().industries.find((i) => i.id === client.industryId)?.template?.statutory ?? [], role);
  else if (section === 'safety') {
    const v = value as SafetyDefaults;
    error = checkList('Safety documents', v.documents) ?? checkList('Safety training', v.training) ?? checkList('PPE', v.ppe);
  } else {
    const v = value as OnboardingDefaults;
    error = checkList('Onboarding documents', v.documents) ?? checkList('Onboarding requirements', v.requirements);
  }
  if (error) return fail(error);
  const trim = (l: string[]) => l.map((x) => x.trim());
  const v = section === 'statutory' ? (value as StatutoryDefault[]).map((s) => ({ ...s, label: s.label.trim(), sourceRef: s.basis === 'Verified' ? s.sourceRef.trim() : '' }))
    : section === 'safety' ? { documents: trim((value as SafetyDefaults).documents), training: trim((value as SafetyDefaults).training), ppe: trim((value as SafetyDefaults).ppe) }
    : { documents: trim((value as OnboardingDefaults).documents), requirements: trim((value as OnboardingDefaults).requirements) };
  patchClientProfile(clientId, (p) => ({ ...p, industryOverrides: { ...(p.industryOverrides as ClientIndustryOverrides | undefined), [section]: v, updatedBy: ACTORS[role].name, updatedOn: todayIso() } }));
  return ok();
};

/** Back to following the industry template for this section. */
const resetClientOverride = (clientId: string, section: OverrideSection, role: AppRole): Result => {
  if (!canManageTemplates(role)) return fail(NO_MANAGE);
  const client = getClientData().clients.find((c) => c.id === clientId);
  if (!client?.profile?.industryOverrides?.[section]) return fail('This section already follows the industry template.');
  patchClientProfile(clientId, (p) => {
    const next = { ...(p.industryOverrides as ClientIndustryOverrides) };
    delete next[section];
    const left = (['statutory', 'safety', 'onboarding'] as const).some((k) => next[k]);
    return { ...p, industryOverrides: left ? { ...next, updatedBy: ACTORS[role].name, updatedOn: todayIso() } : undefined };
  });
  return ok();
};

export const industryTemplateService = { saveTemplate, setTemplateStatus, copyTemplate, createBlank, removeTemplate, saveClientOverride, resetClientOverride };
