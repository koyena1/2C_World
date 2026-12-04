import React, { useMemo, useState } from 'react';
import { MapPin, Pencil, Plus, Power, Save, Trash2 } from 'lucide-react';
import { CategoryTabs } from '../../components/page/CategoryTabs';
import { SelectMenu } from '../../components/ui/SelectMenu';
import { useRole } from '../../context/RoleContext';
import { INITIAL_SHIFTS, INITIAL_WEEKOFF_PATTERNS } from '../../data/mockAttendanceData';
import {
  BIOMETRIC_DEVICE_TYPES,
  BIOMETRIC_MODES,
  DEFAULT_SITE_RULES,
  PICKUP_TYPES,
  WAGE_CATEGORIES,
  WAGE_ZONES,
  type BiometricRules,
  type ClientLocation,
  type PickupPoint,
  type ShiftHolidayRules,
  type WageZoneEntry,
} from '../../data/mockClientData';
import { INITIAL_HOLIDAY_CALENDARS } from '../../data/mockHolidayMasterData';
import { cn } from '../../utils/cn';
import { todayIso } from '../../utils/today';
import { clientService } from './clientStore';
import { ConfirmDialog, EmptyRow, Field, formatDate, FormError, StatusChip, SwitchRow } from './ClientUi';
import { GeoFenceSection } from './GeoFenceSection';
import { siteRulesAccess } from './locationSite';
import { Detail, distanceM, formatDistance, MapPicker, Notice, ViewOnlyNote } from './locationUi';

export type RulesSection = 'geofence' | 'biometric' | 'shifts' | 'wage' | 'pickup';

const SECTIONS: { value: RulesSection; label: string }[] = [
  { value: 'geofence', label: 'Geofence' },
  { value: 'biometric', label: 'Biometric Attendance' },
  { value: 'shifts', label: 'Local Shift & Holidays' },
  { value: 'wage', label: 'Minimum Wage Zone' },
  { value: 'pickup', label: 'Site Pickup Points' },
];

const rulesOf = (l: ClientLocation) => l.siteRules ?? DEFAULT_SITE_RULES();

/* ------------------------------------------------------------------ */
/* Biometric attendance                                                 */
/* ------------------------------------------------------------------ */

