/**
 * Sidebar CONTENT only: menu groups, items, labels, icons, routes, notification keys,
 * branding and the footer user per role. No styling here (see sidebar.styles.ts
 * and styles/sidebar.css).
 */
import {
  BarChart3,
  BellRing,
  Calculator,
  FileCheck2,
  FileStack,
  Settings2,
  Bell,
  BookOpen,
  ClipboardList,
  FileInput,
  Handshake,
  Network,
  Receipt,
  Boxes,
  Briefcase,
  Building2,
  Calendar,
  Library,
  RotateCcw,
  CalendarCheck,
  FileSignature,
  FileText,
  GraduationCap,
  Factory,
  IdCard,
  Landmark,
  LifeBuoy,
  LayoutDashboard,
  MapPin,
  ReceiptIndianRupee,
  Settings,
  ShieldCheck,
  UploadCloud,
  UserCheck,
  UserPlus,
  UserRound,
  Wallet,
  Scale,
  Users,
  Workflow,
} from 'lucide-react';
import { rolesForView } from '../../modules/hr-ops/hrOps.config';
import type { SidebarBranding, SidebarGroupConfig, SidebarUser } from './sidebar.types';

export const SIDEBAR_STORAGE_KEY = '2coms_sidebar_collapsed';

/**
 * Where the collapse button lives while the sidebar is expanded:
 *  - 'beside-logo'   : always-visible button next to the logo/brand text (default)
 *  - 'on-logo-hover' : hidden; the logo turns into the button on hover
 * (When collapsed there is no room beside the logo, so the logo always turns into the expand button on hover.)
 */
export type SidebarToggleMode = 'beside-logo' | 'on-logo-hover';
export const SIDEBAR_TOGGLE_MODE: SidebarToggleMode = 'on-logo-hover';

export const SIDEBAR_BRANDING: SidebarBranding = {
  logoSrc: `${import.meta.env.BASE_URL}assets/2coms.png`,
  logoAlt: '2COMS',
  logoText: '2C',
  title: 'Talent Onboarding Suite',
  subtitle: 'Live Client Instances (7)',
  liveSubtitle: true,
  versionLabel: '2COMS Consulting · Connect HRMS v4.2',
};

