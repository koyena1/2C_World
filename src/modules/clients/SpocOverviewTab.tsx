import React, { useMemo, useState } from 'react';
import { AlertTriangle, Building2, CheckCircle2, Download, Eye, Layers, ShieldAlert, Users } from 'lucide-react';
import { PageHeader } from '../../components/page/PageHeader';
import { PageBody } from '../../components/page/PageBody';
import { KpiCard } from '../../components/page/KpiCard';
import { SectionCard } from '../../components/page/SectionCard';
import { SelectMenu } from '../../components/ui/SelectMenu';
import { Chip } from '../dashboard/command-center/shared';
import { CONTACT_DEPARTMENTS, ESCALATION_LEVELS, type Client, type EscalationRule } from '../../data/mockClientData';
import { clientName, locationName, useClientData } from './clientStore';
import { ActionBtn, EmptyRow, exportRowsCsv, FilterBar, KpiGrid, PagerBar, RowActions, SearchBox, SidePanel, StatusChip, usePaging } from './ClientUi';
import { clientCoverage, formatSla, ruleIsLive, spocDepartment, type CoverageStatus } from './spocMatrix';

const STATUS_TONE: Record<CoverageStatus, 'good' | 'warn' | 'bad'> = { Full: 'good', Partial: 'warn', None: 'bad' };

/** Escalation levels as three small chips: green when covered by a live rule, red when missing. */
const LevelChips: React.FC<{ levels: Record<'L1' | 'L2' | 'L3', boolean> }> = ({ levels }) => (
  <div className="flex gap-1" aria-label="Escalation level coverage">
    {ESCALATION_LEVELS.map((l) => (
      <Chip key={l} tone={levels[l] ? 'good' : 'bad'}>
        {l} {levels[l] ? '✓' : '✗'}
      </Chip>
    ))}
  </div>
);

const ClientDetail: React.FC<{ client: Client; onClose: () => void; onOpenMatrix: (clientId: string) => void }> = ({ client, onClose, onOpenMatrix }) => {
  const data = useClientData();
  const cov = clientCoverage(data, client.id);
  const contacts = data.spocs.filter((s) => s.clientId === client.id);
  const rules = data.escalations.filter((r) => r.clientId === client.id);

  // Group rules into chains (location + trigger).
  const chains = useMemo(() => {
    const m = new Map<string, EscalationRule[]>();
    rules.forEach((r) => m.set(`${r.locationId}|${r.trigger}`, [...(m.get(`${r.locationId}|${r.trigger}`) ?? []), r]));
    return [...m.values()].map((rs) => rs.sort((a, b) => a.level.localeCompare(b.level)));
  }, [rules]);

  return (
    <SidePanel title={client.name} subtitle={`${contacts.length} contacts · ${rules.length} escalation rules`} onClose={onClose} wide>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <Chip tone={STATUS_TONE[cov.status]}>{cov.status} escalation coverage</Chip>
          <LevelChips levels={cov.levels} />
        </div>
        <button type="button" className="cc-btn cc-btn-secondary" onClick={() => onOpenMatrix(client.id)}>
          <Layers className="w-3.5 h-3.5" /> Open matrix
        </button>
      </div>

      <section className="space-y-2">
        <h4 className="cc-title text-xs font-bold">Contacts by department</h4>
        {CONTACT_DEPARTMENTS.map((d) => {
          const list = contacts.filter((s) => spocDepartment(s) === d);
          return (
            <div key={d} className="cc-card p-3">
              <p className="cc-title text-xs font-bold mb-1">
                {d} <span className="cc-muted font-normal">({list.length})</span>
              </p>
              {list.length === 0 ? (
                <p className="text-[11px] text-rose-500">No contact for this department.</p>
              ) : (
                <ul className="cc-divide">
                  {list.map((s) => (
                    <li key={s.id} className="py-1.5 flex flex-wrap items-start justify-between gap-2 text-[11px] cc-text">
                      <span className="min-w-0">
                        <strong className="cc-title">{s.name}</strong> · {s.designation}
                        <span className="cc-muted block">
                          {locationName(data, s.locationId)} · {s.phone}
                          {s.altPhone ? ` / ${s.altPhone}` : ''} · {s.email}
                        </span>
                      </span>
                      <StatusChip status={s.status} />
                    </li>
                  ))}
                </ul>
              )}
            </div>
          );
        })}
      </section>

      <section className="space-y-2">
        <h4 className="cc-title text-xs font-bold">Escalation chains</h4>
        {chains.length === 0 && <p className="cc-muted text-[11px]">No escalation chain configured yet.</p>}
        {chains.map((chain) => (
          <div key={`${chain[0].locationId}|${chain[0].trigger}`} className="cc-card p-3">
            <p className="cc-title text-xs font-bold mb-1">
              {chain[0].trigger} <span className="cc-muted font-normal">· {locationName(data, chain[0].locationId)}</span>
            </p>
            <ol className="cc-divide">
              {chain.map((r) => (
                <li key={r.id} className="py-1.5 flex flex-wrap items-center justify-between gap-2 text-[11px] cc-text">
                  <span>
                    <strong>{r.level}</strong> · {data.spocs.find((s) => s.id === r.spocId)?.name ?? '—'} · {r.priority} · respond in {formatSla(r.responseSlaMins)}
                  </span>
                  <StatusChip status={ruleIsLive(data, r) ? 'Active' : 'Inactive'} />
                </li>
              ))}
            </ol>
          </div>
        ))}
      </section>
    </SidePanel>
  );
};