const BiometricSection: React.FC<{ location: ClientLocation; canManage: boolean }> = ({ location, canManage }) => {
  const { role } = useRole();
  const [b, setB] = useState<BiometricRules>(rulesOf(location).biometric);
  const [error, setError] = useState<string | null>(null);
  const [saved, setSaved] = useState<string | null>(null);
  const [confirmOff, setConfirmOff] = useState(false);
  const wasEnabled = rulesOf(location).biometric.enabled;

  const set = <K extends keyof BiometricRules>(k: K, v: BiometricRules[K]) => {
    setB((x) => ({ ...x, [k]: v }));
    setSaved(null);
  };
  const toggleDevice = (d: BiometricRules['deviceTypes'][number]) => set('deviceTypes', b.deviceTypes.includes(d) ? b.deviceTypes.filter((x) => x !== d) : [...b.deviceTypes, d]);

  const persist = () => {
    const res = clientService.saveBiometric(location.id, b, role);
    if (!res.ok) {
      setSaved(null);
      return setError(res.error);
    }
    setError(null);
    setSaved('Biometric attendance rules saved for this site.');
  };
  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    if (wasEnabled && !b.enabled) return setConfirmOff(true);
    persist();
  };

  return (
    <form onSubmit={submit} className="space-y-3" noValidate>
      {!canManage && <ViewOnlyNote />}
      <FormError message={error} />
      <Notice message={saved} />
      <fieldset disabled={!canManage} className="space-y-3 min-w-0 border-0 p-0 m-0">
        <section className="cc-card p-3">
          <SwitchRow label="Biometric attendance enabled" hint="Employees at this site punch on biometric devices" checked={b.enabled} onChange={(v) => set('enabled', v)} />
        </section>
        {b.enabled && (
          <>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <Field label="Requirement">
                <SelectMenu className="cc-input" value={b.mode} onChange={(e) => set('mode', e.target.value as BiometricRules['mode'])}>
                  {BIOMETRIC_MODES.map((m) => (
                    <option key={m}>{m}</option>
                  ))}
                </SelectMenu>
              </Field>
              <Field label="Effective from" required>
                <input className="cc-input" type="date" value={b.effectiveFrom} onChange={(e) => set('effectiveFrom', e.target.value)} />
              </Field>
              <Field label="Failed attempts allowed" hint="Then the punch is flagged for review">
                <input className="cc-input" type="number" min={1} max={10} value={b.maxFailedAttempts} onChange={(e) => set('maxFailedAttempts', Number(e.target.value))} />
              </Field>
              <Field label="Duplicate punch gap (min)" hint="Minimum time between two punches">
                <input className="cc-input" type="number" min={0} max={120} value={b.duplicatePunchGapMins} onChange={(e) => set('duplicatePunchGapMins', Number(e.target.value))} />
              </Field>
            </div>
            <Field label="Applicable device types" required>
              <div className="flex flex-wrap gap-1.5">
                {BIOMETRIC_DEVICE_TYPES.map((d) => {
                  const on = b.deviceTypes.includes(d);
                  return (
                    <button key={d} type="button" aria-pressed={on} onClick={() => toggleDevice(d)} className={cn('cc-btn cc-btn-secondary !h-8 !px-3 !text-[11px]', on && '!border-[var(--cc-accent)] !text-[var(--cc-accent)] font-bold')}>
                      {d}
                    </button>
                  );
                })}
              </div>
            </Field>
            <section className="cc-card p-3 divide-y" style={{ borderColor: 'var(--cc-divider)' }}>
              <SwitchRow label="Enrolment required" hint="Employees must enrol before their first punch" checked={b.requireEnrolment} onChange={(v) => set('requireEnrolment', v)} />
              <SwitchRow label="Liveness check" hint="Reject photo or replay attempts on face devices" checked={b.livenessCheck} onChange={(v) => set('livenessCheck', v)} />
              <SwitchRow label="Allow manual fallback" hint="Fall back to selfie or manual punch when a device is down" checked={b.allowManualFallback} onChange={(v) => set('allowManualFallback', v)} />
            </section>
          </>
        )}
      </fieldset>
      {canManage && (
        <div className="flex justify-end">
          <button type="submit" className="cc-btn cc-btn-primary">
            <Save className="w-3.5 h-3.5" /> Save biometric rules
          </button>
        </div>
      )}
      {confirmOff && (
        <ConfirmDialog
          title="Turn off biometric attendance?"
          danger
          confirmLabel="Turn off"
          message={<>Employees at {location.name} will no longer be required to punch on biometric devices. The other settings are kept.</>}
          onConfirm={persist}
          onClose={() => setConfirmOff(false)}
        />
      )}
    </form>
  );
};

/* ------------------------------------------------------------------ */
/* Local shift & holidays                                               */
/* ------------------------------------------------------------------ */

