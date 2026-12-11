import React, { useEffect, useRef, useState } from 'react';
import { AlignCenter, AlignJustify, AlignLeft, AlignRight, Bold, Eraser, Italic, Link2, List, ListOrdered, Quote, Redo2, Strikethrough, Underline, Undo2, Unlink } from 'lucide-react';
import { SectionCard } from '../../components/page/SectionCard';
import { SelectMenu } from '../../components/ui/SelectMenu';
import { Field, FormError } from '../clients/ClientUi';
import { EXTERNAL_VARIABLES, INTERNAL_VARIABLES } from './notificationVariables';

/**
 * Add / edit form for the Email, SMS and WhatsApp notification templates.
 * Mirrors the Dev Server forms: radio groups for user type and notification type, a content box with the
 * external / internal variable lists beside it (click a variable to insert it at the cursor), and the
 * channel-specific fields (rich text editor + "Used by module" for email, template id for SMS,
 * template flags + header / footer / trigger points for WhatsApp).
 */
export type Channel = 'email' | 'sms' | 'whatsapp';
export type Draft = Record<string, string>;

export const USED_BY_MODULES = [{ value: 'company_letters', label: 'Company Letters' }];
export const NOTI_TYPES = ['action', 'auto triggered'];

const LABELS: Record<Channel, { add: string; edit: string; list: string; content: string; submit: string }> = {
  email: { add: 'Add New Email', edit: 'Edit Email', list: 'Email List', content: 'Email Content', submit: 'Add Email' },
  sms: { add: 'Add New SMS', edit: 'Edit SMS', list: 'SMS List', content: 'SMS Content', submit: 'Add SMS' },
  whatsapp: { add: 'Add New Whatsapp', edit: 'Edit Whatsapp', list: 'Whatsapp List', content: 'Whatsapp Content', submit: 'Add Whatsapp' },
};

/** Plain text of an HTML snippet (list cells, search, SMS-style previews). */
export const htmlToText = (html: string) => {
  const d = document.createElement('div');
  d.innerHTML = html;
  return (d.textContent ?? '').replace(/\s+/g, ' ').trim();
};

/** Drop scripts, styles and inline event handlers before an authored template is shown in a preview. */
export const sanitizeHtml = (html: string) => {
  const doc = new DOMParser().parseFromString(html, 'text/html');
  doc.querySelectorAll('script,style,iframe,object,embed,link,meta').forEach((n) => n.remove());
  doc.body.querySelectorAll('*').forEach((el) => {
    [...el.attributes].forEach((a) => {
      if (/^on/i.test(a.name) || (/^(href|src)$/i.test(a.name) && /^\s*javascript:/i.test(a.value))) el.removeAttribute(a.name);
    });
  });
  return doc.body.innerHTML;
};

const Radio: React.FC<{ name: string; value: string; label: string; checked: boolean; onChange: (v: string) => void }> = ({ name, value, label, checked, onChange }) => (
  <label className="inline-flex items-center gap-2 text-xs cc-text cursor-pointer">
    <input type="radio" name={name} value={value} checked={checked} onChange={() => onChange(value)} className="accent-sky-500" />
    {label}
  </label>
);

const RadioGroup: React.FC<{ label: string; name: string; value: string; options: { value: string; label: string }[]; onChange: (v: string) => void; stacked?: boolean }> = ({ label, name, value, options, onChange, stacked }) => (
  <Field label={label} required>
    <div role="radiogroup" aria-label={label} className={stacked ? 'flex flex-col gap-1.5 pt-1' : 'flex flex-wrap gap-x-5 gap-y-1.5 pt-1'}>
      {options.map((o) => (
        <Radio key={o.value} name={name} value={o.value} label={o.label} checked={value === o.value} onChange={onChange} />
      ))}
    </div>
  </Field>
);

