import { useState, useMemo } from 'react';
import { Circle, Tooltip } from 'react-leaflet';
import { Target, EyeOff } from 'lucide-react';
import { classifyStopsByRadius, DEFAULT_SERVICE_RADII_KM, ZONE_COLORS } from '../utils/serviceZones';

export default function DepotServiceRings({ depot, stops }) {
  const [showRings, setShowRings] = useState(false);

  const hasDepot = depot && Number.isFinite(depot.lat) && Number.isFinite(depot.lng);
  const depotLatLng = hasDepot ? [Number(depot.lat), Number(depot.lng)] : null;

  const classification = useMemo(() => {
    if (!hasDepot) return { zones: [], outOfRangeCount: 0, maxStopDistanceKm: 0 };
    return classifyStopsByRadius(depot, stops || [], DEFAULT_SERVICE_RADII_KM);
  }, [depot, stops]);

  const { zones, outOfRangeCount, maxStopDistanceKm } = classification;

  if (!hasDepot) return null;

  const rings = zones.map((zone, i) => (
    <Circle
      key={zone.radiusKm}
      center={depotLatLng}
      radius={zone.radiusKm * 1000} // convert km to meters
      pathOptions={{
        color: zone.color,
        weight: 1.5,
        opacity: 0.5,
        fillOpacity: 0,
        dashArray: '8, 8',
        className: 'service-ring',
      }}
    >
      <Tooltip
        content={`Zone ${String.fromCharCode(65 + i)}: ${zone.label} — ${zone.count} stops`}
        direction="center"
        permanent={false}
        opacity={0.9}
      />
    </Circle>
  ));

  const legendText = zones
    .map((z) => `${z.radiusKm}km: ${z.count}`)
    .concat(outOfRangeCount > 0 ? [`>${zones[zones.length - 1]?.radiusKm || 20}km: ${outOfRangeCount}`] : [])
    .join(' · ');

  return (
    <>
      {showRings && <>{rings}</>}

      <button
        type="button"
        onClick={() => setShowRings((prev) => !prev)}
        className={`absolute top-4 left-4 z-[1000] inline-flex items-center gap-1.5 rounded-xl px-3 py-2 text-xs font-semibold shadow-lg backdrop-blur-md border transition-all cursor-pointer ${
          showRings
            ? 'bg-sky-500/20 text-sky-300 border-sky-500/40'
            : 'bg-slate-900/90 text-slate-100 border-slate-700/80 hover:bg-slate-800'
        }`}
        title="Toggle depot service radius rings"
      >
        {showRings ? <Target className="w-3.5 h-3.5" /> : <EyeOff className="w-3.5 h-3.5" />}
        Rings
      </button>

      {showRings && (
        <div className="absolute top-14 left-4 z-[1000] inline-flex items-center gap-1.5 rounded-xl bg-slate-900/90 border border-slate-700/80 px-3 py-2 text-[11px] font-semibold shadow-lg backdrop-blur-md">
          <span className="text-slate-300">Coverage:</span>
          <span className="text-slate-100 font-mono">{legendText}</span>
          {maxStopDistanceKm > 0 && (
            <span className="text-slate-500">(max: {maxStopDistanceKm} km)</span>
          )}
        </div>
      )}
    </>
  );
}