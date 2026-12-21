import React, { useState } from 'react';
import { CategoryTabs } from '../../components/page/CategoryTabs';
import { useVisibleTabs } from '../../access/sectionAccess';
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
  const [selectedSection, setSection] = useState<Section>('entities');
  const [selectedSub, setSub] = useState<Sub>('registrations');
  const sections = useVisibleTabs('legal-entities', SECTIONS);
  const subs = useVisibleTabs('legal-entities', SUBS);
  // A tab hidden for this role falls back to the first visible one; none visible renders no body.
  const section = (sections.some((t) => t.value === selectedSection) ? selectedSection : sections[0]?.value) as Section | undefined;
  const sub = (subs.some((t) => t.value === selectedSub) ? selectedSub : subs[0]?.value) as Sub | undefined;
  return (
    <div className="flex-1 flex flex-col min-w-0">
      <div className="cc-topbar border-b">
        <div className="cc-container">
          <CategoryTabs tabs={sections} value={section ?? ''} onChange={(v) => setSection(v as Section)} selectBelow="md" />
          {section === 'statutory' && sub && <CategoryTabs tabs={subs} value={sub} onChange={(v) => setSub(v as Sub)} selectBelow="md" />}
        </div>
      </div>
      {section === 'entities' && <EntitiesPage />}
      {section === 'statutory' && sub === 'registrations' && <RegistrationsPage />}
      {section === 'statutory' && sub === 'series' && <SeriesPage />}
    </div>
  );
};
