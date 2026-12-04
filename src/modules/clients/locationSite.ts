import type { AppRole } from '../hr-ops/hrOps.config';
import type { Client, ClientLocation } from '../../data/mockClientData';
import type { LegalEntity, StatutoryRegistration } from '../legal/legalData';
import { registrationState } from '../legal/legalData';
import type { LegalState } from '../legal/legalStore';

/**
 * Helpers that join a Client Location to the Legal & Tax Entities data. Nothing is copied: a site stores only an
 * optional legal entity id, and falls back to the entity the client is already mapped to (matched by name).
 */

export const resolveLegalEntity = (legal: LegalState, client: Client | undefined, loc: ClientLocation): { entity?: LegalEntity; inherited: boolean } => {
  if (loc.legalEntityId) {
    const own = legal.entities.find((e) => e.id === loc.legalEntityId);
    if (own) return { entity: own, inherited: false };
  }
  return { entity: client ? legal.entities.find((e) => e.name === client.legalEntity) : undefined, inherited: true };
};

/** The legal entity's ESIC registrations, preferring one in the site's state. */
export const esicRegistrationsFor = (legal: LegalState, entityId: string | undefined, state: string): StatutoryRegistration[] =>
  entityId ? legal.registrations.filter((r) => r.entityId === entityId && r.type === 'ESIC').sort((a, b) => Number(b.state === state) - Number(a.state === state)) : [];

export { registrationState };

/** Site Rules & Geofence: Admin and HR manage, HRBP is view-only (same split as the Insurance feature). No new roles. */
export const siteRulesAccess = (role: AppRole): 'manage' | 'view' => (role === 'admin' || role === 'hr' ? 'manage' : 'view');
