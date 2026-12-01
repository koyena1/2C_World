import React, { useMemo, useState } from 'react';
import { CalendarPlus, Crosshair, Pencil, Plus, Save, Trash2 } from 'lucide-react';
import { CategoryTabs } from '../../components/page/CategoryTabs';
import { SelectMenu } from '../../components/ui/SelectMenu';
import { cn } from '../../utils/cn';
import { todayIso } from '../../utils/today';
import { WEEKDAYS, type Announcement, type AttendanceSettings, type BoundaryType, type ClientLocation, type GeoFence, type LocationHoliday } from '../../data/mockClientData';
import { clientName, clientService, useClientData } from './clientStore';
import { ConfirmDialog, EmptyRow, Field, formatDate, FormError, SidePanel, StatusChip, SwitchRow } from './ClientUi';

export type LocationTab = 'details' | 'geo' | 'announcements' | 'holidays' | 'attendance';

const TABS: { value: LocationTab; label: string }[] = [
  { value: 'details', label: 'Details' },
  { value: 'geo', label: 'Geo-fencing' },
  { value: 'announcements', label: 'HR Announcements' },
  { value: 'holidays', label: 'Holiday Calendar' },
  { value: 'attendance', label: 'Attendance Settings' },
];

const Detail: React.FC<{ label: string; children: React.ReactNode }> = ({ label, children }) => (
  <div className="min-w-0">
    <p className="cc-muted text-[10px] font-bold uppercase tracking-wider">{label}</p>
    <div className="cc-title text-xs font-semibold mt-0.5 break-words">{children || '—'}</div>
  </div>
);

/** Inline save feedback shown above a tab's form. */
const Notice: React.FC<{ message: string | null }> = ({ message }) =>
  message ? (
    <div role="status" className="tone-good tone-chip rounded-lg px-3 py-2 text-xs font-medium">
      {message}
    </div>
  ) : null;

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
        <Detail label="Location type">{l.type}</Detail>
        <Detail label="Created">{formatDate(l.createdOn)}</Detail>
        <Detail label="Address">{[l.address1, l.address2].filter(Boolean).join(', ')}</Detail>
        <Detail label="City / district">{[l.city, l.district !== l.city ? l.district : ''].filter(Boolean).join(' / ')}</Detail>
        <Detail label="State">{l.state}</Detail>
        <Detail label="Additional info">{l.info}</Detail>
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
/* Geo-fencing                                                          */
/* ------------------------------------------------------------------ */

/** Schematic preview of the fence (a circle around the centre, or the polygon scaled to fit). */
const GeoPreview: React.FC<{ geo: GeoFence }> = ({ geo }) => {
  const pts = geo.polygon.map((p) => [Number(p.long), Number(p.lat)] as const).filter(([x, y]) => Number.isFinite(x) && Number.isFinite(y));
  let body: React.ReactNode;
  if (geo.boundaryType === 'Polygon' && pts.length >= 3) {
    const xs = pts.map((p) => p[0]);
    const ys = pts.map((p) => p[1]);
    const [minX, maxX, minY, maxY] = [Math.min(...xs), Math.max(...xs), Math.min(...ys), Math.max(...ys)];
    const span = Math.max(maxX - minX, maxY - minY) || 1;
    const sx = (x: number) => 20 + ((x - minX) / span) * 160;
    const sy = (y: number) => 120 - ((y - minY) / span) * 100;
    body = <polygon points={pts.map(([x, y]) => `${sx(x)},${sy(y)}`).join(' ')} fill="currentColor" fillOpacity="0.15" stroke="currentColor" strokeWidth="2" />;
  } else if (geo.boundaryType === 'Circle') {
    const r = Math.min(60, 12 + Math.sqrt(Math.max(geo.radius, 0)) * 1.6);
    body = (
      <>
        <circle cx="100" cy="70" r={r} fill="currentColor" fillOpacity="0.15" stroke="currentColor" strokeWidth="2" strokeDasharray="5 4" />
        <circle cx="100" cy="70" r="4" fill="currentColor" />
        <text x="100" y={70 + r + 14} textAnchor="middle" fontSize="10" fill="currentColor">
          {geo.radius} m
        </text>
      </>
    );
  } else {
    body = (
      <text x="100" y="74" textAnchor="middle" fontSize="10" fill="currentColor" opacity="0.6">
        Add 3 or more points
      </text>
    );
  }
  return (
    <svg viewBox="0 0 200 140" className="w-full max-w-[260px] h-auto text-[var(--cc-accent)] rounded-xl border" style={{ borderColor: 'var(--cc-card-border)', background: 'var(--cc-track, transparent)' }} role="img" aria-label="Geo-fence preview">
      {body}
    </svg>
  );
};

