import React, { useState } from 'react';
import { Award, Briefcase, Building, FolderTree, Layers, Network } from 'lucide-react';
import { PageHeader } from '../../components/page/PageHeader';
import { PageBody } from '../../components/page/PageBody';
import { CategoryTabs } from '../../components/page/CategoryTabs';
import { Toast } from '../../components/ui/Toast';
import { useToast } from '../../hooks/useToast';
import { useVisibleTabs } from '../../access/sectionAccess';
import { MasterSection, type FieldDef } from './MasterSection';
import {
  activeNames,
  BANDS,
  departmentStore,
  designationStore,
  jobRoleStore,
  orgCategoryStore,
  verticalStore,
  type Department,
  type Designation,
  type JobRole,
  type OrgCategory,
  type Vertical,
} from './orgStructureStore';

const TABS = [
  { value: 'verticals', label: 'Business Verticals' },
  { value: 'categories', label: 'Category' },
  { value: 'departments', label: 'Department' },
  { value: 'roles', label: 'Job Role' },
  { value: 'designations', label: 'Designation' },
];

const muted = (s: string) => <span className="cc-muted">{s || '—'}</span>;

/** Vertical → Category → Department → Job Role are chained: each one's dropdown only offers what sits under the parent picked above it. */
const verticalOptions = () => activeNames(verticalStore.get());
const categoryOptions = (d: { vertical?: string }) => activeNames(orgCategoryStore.get().filter((c) => c.vertical === d.vertical));
const departmentOptions = (d: { vertical?: string; category?: string }) => activeNames(departmentStore.get().filter((x) => x.vertical === d.vertical && x.category === d.category));