export const SIDEBAR_GROUPS: SidebarGroupConfig[] = [
  {
    id: 'dashboard-menu',
    title: 'Dashboard',
    icon: LayoutDashboard,
    permanent: true,
    items: [
      {
        id: 'dashboard',
        label: 'Dashboard',
        viewId: 'dashboard',
        icon: LayoutDashboard,
        activeViews: ['dashboard', 'overview'],
      },
      // Temporarily hidden: re-enable by uncommenting. Page, route and App.tsx wiring are intact.
      // { id: 'cand-dashboards', label: 'Candidate Dashboards', viewId: 'cand-dashboards', icon: BarChart3 },
    ],
  },
  {
    id: 'pipeline',
    title: 'Candidate Pipeline',
    icon: Workflow,
    items: [
      {
        id: 'directory',
        label: 'Candidate List',
        viewId: 'directory',
        icon: Users,
        notify: 'directoryIssues',
      },
      {
        id: 'offer-letters',
        label: 'Letter Builder',
        viewId: 'offer-letters',
        icon: FileText,
        notify: 'pendingOffers',
      },
      {
        id: 'hierarchy',
        label: 'Candidate Hierarchy',
        viewId: 'hierarchy',
        icon: Network,
      },
      {
        id: 'invite',
        label: 'Send Invitation',
        viewId: 'invite',
        icon: UserPlus,
      },
      {
        id: 'rejoin-requests',
        label: 'Rejoin Request',
        viewId: 'rejoin-requests',
        icon: RotateCcw,
      },
      {
        id: 'import',
        label: 'Bulk Import',
        viewId: 'import',
        icon: UploadCloud,
      },
      {
        id: 'kyc',
        label: 'KYC & ₹1 Verification',
        viewId: 'kyc',
        icon: ShieldCheck,
        notify: 'pendingKyc',
      },
      {
        id: 'id-cards',
        label: 'ID Card Builder',
        viewId: 'id-cards',
        icon: IdCard,
      },
    ],
  },
  {
    id: 'client-management',
    title: 'Client Management',
    icon: Building2,
    items: [
      { id: 'clients', label: 'Client List', viewId: 'clients', activeViews: ['clients', 'client-overview'], icon: Building2 },
      { id: 'client-locations', label: 'Client Locations', viewId: 'client-locations', icon: MapPin },
      { id: 'client-vacancies', label: 'Vacancy Manage', viewId: 'client-vacancies', icon: Briefcase },
      { id: 'client-spocs', label: 'SPOC Manage', viewId: 'client-spocs', icon: UserRound },
      { id: 'client-industries', label: 'Clients Industry', viewId: 'client-industries', icon: Factory },
    ],
  },
  {
    id: 'workspace',
    title: 'Workspace & Setup',
    icon: Settings,
    items: [
      { id: 'org-structure', label: 'Organization Structure', viewId: 'org-structure', icon: Network },
      { id: 'tasks', label: 'Task Allocation', viewId: 'tasks', icon: ClipboardList },
      { id: 'payslips', label: 'Payslips', viewId: 'payslips', icon: Receipt },
      { id: 'form-builder', label: 'Form Builder', viewId: 'form-builder', icon: FileInput },
      { id: 'notifications', label: 'Email, SMS & WhatsApp', viewId: 'notifications', icon: Bell },
      { id: 'articles', label: 'Articles', viewId: 'articles', icon: BookOpen },
      { id: 'knowledge-base', label: 'Knowledge Base', viewId: 'knowledge-base', icon: Library },
      { id: 'partners', label: 'Partner', viewId: 'partners', icon: Handshake },
      { id: 'approvals', label: 'Manager Attendance', viewId: 'approvals', icon: CalendarCheck },
      { id: 'doc-requests', label: 'Bulk Doc Download', viewId: 'doc-requests', icon: FileStack },
      { id: 'doc-processing', label: 'Doc Manage', viewId: 'doc-processing', icon: FileCheck2 },
      { id: 'reports', label: 'Onboarding Reports', viewId: 'reports', icon: BarChart3 },
      { id: 'salary-annexure', label: 'Salary Annexure', viewId: 'salary-annexure', icon: Calculator },
      { id: 'alerts', label: 'Alerts Manager', viewId: 'alerts', icon: BellRing },
      { id: 'general-settings', label: 'General Settings', viewId: 'general-settings', icon: Settings2 },
    ],
  },
  {
    // Former parents (Workforce & Attendance, Experience & 360, Governance & Security) had only
    // children: they are now direct, headerless sidebar items.
    id: 'standalone',
    title: 'Menu',
    icon: Workflow,
    permanent: true,
    items: [
      {
        id: 'contracts',
        label: 'Contracts & Billing',
        viewId: 'contracts',
        icon: ReceiptIndianRupee,
      },
      {
        id: 'legal-entities',
        label: 'Legal & Tax Entities',
        viewId: 'legal-entities',
        icon: Landmark,
      },
      {
        id: 'attendance',
        label: 'Attendance & Cycles',
        viewId: 'attendance',
        icon: CalendarCheck,
        notify: 'attendanceRegularization',
      },
      {
        id: 'holidays',
        label: 'Holiday Masters',
        viewId: 'holidays',
        icon: Calendar,
      },
      {
        id: 'contract-exit',
        label: 'Contract & Exit',
        viewId: 'contract-exit',
        icon: FileSignature,
        notify: 'contractExit',
        roles: rolesForView('contract-exit'),
      },
      {
        id: 'assets-insurance',
        label: 'Assets & Insurance',
        viewId: 'assets-insurance',
        icon: Boxes,
      },
      {
        id: 'compliance',
        label: 'Compliance',
        viewId: 'compliance',
        icon: Scale,
        notify: 'compliance',
        roles: rolesForView('compliance'),
      },
      {
        id: 'payroll',
        label: 'Payroll',
        viewId: 'payroll',
        icon: Wallet,
        roles: rolesForView('payroll'),
      },
      {
        id: 'lms',
        label: 'LMS',
        viewId: 'lms',
        icon: GraduationCap,
        roles: rolesForView('lms'),
      },
      {
        id: 'support-ticket',
        label: 'Support Ticket',
        viewId: 'support-ticket',
        icon: LifeBuoy,
        roles: rolesForView('support-ticket'),
      },
      {
        id: 'profile',
        label: 'Candidate 360 Profile',
        viewId: 'profile',
        icon: UserCheck,
      },
      {
        id: 'usersettings',
        label: 'User Settings',
        viewId: 'usersettings',
        icon: Settings,
        roles: rolesForView('usersettings'),
      },
    ],
  },
];

/** Footer user card, keyed by the active role from the header persona switcher. */
export const SIDEBAR_USERS: Record<string, SidebarUser> = {
  admin: { name: 'Ananya (Ops Lead)', email: 'ananya.m@2coms.com', initials: 'OP', roleLabel: 'Admin' },
  candidate: { name: 'Priya Sharma (Candidate)', initials: 'CD', roleLabel: 'Candidate' },
  hr: { name: 'Vikram (Client HR)', initials: 'HR', roleLabel: 'HR' },
  hrbp: { name: 'HR Business Partner', initials: 'HB', roleLabel: 'HRBP' },
};

export const DEFAULT_SIDEBAR_USER_KEY = 'hr';
