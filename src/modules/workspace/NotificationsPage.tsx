import React, { useState } from 'react';
import { Bell, Eye, Mail, MessageCircle, MessageSquare } from 'lucide-react';
import { PageHeader } from '../../components/page/PageHeader';
import { PageBody } from '../../components/page/PageBody';
import { CategoryTabs } from '../../components/page/CategoryTabs';
import { Toast } from '../../components/ui/Toast';
import { useToast } from '../../hooks/useToast';
import { useVisibleTabs } from '../../access/sectionAccess';
import { MasterSection } from './MasterSection';
import { ActionBtn, Modal } from '../clients/ClientUi';
import { createListStore, type MasterStatus } from './listStore';
import { htmlToText, NotificationForm, sanitizeHtml, type Channel, type Draft } from './NotificationForms';

type Base = { id: string; userType: string; moduleName?: string; subModule?: string; content: string; status: MasterStatus };
export interface EmailTemplate extends Base { subject: string; type: string; usedBy?: string }
export interface SmsTemplate extends Base { templateId: string; type: string }
export interface WhatsappTemplate extends Base { templateName: string; isTemplate: string; messageType: string; method: string; header?: string; footer?: string; triggerPoints?: string }

export const emailStore = createListStore<EmailTemplate>([
  { id: 'EM-0004', userType: 'external', moduleName: 'BFL Registration', subject: 'BFL Registration Successful – Complete Your Onboarding', content: '<p>Dear {ext_first_name},</p><p>Congratulations and a warm welcome! Complete your onboarding here: {ext_login_portal_link}</p>', type: 'auto triggered', status: 'Active' },
  { id: 'EM-0003', userType: 'external', moduleName: 'Salary Appraisal Letter', subject: 'Salary Appraisal Letter- {ext_first_name} {ext_last_name} {ext_emp_code}', content: '<p>Dear {ext_first_name},</p><p>Congratulations! Your Salary Appraisal Letter is now available in the portal.</p>', usedBy: 'company_letters', type: 'action', status: 'Active' },
  { id: 'EM-0002', userType: 'external', moduleName: 'Attendance Swipe Regularization', subject: 'Status - {ext_current_date}', content: '<p>Dear Associate,</p><p>Your Swipe Regularization request has been processed.</p>', type: 'auto triggered', status: 'Active' },
  { id: 'EM-0001', userType: 'internal', moduleName: 'Forgot password', subject: 'Reset your password', content: '<p>Hi {int_firstname},</p><p>Use this link to reset your password: {int_forget_password_link}</p>', type: 'action', status: 'Inactive' },
]);

export const smsStore = createListStore<SmsTemplate>([
  { id: 'SM-0003', userType: 'external', moduleName: 'Contact And Emergency Contact Verification', templateId: '1007759551930009237', content: '{ext_otp} is your one time verification code for confirming your contact. 2COMS', type: 'action', status: 'Active' },
  { id: 'SM-0002', userType: 'external', moduleName: 'Onboarding Invitation', subModule: 'Reminder', templateId: '1007163845120002', content: 'Hi {ext_first_name}, complete your onboarding: {ext_login_portal_link} -2COMS', type: 'auto triggered', status: 'Active' },
  { id: 'SM-0001', userType: 'internal', moduleName: 'Two factor authentication of internal users', templateId: '1107161989800831773', content: '{int_otp} is Your Onboarding Verification Code for sign in - 2COMS', type: 'action', status: 'Active' },
]);

export const whatsappStore = createListStore<WhatsappTemplate>([
  { id: 'WA-0003', userType: 'external', templateName: 'UAN number is updated', isTemplate: 'true', messageType: 'TEXT', method: 'SENDMESSAGE', content: 'Hi {ext_first_name} {ext_last_name}, your new UAN number is updated: {ext_uan_no}. Check details anytime at: {ext_login_portal_link}', footer: '2COMS', triggerPoints: 'When the UAN is updated by an internal user', status: 'Active' },
  { id: 'WA-0002', userType: 'external', templateName: 'Reminder! Pending Pre-Joining Documents to be Uploaded!', isTemplate: 'true', messageType: 'TEXT', method: 'SENDMESSAGE', content: 'Hi {ext_first_name} {ext_last_name}, you have not uploaded all mandatory documents required for joining. Log in: {ext_login_portal_link}', header: 'Document reminder', status: 'Active' },
  { id: 'WA-0001', userType: 'internal', templateName: 'Internal OTP', isTemplate: 'false', messageType: 'TEXT', method: 'SENDMESSAGE', content: '{int_otp} is your verification code.', status: 'Inactive' },
]);

