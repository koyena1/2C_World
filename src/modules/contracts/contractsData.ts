import { addDaysIso, todayIso } from '../../utils/today';

/**
 * Contracts & Billing: Agreements & Validity (phase 1) domain types and demo data.
 * Agreements reference clients by id (Client Management), so the data layer can later be swapped for an API.
 */

export type AgreementType = 'MSA' | 'SOW' | 'NDA' | 'Rate Card' | 'NAPS Tripartite';
/** What a person sets: a draft, a live agreement, or a terminated one. */
export type AgreementLifecycle = 'Draft' | 'Active' | 'Terminated';
/** What the table shows: the lifecycle combined with the dates. */
export type AgreementStatus = 'Draft' | 'Upcoming' | 'Active' | 'Expiring Soon' | 'Expired' | 'Terminated';

export interface AgreementDocument {
  name: string;
  size: number;
  uploadedOn: string;
  uploadedBy: string;
}

export interface AgreementEvent {
  id: string;
  on: string;
  by: string;
  action: string;
  note?: string;
}

export interface Agreement {
  id: string;
  clientId: string;
  type: AgreementType;
  title: string;
  agreementNo: string;
  startDate: string;
  endDate: string;
  /** Date by which the renewal must be decided. */
  renewalDate: string;
  noticePeriodDays: number;
  autoRenew: boolean;
  lifecycle: AgreementLifecycle;
  /** Client-side signatory. */
  signatory: string;
  /** Third party of a NAPS tripartite agreement (training establishment / skill partner). */
  thirdParty: string;
  description: string;
  document?: AgreementDocument;
  /** No file yet, but the signed copy is awaited (document state "Pending"). Ignored once a document is uploaded. */
  documentPending: boolean;
  terminationReason?: string;
  createdOn: string;
  history: AgreementEvent[];
}

export type DocumentState = 'Uploaded' | 'Pending' | 'Missing';

export interface ContractsState {
  agreements: Agreement[];
}

export const AGREEMENT_TYPES: AgreementType[] = ['MSA', 'SOW', 'NDA', 'Rate Card', 'NAPS Tripartite'];

export const TYPE_INFO: Record<AgreementType, { full: string; hint: string; noticeDays: number; termMonths: number; code: string }> = {
  MSA: { full: 'Master Service Agreement', hint: 'Governs the overall commercial relationship with the client', noticeDays: 90, termMonths: 36, code: 'MSA' },
  SOW: { full: 'Statement of Work', hint: 'Scope, deliverables and headcount for a specific engagement', noticeDays: 60, termMonths: 12, code: 'SOW' },
  NDA: { full: 'Non-Disclosure Agreement', hint: 'Confidentiality terms covering shared client and candidate data', noticeDays: 30, termMonths: 24, code: 'NDA' },
  'Rate Card': { full: 'Rate Card', hint: 'Agreed billing rates and service fees per role or grade', noticeDays: 45, termMonths: 12, code: 'RC' },
  'NAPS Tripartite': { full: 'NAPS Tripartite Agreement', hint: 'Apprenticeship agreement between the client, 2COMS and the training partner', noticeDays: 60, termMonths: 24, code: 'NAPS' },
};

export const ALLOWED_DOC_EXT = ['pdf', 'doc', 'docx'];
export const MAX_DOC_BYTES = 5 * 1024 * 1024;

/* ------------------------------------------------------------------ */
/* Seed data: dates are relative to today so the demo never goes stale. */
/* ------------------------------------------------------------------ */

const rel = (days: number) => addDaysIso(todayIso(), days);
let n = 0;
const ev = (days: number, by: string, action: string, note?: string): AgreementEvent => ({ id: `ev-seed-${n++}`, on: rel(days), by, action, note });

const doc = (name: string, kb: number, daysAgo: number, by = 'Ananya (Ops Lead)'): AgreementDocument => ({ name, size: kb * 1024, uploadedOn: rel(-daysAgo), uploadedBy: by });

interface SeedArgs {
  id: string;
  clientId: string;
  type: AgreementType;
  title: string;
  no: string;
  /** Days from today: negative = already started. */
  start: number;
  end: number;
  notice: number;
  autoRenew?: boolean;
  lifecycle?: AgreementLifecycle;
  signatory: string;
  thirdParty?: string;
  description: string;
  document?: AgreementDocument;
  docPending?: boolean;
  terminationReason?: string;
  events?: AgreementEvent[];
}

const ag = (a: SeedArgs): Agreement => ({
  id: a.id,
  clientId: a.clientId,
  type: a.type,
  title: a.title,
  agreementNo: a.no,
  startDate: rel(a.start),
  endDate: rel(a.end),
  renewalDate: rel(a.end - a.notice),
  noticePeriodDays: a.notice,
  autoRenew: a.autoRenew ?? false,
  lifecycle: a.lifecycle ?? 'Active',
  signatory: a.signatory,
  thirdParty: a.thirdParty ?? '',
  description: a.description,
  document: a.document,
  documentPending: !a.document && !!a.docPending,
  terminationReason: a.terminationReason,
  createdOn: rel(Math.min(a.start, 0)),
  history: a.events ?? [ev(Math.min(a.start, 0), 'Ananya (Ops Lead)', 'Agreement created')],
});

