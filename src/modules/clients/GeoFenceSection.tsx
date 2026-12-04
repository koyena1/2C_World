import React, { useState } from 'react';
import { Crosshair, MousePointerClick, Plus, Save, Trash2 } from 'lucide-react';
import { cn } from '../../utils/cn';
import type { AppRole } from '../hr-ops/hrOps.config';
import type { BoundaryType, ClientLocation, GeoFence } from '../../data/mockClientData';
import { clientService } from './clientStore';
import { Field, FormError } from './ClientUi';
import { MapPicker, Notice, ViewOnlyNote } from './locationUi';

const num = (v: string) => (v.trim() === '' ? NaN : Number(v));

/**
 * Geofence for one client location (circle or polygon). This is the same `location.geo` data and the same save action the
 * Geo-fence tab always used; UI-11 adds map-based selection and role-aware read-only mode on top of it.
 */
export const GeoFenceSection: React.FC<{ location: ClientLocation; canManage: boolean; role: AppRole }> = ({ location, canManage, role }) => {
  const [geo, setGeo] = useState<GeoFence>(location.geo);
  const [error, setError] = useState<string | null>(null);
  const [saved, setSaved] = useState<string | null>(null);
  const [pickMode, setPickMode] = useState<'centre' | 'point'>('centre');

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

  const onPick = (lat: number, long: number) => {
    const point = { lat: lat.toFixed(6), long: long.toFixed(6) };
    if (geo.boundaryType === 'Polygon' && pickMode === 'point') patch({ polygon: [...geo.polygon, point] });
    else patch(point);
    setError(null);
  };

  const save = (e: React.FormEvent) => {
    e.preventDefault();
    const res = clientService.saveGeoFence(location.id, geo, role);
    if (!res.ok) {
      setSaved(null);
      return setError(res.error);
    }
    setError(null);
    setSaved('Geo-fence saved. Attendance for this location is now checked against it.');
  };

  const cLat = num(geo.lat);
  const cLong = num(geo.long);
  const centreOk = Number.isFinite(cLat) && Number.isFinite(cLong) && Math.abs(cLat) <= 90 && Math.abs(cLong) <= 180;
  const poly = geo.polygon.map((p) => ({ lat: num(p.lat), long: num(p.long) })).filter((p) => Number.isFinite(p.lat) && Number.isFinite(p.long));
  const polygonMode = geo.boundaryType === 'Polygon';

  return (
    <form onSubmit={save} className="space-y-3" noValidate>
      <p className="cc-muted text-[11px]">Employees can mark attendance only from inside this boundary when geo-fencing is mandatory in Attendance Settings.</p>
      {!canManage && <ViewOnlyNote />}
      <FormError message={error} />
      <Notice message={saved} />
      <fieldset disabled={!canManage} className="space-y-3 min-w-0 border-0 p-0 m-0">
        {centreOk ? (
          <>
            {polygonMode && (
              <div className="flex flex-wrap gap-2" role="radiogroup" aria-label="Map click action">
                {(
                  [
                    ['centre', 'Click sets site centre'],
                    ['point', 'Click adds polygon point'],
                  ] as const
                ).map(([v, label]) => (
                  <label key={v} className={cn('cc-btn cc-btn-secondary cursor-pointer !h-8 !text-[11px]', pickMode === v && '!border-[var(--cc-accent)] !text-[var(--cc-accent)]')}>
                    <input type="radio" name="pick-mode" className="sr-only" checked={pickMode === v} onChange={() => setPickMode(v)} />
                    <MousePointerClick className="w-3 h-3" /> {label}
                  </label>
                ))}
              </div>
            )}
            <MapPicker
              center={{ lat: cLat, long: cLong }}
              radiusM={geo.boundaryType === 'Circle' && Number.isFinite(geo.radius) ? geo.radius : undefined}
              polygon={polygonMode ? poly : []}
              onPick={canManage ? onPick : undefined}
              hint={canManage ? (polygonMode && pickMode === 'point' ? 'Click the map to add a polygon point.' : 'Click the map to set the site centre. Schematic view, not a street map.') : 'Schematic view of the saved boundary.'}
            />
          </>
        ) : (
          <p className="tone-warn tone-chip rounded-lg px-3 py-2 text-xs">Enter a valid latitude and longitude to see the map.</p>
        )}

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
            {geo.polygon.length === 0 && <p className="cc-muted text-[11px]">Add at least 3 points that outline the work area (click the map or add them here).</p>}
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
      </fieldset>

      {canManage && (
        <div className="flex justify-end">
          <button type="submit" className="cc-btn cc-btn-primary">
            <Save className="w-3.5 h-3.5" /> Save geo-fence
          </button>
        </div>
      )}
    </form>
  );
};
