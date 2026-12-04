import React, { useEffect, useMemo, useRef, useState } from 'react';
import { ArrowLeft, BadgeCheck, Pencil, CheckCircle2, ClipboardCheck, Clock, ImagePlus, Lock, Palette, Save, Send, ShieldCheck, Trash2, Undo2, XCircle, Building2, Layers } from 'lucide-react';
import { PageHeader } from '../../components/page/PageHeader';
import { PageBody } from '../../components/page/PageBody';
import { SectionCard } from '../../components/page/SectionCard';
import { CategoryTabs } from '../../components/page/CategoryTabs';
import { AnimatedProgressBar, useReplayInView } from '../../components/page/MotionBits';
import { SelectMenu } from '../../components/ui/SelectMenu';
import { Toast } from '../../components/ui/Toast';
import { useToast } from '../../hooks/useToast';
import { useRole } from '../../context/RoleContext';
import { cn } from '../../utils/cn';
import { BRAND_SWATCHES, CLIENT_OWNERS, CLIENT_TIERS, STAFFING_TRACKS, type ClientTier, type StaffingTrack } from '../../data/mockClientData';
import { clientService, getOverviewClient, getOverviewMode, industryName, setOverviewClient, useClientData } from './clientStore';
import { completenessItems, completenessPercent, HEX_RE, missingForSubmit, overviewPermissions, resolveProfile, WELCOME_MAX } from './clientOverview';
import { ClientAvatar, ClientDialog } from './ClientListPage';
import { ClientSummaryTab } from './ClientSummaryTab';
import { ClientIndustryDefaultsTab } from './IndustryTemplateViews';
import { Field, formatDate, FormError, Modal, StatusChip, Switch } from './ClientUi';

const MAX_LOGO_BYTES = 150 * 1024;
type TabId = 'overview' | 'basic' | 'tracks' | 'industry';

const ReadOnly: React.FC<{ label: string; children: React.ReactNode }> = ({ label, children }) => (
  <div className="min-w-0">
    <p className="cc-muted text-[10px] font-bold uppercase tracking-wider">{label}</p>
    <div className="cc-title text-xs font-semibold mt-0.5 break-words">{children || '—'}</div>
  </div>
);

/* ------------------------------------------------------------------ */
/* Reject dialog                                                        */
/* ------------------------------------------------------------------ */

const RejectDialog: React.FC<{ clientName: string; onClose: () => void; onReject: (reason: string) => string | null }> = ({ clientName, onClose, onReject }) => {
  const [reason, setReason] = useState('');
  const [error, setError] = useState<string | null>(null);
  return (
    <Modal
      title="Reject client profile"
      subtitle={clientName}
      icon={<XCircle className="w-4 h-4" />}
      onClose={onClose}
      footer={
        <>
          <button type="button" className="cc-btn cc-btn-secondary" onClick={onClose}>
            Cancel
          </button>
          <button
            type="button"
            className="cc-btn cc-btn-danger"
            onClick={() => {
              const err = onReject(reason);
              if (err) setError(err);
              else onClose();
            }}
          >
            Reject profile
          </button>
        </>
      }
    >
      <FormError message={error} />
      <Field label="Reason for rejection" required hint="The submitter sees this note and can fix the profile and resubmit.">
        <textarea className="cc-input !h-24 !py-2 resize-none" value={reason} onChange={(e) => setReason(e.target.value)} maxLength={300} placeholder="What needs to change?" autoFocus />
      </Field>
    </Modal>
  );
};

/* ------------------------------------------------------------------ */
/* Editor for one client                                                */
/* ------------------------------------------------------------------ */

