import React, { useState } from 'react';
import { Library } from 'lucide-react';
import { PageHeader } from '../../components/page/PageHeader';
import { PageBody } from '../../components/page/PageBody';
import { CategoryTabs } from '../../components/page/CategoryTabs';
import { Toast } from '../../components/ui/Toast';
import { useToast } from '../../hooks/useToast';
import { useVisibleTabs } from '../../access/sectionAccess';
import { MasterSection, type FieldDef } from './MasterSection';
import { createListStore, today, type MasterStatus } from './listStore';

export interface KnowledgeEntry { id: string; title: string; body: string; updatedOn: string; status: MasterStatus }

export const uanKnowledgeStore = createListStore<KnowledgeEntry>([
  { id: 'KB-0001', title: 'What is a UAN and who needs one', body: 'The Universal Account Number is a 12-digit number that stays with an employee for life. Every employee covered by PF needs one; a new job adds a member id under the same UAN.', updatedOn: '2026-11-10', status: 'Active' },
  { id: 'KB-0002', title: 'Candidate already has a UAN', body: 'Ask for the existing UAN during onboarding and verify it against the candidate name. Do not generate a second UAN.', updatedOn: '2026-11-10', status: 'Active' },
  { id: 'KB-0003', title: 'Candidate has no UAN', body: 'Mark the candidate as a new PF member. The UAN is generated after the first PF contribution and then updated with the UAN Bulk Update.', updatedOn: '2026-11-12', status: 'Active' },
]);

export const esicKnowledgeStore = createListStore<KnowledgeEntry>([
  { id: 'KE-0001', title: 'Who is covered by ESIC', body: 'ESIC applies to employees earning a gross of 21,000 rupees a month or less. Above this wage the employee is not covered.', updatedOn: '2026-11-10', status: 'Active' },
  { id: 'KE-0002', title: 'Getting an ESIC number', body: 'An ESIC number is generated after joining for covered employees. Update it in bulk with the ESIC Bulk Update once issued.', updatedOn: '2026-11-14', status: 'Active' },
]);

const fieldsFor = (topic: 'UAN' | 'ESIC'): FieldDef<KnowledgeEntry>[] => [
  { key: 'title', label: 'Title', required: true, wide: true, maxLength: 140 },
  { key: 'body', label: `${topic} guidance`, type: 'textarea', required: true, maxLength: 1500, placeholder: 'Write the guidance shown to the onboarding team' },
];

const TopicList: React.FC<{ topic: 'UAN' | 'ESIC'; onToast: (m: string) => void }> = ({ topic, onToast }) => (
  <MasterSection<KnowledgeEntry>
    key={topic}
    noun={`${topic} article`}
    title={`${topic} knowledge base`}
    subtitle={`Guidance the onboarding team uses for ${topic} questions`}
    store={topic === 'UAN' ? uanKnowledgeStore : esicKnowledgeStore}
    idPrefix={topic === 'UAN' ? 'KB' : 'KE'}
    fields={fieldsFor(topic)}
    columns={[
      { label: 'Title', render: (r) => <span className="cc-title font-semibold">{r.title}</span>, csv: (r) => r.title, className: 'max-w-[280px]' },
      { label: 'Guidance', render: (r) => <span className="cc-muted line-clamp-2">{r.body}</span>, csv: (r) => r.body, className: 'max-w-[420px]' },
      { label: 'Updated on', render: (r) => r.updatedOn, csv: (r) => r.updatedOn },
    ]}
    searchText={(r) => `${r.title} ${r.body}`}
    uniqueKey="title"
    defaults={() => ({ updatedOn: today() })}
    icon={Library}
    addLabel={`Add ${topic} Article`}
    exportName={`knowledge-base-${topic.toLowerCase()}`}
    minWidth={860}
    onToast={onToast}
  />
);

const KB_TABS = [{ value: 'UAN', label: 'UAN' }, { value: 'ESIC', label: 'ESIC' }];

/** Knowledge Base (Dev HRMS: Knowledge Base > UAN / ESIC): reference guidance for the onboarding team. */
export const KnowledgeBasePage: React.FC = () => {
  const [tab, setTab] = useState<'UAN' | 'ESIC'>('UAN');
  const tabs = useVisibleTabs('knowledge-base', KB_TABS);
  const activeTab = (tabs.some((t) => t.value === tab) ? tab : tabs[0]?.value) as 'UAN' | 'ESIC' | undefined;
  const { message, showToast, hideToast } = useToast(3500);
  return (
    <div className="flex-1 flex flex-col">
      <PageHeader icon={Library} title="Knowledge Base" subtitle="UAN and ESIC guidance for the onboarding team" />
      <PageBody>
        {activeTab && <CategoryTabs tabs={tabs} value={activeTab} onChange={(v) => setTab(v as 'UAN' | 'ESIC')} />}
        {activeTab && <TopicList topic={activeTab} onToast={showToast} />}
      </PageBody>
      <Toast message={message} onClose={hideToast} />
    </div>
  );
};
