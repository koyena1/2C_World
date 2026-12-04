import React, { useState } from 'react';
import { BadgeCheck, ClipboardList, Plus, ShieldAlert, X } from 'lucide-react';
import { CategoryTabs } from '../../components/page/CategoryTabs';
import { SelectMenu } from '../../components/ui/SelectMenu';
import { useRole } from '../../context/RoleContext';
import {
  RECOMMENDATIONS,
  TEMPLATE_STATUSES,
  type ComplianceDefault,
  type DefaultBasis,
  type Industry,
  type IndustryTemplate,
  type OnboardingDefaults,
  type Recommendation,
  type SafetyDefaults,
  type StatutoryDefault,
  type TemplateStatus,
} from '../../data/mockClientData';
import { blankTemplate } from '../../data/industryTemplateDefaults';
import { cn } from '../../utils/cn';
import { BGV_CHECK_LABEL, BGV_CHECK_TYPES } from '../compliance/complianceStore';
import { useDocumentRules } from '../hr-ops/documentRulesStore';
import { REGISTRATION_TYPES } from '../legal/legalData';
import { Field, FormError, Modal, StatusChip } from './ClientUi';
import { canManageTemplates, canVerifyDefaults, industryTemplateService } from './industryTemplateStore';

/* ---------------- small pieces ---------------- */

/** "Suggested" (someone configured it, nobody has confirmed it officially) vs "Verified" (has an official reference). */
export const BasisChip: React.FC<{ basis: DefaultBasis; sourceRef?: string }> = ({ basis, sourceRef }) =>
  basis === 'Verified' ? (
    <span className="tone-good tone-chip rounded-full px-2 py-0.5 text-[10px] font-semibold inline-flex items-center gap-1" title={sourceRef}>
      <BadgeCheck className="w-3 h-3" /> Verified{sourceRef ? ` · ${sourceRef}` : ''}
    </span>
  ) : (
    <span className="tone-warn tone-chip rounded-full px-2 py-0.5 text-[10px] font-semibold inline-flex items-center gap-1" title="A starting suggestion. It has not been checked against an official source.">
      <ShieldAlert className="w-3 h-3" /> Suggested · not officially verified
    </span>
  );

export const SuggestedNotice: React.FC = () => (
  <div className="tone-warn tone-chip rounded-lg px-3 py-2 text-[11px] flex items-start gap-2" data-testid="suggested-notice">
    <ShieldAlert className="w-3.5 h-3.5 mt-0.5 shrink-0" />
    <span>
      These are <strong>suggested defaults</strong> set up by your team, not official statutory rules. A line becomes <strong>Verified</strong> only when an Admin records an official reference (notification, circular or portal link). Actual PF, ESIC and GMC rules are configured in Compliance and Assets &amp; Insurance, and a client's own configuration always overrides these defaults.
    </span>
  </div>
);

export const TemplateStatusChip: React.FC<{ template?: IndustryTemplate | null }> = ({ template }) =>
  template ? <StatusChip status={template.status} /> : <span className="cc-muted text-[11px]">Not set up</span>;

