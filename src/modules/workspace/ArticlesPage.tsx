import React, { useState } from 'react';
import { BookOpen, Tags } from 'lucide-react';
import { PageHeader } from '../../components/page/PageHeader';
import { PageBody } from '../../components/page/PageBody';
import { CategoryTabs } from '../../components/page/CategoryTabs';
import { Toast } from '../../components/ui/Toast';
import { useToast } from '../../hooks/useToast';
import { useVisibleTabs } from '../../access/sectionAccess';
import { CLIENT_LIST, LOCATION_LIST } from '../../data/mockOnboardingData';
import { MasterSection, type FieldDef } from './MasterSection';
import { createListStore, today, type MasterStatus } from './listStore';
import { activeNames } from './orgStructureStore';

export interface ArticleCategory { id: string; name: string; description: string; status: MasterStatus }
export interface Article { id: string; title: string; client: string; location: string; category: string; permission: string; employeeType: string; banner: string; attachment: string; visibleForAll: boolean; body: string; createdOn: string; status: MasterStatus }

export const PERMISSIONS = ['All candidates', 'Joined employees only', 'Candidates yet to join', 'Internal users only'];
const ALL_CLIENTS = 'All clients';
const ALL_LOCATIONS = 'All locations';

export const articleCategoryStore = createListStore<ArticleCategory>([
  { id: 'AC-0001', name: 'Company Policies', description: '', status: 'Active' },
  { id: 'AC-0002', name: 'Onboarding Guides', description: '', status: 'Active' },
  { id: 'AC-0003', name: 'Benefits & Insurance', description: '', status: 'Active' },
  { id: 'AC-0004', name: 'Announcements', description: '', status: 'Active' },
]);

export const articleStore = createListStore<Article>([
  { id: 'AR-0001', title: 'How to complete your KYC in 5 minutes', client: ALL_CLIENTS, location: ALL_LOCATIONS, category: 'Onboarding Guides', permission: 'Candidates yet to join', employeeType: 'Permanent', banner: '', attachment: '', visibleForAll: false, body: 'Keep your Aadhaar, PAN and a cancelled cheque ready. Upload clear photos and wait for the instant verification.', createdOn: '2026-11-18', status: 'Active' },
  { id: 'AR-0002', title: 'Leave and attendance policy', client: 'Tata Consultancy Services', location: ALL_LOCATIONS, category: 'Company Policies', permission: 'Joined employees only', employeeType: 'Permanent', banner: '', attachment: '', visibleForAll: false, body: 'Leave is applied from the app and approved by your reporting manager. Attendance cycles close on the 25th.', createdOn: '2026-11-02', status: 'Active' },
  { id: 'AR-0003', title: 'Group insurance: what is covered', client: ALL_CLIENTS, location: ALL_LOCATIONS, category: 'Benefits & Insurance', permission: 'Joined employees only', employeeType: 'Permanent', banner: '', attachment: '', visibleForAll: false, body: 'Medical cover starts from your date of joining. Add dependants within 30 days.', createdOn: '2026-10-21', status: 'Active' },
  { id: 'AR-0004', title: 'Office closed on 25 December', client: 'Flipkart Internet Pvt Ltd', location: 'Bangalore - Whitefield', category: 'Announcements', permission: 'All candidates', employeeType: 'Permanent', banner: '', attachment: '', visibleForAll: false, body: 'All Flipkart Bangalore sites are closed on 25 December for Christmas.', createdOn: '2026-12-01', status: 'Inactive' },
]);

const ARTICLE_TABS = [{ value: 'articles', label: 'Article List' }, { value: 'categories', label: 'Article Category' }];

