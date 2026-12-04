import type { ComplianceDefault, ComplianceKey, Industry, IndustryCategory, IndustryTemplate, Recommendation, StatutoryDefault } from './mockClientData';

/**
 * Starting templates for the demo industries. They are editable demo data, NOT official statutory rules: every compliance
 * and statutory line starts as "Suggested" and becomes "Verified" only when an Admin records an official reference.
 * The actual PF / ESIC / GMC rules stay in Compliance and Assets & Insurance and always win for a client that has them.
 */

type Profile = 'office' | 'warehouse' | 'industrial' | 'clinical';

const SEED_CATEGORY: Record<string, IndustryCategory> = {
  'ind-aero': 'Infrastructure & Utilities',
  'ind-agri': 'Agriculture & Allied',
  'ind-auto': 'Manufacturing & Engineering',
  'ind-bfsi': 'Financial Services',
  'ind-fmcg': 'Trade & Distribution',
  'ind-ecom': 'Trade & Distribution',
  'ind-eng': 'Manufacturing & Engineering',
  'ind-it': 'Services & Technology',
  'ind-logi': 'Trade & Distribution',
  'ind-pharma': 'Healthcare & Life Sciences',
  'ind-retail': 'Trade & Distribution',
  'ind-telecom': 'Infrastructure & Utilities',
  'ind-apparel': 'Manufacturing & Engineering',
  'ind-media': 'Services & Technology',
};

const SEED_PROFILE: Record<string, { profile: Profile; status: IndustryTemplate['status'] }> = {
  'ind-it': { profile: 'office', status: 'Active' },
  'ind-bfsi': { profile: 'office', status: 'Active' },
  'ind-telecom': { profile: 'office', status: 'Draft' },
  'ind-logi': { profile: 'warehouse', status: 'Active' },
  'ind-ecom': { profile: 'warehouse', status: 'Active' },
  'ind-retail': { profile: 'warehouse', status: 'Active' },
  'ind-fmcg': { profile: 'warehouse', status: 'Active' },
  'ind-eng': { profile: 'industrial', status: 'Active' },
  'ind-auto': { profile: 'industrial', status: 'Active' },
  'ind-aero': { profile: 'industrial', status: 'Inactive' },
  'ind-pharma': { profile: 'clinical', status: 'Active' },
};

const comp = (key: ComplianceKey, recommendation: Recommendation, note: string): ComplianceDefault => ({ key, recommendation, note, basis: 'Suggested', sourceRef: '' });
const stat = (id: string, label: string): StatutoryDefault => ({ id, label, basis: 'Suggested', sourceRef: '' });