const SAMPLE: Record<string, string> = { first_name: 'Priya', firstname: 'Koyena', last_name: 'Sharma', lastname: 'Singha', name: 'Priya Sharma', emp_code: '2C-2026-8943', email: 'priya.sharma@example.com', contact: '9876543210', otp: '482913', uan_no: '100876123490', current_date: '11 Dec 2026', login_portal_link: 'https://onboard.2coms.com/login', forget_password_link: 'https://onboard.2coms.com/reset/Xk29', doj: '15 Dec 2026' };
const sample = (t: string) => t.replace(/\{(?:ext|int)_(\w+)\}/g, (_m, k) => SAMPLE[k] ?? `[${k}]`);
const shorten = (s: string) => <span className="cc-muted block max-w-[320px] truncate" title={s}>{s}</span>;
const userTypeLabel = (v: string) => (v === 'internal' ? 'Internal' : v === 'external' ? 'External' : v);
const notiChip = (v?: string) => <span className="cc-muted capitalize">{v}</span>;

type Preview = { title: string; body: string; html?: boolean; header?: string; footer?: string } | null;

const NOTIFICATION_TABS = [
  { value: 'email', label: 'Email Notification' },
  { value: 'sms', label: 'SMS Notification' },
  { value: 'whatsapp', label: 'WhatsApp Notification' },
];