export const SpocOverviewTab: React.FC<{ tabs: React.ReactNode; onOpenMatrix: (clientId: string) => void; onOpenContacts: () => void }> = ({ tabs, onOpenMatrix, onOpenContacts }) => {
  const data = useClientData();
  const [search, setSearch] = useState('');
  const [coverage, setCoverage] = useState('all');
  const [clientStatus, setClientStatus] = useState('Active');
  const [viewing, setViewing] = useState<string | null>(null);

  const all = useMemo(() => data.clients.map((c) => ({ client: c, cov: clientCoverage(data, c.id) })), [data]);

  const rows = useMemo(() => {
    const q = search.trim().toLowerCase();
    return all.filter(({ client, cov }) => (clientStatus === 'all' || client.status === clientStatus) && (coverage === 'all' || cov.status === coverage) && (!q || client.name.toLowerCase().includes(q)));
  }, [all, search, coverage, clientStatus]);

  const { page, setPage, totalPages, pageItems } = usePaging(rows, `${search}|${coverage}|${clientStatus}`);

  const active = all.filter((x) => x.client.status === 'Active');
  const full = active.filter((x) => x.cov.status === 'Full').length;
  const noContact = active.filter((x) => x.cov.activeContacts === 0).length;
  const gaps = active.filter((x) => x.cov.status !== 'Full').length;
  const viewingClient = data.clients.find((c) => c.id === viewing);

  return (
    <div className="flex-1 flex flex-col">
      <PageHeader
        icon={Building2}
        title="Client SPOC Manage"
        subtitle="Contacts, departments and escalation matrix for each client and location"
        actions={
          <button
            type="button"
            className="cc-btn cc-btn-secondary"
            onClick={() =>
              exportRowsCsv(
                'client-contact-coverage.csv',
                ['Client', 'Client Status', 'Active Contacts', ...CONTACT_DEPARTMENTS, 'L1', 'L2', 'L3', 'Active Rules', 'Locations With Own Setup', 'Escalation Coverage'],
                rows.map(({ client, cov }) => [
                  client.name,
                  client.status,
                  cov.activeContacts,
                  ...CONTACT_DEPARTMENTS.map((d) => cov.departments[d]),
                  ...ESCALATION_LEVELS.map((l) => (cov.levels[l] ? 'Covered' : 'Missing')),
                  cov.activeRules,
                  cov.locationSpecific,
                  cov.status,
                ])
              )
            }
          >
            <Download className="w-3.5 h-3.5" /> Export
          </button>
        }
      />
      <PageBody>
        {tabs}
        <KpiGrid>
          <KpiCard label="Active clients" value={String(active.length)} detail={`${data.spocs.filter((s) => s.status === 'Active').length} active contacts`} icon={Users} tone="info" />
          <KpiCard label="Full L1 to L3" value={`${full}/${active.length}`} detail="Escalation chain complete" icon={CheckCircle2} tone="good" />
          <KpiCard label="Escalation gaps" value={String(gaps)} detail={gaps ? 'Missing at least one level' : 'No gaps'} icon={ShieldAlert} tone={gaps ? 'warn' : 'good'} />
          <KpiCard label="Clients without contact" value={String(noContact)} detail={noContact ? 'No active contact' : 'All have a contact'} icon={AlertTriangle} tone={noContact ? 'bad' : 'good'} />
        </KpiGrid>

        <SectionCard title="Client-wise coverage" subtitle="Department contacts and escalation levels for each client">
          <FilterBar className="lg:grid-cols-3">
            <SearchBox value={search} onChange={setSearch} placeholder="Search client" />
            <SelectMenu aria-label="Filter by client status" className="cc-input" value={clientStatus} onChange={(e) => setClientStatus(e.target.value)}>
              <option value="Active">Active clients</option>
              <option value="Inactive">Inactive clients</option>
              <option value="all">All clients</option>
            </SelectMenu>
            <SelectMenu aria-label="Filter by escalation coverage" className="cc-input" value={coverage} onChange={(e) => setCoverage(e.target.value)}>
              <option value="all">All coverage</option>
              <option value="Full">Full (L1 to L3)</option>
              <option value="Partial">Partial</option>
              <option value="None">None</option>
            </SelectMenu>
          </FilterBar>

          <div className="cc-table-wrap">
            <table className="cc-table min-w-[960px]">
              <thead>
                <tr>
                  <th>Client</th>
                  <th>Contacts</th>
                  {CONTACT_DEPARTMENTS.map((d) => (
                    <th key={d}>{d}</th>
                  ))}
                  <th>Escalation</th>
                  <th>Coverage</th>
                  <th>Action</th>
                </tr>
              </thead>
              <tbody>
                {pageItems.length === 0 && <EmptyRow cols={CONTACT_DEPARTMENTS.length + 5}>No clients match these filters.</EmptyRow>}
                {pageItems.map(({ client, cov }) => (
                  <tr key={client.id}>
                    <td>
                      <p className="cc-title font-semibold">{client.name}</p>
                      <p className="cc-muted text-[11px]">
                        {cov.activeRules} active rules · {cov.locationSpecific} location{cov.locationSpecific === 1 ? '' : 's'} with own setup
                      </p>
                    </td>
                    <td className="tabular-nums">
                      {cov.activeContacts}
                      {cov.totalContacts > cov.activeContacts && <span className="cc-muted text-[11px]"> / {cov.totalContacts}</span>}
                    </td>
                    {CONTACT_DEPARTMENTS.map((d) => (
                      <td key={d} className="tabular-nums">
                        {cov.departments[d] > 0 ? <span className="font-semibold">{cov.departments[d]}</span> : <span className="text-rose-500" aria-label={`No ${d} contact`}>—</span>}
                      </td>
                    ))}
                    <td>
                      <LevelChips levels={cov.levels} />
                    </td>
                    <td>
                      <Chip tone={STATUS_TONE[cov.status]}>{cov.status}</Chip>
                    </td>
                    <td>
                      <RowActions>
                        <ActionBtn icon={<Eye className="w-3.5 h-3.5" />} label="View" onClick={() => setViewing(client.id)} />
                        <ActionBtn icon={<Layers className="w-3.5 h-3.5" />} label="Matrix" tone="info" onClick={() => onOpenMatrix(client.id)} />
                      </RowActions>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <PagerBar page={page} totalPages={totalPages} total={rows.length} label="clients" onPage={setPage} />
          <p className="cc-muted text-[11px]">
            A level counts as covered when an active rule at that level has an active contact. Department numbers count active contacts.{' '}
            <button type="button" className="underline" onClick={onOpenContacts}>
              Manage contacts
            </button>
          </p>
        </SectionCard>
      </PageBody>

      {viewingClient && <ClientDetail client={viewingClient} onClose={() => setViewing(null)} onOpenMatrix={(id) => { setViewing(null); onOpenMatrix(id); }} />}
    </div>
  );
};
