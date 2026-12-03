import React from 'react';
import { Briefcase, Building2, MapPin, Users } from 'lucide-react';
import { SectionCard } from '../../components/page/SectionCard';
import type { Client } from '../../data/mockClientData';
import { industryName, setClientFocus, useClientData } from './clientStore';
import { formatDate, StatusChip } from './ClientUi';

const Detail: React.FC<{ label: string; children: React.ReactNode }> = ({ label, children }) => (
  <div className="min-w-0">
    <p className="cc-muted text-[10px] font-bold uppercase tracking-wider">{label}</p>
    <div className="cc-title text-xs font-semibold mt-0.5 break-words">{children || '—'}</div>
  </div>
);

/** Overview tab of the Client Overview page: client summary plus its locations, vacancies and SPOCs (read-only). */
export const ClientSummaryTab: React.FC<{ client: Client; onNavigate: (view: string) => void }> = ({ client, onNavigate }) => {
  const data = useClientData();
  const locations = data.locations.filter((l) => l.clientId === client.id);
  const vacancies = data.vacancies.filter((v) => v.clientId === client.id);
  const spocs = data.spocs.filter((s) => s.clientId === client.id);
  const parent = data.clients.find((c) => c.id === client.parentId);
  const children = data.clients.filter((c) => c.parentId === client.id);

  const open = (view: string) => {
    setClientFocus(client.id);
    onNavigate(view);
  };

  const groups = [
    { title: 'Locations', icon: MapPin, view: 'client-locations', items: locations.map((l) => ({ key: l.id, text: `${l.name} · ${l.city} (${l.status})` })) },
    { title: 'Vacancies', icon: Briefcase, view: 'client-vacancies', items: vacancies.map((v) => ({ key: v.id, text: `${v.name} · ${v.openings} openings (${v.status})` })) },
    { title: 'SPOCs', icon: Users, view: 'client-spocs', items: spocs.map((s) => ({ key: s.id, text: `${s.name} · ${s.type}` })) },
  ];

  return (
    <div className="space-y-4">
      <SectionCard title="Client summary" subtitle={`${client.entityType} company · Registered ${formatDate(client.createdOn)}`} action={<Building2 className="w-4 h-4 cc-muted" />}>
        <div className="flex flex-wrap gap-1.5 mb-4">
          <StatusChip status={client.status} />
          <StatusChip status={client.verification} />
        </div>
        <div className="grid grid-cols-2 lg:grid-cols-3 gap-3">
          <Detail label="Legal entity">{client.legalEntity}</Detail>
          <Detail label="Industry">{industryName(data, client.industryId)}</Detail>
          <Detail label="Collar type">{client.collarType}</Detail>
          <Detail label="Employee code">
            {client.empCodePattern}
            {client.empCodeStart} onwards
          </Detail>
          <Detail label="Parent company">{parent ? parent.name : client.entityType === 'Parent' ? 'This is a parent company' : '—'}</Detail>
          <Detail label="Business verticals">{client.verticals.join(', ')}</Detail>
          {children.length > 0 && <Detail label="Child entities">{children.map((c) => c.name).join(', ')}</Detail>}
        </div>
      </SectionCard>

      <div className="grid gap-4 lg:grid-cols-3 items-start">
        {groups.map((g) => (
          <section key={g.title} className="cc-card p-3.5 sm:p-4 min-w-0">
            <header className="flex items-center justify-between gap-2 mb-2">
              <h4 className="cc-title text-xs font-bold flex items-center gap-1.5">
                <g.icon className="w-3.5 h-3.5" /> {g.title} ({g.items.length})
              </h4>
              <button type="button" className="text-[11px] font-semibold text-[var(--cc-accent)] hover:underline" onClick={() => open(g.view)}>
                Manage
              </button>
            </header>
            {g.items.length === 0 ? (
              <p className="cc-muted text-[11px]">None yet.</p>
            ) : (
              <ul className="cc-divide max-h-64 overflow-y-auto text-xs">
                {g.items.map((t) => (
                  <li key={t.key} className="py-1.5 text-[11px] cc-text">
                    {t.text}
                  </li>
                ))}
              </ul>
            )}
          </section>
        ))}
      </div>
    </div>
  );
};
