import React, { useState } from 'react';
import { Mail, Save, SendHorizontal, Settings2, ShieldCheck } from 'lucide-react';
import { PageHeader } from '../../components/page/PageHeader';
import { PageBody } from '../../components/page/PageBody';
import { CategoryTabs } from '../../components/page/CategoryTabs';
import { SectionCard } from '../../components/page/SectionCard';
import { SelectMenu } from '../../components/ui/SelectMenu';
import { Toast } from '../../components/ui/Toast';
import { useToast } from '../../hooks/useToast';
import { useVisibleTabs } from '../../access/sectionAccess';
import { Field, FormError, Switch } from '../clients/ClientUi';

interface Settings {
  siteName: string; supportEmail: string; supportPhone: string; sessionMinutes: string; otpMinutes: string; defaultPageSize: string; maintenance: boolean;
  smtpHost: string; smtpPort: string; smtpUser: string; smtpPassword: string; encryption: string; fromName: string; fromEmail: string;
  captchaOn: boolean; siteKey: string; secretKey: string;
  formFields: Record<string, { visible: boolean; required: boolean }>;
}

export const FORM_FIELDS = ['Alternate email', 'Alternate contact', 'Date of birth', 'Gender', 'Marital status', 'Blood group', 'Highest qualification', 'Father name', 'Mother name', 'Spouse name', 'Current address', 'Permanent address', 'Emergency contact', 'Nominee details', 'Aadhaar number', 'PAN number', 'UAN number', 'Bank details'];
const defaults = (): Settings => ({
  siteName: '2COMS Connect', supportEmail: 'support@2coms.com', supportPhone: '1800 000 2626', sessionMinutes: '30', otpMinutes: '2', defaultPageSize: '10', maintenance: false,
  smtpHost: 'smtp.2coms.com', smtpPort: '587', smtpUser: 'noreply@2coms.com', smtpPassword: '', encryption: 'TLS', fromName: '2COMS Onboarding', fromEmail: 'noreply@2coms.com',
  captchaOn: true, siteKey: '', secretKey: '',
  formFields: Object.fromEntries(FORM_FIELDS.map((f) => [f, { visible: true, required: ['Date of birth', 'Gender', 'Aadhaar number', 'PAN number', 'Bank details', 'Current address'].includes(f) }])),
});

let saved: Settings = defaults();

const SETTINGS_TABS = [{ value: 'general', label: 'General Setting' }, { value: 'email', label: 'Email Setting' }, { value: 'captcha', label: 'Google reCAPTCHA' }, { value: 'fields', label: 'Client Form Field Global Setting' }];