const VarList: React.FC<{ title: string; items: string[]; onPick: (v: string) => void }> = ({ title, items, onPick }) => (
  <div>
    <p className="cc-label">{title}</p>
    <ul aria-label={title} className="rounded-lg border max-h-36 overflow-y-auto divide-y [border-color:var(--cc-divider)] [&>li]:[border-color:var(--cc-divider)]">
      {items.map((v) => (
        <li key={v}>
          <button type="button" onMouseDown={(e) => e.preventDefault()} onClick={() => onPick(v)} className="w-full text-left px-3 py-2 text-xs cc-text hover:bg-sky-500/10 font-mono">
            {v}
          </button>
        </li>
      ))}
    </ul>
  </div>
);

/* ---------------- rich text editor (email content) ---------------- */

const FONTS = ['Arial', 'Georgia', 'Times New Roman', 'Courier New', 'Verdana', 'Tahoma'];
const FORMATS: [string, string][] = [['p', 'Normal'], ['h1', 'Heading 1'], ['h2', 'Heading 2'], ['h3', 'Heading 3'], ['pre', 'Formatted']];
const SIZES: [string, string][] = [['1', '8'], ['2', '10'], ['3', '12'], ['4', '14'], ['5', '18'], ['6', '24'], ['7', '36']];

interface EditorHandle {
  insert: (text: string) => void;
}

