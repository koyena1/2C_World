import React from 'react';
import { Handshake } from 'lucide-react';
import { PageHeader } from '../../components/page/PageHeader';
import { PageBody } from '../../components/page/PageBody';
import { Toast } from '../../components/ui/Toast';
import { useToast } from '../../hooks/useToast';
import { AccessSection } from '../../access/sectionAccess';
import { MasterSection, type FieldDef } from './MasterSection';
import { createListStore, type MasterStatus } from './listStore';

export interface Partner { id: string; code: string; name: string; firstName: string; lastName: string; contactEmail: string; contactPhone: string; status: MasterStatus }

export const partnerStore = createListStore<Partner>([
  { id: 'PR-0001', code: 'PRT001', name: 'TalentBridge Consulting', firstName: 'Rohan', lastName: 'Kapoor', contactEmail: 'ops@talentbridge.example', contactPhone: '9800011122', status: 'Active' },
  { id: 'PR-0002', code: 'PRT002', name: 'Skyline Manpower Services', firstName: 'Neha', lastName: 'Bansal', contactEmail: 'hello@skylinemanpower.example', contactPhone: '9800033344', status: 'Active' },
  { id: 'PR-0003', code: 'PRT003', name: 'Nexus Recruitment Partners', firstName: 'Imran', lastName: 'Sheikh', contactEmail: 'team@nexusrp.example', contactPhone: '9800055566', status: 'Active' },
  { id: 'PR-0004', code: 'PRT004', name: 'BlueOak Staffing', firstName: 'Lisa', lastName: 'Thomas', contactEmail: 'admin@blueoak.example', contactPhone: '9800077788', status: 'Inactive' },
]);

const FIELDS: FieldDef<Partner>[] = [
  { key: 'code', label: 'Partner code', required: true, placeholder: 'e.g. PRT005', maxLength: 12, hint: 'Unique; shown on candidates sourced through this partner' },
  { key: 'name', label: 'Partner name', required: true },
  { key: 'firstName', label: 'Partner first name', required: true },
  { key: 'lastName', label: 'Partner last name', required: true },
  { key: 'contactEmail', label: 'Contact email', placeholder: 'name@company.com' },
  { key: 'contactPhone', label: 'Contact phone', placeholder: '10-digit mobile', maxLength: 10 },
];

export const PartnersPage: React.FC = () => {
  const { message, showToast, hideToast } = useToast(3500);
  return (
    <div className="flex-1 flex flex-col">
      <PageHeader icon={Handshake} title="Partner" subtitle="Recruitment and staffing partners that source candidates" />
      <PageBody>
        <AccessSection view="partners" id="partner-list">
        <MasterSection<Partner>
          noun="partner"
          title="Partner list"
          subtitle="Add, edit and activate or deactivate partners"
          store={partnerStore}
          idPrefix="PR"
          fields={FIELDS}
          columns={[
            { label: 'Partner code', render: (r) => <span className="tabular-nums font-semibold cc-title">{r.code}</span>, csv: (r) => r.code },
            { label: 'Partner name', render: (r) => r.name, csv: (r) => r.name },
            { label: 'Contact person', render: (r) => `${r.firstName} ${r.lastName}`, csv: (r) => `${r.firstName} ${r.lastName}` },
            { label: 'Contact', render: (r) => <span className="cc-muted">{[r.contactEmail, r.contactPhone].filter(Boolean).join(' · ') || '—'}</span>, csv: (r) => `${r.contactEmail} ${r.contactPhone}`.trim() },
          ]}
          searchText={(r) => `${r.code} ${r.name} ${r.firstName} ${r.lastName} ${r.contactEmail}`}
          uniqueKey="name"
          defaults={() => ({ contactEmail: '', contactPhone: '' })}
          icon={Handshake}
          addLabel="Add New Partner"
          exportName="partners"
          onToast={showToast}
        />
        </AccessSection>
      </PageBody>
      <Toast message={message} onClose={hideToast} />
    </div>
  );
};
