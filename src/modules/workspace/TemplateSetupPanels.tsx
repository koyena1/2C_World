import React, { useState } from 'react';
import { Eye, FileCog, IdCard } from 'lucide-react';
import { Toast } from '../../components/ui/Toast';
import { useToast } from '../../hooks/useToast';
import { CLIENT_LIST, LOCATION_LIST } from '../../data/mockOnboardingData';
import { Chip } from '../dashboard/command-center/shared';
import { ActionBtn, Modal } from '../clients/ClientUi';
import { MasterSection, type FieldDef } from './MasterSection';
import { createListStore, today, type MasterStatus } from './listStore';
import { emailStore, smsStore, whatsappStore } from './NotificationsPage';
import { activeNames, jobRoleStore } from './orgStructureStore';

/* ------------------------- Letter template setup ------------------------- */

export interface LetterSetup { id: string; category: string; docName: string; client: string; location: string; jobRole: string; emailTemplate: string; whatsappTemplate: string; smsTemplate: string; signatureRequired: string; usedFor: string; annexureFile: string; status: MasterStatus }

export const letterSetupStore = createListStore<LetterSetup>([
  { id: 'LS-0001', category: 'Offer Letter', docName: 'TCS Offer Letter FY27', client: 'Tata Consultancy Services', location: 'Bangalore - Whitefield', jobRole: 'Software Engineer', emailTemplate: 'Your offer letter from {{client_name}}', whatsappTemplate: 'offer_letter_ready', smsTemplate: '', signatureRequired: 'Yes', usedFor: 'Includes Annexure', annexureFile: 'tcs-annexure.xlsx', status: 'Active' },
  { id: 'LS-0002', category: 'Bulk Offer Letter', docName: 'Flipkart Bulk Offer', client: 'Flipkart Internet Pvt Ltd', location: '', jobRole: '', emailTemplate: 'Your offer letter from {{client_name}}', whatsappTemplate: '', smsTemplate: '', signatureRequired: 'Yes', usedFor: '', annexureFile: '', status: 'Active' },
  { id: 'LS-0003', category: 'Other Letter', docName: 'Salary Appraisal Letter', client: 'Tata Consultancy Services', location: '', jobRole: '', emailTemplate: '', whatsappTemplate: 'offer_letter_ready', smsTemplate: '', signatureRequired: 'No', usedFor: 'Includes Annexure', annexureFile: '', status: 'Inactive' },
]);

export const LetterSetupPanel: React.FC = () => {
  const { message, showToast, hideToast } = useToast(3500);
  const fields: FieldDef<LetterSetup>[] = [
    { key: 'category', label: 'Letter category', type: 'select', required: true, options: ['Other Letter', 'Offer Letter', 'Bulk Offer Letter'] },
    { key: 'docName', label: 'Doc name', required: true },
    { key: 'client', label: 'Client name', type: 'select', required: true, options: CLIENT_LIST },
    { key: 'location', label: 'Client location', type: 'select', options: LOCATION_LIST },
    { key: 'jobRole', label: 'Job role', type: 'select', options: () => activeNames(jobRoleStore.get()) },
    { key: 'emailTemplate', label: 'Email template', type: 'select', options: () => emailStore.get().filter((e) => e.status === 'Active').map((e) => e.subject) },
    { key: 'whatsappTemplate', label: 'WhatsApp template', type: 'select', options: () => whatsappStore.get().filter((e) => e.status === 'Active').map((e) => e.templateName) },
    { key: 'smsTemplate', label: 'SMS template', type: 'select', options: () => smsStore.get().filter((e) => e.status === 'Active').map((e) => e.templateId) },
    { key: 'signatureRequired', label: 'Signature required', type: 'select', required: true, options: ['Yes', 'No'] },
    { key: 'usedFor', label: 'Used for', type: 'select', options: ['Includes Annexure'] },
    { key: 'annexureFile', label: 'Annexure file (file name)', placeholder: 'Needed when used for annexure, e.g. annexure.xlsx' },
  ];
  return (
    <>
      <MasterSection<LetterSetup>
        noun="letter template"
        title="Letter template setup"
        subtitle="Which letter goes with which client, and the email, WhatsApp and SMS sent with it"
        store={letterSetupStore}
        idPrefix="LS"
        fields={fields}
        columns={[
          { label: 'Client name', render: (r) => r.client, csv: (r) => r.client },
          { label: 'Letter name', render: (r) => <span className="cc-title font-semibold">{r.docName}</span>, csv: (r) => r.docName },
          { label: 'Letter type', render: (r) => <Chip tone={r.category === 'Offer Letter' ? 'info' : r.category === 'Bulk Offer Letter' ? 'violet' : 'muted'}>{r.category}</Chip>, csv: (r) => r.category },
          { label: 'Sent with', render: (r) => <span className="cc-muted">{[r.emailTemplate && 'Email', r.whatsappTemplate && 'WhatsApp', r.smsTemplate && 'SMS'].filter(Boolean).join(', ') || '—'}</span>, csv: (r) => [r.emailTemplate && 'Email', r.whatsappTemplate && 'WhatsApp', r.smsTemplate && 'SMS'].filter(Boolean).join('; ') },
          { label: 'Signature', render: (r) => r.signatureRequired, csv: (r) => r.signatureRequired },
        ]}
        searchText={(r) => `${r.docName} ${r.client} ${r.category} ${r.jobRole}`}
        filterKeys={['category', 'client']}
        filterLabels={{ category: 'letter types', client: 'clients' }}
        uniqueKey="docName"
        uniqueWithin={['client']}
        defaults={() => ({})}
        icon={FileCog}
        addLabel="Add New Template"
        exportName="letter-templates"
        minWidth={900}
        onToast={showToast}
      />
      <Toast message={message} onClose={hideToast} />
    </>
  );
};