const OverviewEditor: React.FC<{ clientId: string; onBack: () => void; onSwitch: (id: string) => void; onNavigate: (view: string) => void }> = ({ clientId, onBack, onSwitch, onNavigate }) => {
  const data = useClientData();
  const { role, actor } = useRole();
  const { message, showToast, hideToast } = useToast(3500);
  const client = data.clients.find((c) => c.id === clientId)!;
  const profile = resolveProfile(client);
  const perms = overviewPermissions(role, profile.approval);
  const fileRef = useRef<HTMLInputElement>(null);
  const meter = useReplayInView<HTMLDivElement>();

  const saved = useMemo(
    () => ({
      name: client.name,
      clientCode: profile.clientCode,
      tier: profile.tier,
      industryId: client.industryId,
      owner: profile.owner,
      tracks: profile.tracks,
      logo: client.logo,
      brandColor: profile.brandColor,
      welcomeNote: profile.welcomeNote,
    }),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [client]
  );
  const [form, setForm] = useState(saved);
  // Whenever the stored record changes (after Save, submit, approve...), reload the form from it so nothing stays "dirty" after trimming/normalising.
  useEffect(() => setForm(saved), [saved]);
  const [tab, setTab] = useState<TabId>('overview');
  const [error, setError] = useState<string | null>(null);
  const [rejecting, setRejecting] = useState(false);
  const set = <K extends keyof typeof form>(key: K, value: (typeof form)[K]) => setForm((f) => ({ ...f, [key]: value }));
  const dirty = JSON.stringify(form) !== JSON.stringify(saved);
  const [mode, setMode] = useState<'view' | 'edit'>(getOverviewMode);
  const [registering, setRegistering] = useState(false);
  const readOnly = !perms.canEdit || mode === 'view';

  // What the completeness meter shows: the live (unsaved) form, so it reacts as the user types.
  const live = { ...client, name: form.name, industryId: form.industryId, logo: form.logo, profile: { ...client.profile, ...form } };
  const percent = completenessPercent(live);
  const items = completenessItems(live);
  const missing = items.filter((i) => !i.done);

  const industries = data.industries.filter((i) => i.status === 'Active' || i.id === client.industryId);
  const parent = data.clients.find((c) => c.id === client.parentId);
  const enabledTracks = STAFFING_TRACKS.filter((t) => form.tracks[t.id]);

  const pickLogo = (file?: File) => {
    if (fileRef.current) fileRef.current.value = '';
    if (!file) return;
    if (!/^image\/(png|jpe?g|svg\+xml|webp)$/.test(file.type)) return setError('Logo must be a PNG, JPG, SVG or WebP image.');
    if (file.size > MAX_LOGO_BYTES) return setError('Logo must be 150 KB or smaller.');
    const reader = new FileReader();
    reader.onload = () => {
      set('logo', String(reader.result));
      setError(null);
    };
    reader.readAsDataURL(file);
  };

  const save = () => {
    const res = clientService.saveOverview(client.id, form, role);
    if (!res.ok) return setError(res.error);
    setError(null);
    showToast(res.data?.revertedToDraft ? 'Changes saved. The profile went back to Draft and needs approval again.' : 'Client profile saved.');
  };

  const discard = () => {
    setForm(saved);
    setError(null);
  };

  const submit = () => {
    if (dirty) return setError('Save or discard your changes before submitting for approval.');
    const res = clientService.submitForApproval(client.id, actor.name, role);
    if (!res.ok) return setError(res.error);
    setError(null);
    showToast('Submitted for approval.');
  };

  const approve = () => {
    if (dirty) return setError('Save or discard your changes before approving.');
    const res = clientService.approveClient(client.id, actor.name, role);
    if (!res.ok) return setError(res.error);
    setError(null);
    showToast(`${client.name} approved.`);
  };

  const requiredMissing = missingForSubmit(live);
  const brandOk = HEX_RE.test(form.brandColor);
  const lastBrand = useRef('#64748B');
  if (brandOk) lastBrand.current = form.brandColor;
  const brand = brandOk ? form.brandColor : lastBrand.current;

  const approvalButtons = (
    <>
      {perms.canSubmit && (
        <button type="button" className="cc-btn cc-btn-primary" onClick={submit}>
          <Send className="w-3.5 h-3.5" /> {profile.approval === 'Rejected' ? 'Resubmit for approval' : 'Submit for approval'}
        </button>
      )}
      {perms.canApprove && (
        <>
          <button type="button" className="cc-btn cc-btn-primary" onClick={approve}>
            <CheckCircle2 className="w-3.5 h-3.5" /> Approve
          </button>
          <button type="button" className="cc-btn cc-btn-danger" onClick={() => setRejecting(true)}>
            <XCircle className="w-3.5 h-3.5" /> Reject
          </button>
        </>
      )}
    </>
  );

  return (
    <div className="flex-1 flex flex-col">
      <PageHeader
        leading={<ClientAvatar client={client} />}
        eyebrow={
          <button type="button" onClick={onBack} className="inline-flex items-center gap-1 font-semibold text-[var(--cc-accent)] hover:underline">
            <ArrowLeft className="w-3 h-3" /> Back to Client List
          </button>
        }
        title={client.name}
        subtitle={`Client Overview · ${profile.clientCode}`}
        badge={<StatusChip status={profile.approval} />}
        actions={
          <>
            {perms.canEdit && mode === 'view' && (
              <button type="button" className="cc-btn cc-btn-primary" onClick={() => setMode('edit')}>
                <Pencil className="w-3.5 h-3.5" /> Edit
              </button>
            )}
            {perms.canEdit && mode === 'edit' && (
              <>
                <button
                  type="button"
                  className="cc-btn cc-btn-secondary"
                  onClick={() => {
                    discard();
                    setMode('view');
                  }}
                >
                  <Undo2 className="w-3.5 h-3.5" /> {dirty ? 'Discard' : 'Cancel'}
                </button>
                <button type="button" className="cc-btn cc-btn-primary" onClick={save} disabled={!dirty}>
                  <Save className="w-3.5 h-3.5" /> Save changes
                </button>
              </>
            )}
          </>
        }
      />

      <PageBody>
        {/* Summary + completeness */}
        <section className="cc-card p-3.5 sm:p-5 grid gap-4 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.1fr)]">
          <div className="min-w-0 space-y-3">
            <Field label="Client profile">
              <SelectMenu className="cc-input" aria-label="Switch client" value={client.id} onChange={(e) => onSwitch(e.target.value)}>
                {data.clients.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
              </SelectMenu>
            </Field>
            <div className="flex flex-wrap items-center gap-1.5">
              <StatusChip status={profile.approval} />
              {form.tier && <StatusChip status={form.tier} />}
              <StatusChip status={client.status} />
              <span className="cc-muted text-[11px]">{industryName(data, form.industryId)}</span>
            </div>
            <div className="flex flex-wrap gap-1.5" aria-label="Enabled staffing tracks">
              {enabledTracks.length === 0 ? (
                <span className="cc-muted text-[11px]">No staffing tracks enabled yet.</span>
              ) : (
                enabledTracks.map((t) => (
                  <span key={t.id} className="cc-accent-chip rounded-md px-2 py-0.5 text-[10px] font-bold">
                    {t.label}
                  </span>
                ))
              )}
            </div>
          </div>

          <div ref={meter.ref} className="min-w-0">
            <div className="flex items-end justify-between gap-3 mb-1.5">
              <div>
                <p className="cc-label !mb-0">Profile completeness</p>
                <p className="cc-muted text-[11px]">
                  {items.length - missing.length} of {items.length} items done
                </p>
              </div>
              <span className="cc-title text-2xl font-bold tabular-nums leading-none">{percent}%</span>
            </div>
            <AnimatedProgressBar value={percent} play={meter.inView} tone={percent === 100 ? 'good' : percent >= 70 ? 'info' : 'warn'} label="Profile completeness" />
            {missing.length > 0 ? (
              <div className="flex flex-wrap gap-1.5 mt-3">
                {missing.map((m) => (
                  <button key={m.label} type="button" onClick={() => setTab(m.tab)} className="cc-btn cc-btn-secondary !h-7 !px-2.5 !text-[11px]" title={`Go to ${m.tab === 'basic' ? 'Basic Info & Approval' : 'Staffing Tracks & Branding'}`}>
                    + {m.label}
                  </button>
                ))}
              </div>
            ) : (
              <p className="tone-good tone-chip rounded-lg px-3 py-2 text-[11px] font-semibold mt-3 flex items-center gap-1.5">
                <BadgeCheck className="w-3.5 h-3.5" /> Profile is complete.
              </p>
            )}
          </div>
        </section>

        {!perms.canEdit && (
          <div className="tone-info tone-chip rounded-lg px-3 py-2 text-xs font-medium flex items-start gap-2" role="status">
            <Lock className="w-3.5 h-3.5 mt-0.5 shrink-0" />
            <span>
              {role === 'hrbp' ? 'HRBP has view-only access to client profiles.' : 'This profile is waiting for Admin approval, so it is locked for editing.'}
            </span>
          </div>
        )}
        <FormError message={error} />

        <CategoryTabs
          value={tab}
          onChange={(v) => setTab(v as TabId)}
          selectBelow="sm"
          tabs={[
            { value: 'overview', label: 'Overview' },
            { value: 'basic', label: 'Basic Info & Approval' },
            { value: 'tracks', label: 'Staffing Tracks & Branding' },
            { value: 'industry', label: 'Industry Defaults' },
          ]}
        />

        {tab === 'overview' && <ClientSummaryTab client={client} onNavigate={onNavigate} />}
        {tab === 'industry' && <ClientIndustryDefaultsTab client={client} onToast={showToast} />}

        {tab === 'basic' && (
          <div className="grid gap-4 lg:grid-cols-[minmax(0,1.4fr)_minmax(0,1fr)] items-start">
            <SectionCard title="Client details" subtitle="Core identity of the client" action={<Building2 className="w-4 h-4 cc-muted" />}>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                <Field label="Client name" required>
                  <input className="cc-input" value={form.name} onChange={(e) => set('name', e.target.value)} maxLength={80} disabled={readOnly} />
                </Field>
                <Field label="Client code" required hint="Unique, e.g. 2C-TCS">
                  <input className="cc-input uppercase font-mono" value={form.clientCode} onChange={(e) => set('clientCode', e.target.value.toUpperCase().replace(/[^A-Z0-9-]/g, '').slice(0, 12))} disabled={readOnly} />
                </Field>
                <Field label="Client tier" required>
                  <div className="flex flex-wrap gap-2" role="radiogroup" aria-label="Client tier">
                    {CLIENT_TIERS.map((t) => (
                      <label key={t} className={cn('cc-btn cc-btn-secondary cursor-pointer', form.tier === t && '!border-[var(--cc-accent)] !text-[var(--cc-accent)]', readOnly && 'opacity-60 !cursor-not-allowed')}>
                        <input type="radio" name="tier" className="sr-only" checked={form.tier === t} disabled={readOnly} onChange={() => set('tier', t as ClientTier)} />
                        {t}
                      </label>
                    ))}
                  </div>
                </Field>
                <Field label="Industry" required>
                  <SelectMenu className="cc-input" value={form.industryId} onChange={(e) => set('industryId', e.target.value)} disabled={readOnly}>
                    <option value="">Select industry</option>
                    {industries.map((i) => (
                      <option key={i.id} value={i.id}>
                        {i.name}
                      </option>
                    ))}
                  </SelectMenu>
                </Field>
                <Field label="Client owner" required hint="2COMS account owner">
                  <SelectMenu className="cc-input" value={form.owner} onChange={(e) => set('owner', e.target.value)} disabled={readOnly}>
                    <option value="">Select owner</option>
                    {CLIENT_OWNERS.map((o) => (
                      <option key={o} value={o}>
                        {o}
                      </option>
                    ))}
                  </SelectMenu>
                </Field>
              </div>

              <div className="mt-4 pt-3 border-t grid grid-cols-2 sm:grid-cols-3 gap-3" style={{ borderColor: 'var(--cc-divider)' }}>
                <ReadOnly label="Legal entity">{client.legalEntity}</ReadOnly>
                <ReadOnly label="Entity type">
                  {client.entityType}
                  {parent ? ` of ${parent.name}` : ''}
                </ReadOnly>
                <ReadOnly label="Collar type">{client.collarType}</ReadOnly>
                <ReadOnly label="Employee code">
                  {client.empCodePattern}
                  {client.empCodeStart}
                </ReadOnly>
                <ReadOnly label="Registered on">{formatDate(client.createdOn)}</ReadOnly>
                <ReadOnly label="Business verticals">{client.verticals.join(', ')}</ReadOnly>
              </div>
              <p className="cc-muted text-[11px] mt-3">Legal entity, entity type and employee code are set at registration.{!readOnly && ' '}
                {!readOnly && (
                  <button type="button" disabled={dirty} onClick={() => setRegistering(true)} className="font-semibold text-[var(--cc-accent)] hover:underline disabled:opacity-50 disabled:no-underline" title={dirty ? 'Save or discard your changes first' : undefined}>
                    Edit registration details
                  </button>
                )}
              </p>
            </SectionCard>

            <SectionCard title="Approval" subtitle="Admin reviews every client profile" action={<ShieldCheck className="w-4 h-4 cc-muted" />}>
              <div className="flex items-center gap-2 mb-3">
                <StatusChip status={profile.approval} />
                <span className="cc-muted text-[11px]">
                  {profile.approval === 'Draft' && 'Not submitted yet'}
                  {profile.approval === 'Pending Approval' && 'Waiting for Admin'}
                  {profile.approval === 'Approved' && 'Live for onboarding'}
                  {profile.approval === 'Rejected' && 'Needs changes'}
                </span>
              </div>

              <ol className="space-y-2.5 text-xs">
                <li className="flex gap-2">
                  <Send className="w-3.5 h-3.5 mt-0.5 cc-muted shrink-0" />
                  <span className="cc-text">{profile.submittedBy ? `Submitted by ${profile.submittedBy} on ${formatDate(profile.submittedOn)}` : 'Not submitted yet'}</span>
                </li>
                <li className="flex gap-2">
                  <ClipboardCheck className="w-3.5 h-3.5 mt-0.5 cc-muted shrink-0" />
                  <span className="cc-text">{profile.reviewedBy ? `${profile.approval === 'Rejected' ? 'Rejected' : 'Approved'} by ${profile.reviewedBy} on ${formatDate(profile.reviewedOn)}` : 'Not reviewed yet'}</span>
                </li>
              </ol>

              {profile.approval === 'Rejected' && profile.approvalNote && (
                <p className="tone-bad tone-chip rounded-lg px-3 py-2 text-xs mt-3">
                  <strong>Reason: </strong>
                  {profile.approvalNote}
                </p>
              )}
              {profile.approval === 'Pending Approval' && role !== 'admin' && (
                <p className="tone-warn tone-chip rounded-lg px-3 py-2 text-xs mt-3 flex items-start gap-1.5">
                  <Clock className="w-3.5 h-3.5 mt-0.5 shrink-0" /> Only an Admin can approve or reject this profile.
                </p>
              )}
              {(perms.canSubmit || perms.canApprove) && <div className="flex flex-wrap gap-2 mt-4">{approvalButtons}</div>}
              {perms.canSubmit && requiredMissing.length > 0 && <p className="cc-hint mt-2">Needed before submitting: {requiredMissing.join(', ')}.</p>}
              {role === 'hrbp' && <p className="cc-hint mt-3">HRBP can view approval status but cannot submit or decide.</p>}
            </SectionCard>
          </div>
        )}

        {tab === 'tracks' && (
          <div className="grid gap-4 lg:grid-cols-2 items-start">
            <SectionCard title="Staffing tracks" subtitle={`${enabledTracks.length} of ${STAFFING_TRACKS.length} enabled for this client`} action={<Layers className="w-4 h-4 cc-muted" />}>
              <ul className="cc-divide">
                {STAFFING_TRACKS.map((t) => (
                  <li key={t.id} className="flex items-center justify-between gap-3 py-2.5">
                    <div className="min-w-0">
                      <p className="cc-title text-xs font-semibold">{t.label}</p>
                      <p className="cc-muted text-[11px]">{t.hint}</p>
                    </div>
                    <Switch checked={form.tracks[t.id]} disabled={readOnly} label={`${t.label} track`} onChange={(v) => set('tracks', { ...form.tracks, [t.id as StaffingTrack]: v })} />
                  </li>
                ))}
              </ul>
            </SectionCard>

            <SectionCard title="Branding" subtitle="Used on the candidate onboarding screens" action={<Palette className="w-4 h-4 cc-muted" />}>
              <div className="space-y-4 text-xs">
                <Field label="Client logo" hint="PNG, JPG, SVG or WebP, up to 150 KB">
                  <div className="flex items-center gap-2">
                    {form.logo ? (
                      <ClientAvatar client={{ name: form.name, logo: form.logo }} size="lg" />
                    ) : (
                      <span className="w-14 h-14 rounded-xl border border-dashed cc-muted flex items-center justify-center" style={{ borderColor: 'var(--cc-card-border)' }}>
                        <ImagePlus className="w-4 h-4" />
                      </span>
                    )}
                    <input ref={fileRef} type="file" accept="image/png,image/jpeg,image/svg+xml,image/webp" className="sr-only" onChange={(e) => pickLogo(e.target.files?.[0])} aria-label="Upload client logo" disabled={readOnly} />
                    <button type="button" className="cc-btn cc-btn-secondary" disabled={readOnly} onClick={() => fileRef.current?.click()}>
                      {form.logo ? 'Change' : 'Upload'}
                    </button>
                    {form.logo && !readOnly && (
                      <button
                        type="button"
                        className="cc-btn cc-btn-secondary !px-2"
                        aria-label="Remove logo"
                        onClick={() => {
                          set('logo', undefined);
                          if (fileRef.current) fileRef.current.value = '';
                        }}
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    )}
                  </div>
                </Field>

                <Field label="Brand colour" hint="Pick a swatch, use the colour picker, or type a hex value">
                  <div className="flex flex-wrap items-center gap-2">
                    {BRAND_SWATCHES.map((c) => (
                      <button
                        key={c}
                        type="button"
                        disabled={readOnly}
                        aria-label={`Use ${c}`}
                        aria-pressed={form.brandColor.toUpperCase() === c}
                        onClick={() => set('brandColor', c)}
                        className={cn('w-7 h-7 rounded-full border-2 transition-transform hover:scale-110 disabled:opacity-50 disabled:hover:scale-100', form.brandColor.toUpperCase() === c ? 'border-[var(--cc-title)]' : 'border-transparent')}
                        style={{ backgroundColor: c }}
                      />
                    ))}
                  </div>
                  <div className="flex items-center gap-2 mt-2">
                    <input type="color" aria-label="Pick brand colour" className="w-9 h-9 rounded-lg border p-0.5 bg-transparent cursor-pointer disabled:cursor-not-allowed" style={{ borderColor: 'var(--cc-card-border)' }} value={brand} disabled={readOnly} onChange={(e) => set('brandColor', e.target.value.toUpperCase())} />
                    <input className="cc-input font-mono uppercase !w-32" value={form.brandColor} placeholder="#2563EB" maxLength={7} disabled={readOnly} onChange={(e) => set('brandColor', ('#' + e.target.value.replace(/[^0-9a-fA-F]/g, '')).slice(0, 7).toUpperCase())} aria-label="Brand colour hex" />
                    {form.brandColor && !brandOk && <span className="text-[11px] text-rose-500">Needs 6 hex digits</span>}
                  </div>
                </Field>

                <Field label="Welcome note" hint="Shown to candidates when they start onboarding with this client">
                  <textarea className="cc-input !h-28 !py-2 resize-none" value={form.welcomeNote} maxLength={WELCOME_MAX} disabled={readOnly} onChange={(e) => set('welcomeNote', e.target.value)} placeholder="Write a short, friendly welcome message" />
                  <p className="cc-muted text-[11px] text-right tabular-nums">
                    {form.welcomeNote.length}/{WELCOME_MAX}
                  </p>
                </Field>
              </div>
            </SectionCard>

            <SectionCard className="lg:col-span-2" title="Candidate preview" subtitle="How the welcome screen looks with this branding">
              <div className="rounded-xl overflow-hidden border max-w-xl" style={{ borderColor: 'var(--cc-card-border)' }}>
                <div className="px-4 py-3 flex items-center gap-3 text-white" style={{ backgroundColor: brand }}>
                  <span className="w-10 h-10 rounded-lg bg-white flex items-center justify-center overflow-hidden shrink-0 text-[11px] font-bold" style={{ color: brand }}>
                    {form.logo ? <img src={form.logo} alt="" className="w-full h-full object-contain" /> : form.name.split(/\s+/).filter(Boolean).slice(0, 2).map((w) => w[0]?.toUpperCase()).join('')}
                  </span>
                  <div className="min-w-0">
                    <p className="text-sm font-bold truncate">{form.name || 'Client name'}</p>
                    <p className="text-[11px] opacity-90">Candidate onboarding</p>
                  </div>
                </div>
                <div className="p-4 cc-card !rounded-none !border-0">
                  <p className="cc-text text-xs leading-relaxed whitespace-pre-line">{form.welcomeNote.trim() || 'Your welcome note will appear here.'}</p>
                  <span className="inline-flex mt-3 rounded-lg px-3 py-1.5 text-[11px] font-bold text-white" style={{ backgroundColor: brand }}>
                    Start onboarding
                  </span>
                </div>
              </div>
            </SectionCard>
          </div>
        )}

        {dirty && !readOnly && (
          <div className="cc-card sticky bottom-3 z-10 p-3 flex flex-wrap items-center justify-between gap-2 shadow-lg sm:hidden">
            <span className="cc-text text-xs font-semibold">Unsaved changes</span>
            <div className="flex gap-2">
              <button type="button" className="cc-btn cc-btn-secondary" onClick={discard}>
                Discard
              </button>
              <button type="button" className="cc-btn cc-btn-primary" onClick={save}>
                Save
              </button>
            </div>
          </div>
        )}
      </PageBody>

      {rejecting && (
        <RejectDialog
          clientName={client.name}
          onClose={() => setRejecting(false)}
          onReject={(reason) => {
            if (dirty) return 'Save or discard your changes before deciding.';
            const res = clientService.rejectClient(client.id, reason, actor.name, role);
            if (!res.ok) return res.error;
            showToast(`${client.name} rejected.`);
            return null;
          }}
        />
      )}
      {registering && <ClientDialog client={client} onClose={() => setRegistering(false)} onSaved={showToast} />}
      <Toast message={message} onClose={hideToast} />
    </div>
  );
};

/* ------------------------------------------------------------------ */
/* Page                                                                 */
/* ------------------------------------------------------------------ */

export const ClientOverviewPage: React.FC<{ onNavigate: (view: string) => void }> = ({ onNavigate }) => {
  const data = useClientData();
  const [clientId, setClientId] = useState(() => {
    const wanted = getOverviewClient();
    return data.clients.some((c) => c.id === wanted) ? wanted : data.clients[0]?.id ?? '';
  });

  if (!data.clients.some((c) => c.id === clientId)) {
    return (
      <div className="flex-1 flex flex-col">
        <PageHeader icon={Building2} title="Client Overview" subtitle="Profile, staffing tracks and branding" />
        <PageBody>
          <div className="cc-card p-8 text-center cc-muted text-xs">
            No client selected.{' '}
            <button type="button" className="font-semibold text-[var(--cc-accent)] hover:underline" onClick={() => onNavigate('clients')}>
              Go to Client List
            </button>
          </div>
        </PageBody>
      </div>
    );
  }

  return (
    <OverviewEditor
      key={clientId}
      clientId={clientId}
      onBack={() => onNavigate('clients')}
      onNavigate={onNavigate}
      onSwitch={(id) => {
        setOverviewClient(id, 'view');
        setClientId(id);
      }}
    />
  );
};
