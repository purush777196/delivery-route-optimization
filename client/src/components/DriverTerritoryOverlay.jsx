import { useState, useMemo } from 'react';
import { Polygon } from 'react-leaflet';
import { Map, MapPin } from 'lucide-react';
import { buildDriverTerritories } from '../utils/convexHull';

export default function DriverTerritoryOverlay({ driverRoutes, hiddenDriverIds = new Set() }) {
  const [showZones, setShowZones] = useState(false);

  const territories = useMemo(() => {
    if (!driverRoutes?.length) return [];
    return buildDriverTerritories(driverRoutes).filter(
      (t) => !hiddenDriverIds.has(t.driverIndex)
    );
  }, [driverRoutes, hiddenDriverIds]);

  const hasTerritories = territories.length > 0;

  return (
    <>
      {showZones &&
        territories.map((territory) => (
          <Polygon
            key={territory.driverIndex}
            positions={territory.polygonCoords}
            pathOptions={{
              color: territory.color,
              weight: 1.5,
              opacity: 0.6,
              fillColor: territory.color,
              fillOpacity: 0.14,
              dashArray: '6, 6',
              lineCap: 'round',
              lineJoin: 'round',
              interactive: false,
            }}
          />
        ))}

      <button
        type="button"
        onClick={() => setShowZones((prev) => !prev)}
        disabled={!hasTerritories}
        className={`absolute top-4 left-4 z-[1000] inline-flex items-center gap-1.5 rounded-xl px-3 py-2 text-xs font-semibold shadow-lg backdrop-blur-md border transition-all cursor-pointer ${
          !hasTerritories
            ? 'bg-slate-800/50 text-slate-500 border-slate-700/50 cursor-not-allowed'
            : showZones
            ? 'bg-emerald-500/20 text-emerald-300 border-emerald-500/40'
            : 'bg-slate-900/90 text-slate-100 border-slate-700/80 hover:bg-slate-800'
        }`}
        title="Toggle driver territory zones"
      >
        {showZones ? <MapPin className="w-3.5 h-3.5" /> : <Map className="w-3.5 h-3.5" />}
        Zones
      </button>
    </>
  );
}