import React, { useMemo, useState } from 'react';
import { CalendarPlus, Pencil, Plus, Save, Trash2 } from 'lucide-react';
import { CategoryTabs } from '../../components/page/CategoryTabs';
import { SelectMenu } from '../../components/ui/SelectMenu';
import { cn } from '../../utils/cn';
import { todayIso } from '../../utils/today';
import {
  DEFAULT_ESIC,
  demoEsicFor,
  ESIC_APPLICABILITY,
  VERIFICATION_STATUSES,
  WEEKDAYS,
  type Announcement,
  type AttendanceSettings,
  type ClientLocation,
  type EsicApplicability,
  type LocationHoliday,
  type VerificationStatus,
} from '../../data/mockClientData';
import { registrationState } from '../legal/legalData';
import { useLegalData } from '../legal/legalStore';
import { clientName, clientService, useClientData, type EsicInput } from './clientStore';
import { esicRegistrationsFor, resolveLegalEntity } from './locationSite';
import { ConfirmDialog, EmptyRow, Field, formatDate, FormError, SidePanel, StatusChip, SwitchRow } from './ClientUi';
import { Detail, Notice } from './locationUi';
import { SiteRulesTab, type RulesSection } from './SiteRulesPanel';

export type LocationTab = 'details' | 'site' | 'geo' | 'rules' | 'esic' | 'attendance' | 'holidays' | 'announcements';

const TABS: { value: LocationTab; label: string }[] = [
  { value: 'details', label: 'Basic Information' },
  { value: 'site', label: 'Site Details' },
  { value: 'rules', label: 'Site Rules & Geofence' },
  { value: 'esic', label: 'ESIC Area Check' },
  { value: 'attendance', label: 'Attendance Settings' },
  { value: 'holidays', label: 'Holiday Calendar' },
  { value: 'announcements', label: 'HR Announcements' },
];

/* ------------------------------------------------------------------ */
/* Details                                                              */
/* ------------------------------------------------------------------ */

