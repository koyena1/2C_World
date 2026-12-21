import React, { useMemo, useState } from 'react';
import { Banknote, FileText, FileCheck2, IdCard, LayoutDashboard, ListChecks, Mailbox, ShieldCheck, Users, type LucideIcon } from 'lucide-react';
import { PageHeader } from '../../components/page/PageHeader';
import { PageBody } from '../../components/page/PageBody';
import { CategoryTabs } from '../../components/page/CategoryTabs';
import { KpiCard } from '../../components/page/KpiCard';
import { SectionCard } from '../../components/page/SectionCard';
import { SelectMenu } from '../../components/ui/SelectMenu';
import type { Candidate, KycRecord } from '../../types/onboarding';
import { EmptyRow, exportRowsCsv, Field, FilterBar, KpiGrid, PagerBar, SearchBox, usePaging, formatDate } from '../clients/ClientUi';
import { AccessSection, useVisibleTabs } from '../../access/sectionAccess';

/**
 * Candidate dashboards: the Dev Server's Dashboard sub-menu (Over View, Offer Letter, Candidate Status,
 * Documents, Other Letter, Stat UAN, Stat ESIC). Each is a set of KPI cards that all share one filter bar
 * (client, location, designation, candidate status, bank verification, registration / joining / end-of-contract
 * dates, Aadhaar / PAN / bank / UAN status, search, "show my candidate"). Click a card to list the candidates behind it.
 */
const MY_EMAIL = 'ananya.m@2coms.com';
type Kyc = KycRecord['documentType'];
const rec = (c: Candidate, t: Kyc) => c.kycRecords.find((r) => r.documentType === t);
const statusOf = (c: Candidate) => c.candidateStatus ?? c.joiningStatus;

/** Dev's KYC status options mapped onto the statuses this app records. */
const KYC_OPTIONS: [string, string][] = [
  ['Not Started', 'Yet to verify'],
  ['Verified', 'Verified (auto / manual)'],
  ['Pending Manual Review', 'Submitted for manual verification'],
  ['API Mismatch', 'Mismatch'],
  ['Skipped', 'Skipped'],
  ['Rejected', 'Rejected'],
];
/** Dev's ₹1 bank verification options mapped onto the penny-test statuses. */
const PENNY_OPTIONS: [string, string][] = [['Not Sent', 'Not sent'], ['Pending', 'Sent'], ['Verified', 'Received'], ['Failed', 'Not received']];

interface Filters {
  client: string; location: string; designation: string; status: string; penny: string; letter: string;
  regFrom: string; regTo: string; dojFrom: string; dojTo: string; eocFrom: string; eocTo: string;
  aadhaar: string; pan: string; bank: string; uan: string; search: string; mine: boolean;
}
const EMPTY: Filters = { client: '', location: '', designation: '', status: '', penny: '', letter: '', regFrom: '', regTo: '', dojFrom: '', dojTo: '', eocFrom: '', eocTo: '', aadhaar: '', pan: '', bank: '', uan: '', search: '', mine: false };

const inRange = (v: string | undefined, from: string, to: string) => (!from || (!!v && v >= from)) && (!to || (!!v && v <= to));
const kycIs = (c: Candidate, t: Kyc, want: string) => !want || (rec(c, t)?.status ?? 'Not Started') === want;

const matches = (c: Candidate, f: Filters) =>
  (!f.client || c.clientName === f.client) &&
  (!f.location || c.workLocation === f.location) &&
  (!f.designation || c.designation === f.designation) &&
  (!f.status || statusOf(c) === f.status) &&
  (!f.penny || c.pennyTestStatus === f.penny) &&
  (!f.letter || c.letters.some((l) => l.title === f.letter)) &&
  inRange(c.registrationDate, f.regFrom, f.regTo) &&
  inRange(c.dateOfJoining, f.dojFrom, f.dojTo) &&
  inRange(c.endOfContract, f.eocFrom, f.eocTo) &&
  kycIs(c, 'Aadhaar', f.aadhaar) && kycIs(c, 'PAN', f.pan) && kycIs(c, 'Bank', f.bank) && kycIs(c, 'UAN', f.uan) &&
  (!f.mine || c.recruiterEmail.toLowerCase() === MY_EMAIL) &&
  (!f.search.trim() || `${c.firstName} ${c.lastName} ${c.userId} ${c.email} ${c.phone} ${c.oldEmployeeId ?? ''} ${c.clientCandidateCode ?? ''} ${rec(c, 'Aadhaar')?.documentNumber ?? ''} ${rec(c, 'PAN')?.documentNumber ?? ''}`.toLowerCase().includes(f.search.trim().toLowerCase()));