const ShiftHolidaySection: React.FC<{ location: ClientLocation; canManage: boolean }> = ({ location, canManage }) => {
  const { role } = useRole();
  const [v, setV] = useState<ShiftHolidayRules>(rulesOf(location).shiftHoliday);
  const [error, setError] = useState<string | null>(null);
  const [saved, setSaved] = useState<string | null>(null);
  const shifts = INITIAL_SHIFTS.filter((s) => s.status === 'Active');
  const patterns = INITIAL_WEEKOFF_PATTERNS.filter((w) => w.status === 'Active');
  const calendars = INITIAL_HOLIDAY_CALENDARS.filter((c) => c.status !== 'Draft');

  const set = <K extends keyof ShiftHolidayRules>(k: K, val: ShiftHolidayRules[K]) => {
    setV((x) => ({ ...x, [k]: val }));
    setSaved(null);
  };
  const toggleShift = (id: string) => {
    const shiftIds = v.shiftIds.includes(id) ? v.shiftIds.filter((s) => s !== id) : [...v.shiftIds, id];
    setV((x) => ({ ...x, shiftIds, defaultShiftId: shiftIds.includes(x.defaultShiftId) ? x.defaultShiftId : shiftIds[0] ?? '' }));
    setSaved(null);
  };

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    const res = clientService.saveShiftHoliday(location.id, v, role);
    if (!res.ok) {
      setSaved(null);
      return setError(res.error);
    }
    setError(null);
    setSaved('Local shift and holiday assignments saved for this site.');
  };

  const cal = calendars.find((c) => c.id === v.holidayCalendarId);

  return (
    <form onSubmit={submit} className="space-y-3" noValidate>
      <p className="cc-muted text-[11px]">Shifts, weekly-off patterns and holiday calendars are chosen from the Attendance and Holiday masters; nothing is copied here.</p>
      {!canManage && <ViewOnlyNote />}
      <FormError message={error} />
      <Notice message={saved} />
      <fieldset disabled={!canManage} className="space-y-3 min-w-0 border-0 p-0 m-0">
        <Field label="Applicable shifts" hint="Active shifts from the Shifts master">
          <ul className="cc-card divide-y" style={{ borderColor: 'var(--cc-divider)' }}>
            {shifts.map((s) => (
              <li key={s.id} className="px-3 py-2">
                <label className="flex items-start gap-2 cursor-pointer">
                  <input type="checkbox" className="mt-0.5" checked={v.shiftIds.includes(s.id)} onChange={() => toggleShift(s.id)} />
                  <span className="min-w-0 text-xs">
                    <span className="cc-title font-semibold">
                      {s.code} · {s.name}
                    </span>
                    <span className="cc-muted block text-[11px]">
                      {s.startTime} to {s.endTime} · grace {s.graceTimeMins} min{s.isNight ? ' · night shift' : ''}
                    </span>
                  </span>
                </label>
              </li>
            ))}
          </ul>
        </Field>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <Field label="Default shift" required={v.shiftIds.length > 0}>
            <SelectMenu className="cc-input" value={v.defaultShiftId} disabled={v.shiftIds.length === 0} onChange={(e) => set('defaultShiftId', e.target.value)}>
              <option value="">{v.shiftIds.length === 0 ? 'Assign a shift first' : 'Select default shift'}</option>
              {shifts
                .filter((s) => v.shiftIds.includes(s.id))
                .map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.code} · {s.name}
                  </option>
                ))}
            </SelectMenu>
          </Field>
          <Field label="Weekly-off pattern">
            <SelectMenu className="cc-input" value={v.weeklyOffPatternId} onChange={(e) => set('weeklyOffPatternId', e.target.value)}>
              <option value="">Not assigned</option>
              {patterns.map((w) => (
                <option key={w.id} value={w.id}>
                  {w.name}
                </option>
              ))}
            </SelectMenu>
          </Field>
          <Field label="Holiday calendar" hint="From the Holiday Masters module">
            <SelectMenu className="cc-input" value={v.holidayCalendarId} onChange={(e) => set('holidayCalendarId', e.target.value)}>
              <option value="">Not assigned</option>
              {calendars.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name} ({c.year})
                </option>
              ))}
            </SelectMenu>
          </Field>
          <Field label="Effective from" required={v.shiftIds.length > 0 || !!v.weeklyOffPatternId || !!v.holidayCalendarId}>
            <input className="cc-input" type="date" value={v.effectiveFrom} onChange={(e) => set('effectiveFrom', e.target.value)} />
          </Field>
        </div>
        {cal && (
          <p className="cc-muted text-[11px]">
            {cal.name}: {cal.createdHolidayCount} holidays, {cal.policy.mandatoryCount} mandatory + {cal.policy.choicePool} optional to choose.
          </p>
        )}
        <p className="cc-muted text-[11px]">
          This site also has {location.holidays.length} site-specific holiday{location.holidays.length === 1 ? '' : 's'} in the Holiday Calendar tab, which are applied on top of the assigned calendar.
        </p>
      </fieldset>
      {canManage && (
        <div className="flex justify-end">
          <button type="submit" className="cc-btn cc-btn-primary">
            <Save className="w-3.5 h-3.5" /> Save assignments
          </button>
        </div>
      )}
    </form>
  );
};

