import React, { useState } from 'react';
import { ArrowDown, ArrowLeft, ArrowUp, Copy, Eye, FileInput, Pencil, Plus, Trash2 } from 'lucide-react';
import { PageHeader } from '../../components/page/PageHeader';
import { PageBody } from '../../components/page/PageBody';
import { CategoryTabs } from '../../components/page/CategoryTabs';
import { SectionCard } from '../../components/page/SectionCard';
import { Toast } from '../../components/ui/Toast';
import { useToast } from '../../hooks/useToast';
import { AccessSection } from '../../access/sectionAccess';
import { ActionBtn, ConfirmDialog, EmptyRow, exportRowsCsv, Field, FormError, Modal, PagerBar, RowActions, usePaging } from '../clients/ClientUi';
import { createListStore, today } from './listStore';

type Kind = 'text' | 'textarea' | 'number' | 'email' | 'phone' | 'date' | 'select' | 'radio' | 'checkbox' | 'file' | 'heading' | 'divider';
export interface FormField { uid: string; kind: Kind; label: string; required: boolean; placeholder: string; options: string[] }
export interface FormDef { id: string; title: string; subtitle: string; pageTitle: string; bgColor: string; authRequired: boolean; fields: FormField[]; createdOn: string }

const PALETTE: Record<string, { kind: Kind; label: string; required?: boolean; options?: string[] }[]> = {
  'Basic Components': [
    { kind: 'text', label: 'Text input' }, { kind: 'textarea', label: 'Text area' }, { kind: 'number', label: 'Number' }, { kind: 'email', label: 'Email' },
    { kind: 'phone', label: 'Phone' }, { kind: 'date', label: 'Date' }, { kind: 'select', label: 'Dropdown', options: ['Option 1', 'Option 2'] },
    { kind: 'radio', label: 'Radio group', options: ['Yes', 'No'] }, { kind: 'checkbox', label: 'Checkbox' }, { kind: 'file', label: 'File upload' },
  ],
  'User Fields': [
    { kind: 'text', label: 'First name', required: true }, { kind: 'text', label: 'Last name', required: true }, { kind: 'email', label: 'Email address', required: true },
    { kind: 'phone', label: 'Mobile number', required: true }, { kind: 'date', label: 'Date of birth' }, { kind: 'text', label: 'Aadhaar number' }, { kind: 'text', label: 'PAN number' },
  ],
  Layout: [{ kind: 'heading', label: 'Section heading' }, { kind: 'divider', label: 'Divider' }],
};

const KIND_LABEL: Record<Kind, string> = { text: 'Text', textarea: 'Text area', number: 'Number', email: 'Email', phone: 'Phone', date: 'Date', select: 'Dropdown', radio: 'Radio', checkbox: 'Checkbox', file: 'File', heading: 'Heading', divider: 'Divider' };
const HAS_OPTIONS: Kind[] = ['select', 'radio'];
let uidN = 0;
const uid = () => `f${Date.now().toString(36)}${++uidN}`;

export const formStore = createListStore<FormDef>([
  {
    id: 'FM-0001', title: 'Walk-in Interview Registration', subtitle: 'Fill in your details to register for the drive', pageTitle: 'Walk-in Registration', bgColor: '#f1f5f9', authRequired: false, createdOn: '2026-11-10',
    fields: [
      { uid: 'a1', kind: 'text', label: 'Full name', required: true, placeholder: 'As per Aadhaar', options: [] },
      { uid: 'a2', kind: 'phone', label: 'Mobile number', required: true, placeholder: '10-digit number', options: [] },
      { uid: 'a3', kind: 'select', label: 'Preferred location', required: true, placeholder: '', options: ['Kolkata', 'Bangalore', 'Hyderabad'] },
      { uid: 'a4', kind: 'file', label: 'Upload resume', required: false, placeholder: '', options: [] },
    ],
  },
  {
    id: 'FM-0002', title: 'Referral Submission', subtitle: 'Refer someone you know', pageTitle: 'Employee Referral', bgColor: '#ecfeff', authRequired: true, createdOn: '2026-11-22',
    fields: [
      { uid: 'b1', kind: 'text', label: 'Referred person name', required: true, placeholder: '', options: [] },
      { uid: 'b2', kind: 'email', label: 'Their email', required: true, placeholder: '', options: [] },
      { uid: 'b3', kind: 'textarea', label: 'Why are they a good fit?', required: false, placeholder: '', options: [] },
    ],
  },
]);

