import React, { useState } from 'react';
import { Power, PowerOff } from 'lucide-react';
import { SelectMenu } from '../../components/ui/SelectMenu';
import { useRole } from '../../context/RoleContext';
import { Chip } from '../dashboard/command-center/shared';
import { useClientData } from '../clients/clientStore';
import { ClientAvatar } from '../clients/ClientListPage';
import { ActionBtn, ConfirmDialog } from '../clients/ClientUi';
import type { ActiveStatus, RuleState } from './billingData';
import { STATE_TONE } from './billingLogic';
import { billingService } from './billingStore';

export const StateBadge: React.FC<{ state: RuleState }> = ({ state }) => <Chip tone={STATE_TONE[state]}>{state}</Chip>;

/** Client avatar + name for table rows. */
export const ClientCell: React.FC<{ clientId: string }> = ({ clientId }) => {
  const data = useClientData();
  const c = data.clients.find((x) => x.id === clientId);
  return (
    <div className="flex items-center gap-2.5 lg:min-w-[180px]">
      {c && <ClientAvatar client={c} />}
      <p className="cc-title font-semibold">{c?.name ?? '-'}</p>
    </div>
  );
};

/** Client dropdown for forms: active clients (plus the one already chosen). */
export const ClientSelect: React.FC<{ value: string; onChange: (id: string) => void; disabled?: boolean; exclude?: string[] }> = ({ value, onChange, disabled, exclude = [] }) => {
  const data = useClientData();
  const clients = data.clients.filter((c) => c.id === value || (c.status === 'Active' && !exclude.includes(c.id)));
  return (
    <SelectMenu className="cc-input" value={value} onChange={(e) => onChange(e.target.value)} disabled={disabled} aria-label="Client">
      <option value="">Select client</option>
      {clients.map((c) => (
        <option key={c.id} value={c.id}>
          {c.name}
        </option>
      ))}
    </SelectMenu>
  );
};

/** Filter dropdown listing only the clients that have records. */
export const ClientFilter: React.FC<{ value: string; onChange: (id: string) => void; clientIds: string[] }> = ({ value, onChange, clientIds }) => {
  const data = useClientData();
  return (
    <SelectMenu aria-label="Filter by client" className="cc-input" value={value} onChange={(e) => onChange(e.target.value)}>
      <option value="all">All clients</option>
      {data.clients
        .filter((c) => clientIds.includes(c.id))
        .map((c) => (
          <option key={c.id} value={c.id}>
            {c.name}
          </option>
        ))}
    </SelectMenu>
  );
};

export const Dates: React.FC<{ from: string; to?: string }> = ({ from, to }) => (
  <div className="whitespace-nowrap">
    <p className="cc-title font-semibold">{fmt(from)}</p>
    <p className="cc-muted text-[11px]">{to === undefined ? 'onwards' : to ? `to ${fmt(to)}` : 'open-ended'}</p>
  </div>
);

const fmt = (iso: string) => {
  const d = new Date(`${iso.slice(0, 10)}T00:00:00`);
  return Number.isNaN(d.getTime()) ? iso : d.toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' });
};

/** Numeric text input value to number (empty or invalid becomes NaN so validation can flag it). */
export const num = (s: string) => (s.trim() === '' ? NaN : Number(s));

/**
 * Activate / Deactivate with a confirmation dialog. `ask` opens it; render `dialog` once in the page.
 * Activating re-checks overlaps in the store, so a failed activation is reported in the toast.
 */
export function useStatusToggle(kind: 'pricing' | 'slabs' | 'passThrough' | 'credit' | 'grouping', showToast: (msg: string) => void) {
  const { actor } = useRole();
  const [pending, setPending] = useState<{ id: string; name: string; next: ActiveStatus } | null>(null);
  const ask = (id: string, name: string, current: ActiveStatus) => setPending({ id, name, next: current === 'Active' ? 'Inactive' : 'Active' });
  const dialog = pending && (
    <ConfirmDialog
      title={pending.next === 'Inactive' ? 'Deactivate configuration?' : 'Activate configuration?'}
      danger={pending.next === 'Inactive'}
      confirmLabel={pending.next === 'Inactive' ? 'Deactivate' : 'Activate'}
      message={
        pending.next === 'Inactive' ? (
          <>
            <strong>{pending.name}</strong> will stop applying to new billing runs. Past invoices are not affected.
          </>
        ) : (
          <>
            <strong>{pending.name}</strong> will apply to billing again from its effective date.
          </>
        )
      }
      onConfirm={() => {
        const res = billingService.setStatus(kind, pending.id, pending.next, actor.name);
        showToast(res.ok ? `${pending.name} ${pending.next === 'Active' ? 'activated' : 'deactivated'}.` : res.error);
      }}
      onClose={() => setPending(null)}
    />
  );
  return { ask, dialog };
}

export const ToggleAction: React.FC<{ status: ActiveStatus; onClick: () => void }> = ({ status, onClick }) =>
  status === 'Active' ? (
    <ActionBtn icon={<PowerOff className="w-3.5 h-3.5" />} label="Deactivate" tone="bad" onClick={onClick} />
  ) : (
    <ActionBtn icon={<Power className="w-3.5 h-3.5" />} label="Activate" tone="good" onClick={onClick} />
  );

/** Switch with a label and hint, used in the billing forms. */
export const ToggleField: React.FC<{ label: string; hint?: string; children: React.ReactNode }> = ({ label, hint, children }) => (
  <div className="flex items-center justify-between gap-3 rounded-lg border px-3 py-2" style={{ borderColor: 'var(--cc-card-border)' }}>
    <div className="min-w-0">
      <p className="cc-title text-xs font-semibold">{label}</p>
      {hint && <p className="cc-muted text-[11px]">{hint}</p>}
    </div>
    {children}
  </div>
);