const RichEditor = React.forwardRef<EditorHandle, { value: string; onChange: (html: string) => void }>(({ value, onChange }, handle) => {
  const ref = useRef<HTMLDivElement>(null);
  const saved = useRef<Range | null>(null);

  useEffect(() => {
    if (ref.current) ref.current.innerHTML = value;
    // initial value only; the editor owns its content afterwards
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    const keep = () => {
      const sel = window.getSelection();
      if (sel && sel.rangeCount && ref.current?.contains(sel.anchorNode)) saved.current = sel.getRangeAt(0).cloneRange();
    };
    document.addEventListener('selectionchange', keep);
    return () => document.removeEventListener('selectionchange', keep);
  }, []);

  const restore = () => {
    ref.current?.focus();
    const sel = window.getSelection();
    if (!sel) return;
    if (saved.current) {
      sel.removeAllRanges();
      sel.addRange(saved.current);
    } else if (ref.current) {
      const r = document.createRange();
      r.selectNodeContents(ref.current);
      r.collapse(false);
      sel.removeAllRanges();
      sel.addRange(r);
    }
  };
  const sync = () => onChange(ref.current?.innerHTML ?? '');
  const exec = (cmd: string, arg?: string) => {
    restore();
    document.execCommand(cmd, false, arg);
    sync();
  };

  React.useImperativeHandle(handle, () => ({ insert: (text) => exec('insertText', text) }));

  const Btn = ({ icon, label, cmd, arg }: { icon: React.ReactNode; label: string; cmd: string; arg?: string }) => (
    <button type="button" aria-label={label} title={label} onMouseDown={(e) => e.preventDefault()} onClick={() => exec(cmd, arg)} className="w-7 h-7 rounded flex items-center justify-center cc-text hover:bg-sky-500/10">
      {icon}
    </button>
  );
  const sel = 'cc-input !h-7 !py-0 !text-[11px] !w-auto';

  return (
    <div className="rounded-lg border [border-color:var(--cc-divider)]">
      <div className="flex flex-wrap items-center gap-1 p-1.5 border-b [border-color:var(--cc-divider)]" role="toolbar" aria-label="Formatting">
        <Btn icon={<Undo2 className="w-3.5 h-3.5" />} label="Undo" cmd="undo" />
        <Btn icon={<Redo2 className="w-3.5 h-3.5" />} label="Redo" cmd="redo" />
        <select aria-label="Format" className={sel} value="" onChange={(e) => e.target.value && exec('formatBlock', e.target.value)}>
          <option value="">Format</option>
          {FORMATS.map(([v, l]) => (
            <option key={v} value={v}>{l}</option>
          ))}
        </select>
        <select aria-label="Font" className={sel} value="" onChange={(e) => e.target.value && exec('fontName', e.target.value)}>
          <option value="">Font</option>
          {FONTS.map((f) => (
            <option key={f} value={f}>{f}</option>
          ))}
        </select>
        <select aria-label="Size" className={sel} value="" onChange={(e) => e.target.value && exec('fontSize', e.target.value)}>
          <option value="">Size</option>
          {SIZES.map(([v, l]) => (
            <option key={v} value={v}>{l}</option>
          ))}
        </select>
        <label className="w-7 h-7 flex items-center justify-center cursor-pointer" title="Text colour">
          <span className="sr-only">Text colour</span>
          <input type="color" aria-label="Text colour" defaultValue="#1e293b" onChange={(e) => exec('foreColor', e.target.value)} className="w-5 h-5 p-0 border-0 bg-transparent cursor-pointer" />
        </label>
        <label className="w-7 h-7 flex items-center justify-center cursor-pointer" title="Background colour">
          <span className="sr-only">Background colour</span>
          <input type="color" aria-label="Background colour" defaultValue="#fef08a" onChange={(e) => exec('hiliteColor', e.target.value)} className="w-5 h-5 p-0 border-0 bg-transparent cursor-pointer" />
        </label>
        <Btn icon={<AlignLeft className="w-3.5 h-3.5" />} label="Align left" cmd="justifyLeft" />
        <Btn icon={<AlignCenter className="w-3.5 h-3.5" />} label="Align centre" cmd="justifyCenter" />
        <Btn icon={<AlignRight className="w-3.5 h-3.5" />} label="Align right" cmd="justifyRight" />
        <Btn icon={<AlignJustify className="w-3.5 h-3.5" />} label="Justify" cmd="justifyFull" />
        <span className="w-px h-5 bg-slate-500/30 mx-0.5" />
        <Btn icon={<Bold className="w-3.5 h-3.5" />} label="Bold" cmd="bold" />
        <Btn icon={<Italic className="w-3.5 h-3.5" />} label="Italic" cmd="italic" />
        <Btn icon={<Underline className="w-3.5 h-3.5" />} label="Underline" cmd="underline" />
        <Btn icon={<Strikethrough className="w-3.5 h-3.5" />} label="Strikethrough" cmd="strikeThrough" />
        <Btn icon={<Eraser className="w-3.5 h-3.5" />} label="Remove format" cmd="removeFormat" />
        <button
          type="button"
          aria-label="Link"
          title="Link"
          onMouseDown={(e) => e.preventDefault()}
          onClick={() => {
            const url = window.prompt('Link URL', 'https://');
            if (url && /^(https?:|mailto:|\/)/i.test(url.trim())) exec('createLink', url.trim());
          }}
          className="w-7 h-7 rounded flex items-center justify-center cc-text hover:bg-sky-500/10"
        >
          <Link2 className="w-3.5 h-3.5" />
        </button>
        <Btn icon={<Unlink className="w-3.5 h-3.5" />} label="Unlink" cmd="unlink" />
        <Btn icon={<ListOrdered className="w-3.5 h-3.5" />} label="Numbered list" cmd="insertOrderedList" />
        <Btn icon={<List className="w-3.5 h-3.5" />} label="Bulleted list" cmd="insertUnorderedList" />
        <Btn icon={<Quote className="w-3.5 h-3.5" />} label="Blockquote" cmd="formatBlock" arg="blockquote" />
      </div>
      <div
        ref={ref}
        role="textbox"
        aria-multiline="true"
        aria-label="Email content"
        contentEditable
        suppressContentEditableWarning
        onInput={sync}
        onBlur={sync}
        className="min-h-[260px] max-h-[420px] overflow-y-auto p-3 text-sm cc-text outline-none [&_blockquote]:border-l-4 [&_blockquote]:pl-3 [&_blockquote]:opacity-80 [&_ol]:list-decimal [&_ol]:pl-6 [&_ul]:list-disc [&_ul]:pl-6 [&_a]:text-sky-500 [&_a]:underline [&_h1]:text-xl [&_h1]:font-bold [&_h2]:text-lg [&_h2]:font-bold [&_h3]:font-bold"
      />
    </div>
  );
});
RichEditor.displayName = 'RichEditor';