const Preview: React.FC<{ form: Pick<FormDef, 'title' | 'subtitle' | 'pageTitle' | 'bgColor' | 'fields' | 'authRequired'>; onClose: () => void }> = ({ form, onClose }) => (
  <Modal title="Form preview" subtitle={form.pageTitle || 'Preview of the public form'} icon={<Eye className="w-4 h-4" />} size="lg" onClose={onClose} footer={<button type="button" className="cc-btn cc-btn-secondary" onClick={onClose}>Close</button>}>
    <div className="rounded-xl p-4 border" style={{ background: form.bgColor }}>
      <div className="bg-white text-slate-800 rounded-lg p-4 space-y-3 shadow-sm">
        <div>
          <h3 className="font-bold text-base">{form.title || 'Untitled form'}</h3>
          {form.subtitle && <p className="text-xs text-slate-500">{form.subtitle}</p>}
          {form.authRequired && <p className="text-[11px] text-amber-700 mt-1">Sign-in is required before this form can be filled.</p>}
        </div>
        {form.fields.length === 0 && <p className="text-xs text-slate-400">No fields added yet.</p>}
        {form.fields.map((f) => {
          if (f.kind === 'divider') return <hr key={f.uid} />;
          if (f.kind === 'heading') return <h4 key={f.uid} className="font-semibold text-sm pt-1">{f.label}</h4>;
          const lbl = <label className="block text-xs font-semibold mb-1">{f.label}{f.required && <span className="text-rose-500"> *</span>}</label>;
          const base = 'w-full border border-slate-300 rounded-md px-2.5 py-1.5 text-xs';
          return (
            <div key={f.uid}>
              {f.kind !== 'checkbox' && lbl}
              {f.kind === 'textarea' ? <textarea className={base} rows={3} placeholder={f.placeholder} /> :
                f.kind === 'select' ? <select className={base}><option>Select</option>{f.options.map((o) => <option key={o}>{o}</option>)}</select> :
                f.kind === 'radio' ? <div className="flex gap-3 text-xs">{f.options.map((o) => <label key={o} className="flex items-center gap-1"><input type="radio" name={f.uid} /> {o}</label>)}</div> :
                f.kind === 'checkbox' ? <label className="flex items-center gap-2 text-xs font-semibold"><input type="checkbox" /> {f.label}{f.required && <span className="text-rose-500"> *</span>}</label> :
                f.kind === 'file' ? <input type="file" className={base} /> :
                <input className={base} type={f.kind === 'number' ? 'number' : f.kind === 'date' ? 'date' : f.kind === 'email' ? 'email' : 'text'} placeholder={f.placeholder} />}
            </div>
          );
        })}
        <button type="button" className="bg-blue-600 text-white text-xs font-semibold rounded-md px-4 py-2">Submit</button>
      </div>
    </div>
  </Modal>
);

