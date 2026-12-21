import type { PageSectionRegistry } from '../pageSections';

/** Sections per page (viewId -> sections). Filled in as pages are wired to <AccessSection>. */
export const WORKFORCE_SECTIONS: PageSectionRegistry = {
  attendance: [
    { id: 'context-bar', label: 'Client / Location context' },
    // Tab ids equal the tab values used by the Attendance module.
    { id: 'Settings', label: 'Settings' },
    { id: 'Shifts', label: 'Shifts / Shift Muster' },
    { id: 'Weekoff Patterns', label: 'Weekoff Patterns' },
    { id: 'Roster', label: 'Roster' },
    { id: 'Cycles', label: 'Cycles & Muster' },
    { id: 'Geo Fence', label: 'Geo Fence' },
    { id: 'Overtime Config', label: 'Overtime Config' },
    { id: 'Leave Rules', label: 'Leave Rules' },
    { id: 'Regularization', label: 'Swipe Request' },
    { id: 'Notifications', label: 'Notifications' },
  ],
  holidays: [
    { id: 'master', label: 'Holiday Master' },
    { id: 'publish', label: 'Publish Holiday Calendar' },
  ],
  'contract-exit': [
    { id: 'contracts', label: 'Contracts' },
    { id: 'exits', label: 'Exits' },
    { id: 'exit-docs', label: 'Exit Documents' },
  ],
  'assets-insurance': [
    { id: 'overview', label: 'Overview' },
    { id: 'overview-kpis', label: 'Overview · Summary cards' },
    { id: 'exit-returns-pending', label: 'Overview · Exit returns pending' },
    { id: 'insurance-renewals', label: 'Overview · Insurance renewals' },
    { id: 'facility-requests', label: 'Overview · Facility requests' },
    { id: 'assets', label: 'Assets & Exit Return' },
    { id: 'insurance', label: 'Insurance Cover' },
    { id: 'facilities', label: 'Facilities & Perks' },
  ],
  payroll: [
    { id: 'kpis', label: 'Summary cards' },
    { id: 'payroll-run', label: 'Payroll run' },
    { id: 'cutoff-payout', label: 'Cut-off & payout cycle' },
    { id: 'employee-validation', label: 'Employee validation' },
  ],
  lms: [
    { id: 'redirect-status', label: 'Redirect status' },
    { id: 'redirect-settings', label: 'Redirect settings' },
    { id: 'how-it-works', label: 'How the redirect works' },
  ],
  'support-ticket': [
    { id: 'kpis', label: 'Summary cards' },
    { id: 'raise', label: 'Raise ticket' },
    { id: 'tickets', label: 'Tickets' },
    { id: 'mapping', label: 'Agent mapping' },
  ],
  compliance: [
    { id: 'uan', label: 'UAN & ESIC Log' },
    { id: 'esic', label: 'ESIC Validation' },
    { id: 'pf', label: 'PF Configuration' },
    { id: 'forms', label: 'Forms' },
    { id: 'bgv', label: 'BGV' },
    { id: 'pack', label: 'Onboarding Pack' },
    { id: 'insurance', label: 'Insurance' },
  ],
};