interface Card { key: string; label: string; detail: string; icon: LucideIcon; tone: 'info' | 'good' | 'warn' | 'bad' | 'violet' | 'muted'; people: Candidate[] }

type DashId = 'overview' | 'offer' | 'status' | 'documents' | 'other' | 'uan' | 'esic';
const DASHBOARDS: { id: DashId; label: string; title: string; note?: string }[] = [
  { id: 'overview', label: 'Over View', title: 'Main dashboard' },
  { id: 'offer', label: 'Offer Letter', title: 'Offer letter dashboard' },
  { id: 'status', label: 'Candidate Status', title: 'Candidate status dashboard' },
  { id: 'documents', label: 'Documents', title: 'Documents dashboard' },
  { id: 'other', label: 'Other Letter', title: 'Other letter dashboard' },
  { id: 'uan', label: 'Stat UAN', title: 'UAN dashboard', note: 'The report does not include employees in the NAPS and NATS categories.' },
  { id: 'esic', label: 'Stat ESIC', title: 'ESIC dashboard', note: 'ESIC applies to candidates earning ₹21,000 gross a month or less.' },
];

const cards = (id: DashId, list: Candidate[], statuses: string[], letterTitles: string[]): Card[] => {
  const n = (fn: (c: Candidate) => boolean) => list.filter(fn);
  switch (id) {
    case 'overview':
      return [
        { key: 'joined', label: 'Overall joining', detail: 'Candidates who have joined', icon: Users, tone: 'good', people: n((c) => c.joiningStatus === 'Joined') },
        { key: 'yet', label: 'Yet to join', detail: 'Offer accepted or upcoming', icon: Users, tone: 'info', people: n((c) => c.joiningStatus === 'Yet to Join' || c.joiningStatus === 'Offer Accepted') },
        { key: 'p-ok', label: '₹1 testing: confirmation received', detail: 'Bank account confirmed', icon: Banknote, tone: 'good', people: n((c) => c.pennyTestStatus === 'Verified') },
        { key: 'p-pend', label: '₹1 testing: confirmation pending', detail: 'Sent, awaiting confirmation', icon: Banknote, tone: 'warn', people: n((c) => c.pennyTestStatus === 'Pending') },
        { key: 'p-none', label: '₹1 testing: not executed', detail: 'Not sent yet', icon: Banknote, tone: 'muted', people: n((c) => c.pennyTestStatus === 'Not Sent') },
        { key: 'p-fail', label: '₹1 testing: failed', detail: 'Needs a new bank detail', icon: Banknote, tone: 'bad', people: n((c) => c.pennyTestStatus === 'Failed') },
      ];
    case 'offer':
      return [
        { key: 'any', label: 'Letters issued', detail: 'Candidates with an offer letter', icon: FileText, tone: 'info', people: n((c) => c.letters.length > 0) },
        { key: 'acc', label: 'Accepted', detail: 'Signed by the candidate', icon: FileCheck2, tone: 'good', people: n((c) => c.letters.some((l) => l.status === 'Accepted')) },
        { key: 'pend', label: 'Pending acceptance', detail: 'Sent, not yet signed', icon: FileText, tone: 'warn', people: n((c) => c.letters.some((l) => l.status === 'Pending Acceptance')) },
        { key: 'draft', label: 'Draft', detail: 'Generated but not sent', icon: FileText, tone: 'muted', people: n((c) => c.letters.some((l) => l.status === 'Draft')) },
        { key: 'none', label: 'No letter yet', detail: 'Offer letter not generated', icon: FileText, tone: 'bad', people: n((c) => c.letters.length === 0) },
      ];
    case 'status':
      return statuses.map((s) => ({ key: s, label: s, detail: 'Candidates in this status', icon: ListChecks, tone: 'info' as const, people: n((c) => statusOf(c) === s) }));
    case 'documents':
      return [
        { key: 'any', label: 'With documents', detail: 'Uploaded at least one', icon: FileText, tone: 'info', people: n((c) => c.documents.length > 0) },
        { key: 'ver', label: 'Verified documents', detail: 'Candidates with a verified document', icon: FileCheck2, tone: 'good', people: n((c) => c.documents.some((d) => d.status === 'Verified')) },
        { key: 'rev', label: 'Pending review', detail: 'Waiting for verification', icon: FileText, tone: 'warn', people: n((c) => c.documents.some((d) => d.status === 'Pending Review')) },
        { key: 'rej', label: 'Rejected documents', detail: 'Candidate must re-upload', icon: FileText, tone: 'bad', people: n((c) => c.documents.some((d) => d.status === 'Rejected')) },
        { key: 'miss', label: 'Missing fields', detail: 'Profile has outstanding fields', icon: FileText, tone: 'violet', people: n((c) => c.missingFields.length > 0) },
      ];
    case 'other':
      return letterTitles.map((t) => ({ key: t, label: t, detail: 'Candidates issued this letter', icon: Mailbox, tone: 'info' as const, people: n((c) => c.letters.some((l) => l.title === t)) }));
    case 'uan':
      return [
        { key: 'pend', label: 'UAN pending', detail: 'UAN not verified yet', icon: IdCard, tone: 'warn', people: n((c) => { const r = rec(c, 'UAN'); return !r || (r.status !== 'Verified' && r.status !== 'Skipped'); }) },
        { key: 'ok', label: 'UAN uploaded', detail: 'UAN verified', icon: IdCard, tone: 'good', people: n((c) => rec(c, 'UAN')?.status === 'Verified') },
        { key: 'mis', label: 'UAN mismatch', detail: 'Name or number does not match', icon: IdCard, tone: 'bad', people: n((c) => rec(c, 'UAN')?.status === 'API Mismatch') },
        { key: 'skip', label: 'UAN skipped', detail: 'Marked not applicable', icon: IdCard, tone: 'muted', people: n((c) => rec(c, 'UAN')?.status === 'Skipped') },
      ];
    case 'esic': {
      const esic = (c: Candidate) => c.grossSalaryMonthly > 0 && c.grossSalaryMonthly <= 21000;
      return [
        { key: 'app', label: 'ESIC applicable', detail: 'Gross ₹21,000 or less', icon: ShieldCheck, tone: 'info', people: n(esic) },
        { key: 'na', label: 'ESIC not applicable', detail: 'Gross above ₹21,000', icon: ShieldCheck, tone: 'muted', people: n((c) => !esic(c)) },
        { key: 'joined', label: 'Applicable and joined', detail: 'Needs an ESIC number', icon: ShieldCheck, tone: 'good', people: n((c) => esic(c) && c.joiningStatus === 'Joined') },
        { key: 'yet', label: 'Applicable, yet to join', detail: 'Number needed after joining', icon: ShieldCheck, tone: 'warn', people: n((c) => esic(c) && c.joiningStatus !== 'Joined') },
      ];
    }
  }
};