export const ArticlesPage: React.FC = () => {
  const [tab, setTab] = useState('articles');
  const tabs = useVisibleTabs('articles', ARTICLE_TABS);
  const activeTab = tabs.some((t) => t.value === tab) ? tab : tabs[0]?.value ?? '';
  const { message, showToast, hideToast } = useToast(3500);

  const articleFields: FieldDef<Article>[] = [
    { key: 'title', label: 'Article title', required: true, wide: true, maxLength: 140 },
    { key: 'client', label: 'Client', type: 'select', required: true, options: [ALL_CLIENTS, ...CLIENT_LIST] },
    { key: 'location', label: 'Location', type: 'select', required: true, options: [ALL_LOCATIONS, ...LOCATION_LIST] },
    { key: 'category', label: 'Category', type: 'select', required: true, options: () => activeNames(articleCategoryStore.get()) },
    { key: 'permission', label: 'Who can read it', type: 'select', required: true, options: PERMISSIONS },
    { key: 'employeeType', label: 'Type of employee', type: 'select', required: true, options: ['Permanent', 'Contract', 'All employees'] },
    { key: 'banner', label: 'Article banner (file name)', placeholder: 'Optional, e.g. banner.png' },
    { key: 'attachment', label: 'Attachment (file name)', placeholder: 'Optional, e.g. policy.pdf' },
    { key: 'body', label: 'Article content', type: 'textarea', required: true, maxLength: 2000, placeholder: 'Write the article text' },
  ];
  const categoryFields: FieldDef<ArticleCategory>[] = [
    { key: 'name', label: 'Title', required: true, wide: true },
    { key: 'description', label: 'Category description', type: 'textarea', maxLength: 200 },
  ];

  return (
    <div className="flex-1 flex flex-col">
      <PageHeader icon={BookOpen} title="Articles" subtitle="Knowledge articles shown to candidates and employees, by client and location" />
      <PageBody>
        {tabs.length > 0 && <CategoryTabs tabs={tabs} value={activeTab} onChange={setTab} />}
        {activeTab === 'articles' ? (
          <MasterSection<Article>
            noun="article"
            title="Article manager"
            subtitle="Publish an article for one client and location, or for everyone"
            store={articleStore}
            idPrefix="AR"
            fields={articleFields}
            columns={[
              { label: 'Article title', render: (r) => <span className="cc-title font-semibold">{r.title}</span>, csv: (r) => r.title, className: 'max-w-[280px]' },
              { label: 'Client', render: (r) => r.client, csv: (r) => r.client },
              { label: 'Location', render: (r) => r.location, csv: (r) => r.location },
              { label: 'Category', render: (r) => r.category, csv: (r) => r.category },
              { label: 'Permission', render: (r) => r.permission, csv: (r) => r.permission },
              { label: 'Employee type', render: (r) => r.employeeType, csv: (r) => r.employeeType },
            ]}
            searchText={(r) => `${r.title} ${r.client} ${r.location} ${r.category} ${r.body}`}
            filterKeys={['category', 'permission']}
            filterLabels={{ category: 'categories', permission: 'permissions' }}
            uniqueKey="title"
            defaults={() => ({ createdOn: today(), visibleForAll: false })}
            icon={BookOpen}
            addLabel="Add Article"
            exportName="articles"
            minWidth={980}
            onToast={showToast}
          />
        ) : activeTab === 'categories' ? (
          <MasterSection<ArticleCategory>
            noun="category"
            title="Article categories"
            subtitle="Categories used to group articles"
            store={articleCategoryStore}
            idPrefix="AC"
            fields={categoryFields}
            columns={[{ label: 'Blog category name', render: (r) => <span className="cc-title font-semibold">{r.name}</span>, csv: (r) => r.name }, { label: 'Description', render: (r) => <span className="cc-muted">{r.description || '—'}</span>, csv: (r) => r.description }]}
            searchText={(r) => r.name}
            uniqueKey="name"
            defaults={() => ({ description: '' })}
            icon={Tags}
            addLabel="Add Category"
            exportName="article-categories"
            onToast={showToast}
          />
        ) : null}
      </PageBody>
      <Toast message={message} onClose={hideToast} />
    </div>
  );
};
