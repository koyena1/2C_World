import type { PageSectionRegistry } from '../pageSections';

/** Sections per page (viewId -> sections). Filled in as pages are wired to <AccessSection>. */
export const WORKSPACE_SECTIONS: PageSectionRegistry = {
  'org-structure': [
    { id: 'verticals', label: 'Business Verticals' },
    { id: 'categories', label: 'Category' },
    { id: 'departments', label: 'Department' },
    { id: 'roles', label: 'Job Role' },
    { id: 'designations', label: 'Designation' },
  ],
  tasks: [
    { id: 'export', label: 'Export' },
    { id: 'add-task', label: 'Add Task' },
    { id: 'kpis', label: 'Task summary cards' },
    { id: 'task-list', label: 'Dynamic task list' },
  ],
  payslips: [
    { id: 'templates', label: 'Create Payslip' },
    { id: 'generate', label: 'Generate Payslip' },
    { id: 'report', label: 'Payslip Report' },
  ],
  'form-builder': [
    { id: 'data-export', label: 'Data Export' },
    { id: 'build-form', label: 'Build Form' },
    { id: 'form-list', label: 'Form list' },
  ],
  notifications: [
    { id: 'email', label: 'Email Notification' },
    { id: 'sms', label: 'SMS Notification' },
    { id: 'whatsapp', label: 'WhatsApp Notification' },
  ],
  articles: [
    { id: 'articles', label: 'Article List' },
    { id: 'categories', label: 'Article Category' },
  ],
  'knowledge-base': [
    { id: 'UAN', label: 'UAN' },
    { id: 'ESIC', label: 'ESIC' },
  ],
  partners: [{ id: 'partner-list', label: 'Partner list' }],
  approvals: [
    { id: 'leave', label: 'Leave Manage' },
    { id: 'compoff', label: 'CO + Request' },
    { id: 'team', label: 'Team Attendance' },
    { id: 'flash', label: 'Daily Flash' },
  ],
  'doc-requests': [
    { id: 'create', label: 'Create Request' },
    { id: 'created', label: 'Created Request' },
  ],
  'doc-processing': [
    { id: 'status', label: 'Doc Process' },
    { id: 'approval', label: 'Approval Required' },
    { id: 'leads', label: "Lead's & Migration Pending" },
  ],
  reports: [
    { id: 'joiners', label: 'New Joiner Tracker' },
    { id: 'uan', label: 'UAN Not Updated' },
    { id: 'eoc', label: 'End of Contracts' },
  ],
  'salary-annexure': [
    { id: 'components', label: 'Component Master' },
    { id: 'clients', label: 'Client Configuration' },
  ],
  alerts: [{ id: 'alert-list', label: 'Alerts' }],
  'general-settings': [
    { id: 'general', label: 'General Setting' },
    { id: 'email', label: 'Email Setting' },
    { id: 'captcha', label: 'Google reCAPTCHA' },
    { id: 'fields', label: 'Client Form Field Global Setting' },
  ],
  // 'menu-access' (Menu) is deliberately not listed: it can never be hidden, so an admin cannot lock themselves out.
  usersettings: [
    { id: 'users', label: 'Users & Access' },
    { id: 'roles', label: 'Roles' },
    { id: 'matrix', label: 'Permission Matrix' },
    { id: 'registry', label: 'Permission Registry' },
    { id: 'clients', label: 'Client Access Mapping' },
    { id: 'my-access', label: 'My Access' },
    { id: 'audit', label: 'Access Audit Log' },
    { id: 'switch-mapping', label: 'Switch Mapping' },
    { id: 'export-permissions', label: 'OB Data Export' },
    { id: 'document-rules', label: 'Document Rules' },
    { id: 'client-features', label: 'Client Features' },
  ],
};