const Builder: React.FC<{ initial: FormDef | null; onDone: (msg?: string) => void }> = ({ initial, onDone }) => {
  const [title, setTitle] = useState(initial?.title ?? '');
  const [subtitle, setSubtitle] = useState(initial?.subtitle ?? '');
  const [pageTitle, setPageTitle] = useState(initial?.pageTitle ?? '');
  const [bgColor, setBgColor] = useState(initial?.bgColor ?? '#f1f5f9');
  const [authRequired, setAuthRequired] = useState(initial?.authRequired ?? false);
  const [fields, setFields] = useState<FormField[]>(initial?.fields ?? []);
  const [group, setGroup] = useState('Basic Components');
  const [error, setError] = useState<string | null>(null);
  const [preview, setPreview] = useState(false);
  const [selected, setSelected] = useState<string | null>(null);

  const add = (p: (typeof PALETTE)[string][number]) => {
    const f: FormField = { uid: uid(), kind: p.kind, label: p.label, required: !!p.required, placeholder: '', options: p.options ?? [] };
    setFields((fs) => [...fs, f]);
    setSelected(f.uid);
  };
  const patch = (id: string, p: Partial<FormField>) => setFields((fs) => fs.map((f) => (f.uid === id ? { ...f, ...p } : f)));
  const move = (i: number, d: -1 | 1) => setFields((fs) => { const n = [...fs]; const j = i + d; if (j < 0 || j >= n.length) return fs; [n[i], n[j]] = [n[j], n[i]]; return n; });
  const sel = fields.find((f) => f.uid === selected);

  const save = () => {
    if (!title.trim()) return setError('Enter a form title.');
    if (!fields.some((f) => f.kind !== 'heading' && f.kind !== 'divider')) return setError('Add at least one input field.');
    const bad = fields.find((f) => HAS_OPTIONS.includes(f.kind) && f.options.filter(Boolean).length < 2);
    if (bad) return setError(`"${bad.label}" needs at least two options.`);
    const dup = formStore.get().some((f) => f.id !== initial?.id && f.title.trim().toLowerCase() === title.trim().toLowerCase());
    if (dup) return setError('A form with this title already exists.');
    const body = { title: title.trim(), subtitle: subtitle.trim(), pageTitle: pageTitle.trim(), bgColor, authRequired, fields };
    if (initial) formStore.update(initial.id, body);
    else formStore.add({ ...body, id: formStore.nextId('FM'), createdOn: today() });
    onDone(initial ? 'Form updated.' : 'Form created.');
  };

  return (
    <div className="flex-1 flex flex-col">
      <PageHeader
        icon={FileInput}
        title={initial ? 'Edit Form' : 'Build Form'}
        subtitle="Design a public or sign-in form from drag-free building blocks"
        actions={
          <>
            <button type="button" className="cc-btn cc-btn-secondary" onClick={() => onDone()}><ArrowLeft className="w-3.5 h-3.5" /> Back to list</button>
            <button type="button" className="cc-btn cc-btn-secondary" onClick={() => setPreview(true)}><Eye className="w-3.5 h-3.5" /> Preview</button>
            <button type="button" className="cc-btn cc-btn-primary" onClick={save}>Submit</button>
          </>
        }
      />
      <PageBody>
        <FormError message={error} />
        <SectionCard title="Form details" subtitle="Heading and look of the form">
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
            <Field label="Form title" required><input className="cc-input" aria-label="Form title" value={title} maxLength={100} onChange={(e) => setTitle(e.target.value)} placeholder="Enter form title" /></Field>
            <Field label="Form sub-title"><input className="cc-input" aria-label="Form sub-title" value={subtitle} maxLength={160} onChange={(e) => setSubtitle(e.target.value)} placeholder="Enter form sub-title" /></Field>
            <Field label="Form page title"><input className="cc-input" aria-label="Form page title" value={pageTitle} maxLength={80} onChange={(e) => setPageTitle(e.target.value)} placeholder="Shown in the browser tab" /></Field>
            <Field label="Form background colour"><input type="color" className="cc-input !p-1 !h-9 w-24" aria-label="Form background colour" value={bgColor} onChange={(e) => setBgColor(e.target.value)} /></Field>
            <Field label="Auth required">
              <div className="flex gap-4 h-9 items-center text-xs cc-text">
                <label className="flex items-center gap-1.5"><input type="radio" name="auth" checked={authRequired} onChange={() => setAuthRequired(true)} /> Yes</label>
                <label className="flex items-center gap-1.5"><input type="radio" name="auth" checked={!authRequired} onChange={() => setAuthRequired(false)} /> No</label>
              </div>
            </Field>
          </div>
        </SectionCard>

        <div className="grid grid-cols-1 lg:grid-cols-[280px_1fr] gap-4">
          <SectionCard title="Components" subtitle="Click to add to the form">
            <CategoryTabs tabs={Object.keys(PALETTE).map((k) => ({ value: k, label: k }))} value={group} onChange={setGroup} selectBelow="lg" />
            <div className="grid grid-cols-2 gap-2 mt-3">
              {PALETTE[group].map((p) => (
                <button key={p.label} type="button" onClick={() => add(p)} className="cc-btn cc-btn-secondary !h-auto !py-2 text-[11px] justify-start gap-1.5"><Plus className="w-3 h-3 shrink-0" />{p.label}</button>
              ))}
            </div>
          </SectionCard>

          <SectionCard title={`Form fields (${fields.length})`} subtitle="Select a field to edit it; use the arrows to reorder">
            {fields.length === 0 && <p className="cc-muted text-xs py-6 text-center">Add components from the left to start building.</p>}
            <ul className="space-y-2">
              {fields.map((f, i) => (
                <li key={f.uid} className={`rounded-lg border p-2.5 ${selected === f.uid ? 'border-[var(--cc-accent)]' : '[border-color:var(--cc-divider)]'}`}>
                  <div className="flex items-center justify-between gap-2">
                    <button type="button" className="min-w-0 text-left flex-1" onClick={() => setSelected(selected === f.uid ? null : f.uid)} aria-label={`Edit ${f.label}`}>
                      <span className="cc-title text-xs font-semibold">{f.label}{f.required && <span className="text-rose-500"> *</span>}</span>
                      <span className="cc-muted text-[11px] ml-2">{KIND_LABEL[f.kind]}</span>
                    </button>
                    <div className="flex gap-1">
                      <ActionBtn icon={<ArrowUp className="w-3.5 h-3.5" />} label="Up" onClick={() => move(i, -1)} />
                      <ActionBtn icon={<ArrowDown className="w-3.5 h-3.5" />} label="Down" onClick={() => move(i, 1)} />
                      <ActionBtn icon={<Copy className="w-3.5 h-3.5" />} label="Copy" onClick={() => setFields((fs) => { const n = [...fs]; n.splice(i + 1, 0, { ...f, uid: uid() }); return n; })} />
                      <ActionBtn icon={<Trash2 className="w-3.5 h-3.5" />} label="Remove" tone="bad" onClick={() => { setFields((fs) => fs.filter((x) => x.uid !== f.uid)); if (selected === f.uid) setSelected(null); }} />
                    </div>
                  </div>
                  {sel?.uid === f.uid && f.kind !== 'divider' && (
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 mt-3">
                      <Field label="Label"><input className="cc-input" aria-label="Field label" value={f.label} maxLength={80} onChange={(e) => patch(f.uid, { label: e.target.value })} /></Field>
                      {f.kind !== 'heading' && f.kind !== 'checkbox' && f.kind !== 'file' && !HAS_OPTIONS.includes(f.kind) && <Field label="Placeholder"><input className="cc-input" aria-label="Placeholder" value={f.placeholder} maxLength={80} onChange={(e) => patch(f.uid, { placeholder: e.target.value })} /></Field>}
                      {HAS_OPTIONS.includes(f.kind) && <Field label="Options (one per line)" className="sm:col-span-2"><textarea className="cc-input !h-20 !py-2 resize-none" aria-label="Options" value={f.options.join('\n')} onChange={(e) => patch(f.uid, { options: e.target.value.split('\n') })} /></Field>}
                      {f.kind !== 'heading' && <label className="flex items-center gap-2 text-xs cc-text"><input type="checkbox" checked={f.required} onChange={(e) => patch(f.uid, { required: e.target.checked })} /> Required</label>}
                    </div>
                  )}
                </li>
              ))}
            </ul>
          </SectionCard>
        </div>
      </PageBody>
      {preview && <Preview form={{ title, subtitle, pageTitle, bgColor, authRequired, fields }} onClose={() => setPreview(false)} />}
    </div>
  );
};

