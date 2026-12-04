import React, { useState } from 'react';
import { Factory, Pencil, RotateCcw, Trash2 } from 'lucide-react';
import { SectionCard } from '../../components/page/SectionCard';
import { SelectMenu } from '../../components/ui/SelectMenu';
import { useRole } from '../../context/RoleContext';
import type { Client, Industry, OnboardingDefaults, SafetyDefaults, StatutoryDefault } from '../../data/mockClientData';
import { BGV_CHECK_LABEL, BGV_CHECK_TYPES } from '../compliance/complianceStore';
import { ConfirmDialog, FormError, Modal, SidePanel, StatusChip, formatDate } from './ClientUi';
import { useClientData } from './clientStore';
import { useIndustryDefaults, type DefaultSource } from './industryDefaults';
import { canManageTemplates, canVerifyDefaults, industryTemplateService } from './industryTemplateStore';
import { BasisChip, OnboardingEditor, SafetyEditor, StatutoryEditor, SuggestedNotice, TemplateStatusChip } from './IndustryTemplateParts';

const Pills: React.FC<{ items: string[]; empty?: string }> = ({ items, empty = 'None listed.' }) =>
  items.length === 0 ? (
    <span className="cc-muted text-[11px]">{empty}</span>
  ) : (
    <div className="flex flex-wrap gap-1.5">
      {items.map((x) => (
        <span key={x} className="tone-info tone-chip rounded-full px-2.5 py-0.5 text-[11px]">
          {x}
        </span>
      ))}
    </div>
  );

export const SourceChip: React.FC<{ source: DefaultSource | 'None' }> = ({ source }) => {
  const tone = source === 'Client-specific' ? 'tone-violet' : source === 'Industry template' ? 'tone-info' : 'tone-muted';
  return <span className={`${tone} tone-chip rounded-full px-2 py-0.5 text-[10px] font-semibold`}>{source === 'None' ? 'No default' : source}</span>;
};

const Row: React.FC<{ title: string; children: React.ReactNode }> = ({ title, children }) => (
  <div className="space-y-1.5">
    <p className="cc-title text-xs font-semibold">{title}</p>
    {children}
  </div>
);

/** One client using an industry, and which of its sections are client-specific. */
const UseRow: React.FC<{ client: Client }> = ({ client }) => {
  const r = useIndustryDefaults(client);
  const own: string[] = [];
  if (r.bgv.source === 'Client-specific') own.push('BGV');
  r.compliance.filter((c) => c.configured).forEach((c) => own.push(c.key));
  r.overridden.forEach((o) => own.push(o === 'statutory' ? 'Statutory' : o === 'safety' ? 'Safety' : 'Onboarding'));
  return (
    <div className="flex items-start justify-between gap-3 text-[11px]" data-client-use={client.name}>
      <span className="cc-title font-medium">{client.name}</span>
      <span className="cc-muted text-right">{own.length ? `Own settings: ${own.join(', ')}` : 'Follows the template'}</span>
    </div>
  );
};

/* ---------------- Clients Industry: template view panel ---------------- */

