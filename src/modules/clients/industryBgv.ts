import { getClientData } from './clientStore';

/**
 * The BGV package suggested by a client's industry template (null when the client has none, or the industry or its
 * template is not Active). Kept apart from the Compliance store so the two modules do not import each other in a loop.
 */
export const industryBgvFor = (clientName: string): { checks: string[]; tatDays: number; industry: string } | null => {
  const data = getClientData();
  const client = data.clients.find((c) => c.name === clientName);
  const industry = client ? data.industries.find((i) => i.id === client.industryId) : undefined;
  const t = industry?.template;
  if (!industry || industry.status !== 'Active' || !t || t.status !== 'Active' || t.bgv.checks.length === 0) return null;
  return { checks: t.bgv.checks, tatDays: t.bgv.tatDays, industry: industry.name };
};
