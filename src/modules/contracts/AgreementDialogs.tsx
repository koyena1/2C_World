import React, { useRef, useState } from 'react';
import { CalendarClock, FileSignature, FileText, RefreshCcw, Trash2, UploadCloud, XCircle } from 'lucide-react';
import { SelectMenu } from '../../components/ui/SelectMenu';
import { useRole } from '../../context/RoleContext';
import { cn } from '../../utils/cn';
import { todayIso } from '../../utils/today';
import { useClientData } from '../clients/clientStore';
import { Field, FormError, Modal, Switch } from '../clients/ClientUi';
import { AGREEMENT_TYPES, ALLOWED_DOC_EXT, MAX_DOC_BYTES, TYPE_INFO, type Agreement, type AgreementDocument, type AgreementType } from './contractsData';
import { addMonthsIso, defaultRenewalDate, formatSize } from './contractsLogic';
import { contractsService, suggestAgreementNo } from './contractsStore';

/* ------------------------------------------------------------------ */
/* Document upload (UI only: the file name, size and date are kept)      */
/* ------------------------------------------------------------------ */

export const DocumentUpload: React.FC<{ value?: AgreementDocument; onChange: (doc: AgreementDocument | undefined) => void; onError: (msg: string | null) => void; uploadedBy: string }> = ({
  value,
  onChange,
  onError,
  uploadedBy,
}) => {
  const ref = useRef<HTMLInputElement>(null);
  const [drag, setDrag] = useState(false);

  const pick = (file?: File) => {
    if (ref.current) ref.current.value = '';
    if (!file) return;
    const ext = file.name.split('.').pop()?.toLowerCase() ?? '';
    if (!ALLOWED_DOC_EXT.includes(ext)) return onError('Upload a PDF, DOC or DOCX file.');
    if (file.size > MAX_DOC_BYTES) return onError('The document must be 5 MB or smaller.');
    if (file.size === 0) return onError('The selected file is empty.');
    onError(null);
    onChange({ name: file.name, size: file.size, uploadedOn: todayIso(), uploadedBy });
  };

  return (
    <div>
      <input ref={ref} type="file" accept=".pdf,.doc,.docx" className="sr-only" aria-label="Upload agreement document" onChange={(e) => pick(e.target.files?.[0])} />
      {value ? (
        <div className="cc-card p-3 flex items-center gap-3">
          <span className="tone-info tone-chip w-9 h-9 rounded-lg flex items-center justify-center shrink-0">
            <FileText className="w-4 h-4" />
          </span>
          <div className="min-w-0 flex-1">
            <p className="cc-title text-xs font-semibold truncate">{value.name}</p>
            <p className="cc-muted text-[11px]">
              {formatSize(value.size)} · uploaded {value.uploadedOn}
            </p>
          </div>
          <button type="button" className="cc-btn cc-btn-secondary" onClick={() => ref.current?.click()}>
            Replace
          </button>
          <button type="button" className="cc-btn cc-btn-secondary !px-2" aria-label="Remove document" onClick={() => onChange(undefined)}>
            <Trash2 className="w-3.5 h-3.5" />
          </button>
        </div>
      ) : (
        <button
          type="button"
          onClick={() => ref.current?.click()}
          onDragOver={(e) => {
            e.preventDefault();
            setDrag(true);
          }}
          onDragLeave={() => setDrag(false)}
          onDrop={(e) => {
            e.preventDefault();
            setDrag(false);
            pick(e.dataTransfer.files?.[0]);
          }}
          className={cn('w-full rounded-xl border border-dashed px-4 py-5 flex flex-col items-center gap-1.5 text-center transition-colors', drag && 'bg-[var(--cc-accent-soft)] !border-[var(--cc-accent)]')}
          style={{ borderColor: 'var(--cc-card-border)' }}
        >
          <UploadCloud className="w-5 h-5 cc-muted" />
          <span className="cc-title text-xs font-semibold">Click to upload or drag and drop</span>
          <span className="cc-muted text-[11px]">PDF, DOC or DOCX, up to 5 MB</span>
        </button>
      )}
    </div>
  );
};

/* ------------------------------------------------------------------ */
/* Add / edit                                                           */
/* ------------------------------------------------------------------ */