export const FormBuilderPage: React.FC = () => {
  const forms = formStore.use();
  const { message, showToast, hideToast } = useToast(3500);
  const [mode, setMode] = useState<FormDef | 'new' | null>(null);
  const [previewing, setPreviewing] = useState<FormDef | null>(null);
  const [removing, setRemoving] = useState<FormDef | null>(null);
  const { page, setPage, totalPages, pageItems } = usePaging(forms, String(forms.length));

  if (mode) return <><Builder initial={mode === 'new' ? null : mode} onDone={(m) => { setMode(null); if (m) showToast(m); }} /><Toast message={message} onClose={hideToast} /></>;

  return (
    <div className="flex-1 flex flex-col">
      <PageHeader
        icon={FileInput}
        title="Form Builder"
        subtitle="Build custom forms (registration, referral, feedback) with your own fields"
        actions={
          <>
            <AccessSection view="form-builder" id="data-export">
            <button type="button" className="cc-btn cc-btn-secondary" onClick={() => exportRowsCsv('forms.csv', ['Form', 'Fields', 'Auth required', 'Created'], forms.map((f) => [f.title, f.fields.length, f.authRequired ? 'Yes' : 'No', f.createdOn]))}>Data Export</button>
            </AccessSection>
            <AccessSection view="form-builder" id="build-form">
            <button type="button" className="cc-btn cc-btn-primary" onClick={() => setMode('new')}><Plus className="w-3.5 h-3.5" /> Build Form</button>
            </AccessSection>
          </>
        }
      />
      <PageBody>
        <AccessSection view="form-builder" id="form-list">
        <SectionCard title="Form list" subtitle="Edit, preview or delete a form">
          <div className="cc-table-wrap">
            <table className="cc-table min-w-[640px]">
              <thead><tr><th>S.No.</th><th>Form name</th><th>Fields</th><th>Auth required</th><th>Created</th><th>Action</th></tr></thead>
              <tbody>
                {pageItems.length === 0 && <EmptyRow cols={6}>No forms yet. Click Build Form to create one.</EmptyRow>}
                {pageItems.map((f, i) => (
                  <tr key={f.id}>
                    <td className="tabular-nums cc-muted">{(page - 1) * 10 + i + 1}</td>
                    <td className="cc-title font-semibold">{f.title}</td>
                    <td className="tabular-nums">{f.fields.filter((x) => x.kind !== 'divider' && x.kind !== 'heading').length}</td>
                    <td>{f.authRequired ? 'Yes' : 'No'}</td>
                    <td className="whitespace-nowrap">{f.createdOn}</td>
                    <td>
                      <RowActions>
                        <ActionBtn icon={<Pencil className="w-3.5 h-3.5" />} label="Edit" onClick={() => setMode(f)} />
                        <ActionBtn icon={<Eye className="w-3.5 h-3.5" />} label="Preview" tone="info" onClick={() => setPreviewing(f)} />
                        <ActionBtn icon={<Trash2 className="w-3.5 h-3.5" />} label="Delete" tone="bad" onClick={() => setRemoving(f)} />
                      </RowActions>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <PagerBar page={page} totalPages={totalPages} total={forms.length} label="forms" onPage={setPage} />
        </SectionCard>
        </AccessSection>
      </PageBody>
      {previewing && <Preview form={previewing} onClose={() => setPreviewing(null)} />}
      {removing && <ConfirmDialog title="Delete form?" danger confirmLabel="Delete" message={<>Delete <strong>{removing.title}</strong>? Its public link stops working.</>} onConfirm={() => { formStore.remove(removing.id); showToast('Form deleted.'); }} onClose={() => setRemoving(null)} />}
      <Toast message={message} onClose={hideToast} />
    </div>
  );
};