export const TemplatePanel: React.FC<{ industry: Industry; onClose: () => void; onEdit: () => void; onChanged: (msg: string) => void }> = ({ industry, onClose, onEdit, onChanged }) => {
  const { role } = useRole();
  const data = useClientData();
  const manage = canManageTemplates(role);
  const [confirmRemove, setConfirmRemove] = useState(false);
  const [copyFrom, setCopyFrom] = useState('');
  const [error, setError] = useState<string | null>(null);
  const t = industry.template;
  const clients = data.clients.filter((c) => c.industryId === industry.id);
  const sources = data.industries.filter((i) => i.id !== industry.id && i.template);

  const run = (res: { ok: boolean; error?: string }, msg: string) => (res.ok ? (setError(null), onChanged(msg)) : setError((res as { error: string }).error));

  return (
    <SidePanel title={`${industry.name} · template`} subtitle={industry.description || undefined} onClose={onClose} wide>
      <div className="flex flex-wrap items-center gap-2">
        <StatusChip status={industry.status} />
        <TemplateStatusChip template={t} />
        {industry.category && <span className="tone-muted tone-chip rounded-full px-2 py-0.5 text-[10px] font-semibold">{industry.category}</span>}
      </div>
      <FormError message={error} />
      {!t ? (
        <div className="space-y-3">
          <p className="cc-muted text-xs">This industry has no template. Clients in it get no suggested defaults until one is set up. Templates are optional.</p>
          {manage ? (
            <div className="flex flex-wrap gap-2 items-end">
              <button type="button" className="cc-btn cc-btn-primary" onClick={onEdit}>
                Set up template
              </button>
              {sources.length > 0 && (
                <>
                  <SelectMenu className="cc-input !w-64" aria-label="Copy template from" value={copyFrom} onChange={(e) => setCopyFrom(e.target.value)}>
                    <option value="">Copy from another industry</option>
                    {sources.map((s) => (
                      <option key={s.id} value={s.id}>
                        {s.name}
                      </option>
                    ))}
                  </SelectMenu>
                  <button type="button" className="cc-btn cc-btn-secondary" disabled={!copyFrom} onClick={() => run(industryTemplateService.copyTemplate(copyFrom, industry.id, role), `Template copied to "${industry.name}" as a draft.`)}>
                    Copy as draft
                  </button>
                </>
              )}
            </div>
          ) : (
            <p className="cc-muted text-[11px]">Your role can view industry templates but not change them.</p>
          )}
        </div>
      ) : (
        <>
          {manage && (
            <div className="flex flex-wrap gap-2">
              <button type="button" className="cc-btn cc-btn-secondary" onClick={onEdit}>
                <Pencil className="w-3.5 h-3.5" /> Edit template
              </button>
              {t.status !== 'Active' && (
                <button type="button" className="cc-btn cc-btn-primary" onClick={() => run(industryTemplateService.setTemplateStatus(industry.id, 'Active', role), `Template for "${industry.name}" activated.`)}>
                  Activate template
                </button>
              )}
              {t.status === 'Active' && (
                <button type="button" className="cc-btn cc-btn-secondary" onClick={() => run(industryTemplateService.setTemplateStatus(industry.id, 'Inactive', role), `Template for "${industry.name}" deactivated.`)}>
                  Deactivate template
                </button>
              )}
              <button type="button" className="cc-btn cc-btn-secondary" onClick={() => setConfirmRemove(true)}>
                <Trash2 className="w-3.5 h-3.5" /> Remove template
              </button>
            </div>
          )}
          {t.status !== 'Active' && <p className="tone-info tone-chip rounded-lg px-3 py-2 text-[11px]">This template is {t.status.toLowerCase()}, so its defaults are not offered to clients.</p>}
          <SuggestedNotice />
          <Row title="Compliance defaults">
            <div className="space-y-2" data-testid="tpl-compliance">
              {t.compliance.map((c) => (
                <div key={c.key} className="cc-card p-2.5 text-[11px] space-y-1" data-compliance={c.key}>
                  <div className="flex items-center justify-between gap-2 flex-wrap">
                    <span className="cc-title text-xs font-bold">
                      {c.key} · {c.recommendation}
                    </span>
                    <BasisChip basis={c.basis} sourceRef={c.sourceRef} />
                  </div>
                  {c.note && <p className="cc-muted">{c.note}</p>}
                </div>
              ))}
            </div>
          </Row>
          <Row title="Applicable statutory requirements">
            {t.statutory.length === 0 ? (
              <span className="cc-muted text-[11px]">None listed.</span>
            ) : (
              <div className="space-y-1.5" data-testid="tpl-statutory">
                {t.statutory.map((s) => (
                  <div key={s.id} className="flex items-center justify-between gap-2 text-[11px]">
                    <span className="cc-title">{s.label}</span>
                    <BasisChip basis={s.basis} sourceRef={s.sourceRef} />
                  </div>
                ))}
              </div>
            )}
          </Row>
          <Row title="BGV defaults">
            <Pills items={BGV_CHECK_TYPES.filter((c) => t.bgv.checks.includes(c)).map((c) => BGV_CHECK_LABEL[c])} />
            <p className="cc-muted text-[11px]">Turnaround {t.bgv.tatDays} days</p>
          </Row>
          <Row title="Safety documents">
            <Pills items={t.safety.documents} />
          </Row>
          <Row title="Safety training">
            <Pills items={t.safety.training} />
          </Row>
          <Row title="PPE required">
            <Pills items={t.safety.ppe} />
          </Row>
          <Row title="Employee documents">
            <Pills items={t.onboarding.documents} />
          </Row>
          <Row title="Onboarding requirements">
            <Pills items={t.onboarding.requirements} />
          </Row>
          <p className="cc-muted text-[11px]">
            Last updated {t.updatedOn ? formatDate(t.updatedOn) : '—'}
            {t.updatedBy ? ` by ${t.updatedBy}` : ''}
          </p>
        </>
      )}
      <Row title={`Clients in this industry (${clients.length})`}>
        {clients.length === 0 ? <span className="cc-muted text-[11px]">No clients use this industry yet.</span> : <div className="space-y-1.5" data-testid="tpl-clients">{clients.map((c) => <UseRow key={c.id} client={c} />)}</div>}
      </Row>
      {confirmRemove && (
        <ConfirmDialog
          title="Remove template?"
          danger
          confirmLabel="Remove template"
          message={<>Remove the template for <strong>{industry.name}</strong>? Clients keep their own settings and overrides, but stop receiving these defaults. This cannot be undone.</>}
          onConfirm={() => run(industryTemplateService.removeTemplate(industry.id, role), `Template for "${industry.name}" removed.`)}
          onClose={() => setConfirmRemove(false)}
        />
      )}
    </SidePanel>
  );
};