export const NotificationsPage: React.FC = () => {
  const [tab, setTab] = useState('email');
  const tabs = useVisibleTabs('notifications', NOTIFICATION_TABS);
  const activeTab = tabs.some((t) => t.value === tab) ? tab : tabs[0]?.value ?? '';
  const [preview, setPreview] = useState<Preview>(null);
  const { message, showToast, hideToast } = useToast(3500);
  const form = <T extends Base>(channel: Channel) => (a: { row: T | null; rows: T[]; onCancel: () => void; save: (d: Partial<T>) => void }) => (
    <NotificationForm channel={channel} initial={a.row as unknown as Draft | null} existing={a.rows as unknown as Draft[]} onCancel={a.onCancel} onSave={(d) => a.save(d as unknown as Partial<T>)} />
  );
  const userCol = { label: 'User Type', render: (r: Base) => userTypeLabel(r.userType), csv: (r: Base) => userTypeLabel(r.userType) };
  const idCol = { label: 'Id', render: (r: Base) => <span className="tabular-nums">{r.id}</span>, csv: (r: Base) => r.id };

  return (
    <div className="flex-1 flex flex-col">
      <PageHeader icon={Bell} title="Email, SMS & WhatsApp" subtitle="Notification templates sent to candidates, employees and clients" />
      <PageBody>
        {tabs.length > 0 && <CategoryTabs tabs={tabs} value={activeTab} onChange={setTab} />}
        {activeTab === 'email' && (
          <MasterSection<EmailTemplate>
            noun="email template"
            title="Email notifications"
            subtitle="Subject and body sent for each module and user type"
            store={emailStore}
            idPrefix="EM"
            fields={[]}
            hideSerial
            customForm={form<EmailTemplate>('email')}
            columns={[
              idCol,
              userCol,
              { label: 'Main Module Name', render: (r) => r.moduleName, csv: (r) => r.moduleName ?? '' },
              { label: 'Subject', render: (r) => <span className="cc-title font-semibold">{r.subject}</span>, csv: (r) => r.subject, className: 'max-w-[280px]' },
              { label: 'Content', render: (r) => shorten(htmlToText(r.content)), csv: (r) => htmlToText(r.content) },
              { label: 'Type', render: (r) => notiChip(r.type), csv: (r) => r.type },
            ]}
            searchText={(r) => `${r.userType} ${r.moduleName} ${r.subModule ?? ''} ${r.subject} ${htmlToText(r.content)}`}
            filterKeys={['userType', 'type']}
            filterLabels={{ userType: 'user types', type: 'types' }}
            defaults={() => ({})}
            extraActions={(r) => <ActionBtn icon={<Eye className="w-3.5 h-3.5" />} label="Preview" tone="info" onClick={() => setPreview({ title: sample(r.subject), body: sample(r.content), html: true })} />}
            icon={Mail}
            addLabel="Add New Email"
            exportName="email-notifications"
            minWidth={980}
            onToast={showToast}
          />
        )}
        {activeTab === 'sms' && (
          <MasterSection<SmsTemplate>
            noun="SMS template"
            title="SMS notifications"
            subtitle="DLT-registered messages sent for each module and user type"
            store={smsStore}
            idPrefix="SM"
            fields={[]}
            hideSerial
            customForm={form<SmsTemplate>('sms')}
            columns={[
              idCol,
              userCol,
              { label: 'Main Module Name', render: (r) => r.moduleName, csv: (r) => r.moduleName ?? '' },
              { label: 'Template Id', render: (r) => <span className="tabular-nums">{r.templateId}</span>, csv: (r) => r.templateId },
              { label: 'Content', render: (r) => shorten(r.content), csv: (r) => r.content },
              { label: 'Type', render: (r) => notiChip(r.type), csv: (r) => r.type },
            ]}
            searchText={(r) => `${r.userType} ${r.moduleName} ${r.subModule ?? ''} ${r.templateId} ${r.content}`}
            filterKeys={['userType', 'type']}
            filterLabels={{ userType: 'user types', type: 'types' }}
            defaults={() => ({})}
            extraActions={(r) => <ActionBtn icon={<Eye className="w-3.5 h-3.5" />} label="Preview" tone="info" onClick={() => setPreview({ title: `Template ${r.templateId}`, body: sample(r.content) })} />}
            icon={MessageSquare}
            addLabel="Add New SMS"
            exportName="sms-notifications"
            minWidth={980}
            onToast={showToast}
          />
        )}
        {activeTab === 'whatsapp' && (
          <MasterSection<WhatsappTemplate>
            noun="WhatsApp template"
            title="WhatsApp notifications"
            subtitle="Approved WhatsApp templates by user type"
            store={whatsappStore}
            idPrefix="WA"
            fields={[]}
            hideSerial
            customForm={form<WhatsappTemplate>('whatsapp')}
            columns={[
              idCol,
              userCol,
              { label: 'Template Name', render: (r) => <span className="cc-title font-semibold">{r.templateName}</span>, csv: (r) => r.templateName },
              { label: 'Message Type', render: (r) => r.messageType, csv: (r) => r.messageType },
              { label: 'Message', render: (r) => shorten(r.content), csv: (r) => r.content },
              { label: 'Method', render: (r) => r.method, csv: (r) => r.method },
            ]}
            searchText={(r) => `${r.userType} ${r.templateName} ${r.content} ${r.triggerPoints ?? ''}`}
            filterKeys={['userType', 'isTemplate']}
            filterLabels={{ userType: 'user types', isTemplate: 'template flags' }}
            defaults={() => ({})}
            extraActions={(r) => <ActionBtn icon={<Eye className="w-3.5 h-3.5" />} label="Preview" tone="info" onClick={() => setPreview({ title: r.templateName, body: sample(r.content), header: r.header ? sample(r.header) : undefined, footer: r.footer ? sample(r.footer) : undefined })} />}
            icon={MessageCircle}
            addLabel="Add New WhatsApp"
            exportName="whatsapp-notifications"
            minWidth={980}
            onToast={showToast}
          />
        )}
      </PageBody>
      {preview && (
        <Modal title="Preview" subtitle={preview.title} icon={<Eye className="w-4 h-4" />} onClose={() => setPreview(null)} footer={<button type="button" className="cc-btn cc-btn-secondary" onClick={() => setPreview(null)}>Close</button>}>
          <div className="rounded-lg border p-3 [border-color:var(--cc-divider)] space-y-1.5">
            {preview.header && <p className="cc-title text-xs font-bold">{preview.header}</p>}
            {preview.html ? (
              <div className="cc-text text-xs [&_a]:text-sky-500 [&_a]:underline [&_ol]:list-decimal [&_ol]:pl-5 [&_ul]:list-disc [&_ul]:pl-5" dangerouslySetInnerHTML={{ __html: sanitizeHtml(preview.body) }} />
            ) : (
              <p className="cc-text text-xs whitespace-pre-wrap">{preview.body}</p>
            )}
            {preview.footer && <p className="cc-muted text-[11px]">{preview.footer}</p>}
          </div>
          <p className="cc-muted text-[11px] mt-2">Variables are shown with sample values.</p>
        </Modal>
      )}
      <Toast message={message} onClose={hideToast} />
    </div>
  );
};