/* ---------------- the form ---------------- */

export interface NotificationFormProps {
  channel: Channel;
  initial: Draft | null;
  /** Other rows, for the duplicate check. */
  existing: Draft[];
  onCancel: () => void;
  onSave: (draft: Draft) => void;
}

export const NotificationForm: React.FC<NotificationFormProps> = ({ channel, initial, existing, onCancel, onSave }) => {
  const L = LABELS[channel];
  const [d, setD] = useState<Draft>(() => initial ?? (channel === 'whatsapp' ? { messageType: 'TEXT', method: 'SENDMESSAGE' } : {}));
  const [error, setError] = useState<string | null>(null);
  const editor = useRef<EditorHandle>(null);
  const area = useRef<HTMLTextAreaElement>(null);
  const set = (k: string, v: string) => setD((x) => ({ ...x, [k]: v }));
  const val = (k: string) => d[k] ?? '';

  /** Insert a variable at the caret of the content box (rich editor for email, textarea otherwise). */
  const insertVar = (v: string) => {
    if (channel === 'email') return editor.current?.insert(v);
    const el = area.current;
    const cur = val('content');
    const s = el?.selectionStart ?? cur.length;
    const e = el?.selectionEnd ?? cur.length;
    set('content', cur.slice(0, s) + v + cur.slice(e));
    requestAnimationFrame(() => {
      el?.focus();
      el?.setSelectionRange(s + v.length, s + v.length);
    });
  };

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    const t = (k: string) => val(k).trim();
    if (!t('userType')) return setError('Please select user type');
    if (channel === 'whatsapp' && !t('isTemplate')) return setError('Please select whether this is a template');
    if (channel === 'email' && !t('subject')) return setError('Please enter subject');
    if (channel === 'sms' && !t('templateId')) return setError('Please enter template id');
    if (channel === 'whatsapp' && !t('templateName')) return setError('Please enter template name');
    const body = channel === 'email' ? htmlToText(val('content')) : t('content');
    if (!body) return setError(channel === 'whatsapp' ? 'Please enter whatsapp content' : channel === 'sms' ? 'Please enter SMS content' : 'Please enter email content');
    if (channel !== 'whatsapp' && !t('moduleName')) return setError('Please enter main module name');
    if (channel !== 'whatsapp' && !t('type')) return setError('Please select notification type');
    const uniq = channel === 'sms' ? 'templateId' : channel === 'whatsapp' ? 'templateName' : null;
    if (uniq && existing.some((r) => r.id !== initial?.id && (r[uniq] ?? '').trim().toLowerCase() === t(uniq).toLowerCase())) {
      return setError(`A template with this ${channel === 'sms' ? 'template id' : 'template name'} already exists.`);
    }
    onSave(Object.fromEntries(Object.entries(d).map(([k, v]) => [k, k === 'content' && channel === 'email' ? v : v.trim()])));
  };

  const contentBlock = (
    <div className="grid grid-cols-1 lg:grid-cols-[minmax(0,1fr)_280px] gap-4 items-start">
      <Field label={L.content} required>
        {channel === 'email' ? (
          <RichEditor ref={editor} value={val('content')} onChange={(h) => set('content', h)} />
        ) : (
          <textarea ref={area} className="cc-input !h-72 !py-2" aria-label={L.content} value={val('content')} onChange={(e) => set('content', e.target.value)} />
        )}
      </Field>
      <div className="space-y-4">
        <VarList title="External User Variable Parameter List" items={EXTERNAL_VARIABLES} onPick={insertVar} />
        <VarList title="Internal User Variable Parameter List" items={INTERNAL_VARIABLES} onPick={insertVar} />
      </div>
    </div>
  );

  const userType = (
    <RadioGroup label="User Type" name="userType" value={val('userType')} onChange={(v) => set('userType', v)} options={[{ value: 'internal', label: 'Internal Users' }, { value: 'external', label: 'External Users' }]} />
  );
  const notiType = (
    <RadioGroup label="Notification Type" name="type" stacked value={val('type')} onChange={(v) => set('type', v)} options={NOTI_TYPES.map((v) => ({ value: v, label: v }))} />
  );
  const moduleFields = (
    <>
      <Field label="Main Module Name" required>
        <input className="cc-input" aria-label="Main Module Name" placeholder="Enter Main Module Name" maxLength={120} value={val('moduleName')} onChange={(e) => set('moduleName', e.target.value)} />
      </Field>
      <Field label={channel === 'email' ? 'Sub module / Info' : 'Sub module / info'}>
        <input className="cc-input" aria-label="Sub module" placeholder="Sub Module Name" maxLength={120} value={val('subModule')} onChange={(e) => set('subModule', e.target.value)} />
      </Field>
    </>
  );

  return (
    <SectionCard
      title={initial ? L.edit : L.add}
      subtitle="* required field"
      action={
        <button type="button" className="cc-btn cc-btn-secondary" onClick={onCancel}>
          {L.list}
        </button>
      }
    >
      <form onSubmit={submit} noValidate className="space-y-4">
        <FormError message={error} />
        {channel === 'whatsapp' ? (
          <>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {userType}
              <RadioGroup label="Is Template" name="isTemplate" value={val('isTemplate')} onChange={(v) => set('isTemplate', v)} options={[{ value: 'true', label: 'True' }, { value: 'false', label: 'False' }]} />
              <RadioGroup label="Message Type" name="messageType" value={val('messageType')} onChange={(v) => set('messageType', v)} options={[{ value: 'TEXT', label: 'TEXT' }]} />
              <RadioGroup label="Method" name="method" value={val('method')} onChange={(v) => set('method', v)} options={[{ value: 'SENDMESSAGE', label: 'SENDMESSAGE' }]} />
            </div>
            <Field label="Template Name" required>
              <input className="cc-input" aria-label="Template Name" placeholder="Template Name" maxLength={160} value={val('templateName')} onChange={(e) => set('templateName', e.target.value)} />
            </Field>
            {contentBlock}
            <Field label="Header">
              <input className="cc-input" aria-label="Header" placeholder="Template Header" maxLength={160} value={val('header')} onChange={(e) => set('header', e.target.value)} />
            </Field>
            <Field label="Footer">
              <input className="cc-input" aria-label="Footer" placeholder="Template Footer" maxLength={160} value={val('footer')} onChange={(e) => set('footer', e.target.value)} />
            </Field>
            <Field label="Trigger Points">
              <textarea className="cc-input !h-16 !py-2" aria-label="Trigger Points" value={val('triggerPoints')} onChange={(e) => set('triggerPoints', e.target.value)} />
            </Field>
          </>
        ) : (
          <>
            {userType}
            {channel === 'email' ? (
              <Field label="Subject" required>
                <input className="cc-input" aria-label="Subject" placeholder="Enter Subject Name" maxLength={255} value={val('subject')} onChange={(e) => set('subject', e.target.value)} />
              </Field>
            ) : (
              <Field label="Template Id" required>
                <input className="cc-input" aria-label="Template Id" placeholder="Template Id" maxLength={40} value={val('templateId')} onChange={(e) => set('templateId', e.target.value)} />
              </Field>
            )}
            {contentBlock}
            {moduleFields}
            {channel === 'email' && (
              <Field label="Used By Module">
                <SelectMenu className="cc-input" aria-label="Used By Module" value={val('usedBy')} onChange={(e) => set('usedBy', e.target.value)}>
                  <option value="">Select Module</option>
                  {USED_BY_MODULES.map((m) => (
                    <option key={m.value} value={m.value}>{m.label}</option>
                  ))}
                </SelectMenu>
              </Field>
            )}
            {notiType}
          </>
        )}
        <div className="flex justify-center gap-2 pt-2">
          <button type="button" className="cc-btn cc-btn-secondary" onClick={onCancel}>
            Cancel
          </button>
          <button type="submit" className="cc-btn cc-btn-primary">
            {initial ? 'Save changes' : L.submit}
          </button>
        </div>
      </form>
    </SectionCard>
  );
};