/* ------------------------------------------------------------------ */
/* Minimum wage zone                                                    */
/* ------------------------------------------------------------------ */

type WageForm = { id?: string; value: Omit<WageZoneEntry, 'id' | 'referenceRate'> & { referenceRate: string } };

const wageBlank = (): WageForm['value'] => ({ zone: 'Area A', category: 'Unskilled', effectiveFrom: todayIso(), effectiveTo: '', referenceRate: '', reference: '', remarks: '', status: 'Active' });

const WageZoneSection: React.FC<{ location: ClientLocation; canManage: boolean }> = ({ location, canManage }) => {
  const { role } = useRole();
  const entries = rulesOf(location).wageZones;
  const [form, setForm] = useState<WageForm | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [remove, setRemove] = useState<WageZoneEntry | null>(null);
  const [toggle, setToggle] = useState<WageZoneEntry | null>(null);
  const today = todayIso();

  const set = <K extends keyof WageForm['value']>(k: K, v: WageForm['value'][K]) => setForm((f) => (f ? { ...f, value: { ...f.value, [k]: v } } : f));

  const save = (e: React.FormEvent) => {
    e.preventDefault();
    if (!form) return;
    const { referenceRate, ...rest } = form.value;
    const rate = referenceRate.trim() === '' ? null : Number(referenceRate);
    const res = clientService.saveWageZone(location.id, { ...rest, referenceRate: rate }, role, form.id);
    if (!res.ok) return setError(res.error);
    setNotice(form.id ? 'Wage zone entry updated.' : 'Wage zone entry added.');
    setForm(null);
    setError(null);
  };

  const period = (w: WageZoneEntry) => `${formatDate(w.effectiveFrom)} to ${w.effectiveTo ? formatDate(w.effectiveTo) : 'open ended'}`;
  const inForce = (w: WageZoneEntry) => w.status === 'Active' && w.effectiveFrom <= today && (!w.effectiveTo || w.effectiveTo >= today);

  return (
    <div className="space-y-3">
      <div className="flex items-start justify-between gap-2">
        <p className="cc-muted text-[11px]">Applicable minimum wage zone and skill category for this site, with effective dates, for compliance reference. Rates here are not used for payroll calculation.</p>
        {canManage && !form && (
          <button type="button" className="cc-btn cc-btn-primary shrink-0" onClick={() => { setForm({ value: wageBlank() }); setNotice(null); }}>
            <Plus className="w-3.5 h-3.5" /> Add
          </button>
        )}
      </div>
      {!canManage && <ViewOnlyNote />}
      <div role="note" className="tone-warn tone-chip rounded-lg px-3 py-2 text-xs font-medium">
        Demo data: zones and rates are sample values until a government notification reference is recorded and checked by compliance.
      </div>
      <Notice message={notice} />

      {form && (
        <form onSubmit={save} className="cc-card p-3 space-y-3" noValidate>
          <h4 className="cc-title text-xs font-bold">{form.id ? 'Edit wage zone entry' : 'Add wage zone entry'}</h4>
          <FormError message={error} />
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <Field label="Wage zone" required>
              <SelectMenu className="cc-input" value={form.value.zone} onChange={(e) => set('zone', e.target.value as WageZoneEntry['zone'])}>
                {WAGE_ZONES.map((z) => (
                  <option key={z}>{z}</option>
                ))}
              </SelectMenu>
            </Field>
            <Field label="Skill category" required>
              <SelectMenu className="cc-input" value={form.value.category} onChange={(e) => set('category', e.target.value as WageZoneEntry['category'])}>
                {WAGE_CATEGORIES.map((c) => (
                  <option key={c}>{c}</option>
                ))}
              </SelectMenu>
            </Field>
            <Field label="Effective from" required>
              <input className="cc-input" type="date" value={form.value.effectiveFrom} onChange={(e) => set('effectiveFrom', e.target.value)} />
            </Field>
            <Field label="Effective to" hint="Leave blank if open ended">
              <input className="cc-input" type="date" value={form.value.effectiveTo} onChange={(e) => set('effectiveTo', e.target.value)} />
            </Field>
            <Field label="Reference rate (₹ / month)" hint="Optional">
              <input className="cc-input" inputMode="decimal" value={form.value.referenceRate} onChange={(e) => set('referenceRate', e.target.value.replace(/[^\d.]/g, ''))} />
            </Field>
            <Field label="Notification reference" hint="Gazette or state notification no.">
              <input className="cc-input" maxLength={80} value={form.value.reference} onChange={(e) => set('reference', e.target.value)} />
            </Field>
            <Field label="Status">
              <SelectMenu className="cc-input" value={form.value.status} onChange={(e) => set('status', e.target.value as WageZoneEntry['status'])}>
                <option>Active</option>
                <option>Inactive</option>
              </SelectMenu>
            </Field>
            <Field label="Remarks" className="sm:col-span-2" hint={`${form.value.remarks.length}/300`}>
              <textarea className="cc-input !h-16 !py-2 resize-none" value={form.value.remarks} onChange={(e) => set('remarks', e.target.value.slice(0, 300))} />
            </Field>
          </div>
          <div className="flex justify-end gap-2">
            <button type="button" className="cc-btn cc-btn-secondary" onClick={() => { setForm(null); setError(null); }}>
              Cancel
            </button>
            <button type="submit" className="cc-btn cc-btn-primary">
              {form.id ? 'Save changes' : 'Add entry'}
            </button>
          </div>
        </form>
      )}

      <div className="cc-table-wrap">
        <table className="cc-table min-w-[560px]">
          <thead>
            <tr>
              <th>Zone / category</th>
              <th>Effective period</th>
              <th>Reference</th>
              <th>Status</th>
              {canManage && <th>Action</th>}
            </tr>
          </thead>
          <tbody>
            {entries.length === 0 && <EmptyRow cols={canManage ? 5 : 4}>No wage zone configured for this site.</EmptyRow>}
            {entries.map((w) => (
              <tr key={w.id}>
                <td>
                  <p className="cc-title font-semibold">{w.zone}</p>
                  <p className="cc-muted text-[11px]">{w.category}</p>
                </td>
                <td>
                  <p className="whitespace-nowrap">{period(w)}</p>
                  {inForce(w) && <p className="text-[11px] font-semibold text-[var(--cc-accent)]">In force today</p>}
                </td>
                <td>
                  <p>{w.reference || '—'}</p>
                  {w.referenceRate !== null && <p className="cc-muted text-[11px]">₹{w.referenceRate.toLocaleString('en-IN')} / month</p>}
                </td>
                <td>
                  <StatusChip status={w.status} />
                </td>
                {canManage && (
                  <td>
                    <div className="flex gap-1.5">
                      <button
                        type="button"
                        className="cc-btn cc-btn-secondary !h-7 !px-2"
                        aria-label={`Edit ${w.zone} ${w.category}`}
                        onClick={() => {
                          const { id, referenceRate, ...value } = w;
                          setForm({ id, value: { ...value, referenceRate: referenceRate === null ? '' : String(referenceRate) } });
                          setError(null);
                          setNotice(null);
                        }}
                      >
                        <Pencil className="w-3 h-3" />
                      </button>
                      <button type="button" className="cc-btn cc-btn-secondary !h-7 !px-2" aria-label={`${w.status === 'Active' ? 'Deactivate' : 'Activate'} ${w.zone} ${w.category}`} onClick={() => setToggle(w)}>
                        <Power className="w-3 h-3" />
                      </button>
                      <button type="button" className="cc-btn cc-btn-tone tone-bad !h-7 !px-2" aria-label={`Delete ${w.zone} ${w.category}`} onClick={() => setRemove(w)}>
                        <Trash2 className="w-3 h-3" />
                      </button>
                    </div>
                  </td>
                )}
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {remove && (
        <ConfirmDialog
          title="Delete wage zone entry?"
          danger
          confirmLabel="Delete"
          message={<>The {remove.zone} / {remove.category} entry ({period(remove)}) will be removed from {location.name}.</>}
          onConfirm={() => {
            const res = clientService.removeWageZone(location.id, remove.id, role);
            setNotice(res.ok ? 'Wage zone entry deleted.' : res.error);
          }}
          onClose={() => setRemove(null)}
        />
      )}
      {toggle && (
        <ConfirmDialog
          title={toggle.status === 'Active' ? 'Deactivate entry?' : 'Activate entry?'}
          danger={toggle.status === 'Active'}
          confirmLabel={toggle.status === 'Active' ? 'Deactivate' : 'Activate'}
          message={<>The {toggle.zone} / {toggle.category} entry will be marked {toggle.status === 'Active' ? 'inactive' : 'active'}.</>}
          onConfirm={() => {
            const res = clientService.setWageZoneStatus(location.id, toggle.id, toggle.status === 'Active' ? 'Inactive' : 'Active', role);
            setNotice(res.ok ? 'Wage zone entry updated.' : res.error);
          }}
          onClose={() => setToggle(null)}
        />
      )}
    </div>
  );
};

/* ------------------------------------------------------------------ */
/* Site pickup points                                                   */
/* ------------------------------------------------------------------ */

type PickupForm = { id?: string; value: Omit<PickupPoint, 'id'> };
const pickupBlank = (): PickupForm['value'] => ({ name: '', type: 'Pickup & Drop', address: '', landmark: '', lat: '', long: '', status: 'Active' });

const PickupSection: React.FC<{ location: ClientLocation; canManage: boolean }> = ({ location, canManage }) => {
  const { role } = useRole();
  const points = rulesOf(location).pickupPoints;
  const [form, setForm] = useState<PickupForm | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [remove, setRemove] = useState<PickupPoint | null>(null);
  const [toggle, setToggle] = useState<PickupPoint | null>(null);

  const siteLat = Number(location.geo.lat);
  const siteLong = Number(location.geo.long);
  const siteOk = Number.isFinite(siteLat) && Number.isFinite(siteLong) && location.geo.lat !== '' && location.geo.long !== '';
  const set = <K extends keyof PickupForm['value']>(k: K, v: PickupForm['value'][K]) => setForm((f) => (f ? { ...f, value: { ...f.value, [k]: v } } : f));
  const dist = (p: { lat: string; long: string }) => (siteOk && p.lat !== '' && p.long !== '' && Number.isFinite(Number(p.lat)) && Number.isFinite(Number(p.long)) ? distanceM(siteLat, siteLong, Number(p.lat), Number(p.long)) : null);

  const markers = useMemo(
    () => [
      ...points.filter((p) => p.id !== form?.id).map((p) => ({ lat: Number(p.lat), long: Number(p.long), label: p.name, className: p.status === 'Active' ? 'text-amber-500' : 'text-slate-400' })),
      ...(form && form.value.lat !== '' && form.value.long !== '' && Number.isFinite(Number(form.value.lat)) && Number.isFinite(Number(form.value.long))
        ? [{ lat: Number(form.value.lat), long: Number(form.value.long), label: form.value.name || 'New point', className: 'text-rose-500' }]
        : []),
    ],
    [points, form]
  );

  const save = (e: React.FormEvent) => {
    e.preventDefault();
    if (!form) return;
    const res = clientService.savePickup(location.id, form.value, role, form.id);
    if (!res.ok) return setError(res.error);
    setNotice(form.id ? 'Pickup point updated.' : 'Pickup point added.');
    setForm(null);
    setError(null);
  };
  const farAway = form ? dist(form.value) : null;

  return (
    <div className="space-y-3">
      <div className="flex items-start justify-between gap-2">
        <p className="cc-muted text-[11px]">Pickup and drop points employees at this site can use. Each point has coordinates and an active or inactive status.</p>
        {canManage && !form && (
          <button type="button" className="cc-btn cc-btn-primary shrink-0" onClick={() => { setForm({ value: pickupBlank() }); setNotice(null); }}>
            <Plus className="w-3.5 h-3.5" /> Add point
          </button>
        )}
      </div>
      {!canManage && <ViewOnlyNote />}
      <Notice message={notice} />

      {form && (
        <form onSubmit={save} className="cc-card p-3 space-y-3" noValidate>
          <h4 className="cc-title text-xs font-bold">{form.id ? 'Edit pickup point' : 'Add pickup point'}</h4>
          <FormError message={error} />
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <Field label="Point name" required>
              <input className="cc-input" maxLength={60} value={form.value.name} onChange={(e) => set('name', e.target.value)} placeholder="e.g. Powai Metro Gate" />
            </Field>
            <Field label="Type">
              <SelectMenu className="cc-input" value={form.value.type} onChange={(e) => set('type', e.target.value as PickupPoint['type'])}>
                {PICKUP_TYPES.map((t) => (
                  <option key={t}>{t}</option>
                ))}
              </SelectMenu>
            </Field>
            <Field label="Address" required className="sm:col-span-2">
              <textarea className="cc-input !h-16 !py-2 resize-none" value={form.value.address} onChange={(e) => set('address', e.target.value)} />
            </Field>
            <Field label="Landmark">
              <input className="cc-input" maxLength={80} value={form.value.landmark} onChange={(e) => set('landmark', e.target.value)} />
            </Field>
            <Field label="Status">
              <SelectMenu className="cc-input" value={form.value.status} onChange={(e) => set('status', e.target.value as PickupPoint['status'])}>
                <option>Active</option>
                <option>Inactive</option>
              </SelectMenu>
            </Field>
            <Field label="Latitude" required>
              <input className="cc-input" inputMode="decimal" value={form.value.lat} onChange={(e) => set('lat', e.target.value)} placeholder="19.1176" />
            </Field>
            <Field label="Longitude" required>
              <input className="cc-input" inputMode="decimal" value={form.value.long} onChange={(e) => set('long', e.target.value)} placeholder="72.9060" />
            </Field>
          </div>
          {siteOk && (
            <div className="space-y-1">
              <MapPicker
                center={{ lat: siteLat, long: siteLong }}
                radiusM={location.geo.boundaryType === 'Circle' ? location.geo.radius : undefined}
                markers={markers}
                onPick={(lat, long) => setForm((f) => (f ? { ...f, value: { ...f.value, lat: lat.toFixed(6), long: long.toFixed(6) } } : f))}
                hint="Click the map to place this point relative to the site geofence. Schematic view, not a street map."
              />
              {farAway !== null && <p className="cc-muted text-[11px]">{formatDistance(farAway)} from the site centre.{farAway > 25000 ? ' This is unusually far, check the coordinates.' : ''}</p>}
            </div>
          )}
          <div className="flex justify-end gap-2">
            <button type="button" className="cc-btn cc-btn-secondary" onClick={() => { setForm(null); setError(null); }}>
              Cancel
            </button>
            <button type="submit" className="cc-btn cc-btn-primary">
              {form.id ? 'Save changes' : 'Add point'}
            </button>
          </div>
        </form>
      )}

      <div className="cc-table-wrap">
        <table className="cc-table min-w-[560px]">
          <thead>
            <tr>
              <th>Pickup point</th>
              <th>Coordinates</th>
              <th>From site</th>
              <th>Status</th>
              {canManage && <th>Action</th>}
            </tr>
          </thead>
          <tbody>
            {points.length === 0 && <EmptyRow cols={canManage ? 5 : 4}>No pickup points for this site yet.</EmptyRow>}
            {points.map((p) => {
              const d = dist(p);
              return (
                <tr key={p.id}>
                  <td>
                    <p className="cc-title font-semibold flex items-center gap-1">
                      <MapPin className="w-3 h-3 shrink-0" /> {p.name}
                    </p>
                    <p className="cc-muted text-[11px]">
                      {p.type} · {p.address}
                      {p.landmark ? ` · near ${p.landmark}` : ''}
                    </p>
                  </td>
                  <td className="whitespace-nowrap tabular-nums text-[11px]">
                    {p.lat}, {p.long}
                  </td>
                  <td className="whitespace-nowrap">{d === null ? '—' : formatDistance(d)}</td>
                  <td>
                    <StatusChip status={p.status} />
                  </td>
                  {canManage && (
                    <td>
                      <div className="flex gap-1.5">
                        <button
                          type="button"
                          className="cc-btn cc-btn-secondary !h-7 !px-2"
                          aria-label={`Edit ${p.name}`}
                          onClick={() => {
                            const { id, ...value } = p;
                            setForm({ id, value });
                            setError(null);
                            setNotice(null);
                          }}
                        >
                          <Pencil className="w-3 h-3" />
                        </button>
                        <button type="button" className="cc-btn cc-btn-secondary !h-7 !px-2" aria-label={`${p.status === 'Active' ? 'Deactivate' : 'Activate'} ${p.name}`} onClick={() => setToggle(p)}>
                          <Power className="w-3 h-3" />
                        </button>
                        <button type="button" className="cc-btn cc-btn-tone tone-bad !h-7 !px-2" aria-label={`Delete ${p.name}`} onClick={() => setRemove(p)}>
                          <Trash2 className="w-3 h-3" />
                        </button>
                      </div>
                    </td>
                  )}
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      {remove && (
        <ConfirmDialog
          title="Delete pickup point?"
          danger
          confirmLabel="Delete"
          message={<>“{remove.name}” will be removed from {location.name}. Consider deactivating it instead to keep the history.</>}
          onConfirm={() => {
            const res = clientService.removePickup(location.id, remove.id, role);
            setNotice(res.ok ? 'Pickup point deleted.' : res.error);
          }}
          onClose={() => setRemove(null)}
        />
      )}
      {toggle && (
        <ConfirmDialog
          title={toggle.status === 'Active' ? 'Deactivate pickup point?' : 'Activate pickup point?'}
          danger={toggle.status === 'Active'}
          confirmLabel={toggle.status === 'Active' ? 'Deactivate' : 'Activate'}
          message={<>“{toggle.name}” will be {toggle.status === 'Active' ? 'hidden from' : 'available to'} employees at this site.</>}
          onConfirm={() => {
            const res = clientService.setPickupStatus(location.id, toggle.id, toggle.status === 'Active' ? 'Inactive' : 'Active', role);
            setNotice(res.ok ? 'Pickup point updated.' : res.error);
          }}
          onClose={() => setToggle(null)}
        />
      )}
    </div>
  );
};

/* ------------------------------------------------------------------ */
/* Container                                                            */
/* ------------------------------------------------------------------ */

export const SiteRulesTab: React.FC<{ location: ClientLocation; initialSection?: RulesSection }> = ({ location, initialSection = 'geofence' }) => {
  const { role } = useRole();
  const [section, setSection] = useState<RulesSection>(initialSection);
  const canManage = siteRulesAccess(role) === 'manage';
  const r = rulesOf(location);
  const activePickups = r.pickupPoints.filter((p) => p.status === 'Active').length;

  return (
    <div className="space-y-4">
      <section className="cc-card p-3 grid grid-cols-2 sm:grid-cols-4 gap-3">
        <Detail label="Geofence">{location.geo.boundaryType === 'Circle' ? `${location.geo.radius} m radius` : `Polygon · ${location.geo.polygon.length} pts`}</Detail>
        <Detail label="Biometric">{r.biometric.enabled ? r.biometric.mode : 'Off'}</Detail>
        <Detail label="Wage zone">{r.wageZones.find((w) => w.status === 'Active' && w.effectiveFrom <= todayIso() && (!w.effectiveTo || w.effectiveTo >= todayIso()))?.zone}</Detail>
        <Detail label="Pickup points">{r.pickupPoints.length ? `${activePickups} active of ${r.pickupPoints.length}` : ''}</Detail>
      </section>
      <CategoryTabs tabs={SECTIONS} value={section} onChange={(v) => setSection(v as RulesSection)} selectBelow="md" />
      <div key={`${location.id}-${section}`}>
        {section === 'geofence' && <GeoFenceSection location={location} canManage={canManage} role={role} />}
        {section === 'biometric' && <BiometricSection location={location} canManage={canManage} />}
        {section === 'shifts' && <ShiftHolidaySection location={location} canManage={canManage} />}
        {section === 'wage' && <WageZoneSection location={location} canManage={canManage} />}
        {section === 'pickup' && <PickupSection location={location} canManage={canManage} />}
      </div>
    </div>
  );
};
