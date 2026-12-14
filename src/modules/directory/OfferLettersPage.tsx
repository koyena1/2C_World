import React, { useState } from 'react';
import type { Candidate } from '../../types/onboarding';
import { OfferLetterOperations } from './OfferLetterOperations';
import { CategoryTabs } from '../../components/page/CategoryTabs';
import { PageHeader } from '../../components/page/PageHeader';
import { PageBody } from '../../components/page/PageBody';
import { FileText } from 'lucide-react';
import { LetterBuilderPanel } from './LetterBuilderPanel';
import { LetterApprovalsPanel } from './LetterApprovalsPanel';
import { LetterSetupPanel } from '../workspace/TemplateSetupPanels';
import { BulkLetterGenerationPanel } from './BulkLetterGenerationPanel';

interface OfferLettersPageProps {
  candidates: Candidate[];
  onOpenCandidateProfile: (candidate: Candidate) => void;
}

const TABS = [
  { value: 'letters', label: 'Letters' },
  { value: 'templates', label: 'Templates & Variables' },
  { value: 'approvals', label: 'Letter Approvals' },
  { value: 'setup', label: 'Letter Setup' },
  { value: 'bulk', label: 'Bulk Letter Generation' },
];

/** Stand-alone "Letter Builder" page (opened from the sidebar menu). The Letters tab is the original screen. */
export const OfferLettersPage: React.FC<OfferLettersPageProps> = ({ candidates, onOpenCandidateProfile }) => {
  const [tab, setTab] = useState('letters');
  return (
    <div className="flex-1 flex flex-col">
      <div className="cc-container pt-3">
        <CategoryTabs tabs={TABS} value={tab} onChange={setTab} />
      </div>
      {tab === 'letters' && (
        <OfferLetterOperations
          fullCandidateList={candidates}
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
          <PageHeader icon={FileText} title="Letter Templates & Variables" subtitle="Edit letter templates and the merge fields they can use" />
          <PageBody><LetterBuilderPanel /></PageBody>
        </>
      )}
      {tab === 'setup' && (
        <>
          <PageHeader icon={FileText} title="Letter Setup" subtitle="Map each letter to its client, signature rule and the email, WhatsApp and SMS sent with it" />
          <PageBody><LetterSetupPanel /></PageBody>
        </>
      )}
      {tab === 'bulk' && (
        <>
          <PageHeader icon={FileText} title="Bulk Letter Generation" subtitle="Generate many letters and annexures at once from one sheet" />
          <PageBody><BulkLetterGenerationPanel /></PageBody>
        </>
      )}
      {tab === 'approvals' && (
        <>
          <PageHeader icon={FileText} title="Letter Approvals" subtitle="Employee acceptance of Offer, Extension and Hike letters" />
          <PageBody><LetterApprovalsPanel /></PageBody>
        </>
      )}
    </div>
  );
};
