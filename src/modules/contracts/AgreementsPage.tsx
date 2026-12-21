import React, { useMemo, useState } from 'react';
import { AlertTriangle, CalendarClock, CheckCircle2, Download, Eye, FileCheck2, Clock, FileSignature, FileText, FileWarning, Pencil, Plus, RefreshCcw, XCircle } from 'lucide-react';
import { PageHeader } from '../../components/page/PageHeader';
import { PageBody } from '../../components/page/PageBody';
import { KpiCard } from '../../components/page/KpiCard';
import { SectionCard } from '../../components/page/SectionCard';
import { AnimatedProgressBar, useReplayInView } from '../../components/page/MotionBits';
import { SelectMenu } from '../../components/ui/SelectMenu';
import { Toast } from '../../components/ui/Toast';
import { useToast } from '../../hooks/useToast';
import { AccessSection } from '../../access/sectionAccess';
import { useRole } from '../../context/RoleContext';
import { cn } from '../../utils/cn';
import { todayIso } from '../../utils/today';
import { Chip } from '../dashboard/command-center/shared';
import { clientName, useClientData } from '../clients/clientStore';
import { ClientAvatar } from '../clients/ClientListPage';
import { ActionBtn, EmptyRow, exportRowsCsv, FilterBar, formatDate, KpiGrid, PagerBar, RowActions, SearchBox, SidePanel, usePaging } from '../clients/ClientUi';
import { AGREEMENT_TYPES, TYPE_INFO, type Agreement, type AgreementStatus } from './contractsData';
import { AGREEMENT_STATUSES, agreementStatus, daysBetween, documentState, expiryText, formatSize, STATUS_TONE, termElapsedPercent } from './contractsLogic';
import { useContracts } from './contractsStore';
import { AgreementDialog, RenewDialog, TerminateDialog } from './AgreementDialogs';

const StatusBadge: React.FC<{ status: AgreementStatus }> = ({ status }) => <Chip tone={STATUS_TONE[status]}>{status}</Chip>;

const TypeBadge: React.FC<{ type: Agreement['type'] }> = ({ type }) => (
  <span className="cc-accent-chip rounded-md px-2 py-0.5 text-[10px] font-bold whitespace-nowrap" title={TYPE_INFO[type].full}>
    {type}
  </span>
);

const DocBadge: React.FC<{ a: Agreement }> = ({ a }) => {
  const state = documentState(a);
  if (state === 'Uploaded')
    return (
      <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-emerald-600 dark:text-emerald-400" title={a.document?.name}>
        <FileCheck2 className="w-3.5 h-3.5" /> Uploaded
      </span>
    );
  if (state === 'Pending')
    return (
      <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-sky-600 dark:text-sky-400" title="Signed copy is awaited">
        <Clock className="w-3.5 h-3.5" /> Pending
      </span>
    );
  return (
    <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-amber-600 dark:text-amber-400">
      <FileWarning className="w-3.5 h-3.5" /> Missing
    </span>
  );
};

const Detail: React.FC<{ label: string; children: React.ReactNode }> = ({ label, children }) => (
  <div className="min-w-0">
    <p className="cc-muted text-[10px] font-bold uppercase tracking-wider">{label}</p>
    <div className="cc-title text-xs font-semibold mt-0.5 break-words">{children || '-'}</div>
  </div>
);

/* ------------------------------------------------------------------ */
/* Detail panel                                                         */
/* ------------------------------------------------------------------ */

