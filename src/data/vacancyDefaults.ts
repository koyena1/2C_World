import type { ClientState, EmploymentType, Vacancy, VacancyEvent, VacancyStatus } from './mockClientData';

/**
 * Starting values for the job-opening fields on vacancies saved before "Role & Live PF/ESIC Check" existed (including the
 * demo vacancies). Deterministic and idempotent: a vacancy that already has a job code is only migrated, never rewritten.
 */

const BLUE = /delivery|warehouse|packing|cashier|sales associate|operator|welder|merchandiser|telesales|customer care|customer service|support associate|process executive|branch operations|inventory|last mile/i;

const department = (name: string) =>
  /engineer|developer|analyst|consultant|systems|technical/i.test(name) && !/safety/i.test(name)
    ? 'Technology'
    : /delivery|warehouse|inventory|packing|last mile/i.test(name)
      ? 'Logistics & Warehouse'
      : /cashier|store|sales associate|merchandiser/i.test(name)
        ? 'Retail'
        : /customer|support|process executive|telesales/i.test(name)
          ? 'Customer Service'
          : /welder|operator|production/i.test(name)
            ? 'Manufacturing'
            : /safety/i.test(name)
              ? 'Quality & Safety'
              : /officer|relationship/i.test(name)
                ? 'Sales'
                : 'Operations';

const SKILLS: Record<string, string[]> = {
  Technology: ['Problem solving', 'Communication', 'Team work'],
  'Logistics & Warehouse': ['Physical fitness', 'Basic smartphone use', 'Time management'],
  Retail: ['Customer handling', 'Basic billing', 'Communication'],
  'Customer Service': ['Communication', 'Typing', 'Patience'],
  Manufacturing: ['Machine operation', 'Safety awareness', 'Shift flexibility'],
  'Quality & Safety': ['Safety standards', 'Reporting', 'Inspection'],
  Sales: ['Negotiation', 'Communication', 'Target orientation'],
  Operations: ['Planning', 'MS Excel', 'Communication'],
};

const SEED_STATE: Record<string, VacancyStatus> = { 'vac-3': 'Draft', 'vac-5': 'Pending Approval', 'vac-26': 'Filled' };

export const migrateVacancyStatus = (s: VacancyStatus): VacancyStatus => (s === 'Active' ? 'Open' : s === 'Inactive' ? 'On Hold' : s);

export const enrichVacancy = (v: Vacancy, index: number, s: Pick<ClientState, 'clients' | 'locations'>): Vacancy => {
  const status = migrateVacancyStatus(v.status);
  if (v.code) return status === v.status ? v : { ...v, status };

  const n = Number(v.id.replace(/\D/g, '')) || index + 1;
  const client = s.clients.find((c) => c.id === v.clientId);
  const loc = s.locations.find((l) => l.id === v.locationId);
  const trainee = /trainee|apprentice|intern/i.test(v.name);
  const blue = BLUE.test(v.name);
  const employmentType: EmploymentType = trainee ? 'Apprentice' : blue && client?.collarType === 'Blue Collar' ? 'Contract (third-party payroll)' : n % 4 === 0 ? 'Fixed-term' : 'Permanent';
  const stipend = trainee ? 9000 + (n % 4) * 1500 : 0;
  const salaryMin = trainee ? 0 : blue ? 15000 + (n % 3) * 500 : 32000 + (n % 5) * 4000;
  const salaryMax = trainee ? 0 : blue ? salaryMin + 4000 : Math.round((salaryMin * 1.4) / 500) * 500;
  const ctcAnnual = trainee ? stipend * 12 : Math.round((salaryMax * 12 * 1.13) / 1000) * 1000;
  const dept = department(v.name);
  const seeded = SEED_STATE[v.id];
  const finalStatus = seeded ?? status;
  const filled = finalStatus === 'Filled' ? v.openings : finalStatus === 'Draft' || finalStatus === 'Pending Approval' ? 0 : Math.min(v.openings - 1, Math.floor((v.openings * ((n * 7) % 6)) / 10));
  const at = `${v.createdOn}T09:00:00.000Z`;
  const events: VacancyEvent[] = [{ id: `${v.id}-e1`, at, by: 'Ananya (Ops Lead)', action: 'Created', note: '' }];
  if (finalStatus === 'On Hold') events.push({ id: `${v.id}-e2`, at, by: 'Priya Nair', action: 'Put on hold', note: 'Client paused hiring for this role' });
  if (finalStatus === 'Closed') events.push({ id: `${v.id}-e2`, at, by: 'Priya Nair', action: 'Closed', note: 'Requirement fulfilled by the client' });
  const approved = finalStatus === 'Open' || finalStatus === 'On Hold' || finalStatus === 'Filled' || finalStatus === 'Closed';

  return {
    ...v,
    status: finalStatus,
    code: `JO-${1000 + n}`,
    designation: trainee ? 'Trainee' : /supervisor|manager|controller|officer/i.test(v.name) ? 'Supervisor / Manager' : blue ? 'Associate' : 'Engineer / Analyst',
    department: dept,
    description: `${v.name} at ${loc?.name ?? 'the client site'}. Shift pattern, reporting line and joining formalities are agreed with the client SPOC.`,
    skills: SKILLS[dept] ?? SKILLS.Operations,
    employmentType,
    legalEntityId: '',
    filled,
    ctcAnnual,
    salaryMin,
    salaryMax,
    stipend,
    wageStructure: trainee ? 'Stipend (apprentice / trainee)' : blue ? 'Consolidated monthly pay' : 'Basic + HRA + allowances',
    skillCategory: trainee ? '' : /welder/i.test(v.name) ? 'Skilled' : blue ? (n % 2 ? 'Unskilled' : 'Semi-skilled') : '',
    approval: approved
      ? { status: 'Approved', reasons: [], by: 'Ananya (Ops Lead)', at, note: '' }
      : finalStatus === 'Pending Approval'
        ? { status: 'Pending', reasons: ['Submitted for approval'], by: 'Priya Nair', at, note: '' }
        : { status: 'Not submitted', reasons: [], by: '', at: '', note: '' },
    events,
  };
};
