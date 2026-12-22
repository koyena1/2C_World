/**
 * Browser URLs for the app's views. The app has no router library: `currentView` in App.tsx is the
 * source of truth and is mirrored to the address bar with the History API, so every page has its own
 * URL (refresh, back/forward and deep links all work). `invite` is a dialog and has no URL.
 */
export const VIEW_PATHS: Record<string, string> = {
  dashboard: '/',
  overview: '/',
  directory: '/candidate-directory',
  'offer-letters': '/offer-letters',
  'rejoin-requests': '/rejoin-requests',
  import: '/bulk-import',
  'candidate-bulk-upload': '/candidate-bulk-upload',
  kyc: '/kyc-verification',
  'id-cards': '/id-card-management',
  clients: '/clients',
  'client-locations': '/client-locations',
  'client-vacancies': '/client-vacancies',
  'client-spocs': '/client-spocs',
  'client-industries': '/client-industries',
  hierarchy: '/candidate-hierarchy',
  'org-structure': '/organization-structure',
  partners: '/partners',
  'knowledge-base': '/knowledge-base',
  articles: '/articles',
  notifications: '/email-sms-whatsapp',
  tasks: '/task-allocation',
  payslips: '/payslips',
  'form-builder': '/form-builder',
  alerts: '/alerts-manager',
  'doc-requests': '/document-request',
  'salary-annexure': '/salary-annexure',
  'general-settings': '/general-settings',
  approvals: '/leave-comp-off-approvals',
  'doc-processing': '/document-processing',
  reports: '/onboarding-reports',
  'cand-dashboards': '/candidate-dashboards',
  contracts: '/contracts-billing',
  'legal-entities': '/legal-tax-entities',
  attendance: '/attendance',
  holidays: '/holiday-masters',
  'contract-exit': '/contract-exit',
  'assets-insurance': '/assets-insurance',
  compliance: '/compliance',
  payroll: '/payroll',
  lms: '/lms',
  'support-ticket': '/support-ticket',
  profile: '/candidate-360',
  usersettings: '/user-settings',
};

const base = () => import.meta.env.BASE_URL.replace(/\/$/, '');

export const pathForView = (view: string): string | null => {
  const path = VIEW_PATHS[view];
  return path === undefined ? null : base() + path;
};

/** The view for a browser pathname; unknown paths fall back to the dashboard. */
export const viewFromPath = (pathname: string): string => {
  const rel = (pathname.startsWith(base()) ? pathname.slice(base().length) : pathname).replace(/\/+$/, '') || '/';
  const hit = Object.entries(VIEW_PATHS).find(([view, p]) => p === rel && view !== 'overview');
  return hit ? hit[0] : 'dashboard';
};