/** A list of short text items with add and remove. `suggestions` are one-click additions. */
export const ListEditor: React.FC<{ label: string; items: string[]; onChange: (v: string[]) => void; suggestions?: readonly string[]; placeholder?: string; disabled?: boolean }> = ({ label, items, onChange, suggestions = [], placeholder, disabled }) => {
  const [draft, setDraft] = useState('');
  const add = (v: string) => {
    const t = v.trim();
    if (!t || items.some((x) => x.toLowerCase() === t.toLowerCase())) return;
    onChange([...items, t]);
    setDraft('');
  };
  const left = suggestions.filter((s) => !items.some((x) => x.toLowerCase() === s.toLowerCase()));
  return (
    <div className="space-y-2" data-list={label}>
      <p className="cc-title text-xs font-semibold">{label}</p>
      <div className="flex flex-wrap gap-1.5">
        {items.length === 0 && <span className="cc-muted text-[11px]">None listed.</span>}
        {items.map((it) => (
          <span key={it} className="tone-info tone-chip rounded-full pl-2.5 pr-1 py-0.5 text-[11px] inline-flex items-center gap-1">
            {it}
            {!disabled && (
              <button type="button" aria-label={`Remove ${it}`} onClick={() => onChange(items.filter((x) => x !== it))} className="p-0.5 rounded-full hover:opacity-70">
                <X className="w-3 h-3" />
              </button>
            )}
          </span>
        ))}
      </div>
      {!disabled && (
        <>
          <div className="flex gap-2">
            <input
              className="cc-input"
              aria-label={`Add ${label}`}
              value={draft}
              maxLength={90}
              placeholder={placeholder ?? 'Type and press Enter'}
              onChange={(e) => setDraft(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter') {
                  e.preventDefault();
                  add(draft);
                }
              }}
            />
            <button type="button" className="cc-btn cc-btn-secondary shrink-0" onClick={() => add(draft)} aria-label={`Add to ${label}`}>
              <Plus className="w-3.5 h-3.5" /> Add
            </button>
          </div>
          {left.length > 0 && (
            <div className="flex flex-wrap gap-1">
              {left.slice(0, 8).map((s) => (
                <button key={s} type="button" onClick={() => add(s)} className="cc-btn cc-btn-secondary !h-6 !px-2 !text-[10px]" title="Add this suggestion">
                  + {s}
                </button>
              ))}
            </div>
          )}
        </>
      )}
    </div>
  );
};

/** Statutory requirement rows: label, Suggested / Verified and the official reference. */
export const StatutoryEditor: React.FC<{ items: StatutoryDefault[]; onChange: (v: StatutoryDefault[]) => void; canVerify: boolean; disabled?: boolean }> = ({ items, onChange, canVerify, disabled }) => {
  const [draft, setDraft] = useState('');
  const add = (label: string) => {
    const t = label.trim();
    if (!t || items.some((x) => x.label.toLowerCase() === t.toLowerCase())) return;
    onChange([...items, { id: `st-${Date.now().toString(36)}${items.length}`, label: t, basis: 'Suggested', sourceRef: '' }]);
    setDraft('');
  };
  const set = (id: string, patch: Partial<StatutoryDefault>) => onChange(items.map((x) => (x.id === id ? { ...x, ...patch } : x)));
  return (
    <div className="space-y-2" data-list="Statutory requirements">
      <p className="cc-title text-xs font-semibold">Applicable statutory requirements</p>
      {items.length === 0 && <p className="cc-muted text-[11px]">None listed.</p>}
      {items.map((s) => (
        <div key={s.id} className="cc-card p-2.5 grid grid-cols-1 sm:grid-cols-[1fr_170px_1fr_auto] gap-2 items-center" data-statutory={s.label}>
          <span className="cc-title text-xs font-medium break-words">{s.label}</span>
          <SelectMenu className="cc-input" aria-label={`Basis for ${s.label}`} value={s.basis} disabled={disabled || !canVerify} onChange={(e) => set(s.id, { basis: e.target.value as DefaultBasis })}>
            <option value="Suggested">Suggested</option>
            <option value="Verified" disabled={!canVerify}>Verified (official)</option>
          </SelectMenu>
          {s.basis === 'Verified' ? <input className="cc-input" aria-label={`Official reference for ${s.label}`} placeholder="Notification / circular / portal ref" value={s.sourceRef} disabled={disabled || !canVerify} onChange={(e) => set(s.id, { sourceRef: e.target.value })} /> : <span className="cc-muted text-[11px]">Not officially verified</span>}
          {!disabled && (
            <button type="button" aria-label={`Remove ${s.label}`} className="cc-muted p-1 hover:opacity-70" onClick={() => onChange(items.filter((x) => x.id !== s.id))}>
              <X className="w-4 h-4" />
            </button>
          )}
        </div>
      ))}
      {!disabled && (
        <>
          <div className="flex gap-2">
            <input className="cc-input" aria-label="Add statutory requirement" value={draft} maxLength={120} placeholder="Type a requirement and press Enter" onChange={(e) => setDraft(e.target.value)} onKeyDown={(e) => e.key === 'Enter' && (e.preventDefault(), add(draft))} />
            <button type="button" className="cc-btn cc-btn-secondary shrink-0" onClick={() => add(draft)} aria-label="Add to statutory requirements">
              <Plus className="w-3.5 h-3.5" /> Add
            </button>
          </div>
          <div className="flex flex-wrap gap-1">
            {REGISTRATION_TYPES.filter((r) => !items.some((x) => x.label === r)).map((r) => (
              <button key={r} type="button" onClick={() => add(r)} className="cc-btn cc-btn-secondary !h-6 !px-2 !text-[10px]" title="A registration type from Legal & Tax Entities">
                + {r}
              </button>
            ))}
          </div>
        </>
      )}
    </div>
  );
};