const GeoTab: React.FC<{ location: ClientLocation }> = ({ location }) => {
  const [geo, setGeo] = useState<GeoFence>(location.geo);
  const [error, setError] = useState<string | null>(null);
  const [saved, setSaved] = useState<string | null>(null);

  const patch = (p: Partial<GeoFence>) => {
    setGeo((g) => ({ ...g, ...p }));
    setSaved(null);
  };
  const patchPoint = (i: number, key: 'lat' | 'long', v: string) => patch({ polygon: geo.polygon.map((p, idx) => (idx === i ? { ...p, [key]: v } : p)) });

  const useBrowserLocation = () => {
    if (!navigator.geolocation) return setError('This browser cannot provide a location.');
    navigator.geolocation.getCurrentPosition(
      (pos) => patch({ lat: pos.coords.latitude.toFixed(6), long: pos.coords.longitude.toFixed(6) }),
      () => setError('Location permission was denied. Enter the coordinates manually.'),
      { timeout: 8000 }
    );
  };

  const save = (e: React.FormEvent) => {
    e.preventDefault();
    const res = clientService.saveGeoFence(location.id, geo);
    if (!res.ok) {
      setSaved(null);
      return setError(res.error);
    }
    setError(null);
    setSaved('Geo-fence saved. Attendance for this location is now checked against it.');
  };

  return (
    <form onSubmit={save} className="space-y-3" noValidate>
      <p className="cc-muted text-[11px]">Employees can mark attendance only from inside this boundary when geo-fencing is mandatory in Attendance Settings.</p>
      <FormError message={error} />
      <Notice message={saved} />
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        <Field label="Latitude" required>
          <input className="cc-input" inputMode="decimal" value={geo.lat} onChange={(e) => patch({ lat: e.target.value })} placeholder="19.0760" />
        </Field>
        <Field label="Longitude" required>
          <input className="cc-input" inputMode="decimal" value={geo.long} onChange={(e) => patch({ long: e.target.value })} placeholder="72.8777" />
        </Field>
      </div>
      <button type="button" className="cc-btn cc-btn-secondary" onClick={useBrowserLocation}>
        <Crosshair className="w-3.5 h-3.5" /> Use my current location
      </button>

      <Field label="Boundary type">
        <div className="flex gap-2" role="radiogroup" aria-label="Boundary type">
          {(['Circle', 'Polygon'] as BoundaryType[]).map((t) => (
            <label key={t} className={cn('cc-btn cc-btn-secondary cursor-pointer', geo.boundaryType === t && '!border-[var(--cc-accent)] !text-[var(--cc-accent)]')}>
              <input type="radio" name="boundary" className="sr-only" checked={geo.boundaryType === t} onChange={() => patch({ boundaryType: t })} />
              {t}
            </label>
          ))}
        </div>
      </Field>

      {geo.boundaryType === 'Circle' ? (
        <Field label="Boundary radius (metres)" required hint="Between 10 and 5000 metres">
          <input className="cc-input" type="number" min={10} max={5000} value={geo.radius} onChange={(e) => patch({ radius: Number(e.target.value) })} />
        </Field>
      ) : (
        <div className="space-y-2">
          <div className="flex items-center justify-between gap-2">
            <p className="cc-label !mb-0">Polygon points ({geo.polygon.length})</p>
            <button type="button" className="cc-btn cc-btn-secondary !h-8" onClick={() => patch({ polygon: [...geo.polygon, { lat: geo.lat, long: geo.long }] })}>
              <Plus className="w-3.5 h-3.5" /> Add point
            </button>
          </div>
          {geo.polygon.length === 0 && <p className="cc-muted text-[11px]">Add at least 3 points that outline the work area.</p>}
          {geo.polygon.map((p, i) => (
            <div key={i} className="grid grid-cols-[1fr_1fr_auto] gap-2 items-center">
              <input className="cc-input" aria-label={`Point ${i + 1} latitude`} value={p.lat} onChange={(e) => patchPoint(i, 'lat', e.target.value)} placeholder="Latitude" />
              <input className="cc-input" aria-label={`Point ${i + 1} longitude`} value={p.long} onChange={(e) => patchPoint(i, 'long', e.target.value)} placeholder="Longitude" />
              <button type="button" className="cc-btn cc-btn-secondary !px-2" aria-label={`Remove point ${i + 1}`} onClick={() => patch({ polygon: geo.polygon.filter((_, idx) => idx !== i) })}>
                <Trash2 className="w-3.5 h-3.5" />
              </button>
            </div>
          ))}
        </div>
      )}

      <GeoPreview geo={geo} />

      <div className="flex justify-end">
        <button type="submit" className="cc-btn cc-btn-primary">
          <Save className="w-3.5 h-3.5" /> Save geo-fence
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
  const [tab, setTab] = useState<LocationTab>(initialTab);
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
        {tab === 'geo' && <GeoTab location={location} />}
        {tab === 'announcements' && <AnnouncementTab location={location} />}
        {tab === 'holidays' && <HolidayTab location={location} />}
        {tab === 'attendance' && <AttendanceTab location={location} />}
      </div>
    </SidePanel>
  );
};

