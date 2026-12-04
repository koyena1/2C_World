import React, { useMemo, useRef, useState } from 'react';
import { LocateFixed } from 'lucide-react';

/** Small read-only label/value pair used across the location panel tabs. */
export const Detail: React.FC<{ label: string; children: React.ReactNode }> = ({ label, children }) => (
  <div className="min-w-0">
    <p className="cc-muted text-[10px] font-bold uppercase tracking-wider">{label}</p>
    <div className="cc-title text-xs font-semibold mt-0.5 break-words">{children || '—'}</div>
  </div>
);

/** Inline save feedback shown above a tab's form. */
export const Notice: React.FC<{ message: string | null }> = ({ message }) =>
  message ? (
    <div role="status" className="tone-good tone-chip rounded-lg px-3 py-2 text-xs font-medium">
      {message}
    </div>
  ) : null;

/** Read-only banner for roles that can view but not change Site Rules. */
export const ViewOnlyNote: React.FC = () => (
  <div role="note" className="tone-info tone-chip rounded-lg px-3 py-2 text-xs font-medium">
    Your role has view-only access to Site Rules. Ask an Admin or HR user to change these settings.
  </div>
);

/** Great-circle distance in metres between two coordinates. */
export const distanceM = (aLat: number, aLong: number, bLat: number, bLong: number): number => {
  const R = 6371000;
  const rad = (d: number) => (d * Math.PI) / 180;
  const dLat = rad(bLat - aLat);
  const dLong = rad(bLong - aLong);
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(rad(aLat)) * Math.cos(rad(bLat)) * Math.sin(dLong / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(h));
};

export const formatDistance = (m: number) => (m < 1000 ? `${Math.round(m)} m` : `${(m / 1000).toFixed(1)} km`);

export interface MapMarker {
  lat: number;
  long: number;
  label: string;
  /** Marker colour class (tailwind text colour). */
  className?: string;
}

const W = 320;
const H = 220;
const M_PER_DEG_LAT = 111320;

/**
 * Interactive schematic map. It plots coordinates on a flat metre-scaled plane around a fixed view centre (circle at true
 * radius, polygon, markers) and turns a click into a latitude / longitude. It is not a satellite or street map: no tiles
 * are loaded, so it works offline; the latitude / longitude fields remain the source of truth.
 */
