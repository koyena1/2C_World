import React, { useMemo, useState } from 'react';
import { CheckCircle2, Download, Network, Save, Users, UserX } from 'lucide-react';
import { PageHeader } from '../../components/page/PageHeader';
import { PageBody } from '../../components/page/PageBody';
import { KpiCard } from '../../components/page/KpiCard';
import { SectionCard } from '../../components/page/SectionCard';
import { SelectMenu } from '../../components/ui/SelectMenu';
import { Toast } from '../../components/ui/Toast';
import { useToast } from '../../hooks/useToast';
import { Chip } from '../dashboard/command-center/shared';
import type { Candidate } from '../../types/onboarding';
import { EmptyRow, exportRowsCsv, FilterBar, KpiGrid, PagerBar, SearchBox, usePaging } from '../clients/ClientUi';
import { createListStore } from './listStore';
import { AccessSection } from '../../access/sectionAccess';

export interface HierarchyRow { id: string; first: string; second: string; workMode: string; clientLocation: string; active: boolean }
const WORK_MODES = ['Office', 'Hybrid', 'WFH', 'Client Location'];

/** Reporting chain per candidate id; saved rows live here so other pages can read them later. */
export const hierarchyStore = createListStore<HierarchyRow>([]);
const blank = (id: string): HierarchyRow => ({ id, first: '', second: '', workMode: '', clientLocation: '', active: true });