/* ---------------- Client Overview: Industry Defaults tab ---------------- */

type Editing = 'statutory' | 'safety' | 'onboarding' | null;

const OverrideDialog: React.FC<{ client: Client; section: Exclude<Editing, null>; initial: StatutoryDefault[] | SafetyDefaults | OnboardingDefaults; onClose: () => void; onSaved: (m: string) => void }> = ({ client, section, initial, onClose, onSaved }) => {
  const { role } = useRole();
  const [value, setValue] = useState(() => JSON.parse(JSON.stringify(initial)));
  const [error, setError] = useState<string | null>(null);
  const title = section === 'statutory' ? 'statutory requirements' : section === 'safety' ? 'safety requirements' : 'onboarding defaults';
  const save = () => {
    const res = industryTemplateService.saveClientOverride(client.id, section, value, role);
    if (!res.ok) return setError(res.error);
    onSaved(`Client-specific ${title} saved for ${client.name}.`);
    onClose();
  };
  return (
    <Modal
      title={`Customise ${title}`}
      subtitle={`Client-specific settings for ${client.name}. They override the industry template for this client only.`}
      icon={<Factory className="w-4 h-4" />}
      size="lg"
      onClose={onClose}
      footer={
        <>
          <button type="button" className="cc-btn cc-btn-secondary" onClick={onClose}>
            Cancel
          </button>
          <button type="button" className="cc-btn cc-btn-primary" onClick={save}>
            Save for this client
          </button>
        </>
      }
    >
      <FormError message={error} />
      {section === 'statutory' && <StatutoryEditor items={value} onChange={setValue} canVerify={canVerifyDefaults(role)} />}
      {section === 'safety' && <SafetyEditor value={value} onChange={setValue} />}
      {section === 'onboarding' && <OnboardingEditor value={value} onChange={setValue} />}
    </Modal>
  );
};