/* ------------------------- ID card templates ------------------------- */

export interface IdCardTemplate { id: string; name: string; size: string; client: string; borderColor: string; borderInset: string; borderOutset: string; margin: string; padding: string; background: string; createdOn: string; status: MasterStatus }
export const idTemplateStore = createListStore<IdCardTemplate>([
  { id: 'IT-0001', name: 'TCS Standard Card', size: 'Default (3.5 x 2 inches)', client: 'Tata Consultancy Services', borderColor: '#1d4ed8', borderInset: '2', borderOutset: '0', margin: '4', padding: '3', background: 'tcs-bg.png', createdOn: '2026-10-12', status: 'Active' },
  { id: 'IT-0002', name: 'Flipkart Vertical Badge', size: 'Vertical (2 x 3.5 inches)', client: 'Flipkart Internet Pvt Ltd', borderColor: '#f59e0b', borderInset: '1', borderOutset: '1', margin: '3', padding: '3', background: '', createdOn: '2026-11-04', status: 'Active' },
  { id: 'IT-0003', name: 'HDFC Custom Pass', size: 'Custom Size', client: 'HDFC Bank Ltd', borderColor: '#dc2626', borderInset: '2', borderOutset: '0', margin: '5', padding: '4', background: '', createdOn: '2026-11-20', status: 'Inactive' },
]);

const mm = (v: string) => `${Number(v) || 0}mm`;

export const IdCardTemplatesPanel: React.FC = () => {
  const { message, showToast, hideToast } = useToast(3500);
  const [preview, setPreview] = useState<IdCardTemplate | null>(null);
  const num = (key: 'borderInset' | 'borderOutset' | 'margin' | 'padding', label: string): FieldDef<IdCardTemplate> => ({ key, label, type: 'number', placeholder: '0', maxLength: 3 });
  const fields: FieldDef<IdCardTemplate>[] = [
    { key: 'size', label: 'Template selection', type: 'select', required: true, options: ['Default (3.5 x 2 inches)', 'Vertical (2 x 3.5 inches)', 'Custom Size'] },
    { key: 'name', label: 'Template name', required: true },
    { key: 'client', label: 'Select client', type: 'select', required: true, options: CLIENT_LIST },
    { key: 'borderColor', label: 'Border color (hex)', placeholder: '#1d4ed8', required: true, hint: 'e.g. #1d4ed8' },
    num('borderInset', 'Border inset (mm)'),
    num('borderOutset', 'Border outset (mm)'),
    num('margin', 'Margin (mm)'),
    num('padding', 'Padding (mm)'),
    { key: 'background', label: 'Background (file name)', placeholder: 'Optional, e.g. background.png', wide: true },
  ];
  return (
    <>
      <MasterSection<IdCardTemplate>
        noun="ID card template"
        title="ID card templates"
        subtitle="Card size, border and spacing per client"
        store={idTemplateStore}
        idPrefix="IT"
        fields={fields}
        columns={[
          { label: 'Template name', render: (r) => <span className="cc-title font-semibold">{r.name}</span>, csv: (r) => r.name },
          { label: 'Client', render: (r) => r.client, csv: (r) => r.client },
          { label: 'Size', render: (r) => r.size, csv: (r) => r.size },
          { label: 'Border', render: (r) => <span className="inline-flex items-center gap-1.5"><span className="w-3 h-3 rounded-sm border" style={{ background: r.borderColor }} />{r.borderColor}</span>, csv: (r) => r.borderColor },
        ]}
        searchText={(r) => `${r.name} ${r.client} ${r.size}`}
        filterKeys={['client']}
        filterLabels={{ client: 'clients' }}
        uniqueKey="name"
        uniqueWithin={['client']}
        defaults={() => ({ createdOn: today() })}
        icon={IdCard}
        addLabel="Add New Template"
        exportName="id-card-templates"
        extraActions={(r) => <ActionBtn icon={<Eye className="w-3.5 h-3.5" />} label="Preview" tone="info" onClick={() => setPreview(r)} />}
        onToast={showToast}
      />
      {preview && (
        <Modal title={preview.name} subtitle={`${preview.client} · ${preview.size}`} icon={<IdCard className="w-4 h-4" />} onClose={() => setPreview(null)} footer={<button type="button" className="cc-btn cc-btn-secondary" onClick={() => setPreview(null)}>Close</button>}>
          <div className="flex justify-center py-3">
            <div className="bg-white text-slate-800 shadow max-w-full" style={{ width: preview.size.startsWith('Vertical') ? 190 : 320, height: preview.size.startsWith('Vertical') ? 320 : 190, padding: mm(preview.margin), border: `${Math.max(1, Number(preview.borderInset) + Number(preview.borderOutset))}px solid ${/^#[0-9a-f]{3,8}$/i.test(preview.borderColor) ? preview.borderColor : '#64748b'}` }}>
              <div style={{ padding: mm(preview.padding) }} className="h-full flex flex-col items-center justify-center text-center">
                <div className="w-14 h-14 rounded-full bg-slate-200 mb-2" />
                <p className="font-bold text-sm">Priya Sharma</p>
                <p className="text-[11px] text-slate-500">2C-2026-8941 · Software Engineer</p>
                <p className="text-[10px] text-slate-400 mt-1">{preview.client}</p>
              </div>
            </div>
          </div>
        </Modal>
      )}
      <Toast message={message} onClose={hideToast} />
    </>
  );
};