export const SEED_AGREEMENTS: Agreement[] = [
  ag({ id: 'agr-1', clientId: 'cli-tcs', type: 'MSA', title: 'Master Services Agreement - Staffing & Payroll', no: 'MSA/TCS/2025/001', start: -400, end: 695, notice: 90, autoRenew: true, signatory: 'Rajesh Menon, VP Procurement', description: 'Umbrella agreement for contract staffing, payroll and compliance services across all TCS business units.', document: doc('TCS_MSA_2025_signed.pdf', 1840, 395) }),
  ag({ id: 'agr-2', clientId: 'cli-tcs', type: 'SOW', title: 'SOW - Campus Hiring Wave 3', no: 'SOW/TCS/2026/004', start: -320, end: 38, notice: 60, signatory: 'Meera Krishnan, Head - Talent Acquisition', description: 'Onboarding and payroll for 450 campus hires across Mumbai, Pune and Chennai.', document: doc('TCS_SOW_CampusWave3.pdf', 960, 318), events: [ev(-320, 'Ananya (Ops Lead)', 'Agreement created'), ev(-14, 'Neha Kapoor', 'Reminder sent', 'Renewal discussion due within notice period')] }),
  ag({ id: 'agr-3', clientId: 'cli-tcs', type: 'NDA', title: 'Mutual NDA - Candidate & Client Data', no: 'NDA/TCS/2025/002', start: -400, end: 330, notice: 30, signatory: 'Rajesh Menon, VP Procurement', description: 'Confidentiality terms for candidate KYC data, salary structures and client org information.', document: doc('TCS_NDA_2025.pdf', 420, 398) }),
  ag({ id: 'agr-4', clientId: 'cli-tcs', type: 'NAPS Tripartite', title: 'NAPS Apprenticeship - IT Services Batch', no: 'NAPS/TCS/2026/001', start: -90, end: 640, notice: 60, signatory: 'Meera Krishnan, Head - Talent Acquisition', thirdParty: 'NSDC Skill Partner - TechBridge Academy', description: 'Tripartite apprenticeship agreement under NAPS for 120 apprentices across 3 batches.', document: doc('TCS_NAPS_Tripartite_Signed.pdf', 2310, 85) }),
  ag({ id: 'agr-5', clientId: 'cli-infy', type: 'MSA', title: 'Master Services Agreement', no: 'MSA/INF/2024/001', start: -700, end: 395, notice: 90, autoRenew: true, signatory: 'Suresh Rao, Director - Vendor Management', description: 'Master agreement for RPO and staffing services.', document: doc('Infosys_MSA_2024.pdf', 1720, 690) }),
  ag({ id: 'agr-6', clientId: 'cli-infy', type: 'Rate Card', title: 'Rate Card FY 2026-27', no: 'RC/INF/2026/002', start: -240, end: -12, notice: 45, signatory: 'Suresh Rao, Director - Vendor Management', description: 'Service fee slabs for L1 to L4 grades and lateral hiring percentages.', document: doc('Infosys_RateCard_FY26.docx', 180, 238), events: [ev(-240, 'Ananya (Ops Lead)', 'Agreement created'), ev(-12, 'System', 'Validity ended')] }),
  ag({ id: 'agr-7', clientId: 'cli-hdfc', type: 'MSA', title: 'Master Services Agreement - Banking Operations', no: 'MSA/HDB/2025/001', start: -520, end: 575, notice: 90, signatory: 'Anil Deshpande, Head - HR Operations', description: 'Governs outsourced banking operations staffing and payroll compliance.', document: doc('HDFC_MSA_2025.pdf', 2050, 510) }),
  ag({ id: 'agr-8', clientId: 'cli-hdfc', type: 'SOW', title: 'SOW - Branch Operations Staffing', no: 'SOW/HDB/2026/002', start: -150, end: 215, notice: 60, signatory: 'Anil Deshpande, Head - HR Operations', description: 'Deployment of 320 branch operations executives across 11 states.', document: doc('HDFC_SOW_BranchOps.pdf', 1130, 148) }),
  ag({ id: 'agr-9', clientId: 'cli-flip', type: 'MSA', title: 'Master Services Agreement - Fulfilment Staffing', no: 'MSA/FKT/2025/001', start: -600, end: 495, notice: 90, autoRenew: true, signatory: 'Karthik Nair, Sr. Manager - Workforce', description: 'Blue-collar staffing for fulfilment centres and last-mile delivery hubs.', document: doc('Flipkart_MSA_2025.pdf', 1980, 590) }),
  ag({ id: 'agr-10', clientId: 'cli-flip', type: 'Rate Card', title: 'Rate Card - Festive Season Surge', no: 'RC/FKT/2026/003', start: -80, end: 22, notice: 30, signatory: 'Karthik Nair, Sr. Manager - Workforce', description: 'Surge-period billing rates for seasonal fulfilment associates.', document: doc('Flipkart_RateCard_Festive.pdf', 240, 78) }),
  ag({ id: 'agr-11', clientId: 'cli-lnt', type: 'MSA', title: 'Master Services Agreement - Projects & Sites', no: 'MSA/LNT/2024/001', start: -900, end: 195, notice: 90, signatory: 'Prakash Joshi, GM - HR Shared Services', description: 'Contract manpower for engineering projects and site facility management.', document: doc('LNT_MSA_2024.pdf', 2230, 890) }),
  ag({ id: 'agr-12', clientId: 'cli-lnt', type: 'NAPS Tripartite', title: 'NAPS Apprenticeship - Construction Trades', no: 'NAPS/LNT/2026/002', start: 20, end: 750, notice: 60, signatory: 'Prakash Joshi, GM - HR Shared Services', thirdParty: 'Construction Skills Council of India', description: 'Tripartite apprenticeship programme for fitters, electricians and welders.', document: doc('LNT_NAPS_Tripartite.pdf', 2100, 6) }),
  ag({ id: 'agr-13', clientId: 'cli-wipro', type: 'NDA', title: 'NDA - Technology Services', no: 'NDA/WPD/2026/001', start: -180, end: 550, notice: 30, signatory: 'Divya Raghavan, Legal Counsel', description: 'Confidentiality terms covering technology staffing engagements.', document: doc('Wipro_NDA_2026.pdf', 390, 176) }),
  ag({ id: 'agr-14', clientId: 'cli-rel', type: 'MSA', title: 'Master Services Agreement - Retail Operations', no: 'MSA/RRL/2025/001', start: -300, end: 795, notice: 90, autoRenew: true, signatory: 'Sanjay Bhatt, VP - Store Operations', description: 'Store staffing, promoter deployment and payroll services.', document: doc('Reliance_Retail_MSA.pdf', 1890, 296) }),
  ag({ id: 'agr-15', clientId: 'cli-rel', type: 'SOW', title: 'SOW - Store Launch Staffing (South)', no: 'SOW/RRL/2026/003', start: 12, end: 377, notice: 60, signatory: 'Sanjay Bhatt, VP - Store Operations', description: 'Staffing for 40 new store launches across Karnataka and Tamil Nadu.', document: doc('Reliance_SOW_StoreLaunch.pdf', 870, 3) }),
  ag({ id: 'agr-16', clientId: 'cli-airtel', type: 'MSA', title: 'Master Services Agreement', no: 'MSA/AIR/2024/001', start: -760, end: 335, notice: 90, lifecycle: 'Terminated', signatory: 'Nitin Verma, Director - Procurement', description: 'Telecom field-force and call-centre staffing.', document: doc('Airtel_MSA_2024.pdf', 1760, 750), terminationReason: 'Client consolidated vendors; engagement closed by mutual consent.', events: [ev(-760, 'Ananya (Ops Lead)', 'Agreement created'), ev(-45, 'Ananya (Ops Lead)', 'Terminated', 'Client consolidated vendors; engagement closed by mutual consent.')] }),
  ag({ id: 'agr-17', clientId: 'cli-asian', type: 'MSA', title: 'Master Services Agreement - Plant Staffing', no: 'MSA/ASP/2026/001', start: 15, end: 1110, notice: 90, lifecycle: 'Draft', docPending: true, signatory: 'Vivek Patil, Head - Plant HR', description: 'Draft MSA for plant and depot staffing; awaiting signed copy from the client.', events: [ev(-6, 'Neha Kapoor', 'Agreement created', 'Draft prepared, legal review pending')] }),
  ag({ id: 'agr-18', clientId: 'cli-mahi', type: 'NDA', title: 'NDA - Logistics Data', no: 'NDA/MLL/2025/001', start: -480, end: -35, notice: 30, signatory: 'Rohit Sinha, Manager - Contracts', description: 'Confidentiality terms for logistics workforce data.', document: doc('Mahindra_Logistics_NDA.pdf', 410, 470), events: [ev(-480, 'Ananya (Ops Lead)', 'Agreement created'), ev(-35, 'System', 'Validity ended')] }),
];

SEED_AGREEMENTS.push(
  ag({ id: 'agr-19', clientId: 'cli-wipro', type: 'SOW', title: 'SOW - Digital Engineering Pod', no: 'SOW/WPD/2026/002', start: 30, end: 395, notice: 60, lifecycle: 'Draft', signatory: 'Divya Raghavan, Legal Counsel', description: 'Draft statement of work for a 25-member digital engineering pod. Commercials still under discussion.', events: [ev(-2, 'Rohan Iyer', 'Agreement created', 'Draft created from the signed proposal')] })
);

export const buildSeedContracts = (): ContractsState => ({ agreements: SEED_AGREEMENTS });