const AgreementPanel: React.FC<{ agreement: Agreement; canManage: boolean; onClose: () => void; onEdit: () => void; onRenew: () => void; onTerminate: () => void }> = ({
  agreement: a,
  canManage,
  onClose,
  onEdit,
  onRenew,
  onTerminate,
}) => {
  const data = useClientData();
  const meter = useReplayInView<HTMLDivElement>();
  const status = agreementStatus(a);
  const elapsed = termElapsedPercent(a);
  const daysToRenewal = daysBetween(todayIso(), a.renewalDate);

  return (
    <SidePanel title={a.title} subtitle={`${a.agreementNo} · ${TYPE_INFO[a.type].full}`} onClose={onClose} wide>
      <div className="flex flex-wrap items-center gap-2">
        <StatusBadge status={status} />
        <TypeBadge type={a.type} />
        <span className="cc-muted text-[11px]">{expiryText(a)}</span>
        <div className="ml-auto flex flex-wrap gap-2">
          {canManage && a.lifecycle !== 'Terminated' && (
            <button type="button" className="cc-btn cc-btn-secondary" onClick={onEdit}>
              <Pencil className="w-3.5 h-3.5" /> Edit
            </button>
          )}
          {canManage && a.lifecycle === 'Active' && (
            <button type="button" className="cc-btn cc-btn-primary" onClick={onRenew}>
              <RefreshCcw className="w-3.5 h-3.5" /> Renew
            </button>
          )}
        </div>
      </div>

      <section className="cc-card p-3.5" ref={meter.ref}>
        <div className="flex items-end justify-between gap-3 mb-1.5">
          <div>
            <p className="cc-label !mb-0">Validity</p>
            <p className="cc-muted text-[11px]">
              {formatDate(a.startDate)} to {formatDate(a.endDate)}
            </p>
          </div>
          <span className="cc-title text-lg font-bold tabular-nums leading-none">{status === 'Draft' ? '-' : `${elapsed}%`}</span>
        </div>
        <AnimatedProgressBar value={status === 'Draft' ? 0 : elapsed} play={meter.inView} tone={STATUS_TONE[status]} label="Agreement term elapsed" />
        <p className="cc-muted text-[11px] mt-1.5">{status === 'Draft' ? 'Not yet in force.' : `${elapsed}% of the term has passed.`}</p>
      </section>

      {(status === 'Expiring Soon' || status === 'Expired') && (
        <p className={cn('tone-chip rounded-lg px-3 py-2 text-xs font-medium flex items-start gap-2', status === 'Expired' ? 'tone-bad' : 'tone-warn')} role="status">
          <AlertTriangle className="w-3.5 h-3.5 mt-0.5 shrink-0" />
          <span>{status === 'Expired' ? 'This agreement has expired. Renew it to keep services running under valid terms.' : `Inside the ${a.noticePeriodDays}-day notice period. Decide on the renewal ${daysToRenewal >= 0 ? `by ${formatDate(a.renewalDate)}` : 'now (renewal date has passed)'}.`}</span>
        </p>
      )}
      {a.lifecycle === 'Terminated' && a.terminationReason && (
        <p className="tone-violet tone-chip rounded-lg px-3 py-2 text-xs" role="status">
          <strong>Terminated: </strong>
          {a.terminationReason}
        </p>
      )}

      <div className="grid grid-cols-2 gap-3">
        <Detail label="Client">{clientName(data, a.clientId)}</Detail>
        <Detail label="Agreement type">{TYPE_INFO[a.type].full}</Detail>
        <Detail label="Start date">{formatDate(a.startDate)}</Detail>
        <Detail label="End date">{formatDate(a.endDate)}</Detail>
        <Detail label="Renewal date">{formatDate(a.renewalDate)}</Detail>
        <Detail label="Notice period">{a.noticePeriodDays} days</Detail>
        <Detail label="Auto-renew">{a.autoRenew ? 'Yes' : 'No'}</Detail>
        <Detail label="Client signatory">{a.signatory}</Detail>
        {a.type === 'NAPS Tripartite' && <Detail label="Third party">{a.thirdParty}</Detail>}
      </div>
      {a.description && (
        <div>
          <p className="cc-muted text-[10px] font-bold uppercase tracking-wider">Scope</p>
          <p className="cc-text text-xs mt-0.5 leading-relaxed">{a.description}</p>
        </div>
      )}

      <section className="cc-card p-3">
        <h4 className="cc-title text-xs font-bold flex items-center gap-1.5 mb-2">
          <FileText className="w-3.5 h-3.5" /> Document <DocBadge a={a} />
        </h4>
        {a.document ? (
          <div className="flex items-center gap-3">
            <span className="tone-info tone-chip w-9 h-9 rounded-lg flex items-center justify-center shrink-0">
              <FileText className="w-4 h-4" />
            </span>
            <div className="min-w-0">
              <p className="cc-title text-xs font-semibold truncate">{a.document.name}</p>
              <p className="cc-muted text-[11px]">
                {formatSize(a.document.size)} · uploaded {formatDate(a.document.uploadedOn)} by {a.document.uploadedBy}
              </p>
            </div>
          </div>
        ) : (
          <p className="cc-muted text-[11px]">{a.documentPending ? 'Pending: the signed copy is awaited. Use Edit to upload it when it arrives.' : 'Missing: no document uploaded yet. Use Edit to upload the signed copy.'}</p>
        )}
      </section>

      <section className="cc-card p-3">
        <h4 className="cc-title text-xs font-bold flex items-center gap-1.5 mb-2">
          <CalendarClock className="w-3.5 h-3.5" /> Activity
        </h4>
        <ol className="cc-divide max-h-56 overflow-y-auto">
          {a.history.map((h) => (
            <li key={h.id} className="py-2 text-[11px]">
              <p className="cc-title font-semibold">{h.action}</p>
              <p className="cc-muted">
                {formatDate(h.on)} · {h.by}
              </p>
              {h.note && <p className="cc-text mt-0.5">{h.note}</p>}
            </li>
          ))}
        </ol>
      </section>

      {canManage && a.lifecycle !== 'Terminated' && (
        <div className="pt-1">
          <button type="button" className="cc-btn cc-btn-danger" onClick={onTerminate}>
            <XCircle className="w-3.5 h-3.5" /> Terminate agreement
          </button>
        </div>
      )}
    </SidePanel>
  );
};