const DetailsTab: React.FC<{ location: ClientLocation }> = ({ location: l }) => {
  const data = useClientData();
  const vacancies = data.vacancies.filter((v) => v.locationId === l.id);
  const spocs = data.spocs.filter((s) => s.locationId === l.id || (s.locationId === '' && s.clientId === l.clientId));
  return (
    <div className="space-y-4">
      <div className="grid grid-cols-2 gap-3">
        <Detail label="Client">{clientName(data, l.clientId)}</Detail>
        <Detail label="Status">
          <StatusChip status={l.status} />
        </Detail>
        <Detail label="Location name">{l.name}</Detail>
        <Detail label="Location code">{l.code}</Detail>
        <Detail label="Site / plant / branch type">{l.type}</Detail>
        <Detail label="Created">{formatDate(l.createdOn)}</Detail>
        <Detail label="Location">
          {l.city}, {l.state}
        </Detail>
        <Detail label="Work mode">{l.workMode ?? 'On-site'}</Detail>
      </div>
      <section className="cc-card p-3">
        <h4 className="cc-title text-xs font-bold mb-2">Vacancies at this location ({vacancies.length})</h4>
        {vacancies.length === 0 ? (
          <p className="cc-muted text-[11px]">No vacancies yet.</p>
        ) : (
          <ul className="cc-divide">
            {vacancies.map((v) => (
              <li key={v.id} className="py-1.5 flex items-center justify-between gap-2 text-[11px] cc-text">
                <span>
                  {v.name} · {v.openings} openings
                </span>
                <StatusChip status={v.status} />
              </li>
            ))}
          </ul>
        )}
      </section>
      <section className="cc-card p-3">
        <h4 className="cc-title text-xs font-bold mb-2">SPOCs ({spocs.length})</h4>
        {spocs.length === 0 ? (
          <p className="cc-muted text-[11px]">No SPOCs mapped.</p>
        ) : (
          <ul className="cc-divide">
            {spocs.map((s) => (
              <li key={s.id} className="py-1.5 text-[11px] cc-text">
                {s.name} · {s.type} · {s.phone}
                {s.locationId === '' && <span className="cc-muted"> (all locations)</span>}
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
};

/* ------------------------------------------------------------------ */
/* Site details                                                         */
/* ------------------------------------------------------------------ */

const SiteTab: React.FC<{ location: ClientLocation }> = ({ location: l }) => {
  const data = useClientData();
  const legal = useLegalData();
  const client = data.clients.find((c) => c.id === l.clientId);
  const { entity, inherited } = resolveLegalEntity(legal, client, l);
  return (
    <div className="space-y-4">
      <div className="grid grid-cols-2 gap-3">
        <Detail label="Site code">{l.siteCode}</Detail>
        <Detail label="Location code">{l.code}</Detail>
        <Detail label="Site / plant / branch type">{l.type}</Detail>
        <Detail label="Work mode">{l.workMode ?? 'On-site'}</Detail>
        <Detail label="Address">{[l.address1, l.address2].filter(Boolean).join(', ')}</Detail>
        <Detail label="City / district">{[l.city, l.district !== l.city ? l.district : ''].filter(Boolean).join(' / ')}</Detail>
        <Detail label="State">{l.state}</Detail>
        <Detail label="PIN code">{l.pincode}</Detail>
        <Detail label="Linked legal entity">
          {entity ? (
            <>
              {entity.name}
              <span className="cc-muted font-normal"> {inherited ? '(client default)' : '(site specific)'}</span>
            </>
          ) : (
            ''
          )}
        </Detail>
        <Detail label="Effective date">{l.effectiveDate ? formatDate(l.effectiveDate) : ''}</Detail>
        <Detail label="Additional info">{l.info}</Detail>
        <Detail label="Remarks">{l.remarks}</Detail>
      </div>
      <p className="cc-muted text-[11px]">Use Edit location to change these details. Geo-fence, attendance rules, holidays and announcements have their own tabs.</p>
    </div>
  );
};

/* ------------------------------------------------------------------ */
/* ESIC area check                                                      */
/* ------------------------------------------------------------------ */

const EsicTab: React.FC<{ location: ClientLocation }> = ({ location: l }) => {
  const data = useClientData();
  const legal = useLegalData();
  const client = data.clients.find((c) => c.id === l.clientId);
  const { entity, inherited } = resolveLegalEntity(legal, client, l);
  const regs = esicRegistrationsFor(legal, entity?.id, l.state);
  const cur = l.esic ?? DEFAULT_ESIC(l.city);
  const [f, setF] = useState<EsicInput>({ applicability: cur.applicability, verification: cur.verification, sourceRef: cur.sourceRef, effectiveDate: cur.effectiveDate, remarks: cur.remarks });
  const [error, setError] = useState<string | null>(null);
  const [saved, setSaved] = useState<string | null>(null);
  const set = <K extends keyof EsicInput>(k: K, v: EsicInput[K]) => {
    setF((x) => ({ ...x, [k]: v }));
    setSaved(null);
  };
  const demo = cur.source === 'Demo mapping';

  const save = (e: React.FormEvent) => {
    e.preventDefault();
    const res = clientService.saveEsicCheck(l.id, f);
    if (!res.ok) {
      setSaved(null);
      return setError(res.error);
    }
    setError(null);
    setSaved(f.verification === 'Verified' ? 'ESIC area check saved and marked verified against the official source.' : 'ESIC area check saved.');
  };

  return (
    <form onSubmit={save} className="space-y-3" noValidate>
      <div role="note" className={`${demo ? 'tone-warn' : 'tone-good'} tone-chip rounded-lg px-3 py-2 text-xs font-medium`}>
        {demo
          ? 'Demo data: this ESIC area mapping is a sample and has not been verified against an official ESIC source. Do not rely on it for compliance.'
          : `Verified against an official source${cur.sourceRef ? ` (${cur.sourceRef})` : ''}.`}
      </div>
      <FormError message={error} />
      <Notice message={saved} />

      <section className="cc-card p-3 grid grid-cols-2 gap-3">
        <Detail label="Client">{clientName(data, l.clientId)}</Detail>
        <Detail label="Legal entity">
          {entity ? (
            <>
              {entity.name}
              <span className="cc-muted font-normal"> {inherited ? '(client default)' : '(site specific)'}</span>
            </>
          ) : (
            ''
          )}
        </Detail>
        <Detail label="PIN code">{l.pincode}</Detail>
        <Detail label="State / city">
          {l.state} / {l.city}
        </Detail>
        <Detail label="Entity ESIC registration">
          {regs.length === 0 ? (
            <span className="cc-muted font-normal">None on file for this entity</span>
          ) : (
            regs.slice(0, 2).map((r) => (
              <span key={r.id} className="block">
                {r.number} · {r.state} <StatusChip status={registrationState(r)} />
              </span>
            ))
          )}
        </Detail>
        <Detail label="Current status">
          <StatusChip status={cur.applicability} /> <StatusChip status={cur.verification} />
        </Detail>
      </section>
      {!l.pincode && <p className="tone-warn tone-chip rounded-lg px-3 py-2 text-xs">This site has no PIN code. Use Edit location to add it before saving the check.</p>}

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        <Field label="ESIC applicability">
          <SelectMenu className="cc-input" value={f.applicability} onChange={(e) => set('applicability', e.target.value as EsicApplicability)}>
            {ESIC_APPLICABILITY.map((a) => (
              <option key={a} value={a}>
                {a}
              </option>
            ))}
          </SelectMenu>
        </Field>
        <Field label="Verification status">
          <SelectMenu className="cc-input" value={f.verification} onChange={(e) => set('verification', e.target.value as VerificationStatus)}>
            {VERIFICATION_STATUSES.map((v) => (
              <option key={v} value={v}>
                {v}
              </option>
            ))}
          </SelectMenu>
        </Field>
        <Field label="Effective date" required={f.verification === 'Verified'}>
          <input className="cc-input" type="date" value={f.effectiveDate} onChange={(e) => set('effectiveDate', e.target.value)} />
        </Field>
        <Field label="Official source reference" required={f.verification === 'Verified'} hint="ESIC notification, circular or portal reference">
          <input className="cc-input" value={f.sourceRef} maxLength={120} onChange={(e) => set('sourceRef', e.target.value)} />
        </Field>
        <Field label="Remarks" className="sm:col-span-2" hint={`${f.remarks.length}/300`}>
          <textarea className="cc-input !h-16 !py-2 resize-none" value={f.remarks} onChange={(e) => set('remarks', e.target.value.slice(0, 300))} />
        </Field>
      </div>
      <div className="flex flex-wrap justify-between gap-2">
        <button
          type="button"
          className="cc-btn cc-btn-secondary"
          onClick={() => {
            setF((x) => ({ ...x, applicability: demoEsicFor(l.city), verification: 'Unverified', sourceRef: '' }));
            setSaved(null);
          }}
        >
          Reset to demo mapping
        </button>
        <button type="submit" className="cc-btn cc-btn-primary">
          <Save className="w-3.5 h-3.5" /> Save ESIC check
        </button>
      </div>
    </form>
  );
};

/* ------------------------------------------------------------------ */
/* HR announcements                                                     */
/* ------------------------------------------------------------------ */

const annStatus = (a: Announcement) => {
  const t = todayIso();
  return a.expiresOn < t ? 'Expired' : a.publishOn > t ? 'Scheduled' : 'Published';
};

const AnnouncementTab: React.FC<{ location: ClientLocation }> = ({ location }) => {
  const blank = (): Omit<Announcement, 'id'> => ({ title: '', message: '', audience: 'All employees', priority: 'Normal', publishOn: todayIso(), expiresOn: todayIso() });
  const [form, setForm] = useState<{ id?: string; value: Omit<Announcement, 'id'> } | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [remove, setRemove] = useState<Announcement | null>(null);

  const save = (e: React.FormEvent) => {
    e.preventDefault();
    if (!form) return;
    const res = clientService.saveAnnouncement(location.id, form.value, form.id);
    if (!res.ok) return setError(res.error);
    setForm(null);
    setError(null);
  };

  const set = <K extends keyof Omit<Announcement, 'id'>>(k: K, v: Omit<Announcement, 'id'>[K]) => setForm((f) => (f ? { ...f, value: { ...f.value, [k]: v } } : f));

  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between gap-2">
        <p className="cc-muted text-[11px]">Messages shown to this location's employees or candidates between the publish and expiry dates.</p>
        {!form && (
          <button type="button" className="cc-btn cc-btn-primary shrink-0" onClick={() => setForm({ value: blank() })}>
            <Plus className="w-3.5 h-3.5" /> New
          </button>
        )}
      </div>

      {form && (
        <form onSubmit={save} className="cc-card p-3 space-y-3" noValidate>
          <h4 className="cc-title text-xs font-bold">{form.id ? 'Edit announcement' : 'New announcement'}</h4>
          <FormError message={error} />
          <Field label="Title" required>
            <input className="cc-input" value={form.value.title} maxLength={80} onChange={(e) => set('title', e.target.value)} />
          </Field>
          <Field label="Message" required hint={`${form.value.message.length}/400`}>
            <textarea className="cc-input !h-24 !py-2 resize-none" value={form.value.message} onChange={(e) => set('message', e.target.value.slice(0, 400))} />
          </Field>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <Field label="Audience">
              <SelectMenu className="cc-input" value={form.value.audience} onChange={(e) => set('audience', e.target.value as Announcement['audience'])}>
                <option>All employees</option>
                <option>Managers</option>
                <option>Candidates</option>
              </SelectMenu>
            </Field>
            <Field label="Priority">
              <SelectMenu className="cc-input" value={form.value.priority} onChange={(e) => set('priority', e.target.value as Announcement['priority'])}>
                <option>Normal</option>
                <option>High</option>
              </SelectMenu>
            </Field>
            <Field label="Publish on" required>
              <input className="cc-input" type="date" value={form.value.publishOn} onChange={(e) => set('publishOn', e.target.value)} />
            </Field>
            <Field label="Expires on" required>
              <input className="cc-input" type="date" value={form.value.expiresOn} onChange={(e) => set('expiresOn', e.target.value)} />
            </Field>
          </div>
          <div className="flex justify-end gap-2">
            <button
              type="button"
              className="cc-btn cc-btn-secondary"
              onClick={() => {
                setForm(null);
                setError(null);
              }}
            >
              Cancel
            </button>
            <button type="submit" className="cc-btn cc-btn-primary">
              {form.id ? 'Save changes' : 'Publish'}
            </button>
          </div>
        </form>
      )}

      {location.announcements.length === 0 && !form && <p className="cc-muted text-xs py-6 text-center">No announcements for this location yet.</p>}
      <ul className="space-y-2">
        {location.announcements.map((a) => (
          <li key={a.id} className="cc-card p-3">
            <div className="flex items-start justify-between gap-2">
              <div className="min-w-0">
                <p className="cc-title text-xs font-bold">{a.title}</p>
                <p className="cc-muted text-[11px] mt-0.5">
                  {a.audience} · {formatDate(a.publishOn)} to {formatDate(a.expiresOn)}
                </p>
              </div>
              <div className="flex flex-wrap gap-1 justify-end shrink-0">
                {a.priority === 'High' && <StatusChip status="High" />}
                <StatusChip status={annStatus(a)} />
              </div>
            </div>
            <p className="cc-text text-xs mt-2 leading-relaxed">{a.message}</p>
            <div className="flex gap-1.5 mt-2">
              <button
                type="button"
                className="cc-btn cc-btn-secondary !h-7"
                onClick={() => {
                  const { id, ...value } = a;
                  setForm({ id, value });
                  setError(null);
                }}
              >
                <Pencil className="w-3 h-3" /> Edit
              </button>
              <button type="button" className="cc-btn cc-btn-tone tone-bad !h-7" onClick={() => setRemove(a)}>
                <Trash2 className="w-3 h-3" /> Delete
              </button>
            </div>
          </li>
        ))}
      </ul>
      {remove && (
        <ConfirmDialog
          title="Delete announcement?"
          danger
          confirmLabel="Delete"
          message={
            <>
              “{remove.title}” will be removed for everyone at {location.name}.
            </>
          }
          onConfirm={() => clientService.removeAnnouncement(location.id, remove.id)}
          onClose={() => setRemove(null)}
        />
      )}
    </div>
  );
};

/* ------------------------------------------------------------------ */
/* Holiday calendar                                                     */
/* ------------------------------------------------------------------ */

const HolidayTab: React.FC<{ location: ClientLocation }> = ({ location }) => {
  const [form, setForm] = useState<{ id?: string; value: Omit<LocationHoliday, 'id'> } | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [info, setInfo] = useState<string | null>(null);

  const upcoming = useMemo(() => location.holidays.filter((h) => h.date >= todayIso()).length, [location.holidays]);

  const save = (e: React.FormEvent) => {
    e.preventDefault();
    if (!form) return;
    const res = clientService.saveHoliday(location.id, form.value, form.id);
    if (!res.ok) return setError(res.error);
    setForm(null);
    setError(null);
  };

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="cc-muted text-[11px]">
          {location.holidays.length} holidays · {upcoming} upcoming
        </p>
        <div className="flex gap-2">
          <button
            type="button"
            className="cc-btn cc-btn-secondary"
            onClick={() => {
              const res = clientService.loadDefaultHolidays(location.id);
              setInfo(res.ok ? ((res.data ?? 0) > 0 ? `${res.data} default holidays added.` : 'All default holidays are already on the calendar.') : res.error);
            }}
          >
            <CalendarPlus className="w-3.5 h-3.5" /> Load default
          </button>
          {!form && (
            <button type="button" className="cc-btn cc-btn-primary" onClick={() => setForm({ value: { name: '', date: todayIso(), type: 'Mandatory' } })}>
              <Plus className="w-3.5 h-3.5" /> Add holiday
            </button>
          )}
        </div>
      </div>
      <Notice message={info} />

      {form && (
        <form onSubmit={save} className="cc-card p-3 space-y-3" noValidate>
          <h4 className="cc-title text-xs font-bold">{form.id ? 'Edit holiday' : 'Add holiday'}</h4>
          <FormError message={error} />
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <Field label="Holiday name" required>
              <input className="cc-input" value={form.value.name} maxLength={60} onChange={(e) => setForm({ ...form, value: { ...form.value, name: e.target.value } })} />
            </Field>
            <Field label="Date" required>
              <input className="cc-input" type="date" value={form.value.date} onChange={(e) => setForm({ ...form, value: { ...form.value, date: e.target.value } })} />
            </Field>
            <Field label="Type">
              <SelectMenu className="cc-input" value={form.value.type} onChange={(e) => setForm({ ...form, value: { ...form.value, type: e.target.value as LocationHoliday['type'] } })}>
                <option>Mandatory</option>
                <option>Optional</option>
              </SelectMenu>
            </Field>
          </div>
          <div className="flex justify-end gap-2">
            <button
              type="button"
              className="cc-btn cc-btn-secondary"
              onClick={() => {
                setForm(null);
                setError(null);
              }}
            >
              Cancel
            </button>
            <button type="submit" className="cc-btn cc-btn-primary">
              {form.id ? 'Save changes' : 'Add holiday'}
            </button>
          </div>
        </form>
      )}

      <div className="cc-table-wrap">
        <table className="cc-table min-w-[420px]">
          <thead>
            <tr>
              <th>Date</th>
              <th>Holiday</th>
              <th>Type</th>
              <th>Action</th>
            </tr>
          </thead>
          <tbody>
            {location.holidays.length === 0 && <EmptyRow cols={4}>No holidays yet. Load the default calendar or add one.</EmptyRow>}
            {location.holidays.map((h) => (
              <tr key={h.id}>
                <td className="whitespace-nowrap">{formatDate(h.date)}</td>
                <td className="cc-title font-semibold">{h.name}</td>
                <td>
                  <StatusChip status={h.type} />
                </td>
                <td>
                  <div className="flex gap-1.5">
                    <button
                      type="button"
                      className="cc-btn cc-btn-secondary !h-7 !px-2"
                      aria-label={`Edit ${h.name}`}
                      onClick={() => {
                        const { id, ...value } = h;
                        setForm({ id, value });
                        setError(null);
                      }}
                    >
                      <Pencil className="w-3 h-3" />
                    </button>
                    <button type="button" className="cc-btn cc-btn-tone tone-bad !h-7 !px-2" aria-label={`Delete ${h.name}`} onClick={() => clientService.removeHoliday(location.id, h.id)}>
                      <Trash2 className="w-3 h-3" />
                    </button>
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
};

/* ------------------------------------------------------------------ */
/* Attendance settings                                                  */
/* ------------------------------------------------------------------ */

const AttendanceTab: React.FC<{ location: ClientLocation }> = ({ location }) => {
  const [a, setA] = useState<AttendanceSettings>(location.attendance);
  const [error, setError] = useState<string | null>(null);
  const [saved, setSaved] = useState<string | null>(null);

  const set = <K extends keyof AttendanceSettings>(k: K, v: AttendanceSettings[K]) => {
    setA((cur) => ({ ...cur, [k]: v }));
    setSaved(null);
  };
  const toggleDay = (d: string) => set('weeklyOffs', a.weeklyOffs.includes(d) ? a.weeklyOffs.filter((x) => x !== d) : [...a.weeklyOffs, d]);

  const save = (e: React.FormEvent) => {
    e.preventDefault();
    const res = clientService.saveAttendanceSettings(location.id, a);
    if (!res.ok) {
      setSaved(null);
      return setError(res.error);
    }
    setError(null);
    setSaved('Attendance settings saved for this location.');
  };

  return (
    <form onSubmit={save} className="space-y-3" noValidate>
      <FormError message={error} />
      <Notice message={saved} />
      <section className="cc-card p-3 divide-y" style={{ borderColor: 'var(--cc-divider)' }}>
        <SwitchRow label="Home branch" hint="Employees are mapped to this location as their base branch" checked={a.homeBranch} onChange={(v) => set('homeBranch', v)} />
        <SwitchRow label="Geo-fence mandatory" hint="Attendance only from inside the geo-fence" checked={a.geoFenceMandatory} onChange={(v) => set('geoFenceMandatory', v)} />
        <SwitchRow label="Allow outside fence" hint="Let employees mark attendance outside, flagged for review" checked={a.allowOutsideFence} onChange={(v) => set('allowOutsideFence', v)} />
        <SwitchRow label="Selfie required" hint="Capture a photo with each clock in and clock out" checked={a.selfieRequired} onChange={(v) => set('selfieRequired', v)} />
        <SwitchRow label="Allow regularization" hint="Employees may request corrections to missed punches" checked={a.allowRegularization} onChange={(v) => set('allowRegularization', v)} />
      </section>
      <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
        <Field label="Shift start" required>
          <input className="cc-input" type="time" value={a.shiftStart} onChange={(e) => set('shiftStart', e.target.value)} />
        </Field>
        <Field label="Shift end" required>
          <input className="cc-input" type="time" value={a.shiftEnd} onChange={(e) => set('shiftEnd', e.target.value)} />
        </Field>
        <Field label="Late grace (min)">
          <input className="cc-input" type="number" min={0} max={120} value={a.lateGraceMins} onChange={(e) => set('lateGraceMins', Number(e.target.value))} />
        </Field>
        <Field label="Full-day hours">
          <input className="cc-input" type="number" min={1} max={16} step="0.5" value={a.fullDayHours} onChange={(e) => set('fullDayHours', Number(e.target.value))} />
        </Field>
        <Field label="Half-day hours">
          <input className="cc-input" type="number" min={1} max={16} step="0.5" value={a.halfDayHours} onChange={(e) => set('halfDayHours', Number(e.target.value))} />
        </Field>
        <Field label="Regularize within (days)">
          <input className="cc-input" type="number" min={1} max={31} value={a.regularizationWindowDays} disabled={!a.allowRegularization} onChange={(e) => set('regularizationWindowDays', Number(e.target.value))} />
        </Field>
      </div>
      <Field label="Weekly offs">
        <div className="flex flex-wrap gap-1.5">
          {WEEKDAYS.map((d) => {
            const on = a.weeklyOffs.includes(d);
            return (
              <button key={d} type="button" aria-pressed={on} onClick={() => toggleDay(d)} className={cn('cc-btn cc-btn-secondary !h-7 !px-2.5 !text-[11px]', on && '!border-[var(--cc-accent)] !text-[var(--cc-accent)] font-bold')}>
                {d.slice(0, 3)}
              </button>
            );
          })}
        </div>
      </Field>
      <div className="flex justify-end">
        <button type="submit" className="cc-btn cc-btn-primary">
          <Save className="w-3.5 h-3.5" /> Save settings
        </button>
      </div>
    </form>
  );
};

/* ------------------------------------------------------------------ */
/* Panel                                                                */
/* ------------------------------------------------------------------ */

export const LocationPanel: React.FC<{ locationId: string; initialTab?: LocationTab; onClose: () => void; onEdit: (l: ClientLocation) => void }> = ({ locationId, initialTab = 'details', onClose, onEdit }) => {
  const data = useClientData();
  const [tab, setTab] = useState<LocationTab>(initialTab === 'geo' ? 'rules' : initialTab);
  const location = data.locations.find((l) => l.id === locationId);
  if (!location) return null;


  return (
    <SidePanel title={location.name} subtitle={`${clientName(data, location.clientId)} · ${location.city}, ${location.state}`} onClose={onClose} wide>
      <div className="flex items-center justify-between gap-2">
        <StatusChip status={location.status} />
        <button type="button" className="cc-btn cc-btn-secondary" onClick={() => onEdit(location)}>
          <Pencil className="w-3.5 h-3.5" /> Edit location
        </button>
      </div>
      <CategoryTabs tabs={TABS} value={tab} onChange={(v) => setTab(v as LocationTab)} selectBelow="lg" />
      {/* key: switching location or tab resets each form to the saved data */}
      <div key={`${location.id}-${tab}`}>
        {tab === 'details' && <DetailsTab location={location} />}
        {tab === 'site' && <SiteTab location={location} />}
        {tab === 'rules' && <SiteRulesTab location={location} initialSection={'geofence' as RulesSection} />}
        {tab === 'esic' && <EsicTab location={location} />}
        {tab === 'attendance' && <AttendanceTab location={location} />}
        {tab === 'holidays' && <HolidayTab location={location} />}
        {tab === 'announcements' && <AnnouncementTab location={location} />}
      </div>
    </SidePanel>
  );
};

