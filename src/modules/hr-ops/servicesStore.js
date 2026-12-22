import { useSyncExternalStore } from 'react';
import {
  INITIAL_AGENT_MAPPING,
  INITIAL_LMS_CONFIG,
  INITIAL_TICKETS,
} from '../../data/mockServicesData';

let state = { tickets: INITIAL_TICKETS, mapping: INITIAL_AGENT_MAPPING, lms: INITIAL_LMS_CONFIG };
const listeners = new Set();

const set = (patch) => {
  state = { ...state, ...patch };
  listeners.forEach((l) => l());
};

export const setTicketCandidate = (ticketCandidate) => set({ ticketCandidate });
export const addTicket = (t) => set({ tickets: [t, ...state.tickets] });
export const updateTicket = (id, patch) =>
  set({ tickets: state.tickets.map((t) => (t.id === id ? { ...t, ...patch } : t)) });
export const setAgentMapping = (mapping) => set({ mapping });
export const setLmsConfig = (lms) => set({ lms });
export const nextTicketId = () => `TKT-${1042 + state.tickets.length - INITIAL_TICKETS.length}`;

const subscribe = (l) => {
  listeners.add(l);
  return () => listeners.delete(l);
};

export const useServices = () => useSyncExternalStore(subscribe, () => state);
