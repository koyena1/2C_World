import type { AppRole } from '../hr-ops/hrOps.config';
import type { ApprovalStatus, Client, ClientTier, StaffingTrack } from '../../data/mockClientData';

/**
 * Client Overview helpers: resolves a client's profile with sensible defaults (so clients saved before this module
 * existed still render), computes profile completeness and decides who may do what per role.
 */

export type ResolvedProfile = {
  clientCode: string;
  /** Empty until someone picks a tier, so an unchosen tier does not count as complete. */
  tier: ClientTier | '';
  owner: string;
  approval: ApprovalStatus;
  approvalNote: string;
  submittedBy: string;
  submittedOn: string;
  reviewedBy: string;
  reviewedOn: string;
  tracks: Record<StaffingTrack, boolean>;
  brandColor: string;
  welcomeNote: string;
};

export const HEX_RE = /^#[0-9A-Fa-f]{6}$/;
export const CODE_RE = /^[A-Z0-9][A-Z0-9-]{2,11}$/;
export const WELCOME_MAX = 500;

const APPROVAL_FROM_VERIFICATION: Record<Client['verification'], ApprovalStatus> = { Verified: 'Approved', Pending: 'Pending Approval', Unverified: 'Draft' };

export const defaultClientCode = (c: Pick<Client, 'empCodePattern'>) => `2C-${c.empCodePattern.toUpperCase()}`;

export const resolveProfile = (c: Client): ResolvedProfile => {
  const p = c.profile ?? {};
  return {
    clientCode: p.clientCode ?? defaultClientCode(c),
    tier: p.tier ?? '',
    owner: p.owner ?? '',
    approval: p.approval ?? APPROVAL_FROM_VERIFICATION[c.verification],
    approvalNote: p.approvalNote ?? '',
    submittedBy: p.submittedBy ?? '',
    submittedOn: p.submittedOn ?? '',
    reviewedBy: p.reviewedBy ?? '',
    reviewedOn: p.reviewedOn ?? '',
    tracks: p.tracks ?? {
      it: c.verticals.includes('Technology Services'),
      nonIt: c.verticals.some((v) => v !== 'Technology Services'),
      general: c.verticals.includes('Staffing'),
      naps: false,
      nats: false,
    },
    brandColor: p.brandColor ?? '',
    welcomeNote: p.welcomeNote ?? '',
  };
};

export type CompletenessItem = { label: string; done: boolean; tab: 'basic' | 'tracks' };

/** The checklist behind the "Profile completeness" meter. Each item is worth the same share. */
export const completenessItems = (c: Client): CompletenessItem[] => {
  const p = resolveProfile(c);
  return [
    { label: 'Client name', done: !!c.name.trim(), tab: 'basic' },
    { label: 'Client code', done: CODE_RE.test(p.clientCode), tab: 'basic' },
    { label: 'Client tier', done: !!p.tier, tab: 'basic' },
    { label: 'Industry', done: !!c.industryId, tab: 'basic' },
    { label: 'Client owner', done: !!p.owner, tab: 'basic' },
    { label: 'Staffing track enabled', done: Object.values(p.tracks).some(Boolean), tab: 'tracks' },
    { label: 'Client logo', done: !!c.logo, tab: 'tracks' },
    { label: 'Brand colour', done: HEX_RE.test(p.brandColor), tab: 'tracks' },
    { label: 'Welcome note', done: !!p.welcomeNote.trim(), tab: 'tracks' },
  ];
};

export const completenessPercent = (c: Client) => {
  const items = completenessItems(c);
  return Math.round((items.filter((i) => i.done).length / items.length) * 100);
};

/** Items that must be filled before a profile can be sent for approval (brand extras are optional). */
export const SUBMIT_REQUIRED = ['Client code', 'Client tier', 'Industry', 'Client owner', 'Staffing track enabled'];
export const missingForSubmit = (c: Client) => completenessItems(c).filter((i) => SUBMIT_REQUIRED.includes(i.label) && !i.done).map((i) => i.label);

/* ---------------- permissions (frontend simulation of the existing Admin / HR / HRBP roles) ---------------- */

export const overviewPermissions = (role: AppRole, approval: ApprovalStatus) => {
  const isAdmin = role === 'admin';
  const isHr = role === 'hr';
  return {
    /** Create a client profile (from the Client List). */
    canCreate: isAdmin || isHr,
    /** Edit fields. HR cannot edit while a profile waits for the Admin's decision; HRBP is read-only. */
    canEdit: isAdmin || (isHr && approval !== 'Pending Approval'),
    canSubmit: (isAdmin || isHr) && (approval === 'Draft' || approval === 'Rejected'),
    canApprove: isAdmin && approval === 'Pending Approval',
  };
};