export const MapPicker: React.FC<{
  center: { lat: number; long: number };
  radiusM?: number;
  polygon?: { lat: number; long: number }[];
  markers?: MapMarker[];
  onPick?: (lat: number, long: number) => void;
  hint?: string;
}> = ({ center, radiusM, polygon = [], markers = [], onPick, hint }) => {
  const ref = useRef<SVGSVGElement>(null);
  // The view is anchored to where the map was opened, so picking a point never makes the plane jump under the cursor.
  const [view, setView] = useState(center);
  const mPerLong = M_PER_DEG_LAT * Math.cos((view.lat * Math.PI) / 180);

  const spanM = useMemo(() => {
    const dists = [
      (radiusM ?? 0) * 2.6,
      ...polygon.map((p) => Math.abs((p.long - view.long) * mPerLong) * 2.4),
      ...polygon.map((p) => Math.abs((p.lat - view.lat) * M_PER_DEG_LAT) * 2.4 * (W / H)),
      ...markers.map((p) => Math.abs((p.long - view.long) * mPerLong) * 2.4),
      ...markers.map((p) => Math.abs((p.lat - view.lat) * M_PER_DEG_LAT) * 2.4 * (W / H)),
    ];
    return Math.max(300, ...dists.filter(Number.isFinite));
  }, [radiusM, polygon, markers, view, mPerLong]);

  const scale = W / spanM; // px per metre
  const x = (long: number) => W / 2 + (long - view.long) * mPerLong * scale;
  const y = (lat: number) => H / 2 - (lat - view.lat) * M_PER_DEG_LAT * scale;

  const click = (e: React.MouseEvent<SVGSVGElement>) => {
    if (!onPick || !ref.current) return;
    const r = ref.current.getBoundingClientRect();
    const px = ((e.clientX - r.left) / r.width) * W;
    const py = ((e.clientY - r.top) / r.height) * H;
    onPick(view.lat - (py - H / 2) / scale / M_PER_DEG_LAT, view.long + (px - W / 2) / scale / mPerLong);
  };

  // Scale bar: the largest "nice" length that fits in about a third of the width.
  const barM = [10, 20, 50, 100, 200, 500, 1000, 2000, 5000].filter((m) => m * scale <= W / 3).pop() ?? 10;
  const polyPts = polygon.map((p) => `${x(p.long)},${y(p.lat)}`).join(' ');

  return (
    <div className="space-y-1.5">
      <svg
        ref={ref}
        viewBox={`0 0 ${W} ${H}`}
        onClick={click}
        className={`w-full h-auto rounded-xl border text-[var(--cc-accent)] ${onPick ? 'cursor-crosshair' : ''}`}
        style={{ borderColor: 'var(--cc-card-border)', background: 'var(--cc-track, transparent)' }}
        role="img"
        aria-label="Schematic site map. Use the latitude and longitude fields for exact values."
      >
        {[0.25, 0.5, 0.75].map((f) => (
          <React.Fragment key={f}>
            <line x1={W * f} y1={0} x2={W * f} y2={H} stroke="currentColor" strokeOpacity="0.08" />
            <line x1={0} y1={H * f} x2={W} y2={H * f} stroke="currentColor" strokeOpacity="0.08" />
          </React.Fragment>
        ))}
        {radiusM !== undefined && polygon.length === 0 && (
          <circle cx={x(center.long)} cy={y(center.lat)} r={radiusM * scale} fill="currentColor" fillOpacity="0.15" stroke="currentColor" strokeWidth="2" strokeDasharray="5 4" />
        )}
        {polygon.length >= 3 && <polygon points={polyPts} fill="currentColor" fillOpacity="0.15" stroke="currentColor" strokeWidth="2" />}
        {polygon.length > 0 && polygon.length < 3 && <polyline points={polyPts} fill="none" stroke="currentColor" strokeWidth="2" strokeDasharray="4 3" />}
        {polygon.map((p, i) => (
          <g key={i}>
            <circle cx={x(p.long)} cy={y(p.lat)} r="4" fill="currentColor" />
            <text x={x(p.long) + 6} y={y(p.lat) - 5} fontSize="9" fill="currentColor">
              {i + 1}
            </text>
          </g>
        ))}
        <g>
          <circle cx={x(center.long)} cy={y(center.lat)} r="5" fill="currentColor" />
          <circle cx={x(center.long)} cy={y(center.lat)} r="9" fill="none" stroke="currentColor" strokeOpacity="0.5" />
        </g>
        {markers.map((m, i) => (
          <g key={i} className={m.className ?? 'text-amber-500'}>
            <rect x={x(m.long) - 4} y={y(m.lat) - 4} width="8" height="8" transform={`rotate(45 ${x(m.long)} ${y(m.lat)})`} fill="currentColor" />
            <text x={x(m.long) + 7} y={y(m.lat) + 3} fontSize="9" fill="currentColor">
              {m.label}
            </text>
          </g>
        ))}
        <g fill="currentColor" fontSize="9">
          <line x1={10} y1={H - 12} x2={10 + barM * scale} y2={H - 12} stroke="currentColor" strokeWidth="2" />
          <text x={10} y={H - 16}>
            {formatDistance(barM)}
          </text>
          <text x={W - 16} y={16}>
            N ↑
          </text>
        </g>
      </svg>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="cc-muted text-[11px]">{hint ?? 'Schematic map: no street tiles. Enter exact coordinates in the fields.'}</p>
        <button type="button" className="cc-btn cc-btn-secondary !h-7 !px-2 !text-[11px]" onClick={() => setView(center)}>
          <LocateFixed className="w-3 h-3" /> Recentre view
        </button>
      </div>
    </div>
  );
};