type FormState = {
  clientId: string;
  type: AgreementType;
  title: string;
  agreementNo: string;
  startDate: string;
  endDate: string;
  renewalDate: string;
  noticePeriodDays: string;
  autoRenew: boolean;
  lifecycle: 'Draft' | 'Active';
  signatory: string;
  thirdParty: string;
  description: string;
  document?: AgreementDocument;
  documentPending: boolean;
};

/** Empty input is NaN (not 0) so validation can flag it. */
const num = (v: string) => (v.trim() === '' ? NaN : Number(v));

export const AgreementDialog: React.FC<{ agreement: Agreement | null; defaultClientId?: string; onClose: () => void; onSaved: (msg: string) => void }> = ({ agreement, defaultClientId, onClose, onSaved }) => {
  const data = useClientData();
  const { actor } = useRole();
  const isNew = !agreement;
  const today = todayIso();
  const [error, setError] = useState<string | null>(null);
  // Fields the user has typed themselves are no longer overwritten by suggestions.
  const touched = useRef(new Set<string>(isNew ? [] : ['agreementNo', 'endDate', 'noticePeriodDays', 'renewalDate']));

  const [f, setF] = useState<FormState>(() =>
    agreement
      ? {
          clientId: agreement.clientId,
          type: agreement.type,
          title: agreement.title,
          agreementNo: agreement.agreementNo,
          startDate: agreement.startDate,
          endDate: agreement.endDate,
          renewalDate: agreement.renewalDate,
          noticePeriodDays: String(agreement.noticePeriodDays),
          autoRenew: agreement.autoRenew,
          lifecycle: agreement.lifecycle === 'Draft' ? 'Draft' : 'Active',
          signatory: agreement.signatory,
          thirdParty: agreement.thirdParty,
          description: agreement.description,
          document: agreement.document,
          documentPending: agreement.documentPending,
        }
      : {
          clientId: defaultClientId ?? '',
          type: 'MSA',
          title: '',
          agreementNo: defaultClientId ? suggestAgreementNo(defaultClientId, 'MSA', TYPE_INFO.MSA.code) : '',
          startDate: today,
          endDate: addMonthsIso(today, TYPE_INFO.MSA.termMonths),
          renewalDate: defaultRenewalDate(addMonthsIso(today, TYPE_INFO.MSA.termMonths), TYPE_INFO.MSA.noticeDays),
          noticePeriodDays: String(TYPE_INFO.MSA.noticeDays),
          autoRenew: false,
          lifecycle: 'Draft',
          signatory: '',
          thirdParty: '',
          description: '',
          documentPending: false,
        }
  );

  /** Applies a change and refreshes the suggested number, end date and renewal date the user has not edited. */
  const patch = (changes: Partial<FormState>, touchedKey?: string) => {
    if (touchedKey) touched.current.add(touchedKey);
    setF((cur) => {
      const next = { ...cur, ...changes };
      const info = TYPE_INFO[next.type];
      if (changes.type && !touched.current.has('noticePeriodDays')) next.noticePeriodDays = String(info.noticeDays);
      if ((changes.type || changes.startDate) && !touched.current.has('endDate')) next.endDate = addMonthsIso(next.startDate, info.termMonths);
      if ((changes.clientId !== undefined || changes.type) && !touched.current.has('agreementNo') && next.clientId) next.agreementNo = suggestAgreementNo(next.clientId, next.type, info.code);
      if (!touched.current.has('renewalDate')) next.renewalDate = defaultRenewalDate(next.endDate, Number(next.noticePeriodDays) || 0);
      return next;
    });
  };

  const clients = data.clients.filter((c) => c.status === 'Active' || c.id === agreement?.clientId);
  const info = TYPE_INFO[f.type];

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    const input = { ...f, noticePeriodDays: num(f.noticePeriodDays) };
    const res = agreement ? contractsService.updateAgreement(agreement.id, input, actor.name) : contractsService.addAgreement(input, actor.name);
    if (!res.ok) return setError(res.error);
    onSaved(agreement ? `Agreement ${input.agreementNo.trim().toUpperCase()} updated.` : `Agreement ${input.agreementNo.trim().toUpperCase()} ${f.lifecycle === 'Draft' ? 'saved as draft' : 'created'}.`);
    onClose();
  };

  return (
    <Modal
      title={isNew ? 'Add Agreement' : 'Edit Agreement'}
      subtitle={`${info.full} · ${info.hint}`}
      icon={<FileSignature className="w-4 h-4" />}
      size="xl"
      onClose={onClose}
      footer={
        <>
          <button type="button" className="cc-btn cc-btn-secondary" onClick={onClose}>
            Cancel
          </button>
          <button type="submit" form="agreement-form" className="cc-btn cc-btn-primary">
            {isNew ? 'Save agreement' : 'Save changes'}
          </button>
        </>
      }
    >
      <form id="agreement-form" onSubmit={submit} className="space-y-3" noValidate>
        <FormError message={error} />

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <Field label="Client" required>
            <SelectMenu className="cc-input" value={f.clientId} onChange={(e) => patch({ clientId: e.target.value })} disabled={!isNew}>
              <option value="">Select client</option>
              {clients.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </SelectMenu>
          </Field>
          <Field label="Agreement type" required>
            <SelectMenu className="cc-input" value={f.type} onChange={(e) => patch({ type: e.target.value as AgreementType })}>
              {AGREEMENT_TYPES.map((t) => (
                <option key={t} value={t}>
                  {t} - {TYPE_INFO[t].full}
                </option>
              ))}
            </SelectMenu>
          </Field>
          <Field label="Agreement title" required>
            <input className="cc-input" value={f.title} onChange={(e) => patch({ title: e.target.value })} maxLength={100} placeholder="e.g. SOW - Campus Hiring Wave 4" />
          </Field>
          <Field label="Agreement number" required hint="Suggested from the client and type; you can change it">
            <input className="cc-input font-mono uppercase" value={f.agreementNo} onChange={(e) => patch({ agreementNo: e.target.value.toUpperCase() }, 'agreementNo')} maxLength={30} />
          </Field>
          <Field label="Start date" required>
            <input type="date" className="cc-input" value={f.startDate} onChange={(e) => patch({ startDate: e.target.value })} />
          </Field>
          <Field label="End date" required hint={`Typical term for ${f.type}: ${info.termMonths} months`}>
            <input type="date" className="cc-input" value={f.endDate} min={f.startDate} onChange={(e) => patch({ endDate: e.target.value }, 'endDate')} />
          </Field>
          <Field label="Notice period (days)" required>
            <input type="number" min={0} max={365} className="cc-input" value={f.noticePeriodDays} onChange={(e) => patch({ noticePeriodDays: e.target.value }, 'noticePeriodDays')} />
          </Field>
          <Field label="Renewal date" required hint="Date by which the renewal must be decided; defaults to end date minus notice period">
            <input type="date" className="cc-input" value={f.renewalDate} min={f.startDate} max={f.endDate} onChange={(e) => patch({ renewalDate: e.target.value }, 'renewalDate')} />
          </Field>
          <Field label="Client signatory">
            <input className="cc-input" value={f.signatory} onChange={(e) => patch({ signatory: e.target.value })} maxLength={80} placeholder="Name, designation" />
          </Field>
          {f.type === 'NAPS Tripartite' && (
            <Field label="Third party (training establishment)" required>
              <input className="cc-input" value={f.thirdParty} onChange={(e) => patch({ thirdParty: e.target.value })} maxLength={100} placeholder="Skill partner or training establishment" />
            </Field>
          )}
          <Field label="Status" hint="Active needs the signed document uploaded">
            <SelectMenu className="cc-input" value={f.lifecycle} onChange={(e) => patch({ lifecycle: e.target.value as 'Draft' | 'Active' })}>
              <option value="Draft">Draft</option>
              <option value="Active">Active</option>
            </SelectMenu>
          </Field>
          <div className="flex items-center justify-between gap-3 rounded-lg border px-3 py-2 self-end" style={{ borderColor: 'var(--cc-card-border)' }}>
            <div className="min-w-0">
              <p className="cc-title text-xs font-semibold">Auto-renew</p>
              <p className="cc-muted text-[11px]">Renews on its own unless cancelled in the notice period</p>
            </div>
            <Switch checked={f.autoRenew} onChange={(v) => patch({ autoRenew: v })} label="Auto-renew" />
          </div>
        </div>

        <Field label="Scope / description" hint={`${f.description.length}/300`}>
          <textarea className="cc-input !h-20 !py-2 resize-none" value={f.description} onChange={(e) => patch({ description: e.target.value.slice(0, 300) })} placeholder="What does this agreement cover?" />
        </Field>

        <Field label="Signed agreement document">
          <DocumentUpload value={f.document} onChange={(document) => patch({ document })} onError={setError} uploadedBy={actor.name} />
          <div className="mt-2 flex flex-wrap items-center justify-between gap-2">
            <p className="cc-muted text-[11px]">
              Document state:{' '}
              <strong className="cc-title">{f.document ? 'Uploaded' : f.documentPending ? 'Pending' : 'Missing'}</strong>
            </p>
            {!f.document && (
              <label className="flex items-center gap-2 text-[11px] cc-text cursor-pointer">
                <Switch checked={f.documentPending} onChange={(v) => patch({ documentPending: v })} label="Signed copy is awaited" />
                Signed copy is awaited (mark as Pending)
              </label>
            )}
          </div>
        </Field>
      </form>
    </Modal>
  );
};

