import { useMemo } from 'react';
import { EMPLOYEE_CATEGORIES, employeeCategoryOf } from '../../data/mockInsuranceData';
import { useClientData } from '../clients/clientStore';
import { useExitStore } from '../contract-exit/exits/exitStore';

/**
 * One employee list for the whole Assets & Insurance module. Nothing is stored here: it is derived from the
 * candidate records (joined candidates), the exit cases and the Client Management clients, so no master data is duplicated.
 */

export { EMPLOYEE_CATEGORIES };

/** Default ESIC wage ceiling (gross per month). Employees above it, and NAPS apprentices, are outside ESIC. Admin can change the limit in Insurance Cover. */
export const ESIC_WAGE_LIMIT = 21000;

export { employeeCategoryOf };

/** True when the employee falls under ESIC (gross within the ceiling and not a NAPS apprentice). */
export const isEsicCovered = (e, limit = ESIC_WAGE_LIMIT) => e.category !== 'NAPS Apprentice' && e.grossMonthly <= limit;

const key = (name, client) => `${name.trim().toLowerCase()}|${client.trim().toLowerCase()}`;

export const buildEmployees = (candidates, cases, clients) => {
  const clientId = (name) => clients.find((c) => c.name === name)?.id ?? '';
  const out = new Map();
  candidates
    .filter((c) => c.joiningStatus === 'Joined')
    .forEach((c) => {
      const name = `${c.firstName} ${c.lastName}`.trim();
      out.set(key(name, c.clientName), {
        empCode: c.clientCandidateCode || c.id,
        name,
        clientId: c.clientId && clients.some((x) => x.id === c.clientId) ? c.clientId : clientId(c.clientName),
        clientName: c.clientName,
        workLocation: c.workLocation,
        category: employeeCategoryOf(c),
        grossMonthly: c.grossSalaryMonthly,
        candidateId: c.id,
        joinedOn: c.dateOfJoining || undefined,
      });
    });
  // Exit-case employees keep the employee code used by the exit workflow, so asset returns line up with the exit case.
  cases.forEach((e) => {
    const k = key(e.employee, e.client);
    const known = out.get(k);
    out.set(k, {
      empCode: e.empCode,
      name: e.employee,
      clientId: clientId(e.client),
      clientName: e.client,
      workLocation: known?.workLocation ?? '',
      category: known?.category ?? (/apprentice|trainee/i.test(e.designation) ? 'NAPS Apprentice' : e.exitType === 'Contract end' ? 'Contract' : 'Permanent'),
      grossMonthly: known?.grossMonthly ?? 28000,
      candidateId: known?.candidateId,
      joinedOn: known?.joinedOn,
    });
  });
  return [...out.values()].sort((a, b) => a.name.localeCompare(b.name));
};

export const useEmployees = (candidates) => {
  const { cases } = useExitStore();
  const { clients } = useClientData();
  return useMemo(() => buildEmployees(candidates, cases, clients), [candidates, cases, clients]);
};

/** Exit case of an employee, matched by employee code or by name + client. */
export const exitCaseFor = (cases, who) =>
  cases.find((c) => c.empCode === who.empCode) ?? cases.find((c) => key(c.employee, c.client) === key(who.name, who.clientName));