/* ------------------------------------------------------------------ */
/* Page                                                                 */
/* ------------------------------------------------------------------ */

export const AgreementsPage: React.FC = () => {
  const data = useClientData();
  const { agreements } = useContracts();
  const { role } = useRole();
  const canManage = role !== 'hrbp';
  const { message, showToast, hideToast } = useToast(3500);

  const [search, setSearch] = useState('');
  const [client, setClient] = useState('all');
  const [type, setType] = useState('all');
  const [status, setStatus] = useState('all');
  const [doc, setDoc] = useState('all');
  const [editing, setEditing] = useState<Agreement | 'new' | null>(null);
  const [viewing, setViewing] = useState<string | null>(null);
  const [renewing, setRenewing] = useState<Agreement | null>(null);
  const [terminating, setTerminating] = useState<Agreement | null>(null);

  const today = todayIso();
  const withStatus = useMemo(() => agreements.map((a) => ({ a, status: agreementStatus(a, today) })), [agreements, today]);

  const rows = useMemo(() => {
    const q = search.trim().toLowerCase();
    return withStatus
      .filter(
        ({ a, status: s }) =>
          (client === 'all' || a.clientId === client) &&
          (type === 'all' || a.type === type) &&
          (status === 'all' || s === status) &&
          (doc === 'all' || documentState(a).toLowerCase() === doc) &&
          (!q || a.title.toLowerCase().includes(q) || a.agreementNo.toLowerCase().includes(q) || clientName(data, a.clientId).toLowerCase().includes(q) || a.thirdParty.toLowerCase().includes(q))
      )
      .sort((x, y) => x.a.endDate.localeCompare(y.a.endDate));
  }, [withStatus, search, client, type, status, doc, data]);

  const { page, setPage, totalPages, pageItems } = usePaging(rows, `${search}|${client}|${type}|${status}|${doc}`);

  const count = (s: AgreementStatus) => withStatus.filter((x) => x.status === s).length;
  const clientsCovered = new Set(agreements.map((a) => a.clientId)).size;
  const viewed = viewing ? agreements.find((a) => a.id === viewing) : undefined;
  const clientsWithAgreements = data.clients.filter((c) => agreements.some((a) => a.clientId === c.id));

  return (
    <div className="flex-1 flex flex-col">
      <PageHeader
        icon={FileSignature}
        title="Contracts & Billing"
        subtitle="Agreements & Validity: client-wise MSA, SOW, NDA, rate cards and NAPS tripartite agreements"
        actions={
          <>
            <AccessSection view="contracts" id="agreements-export">
            <button
              type="button"
              className="cc-btn cc-btn-secondary"
              onClick={() =>
                exportRowsCsv(
                  'agreements.csv',
                  ['Client', 'Type', 'Title', 'Agreement no', 'Start date', 'End date', 'Renewal date', 'Notice (days)', 'Status', 'Document'],
                  rows.map(({ a, status: s }) => [clientName(data, a.clientId), a.type, a.title, a.agreementNo, a.startDate, a.endDate, a.renewalDate, a.noticePeriodDays, s, a.document?.name ?? documentState(a)])
                )
              }
            >
              <Download className="w-3.5 h-3.5" /> Export
            </button>
            </AccessSection>
            {canManage && (
              <AccessSection view="contracts" id="agreements-add">
              <button type="button" className="cc-btn cc-btn-primary" onClick={() => setEditing('new')}>
                <Plus className="w-3.5 h-3.5" /> Add Agreement
              </button>
              </AccessSection>
            )}
          </>
        }
      />
      <PageBody>
        <AccessSection view="contracts" id="agreements-kpis">
        <KpiGrid>
          <KpiCard label="Total agreements" value={String(agreements.length)} detail={`${clientsCovered} clients covered`} icon={FileSignature} tone="info" />
          <KpiCard label="Active" value={String(count('Active'))} detail={`${count('Upcoming')} upcoming · ${count('Draft')} drafts`} icon={CheckCircle2} tone="good" onClick={() => setStatus('Active')} active={status === 'Active'} />
          <KpiCard label="Expiring soon" value={String(count('Expiring Soon'))} detail="Inside the notice period" icon={CalendarClock} tone="warn" onClick={() => setStatus('Expiring Soon')} active={status === 'Expiring Soon'} />
          <KpiCard label="Expired" value={String(count('Expired'))} detail={`${count('Terminated')} terminated`} icon={AlertTriangle} tone="bad" onClick={() => setStatus('Expired')} active={status === 'Expired'} />
        </KpiGrid>
        </AccessSection>

        <AccessSection view="contracts" id="agreements-table">
        <SectionCard title="Agreements & Validity" subtitle="Search, filter and manage every client agreement, sorted by expiry date">
          <FilterBar className="lg:grid-cols-5">
            <SearchBox value={search} onChange={setSearch} placeholder="Search client, title or number" />
            <SelectMenu aria-label="Filter by client" className="cc-input" value={client} onChange={(e) => setClient(e.target.value)}>
              <option value="all">All clients</option>
              {clientsWithAgreements.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </SelectMenu>
            <SelectMenu aria-label="Filter by agreement type" className="cc-input" value={type} onChange={(e) => setType(e.target.value)}>
              <option value="all">All agreement types</option>
              {AGREEMENT_TYPES.map((t) => (
                <option key={t} value={t}>
                  {t}
                </option>
              ))}
            </SelectMenu>
            <SelectMenu aria-label="Filter by status" className="cc-input" value={status} onChange={(e) => setStatus(e.target.value)}>
              <option value="all">All statuses</option>
              {AGREEMENT_STATUSES.map((s) => (
                <option key={s} value={s}>
                  {s}
                </option>
              ))}
            </SelectMenu>
            <SelectMenu aria-label="Filter by document" className="cc-input" value={doc} onChange={(e) => setDoc(e.target.value)}>
              <option value="all">Any document state</option>
              <option value="uploaded">Document uploaded</option>
              <option value="pending">Document pending</option>
              <option value="missing">Document missing</option>
            </SelectMenu>
          </FilterBar>

          <div className="cc-table-wrap">
            <table className="cc-table min-w-[1000px]">
              <thead>
                <tr>
                  <th>Client name</th>
                  <th>Agreement type</th>
                  <th>Start date</th>
                  <th>Expiry date</th>
                  <th>Status</th>
                  <th>Document</th>
                  <th>Action</th>
                </tr>
              </thead>
              <tbody>
                {pageItems.length === 0 && <EmptyRow cols={7}>No agreements match these filters.</EmptyRow>}
                {pageItems.map(({ a, status: s }) => {
                  const c = data.clients.find((x) => x.id === a.clientId);
                  const warn = s === 'Expiring Soon' || s === 'Expired';
                  return (
                    <tr key={a.id}>
                      <td>
                        <div className="flex items-center gap-2.5 lg:min-w-[190px]">
                          {c && <ClientAvatar client={c} />}
                          <p className="cc-title font-semibold">{c?.name ?? '-'}</p>
                        </div>
                      </td>
                      <td>
                        <div className="lg:min-w-[220px]">
                          <div className="flex items-center gap-2">
                            <TypeBadge type={a.type} />
                            <span className="cc-muted text-[11px] font-mono">{a.agreementNo}</span>
                          </div>
                          <p className="cc-title text-xs mt-1">{a.title}</p>
                        </div>
                      </td>
                      <td className="whitespace-nowrap">{formatDate(a.startDate)}</td>
                      <td className="whitespace-nowrap">
                        <p className="cc-title font-semibold">{formatDate(a.endDate)}</p>
                        <p className={cn('text-[11px]', warn ? (s === 'Expired' ? 'text-rose-500 font-semibold' : 'text-amber-600 dark:text-amber-400 font-semibold') : 'cc-muted')}>{expiryText(a, today)}</p>
                        {a.autoRenew && a.lifecycle === 'Active' && <p className="cc-muted text-[10px]">Auto-renews</p>}
                      </td>
                      <td>
                        <StatusBadge status={s} />
                      </td>
                      <td>
                        <DocBadge a={a} />
                      </td>
                      <td>
                        <RowActions>
                          <ActionBtn icon={<Eye className="w-3.5 h-3.5" />} label="View" onClick={() => setViewing(a.id)} />
                          {canManage && a.lifecycle !== 'Terminated' && <ActionBtn icon={<Pencil className="w-3.5 h-3.5" />} label="Edit" onClick={() => setEditing(a)} />}
                          {canManage && a.lifecycle === 'Active' && (s === 'Expiring Soon' || s === 'Expired') && (
                            <ActionBtn icon={<RefreshCcw className="w-3.5 h-3.5" />} label="Renew" tone="info" onClick={() => setRenewing(a)} />
                          )}
                        </RowActions>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
          <PagerBar page={page} totalPages={totalPages} total={rows.length} label="agreements" onPage={setPage} />
        </SectionCard>
        </AccessSection>
      </PageBody>

      {editing && <AgreementDialog agreement={editing === 'new' ? null : editing} onClose={() => setEditing(null)} onSaved={showToast} />}
      {renewing && <RenewDialog agreement={renewing} onClose={() => setRenewing(null)} onSaved={showToast} />}
      {terminating && <TerminateDialog agreement={terminating} onClose={() => setTerminating(null)} onSaved={showToast} />}
      {viewed && (
        <AgreementPanel
          agreement={viewed}
          canManage={canManage}
          onClose={() => setViewing(null)}
          onEdit={() => {
            setViewing(null);
            setEditing(viewed);
          }}
          onRenew={() => {
            setViewing(null);
            setRenewing(viewed);
          }}
          onTerminate={() => {
            setViewing(null);
            setTerminating(viewed);
          }}
        />
      )}
      <Toast message={message} onClose={hideToast} />
    </div>
  );
};