/* ---------------- section bodies (shared by the template editor and the client override dialogs) ---------------- */

export const SafetyEditor: React.FC<{ value: SafetyDefaults; onChange: (v: SafetyDefaults) => void; disabled?: boolean }> = ({ value, onChange, disabled }) => (
  <div className="space-y-4">
    <ListEditor label="Safety documents" items={value.documents} onChange={(documents) => onChange({ ...value, documents })} disabled={disabled} placeholder="e.g. Site safety induction acknowledgement" />
    <ListEditor label="Safety training" items={value.training} onChange={(training) => onChange({ ...value, training })} disabled={disabled} placeholder="e.g. Fire safety" />
    <ListEditor label="PPE required" items={value.ppe} onChange={(ppe) => onChange({ ...value, ppe })} disabled={disabled} placeholder="e.g. Safety shoes" suggestions={['Safety helmet', 'Safety shoes', 'Gloves', 'High-visibility vest', 'Safety glasses', 'Ear protection', 'Face mask']} />
  </div>
);

export const OnboardingEditor: React.FC<{ value: OnboardingDefaults; onChange: (v: OnboardingDefaults) => void; disabled?: boolean }> = ({ value, onChange, disabled }) => {
  const docs = useDocumentRules();
  const suggestions = docs.map((d) => d.docType).filter((d) => d !== 'Bulk import file');
  return (
    <div className="space-y-4">
      <ListEditor label="Employee documents" items={value.documents} onChange={(documents) => onChange({ ...value, documents })} disabled={disabled} suggestions={suggestions} placeholder="Document name" />
      <ListEditor label="Onboarding requirements" items={value.requirements} onChange={(requirements) => onChange({ ...value, requirements })} disabled={disabled} placeholder="e.g. Medical fitness declaration" />
    </div>
  );
};

/* ---------------- template editor ---------------- */

type Tab = 'compliance' | 'bgv' | 'safety' | 'onboarding';