export const HierarchyPage: React.FC<{ candidates: Candidate[] }> = ({ candidates }) => {
  const saved = hierarchyStore.use();
  const { message, showToast, hideToast } = useToast(3500);
  const people = useMemo(() => candidates.filter((c) => c.joiningStatus === 'Joined' || c.joiningStatus === 'Offer Accepted' || c.joiningStatus === 'Yet to Join'), [candidates]);
  const managerOptions = useMemo(() => candidates.filter((c) => c.joiningStatus === 'Joined').map((c) => ({ id: c.id, label: `${c.firstName} ${c.lastName} (${c.userId})` })), [candidates]);

  // Edits stay in a draft until Save, like the dev "Save" button.
  const [draft, setDraft] = useState<Record<string, HierarchyRow>>({});
  const [search, setSearch] = useState('');
  const [f1, setF1] = useState('all');
  const [f2, setF2] = useState('all');
  const [bulk, setBulk] = useState({ first: '', second: '', workMode: '', clientLocation: '' });

  const rowOf = (id: string): HierarchyRow => draft[id] ?? saved.find((s) => s.id === id) ?? blank(id);
  const dirty = Object.keys(draft).length;
  const set = (id: string, patch: Partial<HierarchyRow>) => setDraft((d) => ({ ...d, [id]: { ...rowOf(id), ...patch } }));

  const rows = people.filter((c) => {
    const r = rowOf(c.id);
    const q = search.trim().toLowerCase();
    return (f1 === 'all' || (f1 === 'none' ? !r.first : r.first === f1)) && (f2 === 'all' || (f2 === 'none' ? !r.second : r.second === f2)) && (!q || `${c.firstName} ${c.lastName} ${c.userId}`.toLowerCase().includes(q));
  });
  const { page, setPage, totalPages, pageItems } = usePaging(rows, `${search}|${f1}|${f2}`);

  const assigned = people.filter((c) => rowOf(c.id).first).length;
  const nameOf = (id: string) => managerOptions.find((m) => m.id === id)?.label ?? '';

  const save = () => {
    const errors = Object.values(draft).filter((r) => r.first && (r.first === r.second || r.first === r.id || r.second === r.id));
    if (errors.length) return showToast('A person cannot report to themselves, and the 1st and 2nd manager must be different.');
    Object.values(draft).forEach((r) => (saved.some((s) => s.id === r.id) ? hierarchyStore.update(r.id, r) : hierarchyStore.add(r)));
    showToast(`Hierarchy saved for ${dirty} candidate${dirty === 1 ? '' : 's'}.`);
    setDraft({});
  };

  const applyBulk = () => {
    const ids = pageItems.map((c) => c.id);
    const patch: Partial<HierarchyRow> = {};
    (Object.keys(bulk) as (keyof typeof bulk)[]).forEach((k) => bulk[k] && (patch[k] = bulk[k]));
    if (!Object.keys(patch).length) return showToast('Choose at least one bulk value first.');
    setDraft((d) => Object.fromEntries([...Object.entries(d), ...ids.map((id) => [id, { ...(d[id] ?? rowOf(id)), ...patch }] as const)]));
    showToast(`Applied to the ${ids.length} candidates on this page. Click Save to keep them.`);
  };

  const mgrSelect = (value: string, onChange: (v: string) => void, label: string, exclude?: string) => (
    <SelectMenu className="cc-input !h-8 w-full sm:w-auto sm:min-w-[170px]" aria-label={label} value={value} onChange={(e) => onChange(e.target.value)}>
      <option value="">Select manager</option>
      {managerOptions.filter((m) => m.id !== exclude).map((m) => (
        <option key={m.id} value={m.id}>{m.label}</option>
      ))}
    </SelectMenu>
  );

  return (
    <div className="flex-1 flex flex-col">
      <PageHeader
        icon={Network}
        title="Candidate Hierarchy Import"
        subtitle="Set the 1st and 2nd reporting manager, work mode and status for each candidate"
        actions={
          <>
            <AccessSection view="hierarchy" id="export">
            <button type="button" className="cc-btn cc-btn-secondary" onClick={() => exportRowsCsv('candidate-hierarchy.csv', ['Employee Code', 'Candidate', '1st Manager', '2nd Manager', 'Work Mode', 'Client Location', 'Status'], rows.map((c) => { const r = rowOf(c.id); return [c.userId, `${c.firstName} ${c.lastName}`, nameOf(r.first), nameOf(r.second), r.workMode, r.clientLocation, r.active ? 'Active' : 'Inactive']; }))}>
              <Download className="w-3.5 h-3.5" /> Export
            </button>
            </AccessSection>
            <button type="button" className="cc-btn cc-btn-primary" disabled={!dirty} onClick={save}>
              <Save className="w-3.5 h-3.5" /> Save{dirty ? ` (${dirty})` : ''}
            </button>
          </>
        }
      />
      <PageBody>
        <AccessSection view="hierarchy" id="kpi-cards">
        <KpiGrid>
          <KpiCard label="Candidates" value={String(people.length)} detail="Joined or joining" icon={Users} tone="info" />
          <KpiCard label="With a 1st manager" value={String(assigned)} detail="Reporting line set" icon={CheckCircle2} tone="good" />
          <KpiCard label="No manager yet" value={String(people.length - assigned)} detail="Need a reporting line" icon={UserX} tone={people.length - assigned ? 'warn' : 'good'} />
          <KpiCard label="Unsaved changes" value={String(dirty)} detail="Click Save to keep them" icon={Save} tone={dirty ? 'warn' : 'muted'} />
        </KpiGrid>
        </AccessSection>

        <AccessSection view="hierarchy" id="bulk-assign">
        <SectionCard title="Bulk assign" subtitle="Fill the same values for every candidate on the current page, then Save">
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-2 items-end">
            {mgrSelect(bulk.first, (v) => setBulk((b) => ({ ...b, first: v })), 'Bulk 1st manager')}
            {mgrSelect(bulk.second, (v) => setBulk((b) => ({ ...b, second: v })), 'Bulk 2nd manager')}
            <SelectMenu className="cc-input !h-8" aria-label="Bulk work mode" value={bulk.workMode} onChange={(e) => setBulk((b) => ({ ...b, workMode: e.target.value }))}>
              <option value="">Work mode</option>
              {WORK_MODES.map((m) => <option key={m} value={m}>{m}</option>)}
            </SelectMenu>
            <input className="cc-input !h-8" aria-label="Bulk client location" placeholder="Client location" value={bulk.clientLocation} onChange={(e) => setBulk((b) => ({ ...b, clientLocation: e.target.value }))} />
            <button type="button" className="cc-btn cc-btn-secondary !h-8" onClick={applyBulk}>Apply to page</button>
          </div>
        </SectionCard>
        </AccessSection>

        <AccessSection view="hierarchy" id="reporting-hierarchy">
        <SectionCard title="Reporting hierarchy" subtitle="Managers come from joined employees">
          <FilterBar className="lg:grid-cols-3">
            <SearchBox value={search} onChange={setSearch} placeholder="Search by employee code or name" />
            <SelectMenu aria-label="Filter by 1st manager" className="cc-input" value={f1} onChange={(e) => setF1(e.target.value)}>
              <option value="all">All 1st managers</option>
              <option value="none">No 1st manager</option>
              {managerOptions.map((m) => <option key={m.id} value={m.id}>{m.label}</option>)}
            </SelectMenu>
            <SelectMenu aria-label="Filter by 2nd manager" className="cc-input" value={f2} onChange={(e) => setF2(e.target.value)}>
              <option value="all">All 2nd managers</option>
              <option value="none">No 2nd manager</option>
              {managerOptions.map((m) => <option key={m.id} value={m.id}>{m.label}</option>)}
            </SelectMenu>
          </FilterBar>
          <div className="cc-table-wrap">
            <table className="cc-table min-w-[1100px]">
              <thead>
                <tr><th>S.No.</th><th>Employee code</th><th>Candidate name</th><th>1st reporting manager</th><th>2nd reporting manager</th><th>Work mode</th><th>Client location</th><th>Status</th></tr>
              </thead>
              <tbody>
                {pageItems.length === 0 && <EmptyRow cols={8}>No candidates match these filters.</EmptyRow>}
                {pageItems.map((c, i) => {
                  const r = rowOf(c.id);
                  return (
                    <tr key={c.id} className={draft[c.id] ? 'bg-amber-50/60 dark:bg-amber-500/5' : undefined}>
                      <td className="tabular-nums cc-muted">{(page - 1) * 10 + i + 1}</td>
                      <td className="tabular-nums">{c.userId}</td>
                      <td className="cc-title font-semibold">{c.firstName} {c.lastName}</td>
                      <td>{mgrSelect(r.first, (v) => set(c.id, { first: v }), `1st manager for ${c.firstName}`, c.id)}</td>
                      <td>{mgrSelect(r.second, (v) => set(c.id, { second: v }), `2nd manager for ${c.firstName}`, c.id)}</td>
                      <td>
                        <SelectMenu className="cc-input !h-8" aria-label={`Work mode for ${c.firstName}`} value={r.workMode} onChange={(e) => set(c.id, { workMode: e.target.value })}>
                          <option value="">Select</option>
                          {WORK_MODES.map((m) => <option key={m} value={m}>{m}</option>)}
                        </SelectMenu>
                      </td>
                      <td><input className="cc-input !h-8" aria-label={`Client location for ${c.firstName}`} value={r.clientLocation} placeholder="Optional" onChange={(e) => set(c.id, { clientLocation: e.target.value })} /></td>
                      <td>
                        <button type="button" aria-label={`Toggle status for ${c.firstName}`} onClick={() => set(c.id, { active: !r.active })}>
                          <Chip tone={r.active ? 'good' : 'muted'}>{r.active ? 'Active' : 'Inactive'}</Chip>
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
          <PagerBar page={page} totalPages={totalPages} total={rows.length} label="candidates" onPage={setPage} />
        </SectionCard>
        </AccessSection>
      </PageBody>
      <Toast message={message} onClose={hideToast} />
    </div>
  );
};
