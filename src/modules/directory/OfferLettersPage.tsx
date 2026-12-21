import React, { useState } from 'react';
import type { Candidate } from '../../types/onboarding';
import { OfferLetterOperations } from './OfferLetterOperations';
import { CategoryTabs } from '../../components/page/CategoryTabs';
import { PageHeader } from '../../components/page/PageHeader';
import { PageBody } from '../../components/page/PageBody';
import { FileText } from 'lucide-react';
import { LetterBuilderPanel } from './LetterBuilderPanel';
import { LetterSetupPanel } from '../workspace/TemplateSetupPanels';
import { BulkLetterGenerationPanel } from './BulkLetterGenerationPanel';
import { useVisibleTabs } from '../../access/sectionAccess';

interface OfferLettersPageProps {
  candidates: Candidate[];
  onOpenCandidateProfile: (candidate: Candidate) => void;
}

const TABS = [
  { value: 'letters', label: 'Letters' },
  { value: 'templates', label: 'Templates & Variables' },
  { value: 'setup', label: 'Letter Setup' },
  { value: 'bulk', label: 'Bulk Letter Generation' },
];

/** Stand-alone "Letter Builder" page (opened from the sidebar menu). The Letters tab is the original screen. */
export const OfferLettersPage: React.FC<OfferLettersPageProps> = ({ candidates, onOpenCandidateProfile }) => {
  const [selectedTab, setTab] = useState('letters');
  // Section access: each tab can be hidden per role; a hidden active tab falls back to the first visible one.
  const visibleTabs = useVisibleTabs('offer-letters', TABS);
  const tab = visibleTabs.some((t) => t.value === selectedTab) ? selectedTab : visibleTabs[0]?.value;
  // Tabs sit on the right of each tab's page title (same pattern as KYC Management).
  const headerTabs = <CategoryTabs tabs={visibleTabs} value={tab ?? ''} onChange={setTab} />;
  return (
    <div className="flex-1 flex flex-col">
      {!tab && <PageHeader icon={FileText} title="Letter Builder" subtitle="No sections of this page are available for your role" />}
      {tab === 'letters' && (
        <OfferLetterOperations
          fullCandidateList={candidates}
          headerTabs={headerTabs}
          onOpenCandidate360={(candOrCode) => {
            if (typeof candOrCode === 'string') {
              const found = candidates.find((c) => c.userId === candOrCode || c.id === candOrCode);
              if (found) onOpenCandidateProfile(found);
            } else {
              onOpenCandidateProfile(candOrCode);
            }
          }}
        />
      )}
      {tab === 'templates' && (
        <>
          <PageHeader tabs={headerTabs} icon={FileText} title="Letter Templates & Variables" subtitle="Edit letter templates and the merge fields they can use" />
          <PageBody><LetterBuilderPanel /></PageBody>
        </>
      )}
      {tab === 'setup' && (
        <>
          <PageHeader tabs={headerTabs} icon={FileText} title="Letter Setup" subtitle="Map each letter to its client, signature rule and the email, WhatsApp and SMS sent with it" />
          <PageBody><LetterSetupPanel /></PageBody>
        </>
      )}
      {tab === 'bulk' && (
        <>
          <PageHeader tabs={headerTabs} icon={FileText} title="Bulk Letter Generation" subtitle="Generate many letters and annexures at once from one sheet" />
          <PageBody><BulkLetterGenerationPanel /></PageBody>
        </>
      )}
    </div>
  );
};