export const OrgStructurePage: React.FC = () => {
  const [tab, setTab] = useState('verticals');
  const tabs = useVisibleTabs('org-structure', TABS);
  const activeTab = tabs.some((t) => t.value === tab) ? tab : tabs[0]?.value ?? '';
  const { message, showToast, hideToast } = useToast(3500);

  const verticalFields: FieldDef<Vertical>[] = [
    { key: 'name', label: 'Vertical name', required: true, placeholder: 'e.g. Healthcare' },
    { key: 'description', label: 'Description', type: 'textarea', maxLength: 200, placeholder: 'What this business vertical covers' },
  ];
  const categoryFields: FieldDef<OrgCategory>[] = [
    { key: 'vertical', label: 'Business vertical', type: 'select', required: true, options: verticalOptions },
    { key: 'name', label: 'Category name', required: true },
    { key: 'description', label: 'Description', type: 'textarea', maxLength: 200 },
  ];
  const departmentFields: FieldDef<Department>[] = [
    { key: 'vertical', label: 'Business vertical', type: 'select', required: true, options: verticalOptions, resets: ['category'] },
    { key: 'category', label: 'Category', type: 'select', required: true, options: categoryOptions, hint: 'Pick a business vertical first' },
    { key: 'name', label: 'Department name', required: true, wide: true },
    { key: 'description', label: 'Description', type: 'textarea', maxLength: 200 },
  ];
  const roleFields: FieldDef<JobRole>[] = [
    { key: 'vertical', label: 'Business vertical', type: 'select', required: true, options: verticalOptions, resets: ['category', 'department'] },
    { key: 'category', label: 'Category', type: 'select', required: true, options: categoryOptions, resets: ['department'], hint: 'Pick a business vertical first' },
    { key: 'department', label: 'Department', type: 'select', required: true, options: departmentOptions, hint: 'Pick a vertical and category first' },
    { key: 'name', label: 'Job role name', required: true },
    { key: 'description', label: 'Description', type: 'textarea', maxLength: 200 },
  ];
  const designationFields: FieldDef<Designation>[] = [
    { key: 'name', label: 'Designation name', required: true },
    { key: 'band', label: 'Band', type: 'select', required: true, options: BANDS },
  ];

  return (
    <div className="flex-1 flex flex-col">
      <PageHeader icon={Network} title="Organization Structure" subtitle="Business verticals, categories, departments, job roles and designations" />
      <PageBody>
        {tabs.length > 0 && <CategoryTabs tabs={tabs} value={activeTab} onChange={setTab} />}

        {activeTab === 'verticals' && (
          <MasterSection<Vertical>
            noun="vertical"
            title="Business verticals"
            subtitle="The top level of the organization tree"
            store={verticalStore}
            idPrefix="BV"
            fields={verticalFields}
            columns={[
              { label: 'Vertical name', render: (r) => <span className="cc-title font-semibold">{r.name}</span>, csv: (r) => r.name },
              { label: 'Description', render: (r) => muted(r.description), csv: (r) => r.description, className: 'max-w-[360px]' },
            ]}
            searchText={(r) => `${r.name} ${r.description}`}
            uniqueKey="name"
            defaults={() => ({ description: '' })}
            icon={Layers}
            addLabel="Add Vertical"
            exportName="business-verticals"
            onToast={showToast}
          />
        )}
        {activeTab === 'categories' && (
          <MasterSection<OrgCategory>
            noun="category"
            title="Categories"
            subtitle="Groups of departments under a business vertical"
            store={orgCategoryStore}
            idPrefix="CT"
            fields={categoryFields}
            columns={[
              { label: 'Category name', render: (r) => <span className="cc-title font-semibold">{r.name}</span>, csv: (r) => r.name },
              { label: 'Business vertical', render: (r) => r.vertical, csv: (r) => r.vertical },
              { label: 'Description', render: (r) => muted(r.description), csv: (r) => r.description, className: 'max-w-[320px]' },
            ]}
            searchText={(r) => `${r.name} ${r.vertical} ${r.description}`}
            filterKeys={['vertical']}
            filterLabels={{ vertical: 'business verticals' }}
            uniqueKey="name"
            uniqueWithin={['vertical']}
            defaults={() => ({ description: '' })}
            icon={FolderTree}
            addLabel="Add Category"
            exportName="categories"
            onToast={showToast}
          />
        )}
        {activeTab === 'departments' && (
          <MasterSection<Department>
            noun="department"
            title="Departments"
            subtitle="Departments sit under a category of a business vertical"
            store={departmentStore}
            idPrefix="DP"
            fields={departmentFields}
            columns={[
              { label: 'Department name', render: (r) => <span className="cc-title font-semibold">{r.name}</span>, csv: (r) => r.name },
              { label: 'Business vertical', render: (r) => r.vertical, csv: (r) => r.vertical },
              { label: 'Category', render: (r) => r.category, csv: (r) => r.category },
              { label: 'Description', render: (r) => muted(r.description), csv: (r) => r.description, className: 'max-w-[280px]' },
            ]}
            searchText={(r) => `${r.name} ${r.vertical} ${r.category} ${r.description}`}
            filterKeys={['vertical', 'category']}
            filterLabels={{ vertical: 'business verticals', category: 'categories' }}
            uniqueKey="name"
            uniqueWithin={['vertical', 'category']}
            defaults={() => ({ description: '' })}
            icon={Building}
            addLabel="Add Department"
            exportName="departments"
            minWidth={900}
            onToast={showToast}
          />
        )}
        {activeTab === 'roles' && (
          <MasterSection<JobRole>
            noun="job role"
            title="Job roles"
            subtitle="Roles sit under a department; candidates and vacancies pick from here"
            store={jobRoleStore}
            idPrefix="JR"
            fields={roleFields}
            columns={[
              { label: 'Job role name', render: (r) => <span className="cc-title font-semibold">{r.name}</span>, csv: (r) => r.name },
              { label: 'Business vertical', render: (r) => r.vertical, csv: (r) => r.vertical },
              { label: 'Category', render: (r) => r.category, csv: (r) => r.category },
              { label: 'Department', render: (r) => r.department, csv: (r) => r.department },
              { label: 'Description', render: (r) => muted(r.description), csv: (r) => r.description, className: 'max-w-[240px]' },
            ]}
            searchText={(r) => `${r.name} ${r.vertical} ${r.category} ${r.department} ${r.description}`}
            filterKeys={['vertical', 'department']}
            filterLabels={{ vertical: 'business verticals', department: 'departments' }}
            uniqueKey="name"
            uniqueWithin={['department']}
            defaults={() => ({ description: '' })}
            icon={Briefcase}
            addLabel="Add Job Role"
            exportName="job-roles"
            minWidth={1000}
            onToast={showToast}
          />
        )}
        {activeTab === 'designations' && (
          <MasterSection<Designation>
            noun="designation"
            title="Designations"
            subtitle="Designation titles with their pay band"
            store={designationStore}
            idPrefix="DG"
            fields={designationFields}
            columns={[
              { label: 'Designation name', render: (r) => <span className="cc-title font-semibold">{r.name}</span>, csv: (r) => r.name },
              { label: 'Band', render: (r) => r.band, csv: (r) => r.band },
            ]}
            searchText={(r) => `${r.name} ${r.band}`}
            filterKeys={['band']}
            filterLabels={{ band: 'bands' }}
            uniqueKey="name"
            defaults={() => ({})}
            icon={Award}
            addLabel="Add Designation"
            exportName="designations"
            onToast={showToast}
          />
        )}
      </PageBody>
      <Toast message={message} onClose={hideToast} />
    </div>
  );
};