export const TemplateDialog: React.FC<{ industry: Industry; onClose: () => void; onSaved: (msg: string) => void }> = ({ industry, onClose, onSaved }) => {
  const { role } = useRole();
  const canVerify = canVerifyDefaults(role);
  const [t, setT] = useState<IndustryTemplate>(() => JSON.parse(JSON.stringify(industry.template ?? blankTemplate())));
  const [tab, setTab] = useState<Tab>('compliance');
  const [error, setError] = useState<string | null>(null);
  const creating = !industry.template;
  const setComp = (key: ComplianceDefault['key'], patch: Partial<ComplianceDefault>) => setT((p) => ({ ...p, compliance: p.compliance.map((c) => (c.key === key ? { ...c, ...patch } : c)) }));

  const save = () => {
    const res = industryTemplateService.saveTemplate(industry.id, t, role);
    if (!res.ok) return setError(res.error);
    onSaved(creating ? `Template for "${industry.name}" created.` : `Template for "${industry.name}" updated.`);
    onClose();
  };

  return (
    <Modal
      title={`${creating ? 'Set up' : 'Edit'} template: ${industry.name}`}
      subtitle="Optional defaults offered to clients in this industry. A client's own settings always override them."
      icon={<ClipboardList className="w-4 h-4" />}
      size="xl"
      onClose={onClose}
      footer={
        <>
          <button type="button" className="cc-btn cc-btn-secondary" onClick={onClose}>
            Cancel
          </button>
          <button type="button" className="cc-btn cc-btn-primary" onClick={save}>
            {creating ? 'Create template' : 'Save template'}
          </button>
        </>
      }
    >
      <FormError message={error} />
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        <Field label="Template status" hint="Only an Active template is offered to clients">
          <SelectMenu className="cc-input" aria-label="Template status" value={t.status} onChange={(e) => setT({ ...t, status: e.target.value as TemplateStatus })}>
            {TEMPLATE_STATUSES.map((s) => (
              <option key={s} value={s}>
                {s}
              </option>
            ))}
          </SelectMenu>
        </Field>
      </div>
      <CategoryTabs
        value={tab}
        onChange={(v) => setTab(v as Tab)}
        selectBelow="sm"
        tabs={[
          { value: 'compliance', label: 'Compliance defaults' },
          { value: 'bgv', label: 'BGV defaults' },
          { value: 'safety', label: 'Safety requirements' },
          { value: 'onboarding', label: 'Onboarding defaults' },
        ]}
      />
      {tab === 'compliance' && (
        <div className="space-y-4">
          <SuggestedNotice />
          {t.compliance.map((c) => (
            <div key={c.key} className="cc-card p-3 space-y-2" data-compliance={c.key}>
              <p className="cc-title text-xs font-bold">{c.key}</p>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                <Field label="Recommendation">
                  <SelectMenu className="cc-input" aria-label={`${c.key} recommendation`} value={c.recommendation} onChange={(e) => setComp(c.key, { recommendation: e.target.value as Recommendation })}>
                    {RECOMMENDATIONS.map((r) => (
                      <option key={r} value={r}>
                        {r}
                      </option>
                    ))}
                  </SelectMenu>
                </Field>
                <Field label="Basis">
                  <SelectMenu className="cc-input" aria-label={`${c.key} basis`} value={c.basis} disabled={!canVerify} onChange={(e) => setComp(c.key, { basis: e.target.value as DefaultBasis })}>
                    <option value="Suggested">Suggested</option>
                    <option value="Verified">Verified (official)</option>
                  </SelectMenu>
                </Field>
              </div>
              {c.basis === 'Verified' && (
                <Field label="Official reference" required hint="Notification, circular or portal link">
                  <input className="cc-input" aria-label={`${c.key} official reference`} value={c.sourceRef} disabled={!canVerify} onChange={(e) => setComp(c.key, { sourceRef: e.target.value })} />
                </Field>
              )}
              <Field label="Note" hint={`${c.note.length}/240`}>
                <input className="cc-input" aria-label={`${c.key} note`} value={c.note} maxLength={240} onChange={(e) => setComp(c.key, { note: e.target.value })} />
              </Field>
            </div>
          ))}
          {!canVerify && <p className="cc-muted text-[11px]">Only an Admin can mark a default as Verified.</p>}
          <StatutoryEditor items={t.statutory} onChange={(statutory) => setT({ ...t, statutory })} canVerify={canVerify} />
        </div>
      )}
      {tab === 'bgv' && (
        <div className="space-y-3">
          <p className="cc-muted text-[11px]">Recommended background verification package for new cases of clients in this industry. A client with its own BGV rule in Compliance keeps it.</p>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2" data-list="BGV checks">
            {BGV_CHECK_TYPES.map((c) => {
              const on = t.bgv.checks.includes(c);
              return (
                <label key={c} className={cn('cc-card p-2.5 flex items-center gap-2 text-xs cursor-pointer', on && 'ring-1 ring-sky-400')}>
                  <input type="checkbox" aria-label={BGV_CHECK_LABEL[c]} checked={on} onChange={() => setT({ ...t, bgv: { ...t.bgv, checks: on ? t.bgv.checks.filter((x) => x !== c) : [...t.bgv.checks, c] } })} />
                  <span className="cc-title">{BGV_CHECK_LABEL[c]}</span>
                </label>
              );
            })}
          </div>
          <Field label="Turnaround (days)" required>
            <input className="cc-input max-w-[160px]" type="number" min={1} max={60} aria-label="BGV turnaround days" value={t.bgv.tatDays} onChange={(e) => setT({ ...t, bgv: { ...t.bgv, tatDays: Number(e.target.value) } })} />
          </Field>
        </div>
      )}
      {tab === 'safety' && <SafetyEditor value={t.safety} onChange={(safety) => setT({ ...t, safety })} />}
      {tab === 'onboarding' && <OnboardingEditor value={t.onboarding} onChange={(onboarding) => setT({ ...t, onboarding })} />}
    </Modal>
  );
};

export { canManageTemplates };
