import React, { useRef, useState } from 'react';
import { Download, FileText, Pencil, Power, PowerOff, RefreshCw, Trash2, Upload } from 'lucide-react';
import { SelectMenu } from '../../../components/ui/SelectMenu';
import { useRole } from '../../../context/RoleContext';
import { PLAN_TYPE_LABEL, POLICY_DOC_KINDS, premiumSplit, type InsurancePlan, type PolicyDocKind } from '../../../data/mockInsuranceData';
import { downloadBlob } from '../../../utils/download';
import { Chip } from '../../dashboard/command-center/shared';
import { ConfirmDialog, Field, FormError, SidePanel, formatDate } from '../../clients/ClientUi';
import { useLegalData } from '../../legal/legalStore';
import { HEALTH_TONE, PLAN_TYPE_TONE, RENEWAL_TONE, formatInr } from '../ui';
import { DOC_EXTENSIONS, DOC_MAX_KB, insuranceService, isPlanActive, planEligibility, planDisplayHealth } from './insuranceStore';
import type { PlanStats } from './insuranceView';

/** Uploaded files are kept in memory for this session only (the policy records persist, the file bytes do not). */
const sessionFiles = new Map<string, File>();

const Detail: React.FC<{ label: string; children: React.ReactNode }> = ({ label, children }) => (
  <div className="min-w-0">
    <p className="cc-muted text-[10px] font-bold uppercase tracking-wider">{label}</p>
    <div className="cc-title text-xs font-semibold mt-0.5 break-words">{children || '—'}</div>
  </div>
);