export const ClientIndustryDefaultsTab: React.FC<{ client: Client; onToast: (m: string) => void }> = ({ client, onToast }) => {
  const { role } = useRole();
  const manage = canManageTemplates(role);
  const r = useIndustryDefaults(client);
  const [editing, setEditing] = useState<Editing>(null);
  const [error, setError] = useState<string | null>(null);

  const reset = (section: Exclude<Editing, null>) => {
    const res = industryTemplateService.resetClientOverride(client.id, section, role);
    if (!res.ok) return setError(res.error);
    setError(null);
    onToast(`${client.name} now follows the industry template for ${section === 'statutory' ? 'statutory requirements' : section}.`);
  };
  const actions = (section: Exclude<Editing, null>, source: DefaultSource | 'None') =>
    manage && (
      <div className="flex gap-1.5 shrink-0">
        <button type="button" className="cc-btn cc-btn-secondary !h-7 !px-2.5 !text-[11px]" aria-label={`Customise ${section}`} onClick={() => setEditing(section)}>
          <Pencil className="w-3 h-3" /> {source === 'Client-specific' ? 'Edit' : 'Customise'}
        </button>
        {source === 'Client-specific' && (
          <button type="button" className="cc-btn cc-btn-secondary !h-7 !px-2.5 !text-[11px]" aria-label={`Reset ${section} to industry default`} onClick={() => reset(section)}>
            <RotateCcw className="w-3 h-3" /> Use industry default
          </button>
        )}
      </div>
    );

  return (
    <div className="space-y-4" data-testid="industry-defaults">
      <SectionCard title="Industry defaults" subtitle={r.industry ? `Industry: ${r.industry.name}${r.industry.category ? ` · ${r.industry.category}` : ''}` : 'No industry assigned'}>
        {r.applies ? (
          <p className="text-xs cc-muted" data-testid="defaults-applies">
            The <strong className="cc-title">{r.industry?.name}</strong> template is Active, so its defaults are available to {client.name}. Anything this client has configured itself overrides them, and nothing is changed automatically.
          </p>
        ) : (
          <p className="tone-info tone-chip rounded-lg px-3 py-2 text-xs" data-testid="defaults-not-applied">
            {r.reason} Defaults are optional; the client works as before.
          </p>
        )}
        <div className="mt-3">
          <SuggestedNotice />
        </div>
        <FormError message={error} />
      </SectionCard>

      <SectionCard title="Compliance defaults" subtitle="PF, ESIC and GMC: industry suggestion versus the client's own configuration">
        <div className="space-y-2" data-testid="defaults-compliance">
          {r.compliance.map((c) => (
            <div key={c.key} className="cc-card p-3 text-[11px] space-y-1.5" data-compliance={c.key} data-source={c.source}>
              <div className="flex items-center justify-between gap-2 flex-wrap">
                <span className="cc-title text-xs font-bold">{c.key}</span>
                <SourceChip source={c.source} />
              </div>
              {c.suggestion ? (
                <div className="flex items-center gap-2 flex-wrap">
                  <span className="cc-muted">Industry suggests:</span>
                  <span className="cc-title font-semibold">{c.suggestion.recommendation}</span>
                  <BasisChip basis={c.suggestion.basis} sourceRef={c.suggestion.sourceRef} />
                </div>
              ) : (
                <p className="cc-muted">No industry suggestion.</p>
              )}
              {c.suggestion?.note && <p className="cc-muted">{c.suggestion.note}</p>}
              <p>
                <span className="cc-muted">Client configuration: </span>
                {c.configured ? <span className="cc-title">{c.configuredText}</span> : <span className="cc-muted">Not configured</span>} <span className="cc-muted">({c.configuredIn})</span>
              </p>
              {c.gap && <p className="tone-warn tone-chip rounded px-2 py-1">{c.gap}</p>}
            </div>
          ))}
        </div>
      </SectionCard>

      <SectionCard title="Statutory requirements" subtitle="Checked against the client's legal entity registrations" action={<div className="flex items-center gap-2"><SourceChip source={r.statutory.source} />{actions('statutory', r.statutory.source)}</div>}>
        {r.statutory.items.length === 0 ? (
          <p className="cc-muted text-xs">None listed.</p>
        ) : (
          <div className="space-y-1.5" data-testid="defaults-statutory">
            {r.statutory.items.map((s) => (
              <div key={s.id} className="flex items-center justify-between gap-2 text-[11px] flex-wrap" data-statutory={s.label}>
                <span className="cc-title font-medium">{s.label}</span>
                <span className="flex items-center gap-2 flex-wrap">
                  {s.registration === 'Held' && <span className="tone-good tone-chip rounded px-1.5 py-0.5">Entity holds an active registration</span>}
                  {s.registration === 'Not held' && <span className="tone-bad tone-chip rounded px-1.5 py-0.5">Entity has no active registration</span>}
                  {s.registration === 'No legal entity' && <span className="tone-muted tone-chip rounded px-1.5 py-0.5">Legal entity not found</span>}
                  <BasisChip basis={s.basis} sourceRef={s.sourceRef} />
                </span>
              </div>
            ))}
          </div>
        )}
      </SectionCard>

      <SectionCard title="BGV defaults" subtitle="Used for new background verification cases" action={<SourceChip source={r.bgv.source} />}>
        <div className="space-y-1.5" data-testid="defaults-bgv" data-source={r.bgv.source}>
          <div className="flex flex-wrap gap-1.5">
            {BGV_CHECK_TYPES.filter((c) => r.bgv.checks.includes(c)).map((c) => (
              <span key={c} className="tone-info tone-chip rounded-full px-2.5 py-0.5 text-[11px]">
                {BGV_CHECK_LABEL[c]}
              </span>
            ))}
          </div>
          <p className="cc-muted text-[11px]">
            Turnaround {r.bgv.tatDays} days
            {r.bgv.source === 'Client-specific' && ' · this client has its own BGV rule in Compliance'}
            {r.bgv.source === 'Default' && ' · the general default (no client rule or industry template)'}
          </p>
          {r.bgv.suggested && <p className="cc-muted text-[11px]">The industry would suggest {r.bgv.suggested.checks.length} checks, {r.bgv.suggested.tatDays} days. The client rule is used instead.</p>}
        </div>
      </SectionCard>

      <SectionCard title="Safety requirements" action={<div className="flex items-center gap-2"><SourceChip source={r.safety.source} />{actions('safety', r.safety.source)}</div>}>
        <div className="space-y-3" data-testid="defaults-safety">
          <Row title="Documents"><Pills items={r.safety.value.documents} /></Row>
          <Row title="Training"><Pills items={r.safety.value.training} /></Row>
          <Row title="PPE"><Pills items={r.safety.value.ppe} /></Row>
        </div>
      </SectionCard>

      <SectionCard title="Onboarding defaults" action={<div className="flex items-center gap-2"><SourceChip source={r.onboarding.source} />{actions('onboarding', r.onboarding.source)}</div>}>
        <div className="space-y-3" data-testid="defaults-onboarding">
          <Row title="Employee documents"><Pills items={r.onboarding.value.documents} /></Row>
          <Row title="Requirements"><Pills items={r.onboarding.value.requirements} /></Row>
        </div>
      </SectionCard>

      {editing && (
        <OverrideDialog
          key={editing}
          client={client}
          section={editing}
          initial={editing === 'statutory' ? r.statutory.items.map(({ registration: _x, ...s }) => s) : editing === 'safety' ? r.safety.value : r.onboarding.value}
          onClose={() => setEditing(null)}
          onSaved={onToast}
        />
      )}
    </div>
  );
};
