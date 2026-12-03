import React from 'react';
import { Clock, FileCheck2, FileWarning } from 'lucide-react';
import { Chip } from '../dashboard/command-center/shared';
import { REGISTRATION_TONE, registrationState, type Lifecycle, type StatutoryRegistration } from './legalData';

export const LifecycleChip: React.FC<{ status: Lifecycle }> = ({ status }) => <Chip tone={status === 'Active' ? 'good' : 'muted'}>{status}</Chip>;

export const RegistrationChip: React.FC<{ reg: StatutoryRegistration }> = ({ reg }) => {
  const s = registrationState(reg);
  return <Chip tone={REGISTRATION_TONE[s]}>{s}</Chip>;
};

export const FlagChip: React.FC<{ label: string }> = ({ label }) => (
  <span className="cc-accent-chip rounded-md px-2 py-0.5 text-[10px] font-bold whitespace-nowrap">{label}</span>
);

/** Document state of a statutory certificate: uploaded or missing. */
export const CertificateBadge: React.FC<{ reg: StatutoryRegistration }> = ({ reg }) =>
  reg.document ? (
    <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-emerald-600 dark:text-emerald-400" title={reg.document.name}>
      <FileCheck2 className="w-3.5 h-3.5" /> Uploaded
    </span>
  ) : reg.status === 'Inactive' ? (
    <span className="inline-flex items-center gap-1 text-[11px] font-semibold cc-muted">
      <Clock className="w-3.5 h-3.5" /> Not required
    </span>
  ) : (
    <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-amber-600 dark:text-amber-400">
      <FileWarning className="w-3.5 h-3.5" /> Missing
    </span>
  );

export const Detail: React.FC<{ label: string; children: React.ReactNode; mono?: boolean }> = ({ label, children, mono }) => (
  <div className="min-w-0">
    <p className="cc-muted text-[10px] font-bold uppercase tracking-wider">{label}</p>
    <div className={`cc-title text-xs font-semibold mt-0.5 break-words ${mono ? 'font-mono' : ''}`}>{children || '-'}</div>
  </div>
);

/** Empty input is NaN (not 0) so validation can flag it. */
export const num = (v: string) => (v.trim() === '' ? NaN : Number(v));