const Sel: React.FC<{ label: string; value: string; onChange: (v: string) => void; options: [string, string][]; all: string }> = ({ label, value, onChange, options, all }) => (
  <Field label={label}>
    <SelectMenu aria-label={label} className="cc-input" value={value} onChange={(e) => onChange(e.target.value)}>
      <option value="">{all}</option>
      {options.map(([v, l]) => <option key={v} value={v}>{l}</option>)}
    </SelectMenu>
  </Field>
);
const DateField: React.FC<{ label: string; value: string; onChange: (v: string) => void }> = ({ label, value, onChange }) => (
  <Field label={label}><input type="date" aria-label={label} className="cc-input" value={value} onChange={(e) => onChange(e.target.value)} /></Field>
);

export const CandidateDashboardsPage: React.FC<{ candidates: Candidate[] }> = ({ candidates }) => {
  const [selectedDash, setDash] = useState<DashId>('overview');
  // Section access: each dashboard tab can be hidden per role; fall back to the first visible one.
  const visibleTabs = useVisibleTabs('cand-dashboards', DASHBOARDS.map((d) => ({ value: d.id, label: d.label })));
  const anyDash = visibleTabs.length > 0;
  const dash: DashId = visibleTabs.some((t) => t.value === selectedDash) ? selectedDash : ((visibleTabs[0]?.value as DashId | undefined) ?? 'overview');
  const [draft, setDraft] = useState<Filters>(EMPTY);
  const [applied, setApplied] = useState<Filters>(EMPTY);
  const [open, setOpen] = useState<string | null>(null);
  const set = <K extends keyof Filters>(k: K, v: Filters[K]) => setDraft((d) => ({ ...d, [k]: v }));
  const uniq = (fn: (c: Candidate) => string | undefined) => [...new Set(candidates.map(fn).filter((x): x is string => !!x))].sort();
  const opt = (a: string[]): [string, string][] => a.map((x) => [x, x]);

  const list = useMemo(() => candidates.filter((c) => matches(c, applied)), [candidates, applied]);
  const statuses = useMemo(() => uniq(statusOf), [candidates]); // eslint-disable-line react-hooks/exhaustive-deps
  const letterTitles = useMemo(() => [...new Set(candidates.flatMap((c) => c.letters.map((l) => l.title)))].sort(), [candidates]);
  const meta = DASHBOARDS.find((d) => d.id === dash)!;
  const deck = useMemo(() => cards(dash, list, statuses, letterTitles), [dash, list, statuses, letterTitles]);
  const current = deck.find((c) => c.key === open) ?? null;
  const rows = current?.people ?? [];
  const { page, setPage, totalPages, pageItems } = usePaging(rows, `${dash}|${open}|${JSON.stringify(applied)}`);

  const reset = () => { setDraft(EMPTY); setApplied(EMPTY); };
  const changeDash = (v: string) => { setDash(v as DashId); setOpen(null); };

  return (
    <div className="flex-1 flex flex-col">
      <PageHeader icon={LayoutDashboard} title="Candidate Dashboards" subtitle="Over view, offer letter, candidate status, documents, other letter, UAN and ESIC dashboards" />
      <PageBody>
        {anyDash && <CategoryTabs tabs={visibleTabs} value={dash} onChange={changeDash} />}

        <AccessSection view="cand-dashboards" id="filters">
        <SectionCard title="Filters" subtitle="Apply to every dashboard">
          <form onSubmit={(e) => { e.preventDefault(); setApplied(draft); setOpen(null); }} className="space-y-3">
            <FilterBar>
              <Field label="Search by"><SearchBox value={draft.search} onChange={(v) => set('search', v)} placeholder="Emp code, name, contact, email, Aadhaar or PAN" /></Field>
              <Sel label="Client name" value={draft.client} onChange={(v) => set('client', v)} options={opt(uniq((c) => c.clientName))} all="All clients" />
              <Sel label="Location" value={draft.location} onChange={(v) => set('location', v)} options={opt(uniq((c) => c.workLocation))} all="All locations" />
              <Sel label="Candidate status" value={draft.status} onChange={(v) => set('status', v)} options={opt(statuses)} all="All statuses" />
              <Sel label="Designation" value={draft.designation} onChange={(v) => set('designation', v)} options={opt(uniq((c) => c.designation))} all="All designations" />
              <Sel label="Bank verification (₹1)" value={draft.penny} onChange={(v) => set('penny', v)} options={PENNY_OPTIONS} all="All ₹1 statuses" />
              {dash === 'other' && <Sel label="Letter" value={draft.letter} onChange={(v) => set('letter', v)} options={opt(letterTitles)} all="All letters" />}
              <DateField label="Date of registration from" value={draft.regFrom} onChange={(v) => set('regFrom', v)} />
              <DateField label="Date of registration to" value={draft.regTo} onChange={(v) => set('regTo', v)} />
              <DateField label="Date of joining from" value={draft.dojFrom} onChange={(v) => set('dojFrom', v)} />
              <DateField label="Date of joining to" value={draft.dojTo} onChange={(v) => set('dojTo', v)} />
              <DateField label="End of contract from" value={draft.eocFrom} onChange={(v) => set('eocFrom', v)} />
              <DateField label="End of contract to" value={draft.eocTo} onChange={(v) => set('eocTo', v)} />
              <Sel label="Aadhaar status" value={draft.aadhaar} onChange={(v) => set('aadhaar', v)} options={KYC_OPTIONS} all="Any status" />
              <Sel label="PAN status" value={draft.pan} onChange={(v) => set('pan', v)} options={KYC_OPTIONS} all="Any status" />
              <Sel label="Bank status" value={draft.bank} onChange={(v) => set('bank', v)} options={KYC_OPTIONS} all="Any status" />
              <Sel label="UAN status" value={draft.uan} onChange={(v) => set('uan', v)} options={KYC_OPTIONS} all="Any status" />
              <label className="inline-flex items-center gap-2 text-xs cc-text cursor-pointer pt-5">
                <input type="checkbox" checked={draft.mine} onChange={(e) => set('mine', e.target.checked)} className="accent-sky-500" /> Show my candidate
              </label>
            </FilterBar>
            <div className="flex gap-2">
              <button type="submit" className="cc-btn cc-btn-primary">Apply</button>
              <button type="button" className="cc-btn cc-btn-secondary" onClick={reset}>Reset</button>
            </div>
          </form>
        </SectionCard>
        </AccessSection>

        {anyDash && (
        <SectionCard title={meta.title} subtitle={`${list.length} candidate${list.length === 1 ? '' : 's'} match the filters${meta.note ? ` · ${meta.note}` : ''}`}>
          <KpiGrid>
            {deck.map((c) => (
              <button key={c.key} type="button" onClick={() => setOpen(open === c.key ? null : c.key)} aria-pressed={open === c.key} aria-label={`${c.label}: ${c.people.length}`} className={`text-left rounded-2xl ${open === c.key ? 'ring-2 ring-sky-500' : ''}`}>
                <KpiCard label={c.label} value={String(c.people.length)} detail={c.detail} icon={c.icon} tone={c.tone} />
              </button>
            ))}
          </KpiGrid>
          {deck.length === 0 && <p className="cc-muted text-xs py-4">Nothing to show for these filters.</p>}
        </SectionCard>
        )}

        {anyDash && current && (
          <AccessSection view="cand-dashboards" id="candidate-list">
          <SectionCard
            title={current.label}
            subtitle={`${rows.length} candidate${rows.length === 1 ? '' : 's'}`}
            action={<button type="button" className="cc-btn cc-btn-secondary" onClick={() => exportRowsCsv(`${meta.label.toLowerCase().replace(/\s+/g, '-')}-${current.key}.csv`, ['User id', 'Candidate', 'Client', 'Location', 'Designation', 'Status', 'Date of joining'], rows.map((c) => [c.userId, `${c.firstName} ${c.lastName}`, c.clientName, c.workLocation, c.designation, statusOf(c), c.dateOfJoining]))}>Data Export</button>}
          >
            <div className="cc-table-wrap">
              <table className="cc-table min-w-[820px]">
                <thead><tr><th>S. No.</th><th>User id</th><th>Candidate</th><th>Client</th><th>Designation</th><th>Status</th><th>Date of joining</th></tr></thead>
                <tbody>
                  {pageItems.length === 0 && <EmptyRow cols={7}>No candidates in this card.</EmptyRow>}
                  {pageItems.map((c, i) => (
                    <tr key={c.id}>
                      <td className="tabular-nums cc-muted">{(page - 1) * 10 + i + 1}</td>
                      <td className="tabular-nums">{c.userId}</td>
                      <td className="cc-title font-semibold">{c.firstName} {c.lastName}<span className="cc-muted block text-[11px]">{c.email}</span></td>
                      <td>{c.clientName}<span className="cc-muted block text-[11px]">{c.workLocation}</span></td>
                      <td>{c.designation}</td>
                      <td>{statusOf(c)}</td>
                      <td className="whitespace-nowrap">{formatDate(c.dateOfJoining)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <PagerBar page={page} totalPages={totalPages} total={rows.length} label="candidates" onPage={setPage} />
          </SectionCard>
          </AccessSection>
        )}
      </PageBody>
    </div>
  );
};