export const GeneralSettingsPage: React.FC = () => {
  const [tab, setTab] = useState('general');
  const tabs = useVisibleTabs('general-settings', SETTINGS_TABS);
  const activeTab = tabs.some((t) => t.value === tab) ? tab : tabs[0]?.value ?? '';
  const [s, setS] = useState<Settings>(saved);
  const [error, setError] = useState<string | null>(null);
  const { message, showToast, hideToast } = useToast(3500);
  const set = <K extends keyof Settings>(k: K, v: Settings[K]) => setS((p) => ({ ...p, [k]: v }));
  const dirty = JSON.stringify(s) !== JSON.stringify(saved);

  const save = () => {
    const email = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (activeTab === 'general') {
      if (!s.siteName.trim()) return setError('Site name is required.');
      if (!email.test(s.supportEmail)) return setError('Enter a valid support email.');
      if (!(Number(s.sessionMinutes) >= 5)) return setError('Session timeout must be at least 5 minutes.');
    }
    if (activeTab === 'email') {
      if (!s.smtpHost.trim()) return setError('SMTP host is required.');
      if (!(Number(s.smtpPort) > 0 && Number(s.smtpPort) < 65536)) return setError('SMTP port must be between 1 and 65535.');
      if (!email.test(s.fromEmail)) return setError('Enter a valid from email.');
    }
    if (activeTab === 'captcha' && s.captchaOn && (!s.siteKey.trim() || !s.secretKey.trim())) return setError('Site key and secret key are required while reCAPTCHA is on.');
    setError(null);
    saved = s;
    showToast('Settings saved.');
    setS({ ...s });
  };

  const text = (label: string, k: keyof Settings, opts: { type?: string; hint?: string } = {}) => (
    <Field label={label} hint={opts.hint}><input className="cc-input" aria-label={label} type={opts.type ?? 'text'} value={String(s[k])} onChange={(e) => set(k, e.target.value as never)} /></Field>
  );

  return (
    <div className="flex-1 flex flex-col">
      <PageHeader icon={Settings2} title="General Settings" subtitle="Site, email, security and global candidate-form settings" actions={<button type="button" className="cc-btn cc-btn-primary" disabled={!dirty} onClick={save}><Save className="w-3.5 h-3.5" /> Save{dirty ? ' changes' : ''}</button>} />
      <PageBody>
        {tabs.length > 0 && <CategoryTabs tabs={tabs} value={activeTab} onChange={(t) => { setTab(t); setError(null); }} />}
        <FormError message={error} />
        {activeTab === 'general' && (
          <SectionCard title="General" subtitle="Applies to every client and user">
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
              {text('Site name', 'siteName')}
              {text('Support email', 'supportEmail', { type: 'email' })}
              {text('Support phone', 'supportPhone')}
              {text('Session timeout (minutes)', 'sessionMinutes', { type: 'number' })}
              {text('OTP validity (minutes)', 'otpMinutes', { type: 'number' })}
              <Field label="Default rows per page">
                <SelectMenu className="cc-input" aria-label="Default rows per page" value={s.defaultPageSize} onChange={(e) => set('defaultPageSize', e.target.value)}>
                  {['10', '25', '50', '100'].map((n) => <option key={n} value={n}>{n}</option>)}
                </SelectMenu>
              </Field>
            </div>
            <div className="flex items-center justify-between gap-3 mt-4 rounded-lg border p-3 [border-color:var(--cc-divider)]">
              <div><p className="cc-title text-xs font-semibold">Maintenance mode</p><p className="cc-muted text-[11px]">Candidates and clients see a maintenance page; internal users can still sign in.</p></div>
              <Switch checked={s.maintenance} onChange={(v) => set('maintenance', v)} label="Maintenance mode" />
            </div>
          </SectionCard>
        )}
        {activeTab === 'email' && (
          <SectionCard title="Outgoing email (SMTP)" subtitle="Used for invitations, OTPs and notifications" action={<button type="button" className="cc-btn cc-btn-secondary" onClick={() => (s.smtpHost && s.fromEmail ? showToast(`Test email queued to ${s.fromEmail}.`) : setError('Fill the SMTP host and from email first.'))}><SendHorizontal className="w-3.5 h-3.5" /> Send test email</button>}>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
              {text('SMTP host', 'smtpHost')}
              {text('SMTP port', 'smtpPort', { type: 'number' })}
              <Field label="Encryption">
                <SelectMenu className="cc-input" aria-label="Encryption" value={s.encryption} onChange={(e) => set('encryption', e.target.value)}>
                  {['None', 'SSL', 'TLS'].map((n) => <option key={n} value={n}>{n}</option>)}
                </SelectMenu>
              </Field>
              {text('SMTP user', 'smtpUser')}
              {text('SMTP password', 'smtpPassword', { type: 'password', hint: 'Stored encrypted; leave blank to keep the current one' })}
              {text('From name', 'fromName')}
              {text('From email', 'fromEmail', { type: 'email' })}
            </div>
            <p className="cc-muted text-[11px] mt-3 flex items-center gap-1.5"><Mail className="w-3 h-3" /> Email templates are managed under Email, SMS &amp; WhatsApp.</p>
          </SectionCard>
        )}
        {activeTab === 'captcha' && (
          <SectionCard title="Google reCAPTCHA" subtitle="Protects the candidate and client login pages from bots">
            <div className="flex items-center justify-between gap-3 mb-4 rounded-lg border p-3 [border-color:var(--cc-divider)]">
              <div className="flex items-center gap-2"><ShieldCheck className="w-4 h-4 text-emerald-500" /><div><p className="cc-title text-xs font-semibold">Enable reCAPTCHA</p><p className="cc-muted text-[11px]">Turn off only for testing.</p></div></div>
              <Switch checked={s.captchaOn} onChange={(v) => set('captchaOn', v)} label="Enable reCAPTCHA" />
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">{text('Site key', 'siteKey')}{text('Secret key', 'secretKey', { type: 'password' })}</div>
          </SectionCard>
        )}
        {activeTab === 'fields' && (
          <SectionCard title="Candidate form fields" subtitle="Default visibility and requirement for every client; a client can override these in its own settings">
            <div className="cc-table-wrap">
              <table className="cc-table min-w-[520px]">
                <thead><tr><th>Field</th><th>Visible to candidate</th><th>Required</th></tr></thead>
                <tbody>
                  {FORM_FIELDS.map((f) => {
                    const v = s.formFields[f];
                    return (
                      <tr key={f}>
                        <td className="cc-title font-semibold">{f}</td>
                        <td><Switch checked={v.visible} label={`${f} visible`} onChange={(on) => set('formFields', { ...s.formFields, [f]: { visible: on, required: on ? v.required : false } })} /></td>
                        <td><Switch checked={v.required} disabled={!v.visible} label={`${f} required`} onChange={(on) => set('formFields', { ...s.formFields, [f]: { ...v, required: on } })} /></td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
            <p className="cc-muted text-[11px] mt-3">Required documents are set per client in User Settings → Document Rules.</p>
          </SectionCard>
        )}
      </PageBody>
      <Toast message={message} onClose={hideToast} />
    </div>
  );
};
