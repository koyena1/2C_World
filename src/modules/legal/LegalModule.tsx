import React, { useState } from 'react';
import { CategoryTabs } from '../../components/page/CategoryTabs';
import { EntitiesPage } from './EntitiesPage';
import { RegistrationsPage } from './RegistrationsPage';
import { SeriesPage } from './SeriesPage';

type Section = 'entities' | 'statutory';
type Sub = 'registrations' | 'series';

const SECTIONS = [
  { value: 'entities', label: 'Entity & Tax IDs' },
  { value: 'statutory', label: 'Statutory IDs & Invoice Series' },
];
const SUBS = [
  { value: 'registrations', label: 'Statutory Registrations' },
  { value: 'series', label: 'Invoice Series' },
];

/** Legal & Tax Entities: UI-08 (Entity & Tax IDs) and UI-09 (Statutory IDs & Invoice Series). */
export const LegalModule: React.FC = () => {
  const [section, setSection] = useState<Section>('entities');
  const [sub, setSub] = useState<Sub>('registrations');
  return (
    <div className="flex-1 flex flex-col min-w-0">
      <div className="cc-topbar border-b">
        <div className="cc-container">
          <CategoryTabs tabs={SECTIONS} value={section} onChange={(v) => setSection(v as Section)} selectBelow="md" />
          {section === 'statutory' && <CategoryTabs tabs={SUBS} value={sub} onChange={(v) => setSub(v as Sub)} selectBelow="md" />}
        </div>
      </div>
      {section === 'entities' && <EntitiesPage />}
      {section === 'statutory' && sub === 'registrations' && <RegistrationsPage />}
      {section === 'statutory' && sub === 'series' && <SeriesPage />}
    </div>
  );
};