export const PolicyView: React.FC<{
  stats: PlanStats;
  canManage: boolean;
  onClose: () => void;
  onEdit: (p: InsurancePlan) => void;
  onRenew: (p: InsurancePlan) => void;
  onToggle: (p: InsurancePlan) => void;
  onToast: (m: string) => void;
}> = ({ stats, canManage, onClose, onEdit, onRenew, onToggle, onToast }) => {
  const { role } = useRole();
  const legal = useLegalData();
  const p = stats.plan;
  const el = planEligibility(p);
  const health = planDisplayHealth(p);
  const split = premiumSplit(p);
  const fileRef = useRef<HTMLInputElement>(null);
  const [kind, setKind] = useState<PolicyDocKind>('Policy schedule');
  const [error, setError] = useState<string | null>(null);
  const [removing, setRemoving] = useState<string | null>(null);

  const upload = (file?: File) => {
    if (!file) return;
    setError(null);
    const res = insuranceService.addDocument(p.id, { name: file.name, sizeKb: Math.max(1, Math.ceil(file.size / 1024)) }, kind, role);
    if (fileRef.current) fileRef.current.value = '';
    if (!res.ok) return setError(res.error);
    if (res.data) sessionFiles.set(res.data, file);
    onToast(`${file.name} attached.`);
  };

  const open = (id: string, name: string) => {
    const f = sessionFiles.get(id);
    if (!f) return onToast('This file was uploaded in an earlier session; only its record is kept in this demo.');
    downloadBlob(f, name);
  };

  return (
    <SidePanel title={p.name} subtitle={`${PLAN_TYPE_LABEL[p.type]} · ${p.client}`} onClose={onClose} wide>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap gap-1.5">
          <Chip tone={PLAN_TYPE_TONE[p.type]}>{p.type}</Chip>
          <Chip tone={HEALTH_TONE[health.status]}>{health.status}</Chip>
          {p.renewal && <Chip tone={RENEWAL_TONE[p.renewal.status]}>Renewal: {p.renewal.status}</Chip>}
        </div>
        {canManage && (
          <div className="flex flex-wrap gap-1.5">
            <button type="button" className="cc-btn cc-btn-secondary !h-8" onClick={() => onEdit(p)}>
              <Pencil className="w-3.5 h-3.5" /> Edit
            </button>
            <button type="button" className="cc-btn cc-btn-primary !h-8" onClick={() => onRenew(p)}>
              <RefreshCw className="w-3.5 h-3.5" /> Renewal
            </button>
            <button type="button" className={`cc-btn !h-8 cc-btn-tone ${isPlanActive(p) ? 'tone-bad' : 'tone-good'}`} onClick={() => onToggle(p)}>
              {isPlanActive(p) ? <PowerOff className="w-3.5 h-3.5" /> : <Power className="w-3.5 h-3.5" />} {isPlanActive(p) ? 'Deactivate' : 'Activate'}
            </button>
          </div>
        )}
      </div>

      <div className="grid grid-cols-2 gap-3">
        <Detail label="Insurer">{p.insurer}</Detail>
        <Detail label="Policy number">{p.policyNo}</Detail>
        <Detail label="Coverage amount">{formatInr(p.sumInsured)} per employee</Detail>
        <Detail label="Annual premium">
          {formatInr(p.premium)} (employer {formatInr(split.employer)}, employee {formatInr(split.employee)})
        </Detail>
        <Detail label="Policy period">
          {formatDate(p.policyStart)} to {formatDate(p.policyEnd)}
        </Detail>
        <Detail label="Days to expiry">{health.daysLeft >= 0 ? `${health.daysLeft} days` : `Expired ${Math.abs(health.daysLeft)} days ago`}</Detail>
        {p.type === 'GMC' && <Detail label="TPA">{p.tpa}</Detail>}
        {p.type === 'GMC' && <Detail label="Dependants">{['Employee', p.spouseCovered && 'spouse', p.childrenCovered > 0 && `${p.childrenCovered} children`, p.parentsCovered && 'parents'].filter(Boolean).join(' + ')}</Detail>}
        {p.type === 'WC' && <Detail label="Risk category">{p.riskCategory}</Detail>}
        <Detail label="Policyholder entity">{legal.entities.find((e) => e.id === p.legalEntityId)?.name}</Detail>
      </div>

      <section className="cc-card p-3 space-y-2">
        <h4 className="cc-title text-xs font-bold">Eligibility and coverage</h4>
        <p className="text-[11px] cc-text">
          Covers <strong>{el.categories.join(', ')}</strong> employees of {p.client}. ESIC applicability: <strong>{el.esicRule}</strong>.
        </p>
        <div className="grid grid-cols-4 gap-2 text-center">
          {[
            ['Eligible', stats.eligible.length],
            ['Insured', stats.enrolled],
            ['Pending', stats.pending],
            ['Not enrolled', stats.notEnrolled.length],
          ].map(([l, v]) => (
            <div key={l as string} className="rounded-lg border p-2" style={{ borderColor: 'var(--cc-divider)' }}>
              <p className="cc-title text-lg font-bold tabular-nums">{v}</p>
              <p className="cc-muted text-[10px]">{l}</p>
            </div>
          ))}
        </div>
        <p className="cc-muted text-[11px]">Coverage {stats.coveragePct}% of eligible employees · employer cost {formatInr(stats.employerCost)} per year</p>
      </section>

      <section className="cc-card p-3 space-y-2">
        <h4 className="cc-title text-xs font-bold">Renewal</h4>
        {p.renewal ? (
          <p className="text-[11px] cc-text">
            <Chip tone={RENEWAL_TONE[p.renewal.status]}>{p.renewal.status}</Chip> updated {formatDate(p.renewal.updatedOn)}
            {p.renewal.notes ? ` · ${p.renewal.notes}` : ''}
          </p>
        ) : (
          <p className="cc-muted text-[11px]">No renewal activity recorded.</p>
        )}
        {(p.renewalHistory ?? []).length > 0 && (
          <ul className="cc-divide">
            {(p.renewalHistory ?? []).map((r, i) => (
              <li key={i} className="py-1.5 text-[11px] cc-text">
                Renewed {formatDate(r.on)} by {r.by}: {r.previousPolicyNo} (to {formatDate(r.previousEnd)}) → {r.newPolicyNo} (to {formatDate(r.newEnd)})
              </li>
            ))}
          </ul>
        )}
      </section>

      <section className="cc-card p-3 space-y-2">
        <h4 className="cc-title text-xs font-bold">Policy documents ({(p.documents ?? []).length})</h4>
        {canManage && (
          <div className="space-y-2">
            <FormError message={error} />
            <div className="grid grid-cols-1 sm:grid-cols-[1fr_auto] gap-2 items-end">
              <Field label="Document type">
                <SelectMenu className="cc-input" value={kind} onChange={(e) => setKind(e.target.value as PolicyDocKind)}>
                  {POLICY_DOC_KINDS.map((k) => (
                    <option key={k}>{k}</option>
                  ))}
                </SelectMenu>
              </Field>
              <div>
                <input ref={fileRef} type="file" accept={DOC_EXTENSIONS.map((e) => `.${e}`).join(',')} className="sr-only" aria-label="Upload policy document" onChange={(e) => upload(e.target.files?.[0])} />
                <button type="button" className="cc-btn cc-btn-primary w-full sm:w-auto" onClick={() => fileRef.current?.click()}>
                  <Upload className="w-3.5 h-3.5" /> Upload document
                </button>
              </div>
            </div>
            <p className="cc-muted text-[11px]">
              {DOC_EXTENSIONS.join(', ').toUpperCase()} up to {DOC_MAX_KB / 1024} MB. Download is available until the page is refreshed; the document record is kept.
            </p>
          </div>
        )}
        {(p.documents ?? []).length === 0 ? (
          <p className="cc-muted text-[11px]">No documents attached.</p>
        ) : (
          <ul className="cc-divide">
            {(p.documents ?? []).map((d) => (
              <li key={d.id} className="py-2 flex items-center justify-between gap-2 text-[11px]">
                <span className="min-w-0 flex items-start gap-2 cc-text">
                  <FileText className="w-3.5 h-3.5 shrink-0 mt-0.5" />
                  <span className="min-w-0">
                    <strong className="cc-title break-all">{d.name}</strong>
                    <span className="cc-muted block">
                      {d.kind} · {d.sizeKb} KB · {d.uploadedBy} · {formatDate(d.at)}
                    </span>
                  </span>
                </span>
                <span className="flex gap-1.5 shrink-0">
                  <button type="button" className="cc-btn cc-btn-secondary !h-7 !px-2" aria-label={`Download ${d.name}`} onClick={() => open(d.id, d.name)}>
                    <Download className="w-3 h-3" />
                  </button>
                  {canManage && (
                    <button type="button" className="cc-btn cc-btn-tone tone-bad !h-7 !px-2" aria-label={`Remove ${d.name}`} onClick={() => setRemoving(d.id)}>
                      <Trash2 className="w-3 h-3" />
                    </button>
                  )}
                </span>
              </li>
            ))}
          </ul>
        )}
      </section>

      {removing && (
        <ConfirmDialog
          title="Remove document?"
          danger
          confirmLabel="Remove"
          message={<>{(p.documents ?? []).find((d) => d.id === removing)?.name} will be removed from this policy.</>}
          onConfirm={() => {
            insuranceService.removeDocument(p.id, removing, role);
            sessionFiles.delete(removing);
            setError(null);
            onToast('Document removed.');
          }}
          onClose={() => setRemoving(null)}
        />
      )}
    </SidePanel>
  );
};