/* ------------------------------------------------------------------ */
/* Renew                                                                */
/* ------------------------------------------------------------------ */

export const RenewDialog: React.FC<{ agreement: Agreement; onClose: () => void; onSaved: (msg: string) => void }> = ({ agreement, onClose, onSaved }) => {
  const { actor } = useRole();
  const [endDate, setEndDate] = useState(addMonthsIso(agreement.endDate > todayIso() ? agreement.endDate : todayIso(), TYPE_INFO[agreement.type].termMonths));
  const [notice, setNotice] = useState(String(agreement.noticePeriodDays));
  const [note, setNote] = useState('');
  const [error, setError] = useState<string | null>(null);

  return (
    <Modal
      title="Renew agreement"
      subtitle={`${agreement.agreementNo} · currently valid till ${agreement.endDate}`}
      icon={<RefreshCcw className="w-4 h-4" />}
      onClose={onClose}
      footer={
        <>
          <button type="button" className="cc-btn cc-btn-secondary" onClick={onClose}>
            Cancel
          </button>
          <button
            type="button"
            className="cc-btn cc-btn-primary"
            onClick={() => {
              const res = contractsService.renewAgreement(agreement.id, { endDate, noticePeriodDays: num(notice), note }, actor.name);
              if (!res.ok) return setError(res.error);
              onSaved(`${agreement.agreementNo} renewed till ${endDate}.`);
              onClose();
            }}
          >
            Renew
          </button>
        </>
      }
    >
      <FormError message={error} />
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        <Field label="New end date" required>
          <input type="date" className="cc-input" value={endDate} min={agreement.endDate} onChange={(e) => setEndDate(e.target.value)} />
        </Field>
        <Field label="Notice period (days)" required>
          <input type="number" min={0} max={365} className="cc-input" value={notice} onChange={(e) => setNotice(e.target.value)} />
        </Field>
      </div>
      <Field label="Note" hint="Optional, saved in the activity history">
        <textarea className="cc-input !h-20 !py-2 resize-none" value={note} onChange={(e) => setNote(e.target.value.slice(0, 200))} placeholder="e.g. Renewed on the same rates for 12 months" />
      </Field>
      <p className="cc-muted text-[11px] flex items-center gap-1.5">
        <CalendarClock className="w-3.5 h-3.5" /> The renewal date will be set to {endDate ? defaultRenewalDate(endDate, Number(notice) || 0) : '-'}.
      </p>
    </Modal>
  );
};

/* ------------------------------------------------------------------ */
/* Terminate                                                            */
/* ------------------------------------------------------------------ */

export const TerminateDialog: React.FC<{ agreement: Agreement; onClose: () => void; onSaved: (msg: string) => void }> = ({ agreement, onClose, onSaved }) => {
  const { actor } = useRole();
  const [reason, setReason] = useState('');
  const [error, setError] = useState<string | null>(null);
  return (
    <Modal
      title="Terminate agreement"
      subtitle={`${agreement.agreementNo} · ${agreement.title}`}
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
              const res = contractsService.terminateAgreement(agreement.id, reason, actor.name);
              if (!res.ok) return setError(res.error);
              onSaved(`${agreement.agreementNo} terminated.`);
              onClose();
            }}
          >
            Terminate
          </button>
        </>
      }
    >
      <FormError message={error} />
      <p className="cc-text text-xs">A terminated agreement is closed for good and can no longer be edited or renewed.</p>
      <Field label="Reason for termination" required>
        <textarea className="cc-input !h-24 !py-2 resize-none" value={reason} onChange={(e) => setReason(e.target.value)} maxLength={300} placeholder="Why is this agreement being closed?" autoFocus />
      </Field>
    </Modal>
  );
};