const BUILD: Record<Profile, Omit<IndustryTemplate, 'status' | 'updatedBy' | 'updatedOn'>> = {
  office: {
    compliance: [
      comp('PF', 'Recommended', 'Most office roles are above the wage ceiling; confirm the higher-wage option with the client.'),
      comp('ESIC', 'Optional', 'Usually applies only to junior roles inside the wage ceiling.'),
      comp('GMC', 'Recommended', 'Group mediclaim is common for this industry.'),
    ],
    statutory: [stat('st-pf', 'PF'), stat('st-esic', 'ESIC'), stat('st-sea', 'Shops & Establishments registration')],
    bgv: { checks: ['Identity', 'Address', 'Education', 'Employment'], tatDays: 7 },
    safety: { documents: ['Fire safety and evacuation briefing acknowledgement'], training: ['Workplace fire safety', 'Prevention of sexual harassment (POSH) awareness'], ppe: [] },
    onboarding: { documents: ['Aadhaar', 'PAN', 'Bank proof', 'Education certificate', 'Experience letter', 'Passport photo'], requirements: ['Signed offer and NDA', 'Laptop and access request'] },
  },
  warehouse: {
    compliance: [
      comp('PF', 'Recommended', 'Wages are usually within the ceiling, so PF is typically mandatory.'),
      comp('ESIC', 'Recommended', 'Floor and delivery staff are often within the ESIC wage ceiling.'),
      comp('GMC', 'Optional', 'Depends on the client scheme; many clients rely on ESIC for this group.'),
    ],
    statutory: [stat('st-pf', 'PF'), stat('st-esic', 'ESIC'), stat('st-clra', 'CLRA'), stat('st-sea', 'Shops & Establishments registration')],
    bgv: { checks: ['Identity', 'Address', 'Criminal'], tatDays: 5 },
    safety: { documents: ['Site safety induction acknowledgement', 'Material handling safety guidelines'], training: ['Manual handling and lifting', 'Fire safety', 'Road safety (for delivery roles)'], ppe: ['Safety shoes', 'High-visibility vest', 'Gloves'] },
    onboarding: { documents: ['Aadhaar', 'PAN', 'Bank proof', 'Passport photo'], requirements: ['Medical fitness declaration', 'Emergency contact details', 'Uniform issue'] },
  },
  industrial: {
    compliance: [
      comp('PF', 'Recommended', 'Shop-floor wages are usually within the ceiling.'),
      comp('ESIC', 'Recommended', 'Applies to workers within the ESIC wage ceiling in notified areas.'),
      comp('GMC', 'Optional', 'Often replaced by the client Workmen\'s Compensation or its own scheme.'),
    ],
    statutory: [stat('st-pf', 'PF'), stat('st-esic', 'ESIC'), stat('st-clra', 'CLRA'), stat('st-wc', 'Workmen\'s compensation cover')],
    bgv: { checks: ['Identity', 'Address', 'Criminal'], tatDays: 5 },
    safety: { documents: ['Plant safety induction acknowledgement', 'Permit-to-work briefing', 'Emergency assembly point map'], training: ['Industrial safety induction', 'Fire fighting basics', 'Working at height', 'Lock-out / tag-out awareness'], ppe: ['Safety helmet', 'Safety shoes', 'Safety glasses', 'Ear protection', 'Gloves'] },
    onboarding: { documents: ['Aadhaar', 'PAN', 'Bank proof', 'Education certificate', 'Passport photo'], requirements: ['Pre-employment medical fitness', 'Safety induction completed before site entry', 'Gate pass / ID card'] },
  },
  clinical: {
    compliance: [
      comp('PF', 'Recommended', 'Confirm against wages for each role.'),
      comp('ESIC', 'Optional', 'Applies only inside the wage ceiling in notified areas.'),
      comp('GMC', 'Recommended', 'Often expected for regulated or clean-room environments.'),
    ],
    statutory: [stat('st-pf', 'PF'), stat('st-esic', 'ESIC'), stat('st-clra', 'CLRA'), stat('st-reg', 'Sector licence or clinical registration, where the role needs one')],
    bgv: { checks: ['Identity', 'Address', 'Education', 'Employment', 'Criminal'], tatDays: 10 },
    safety: { documents: ['Hygiene and gowning policy acknowledgement', 'Biosafety / chemical handling briefing'], training: ['Good manufacturing practice (GMP) awareness', 'Infection control', 'Chemical and spill handling', 'Fire safety'], ppe: ['Gloves', 'Face mask', 'Lab coat or gown', 'Safety glasses'] },
    onboarding: { documents: ['Aadhaar', 'PAN', 'Bank proof', 'Education certificate', 'Experience letter', 'Passport photo'], requirements: ['Health declaration and immunisation record', 'Confidentiality undertaking'] },
  },
};

/** Starting category and template for an industry that does not have them yet (older saved data, or the seed). */
export const seedIndustryExtras = (i: Industry): Pick<Industry, 'category' | 'template'> => {
  const category = i.category ?? SEED_CATEGORY[i.id] ?? 'Other';
  if (i.template !== undefined) return { category, template: i.template };
  const seed = SEED_PROFILE[i.id];
  if (!seed) return { category, template: undefined };
  const b = BUILD[seed.profile];
  return {
    category,
    template: {
      status: seed.status,
      compliance: b.compliance.map((c) => ({ ...c })),
      statutory: b.statutory.map((x) => ({ ...x })),
      bgv: { checks: [...b.bgv.checks], tatDays: b.bgv.tatDays },
      safety: { documents: [...b.safety.documents], training: [...b.safety.training], ppe: [...b.safety.ppe] },
      onboarding: { documents: [...b.onboarding.documents], requirements: [...b.onboarding.requirements] },
      updatedBy: 'Ananya (Ops Lead)',
      updatedOn: '2026-04-15',
    },
  };
};

/** A blank template for "Set up template". */
export const blankTemplate = (): IndustryTemplate => ({
  status: 'Draft',
  compliance: (['PF', 'ESIC', 'GMC'] as ComplianceKey[]).map((k) => comp(k, 'Optional', '')),
  statutory: [],
  bgv: { checks: ['Identity', 'Address'], tatDays: 7 },
  safety: { documents: [], training: [], ppe: [] },
  onboarding: { documents: [], requirements: [] },
  updatedBy: '',
  updatedOn: '',
});
