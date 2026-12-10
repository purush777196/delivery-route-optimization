import { useMap } from 'react-leaflet';
import { computeCoordinateBounds, getDriverRoutePoints } from '../utils/mapBounds';
import { Crosshair, MapPin, User } from 'lucide-react';

export default function MapFocusControls({ stops = [], driverRoutes = [] }) {
  const map = useMap();

  const depot = stops.find((s) => s.isDepot);
  const hasMultiDriver = driverRoutes.length > 1;

  const handleFitAll = () => {
    const allPoints = stops
      .filter((s) => Number.isFinite(s.lat) && Number.isFinite(s.lng))
      .map((s) => ({ lat: Number(s.lat), lng: Number(s.lng) }));

    const bounds = computeCoordinateBounds(allPoints);
    if (bounds) {
      map.fitBounds(bounds, { padding: [40, 40], maxZoom: 15, animate: true });
    }
  };

  const handleFocusDepot = () => {
    if (depot && Number.isFinite(depot.lat) && Number.isFinite(depot.lng)) {
      map.flyTo([Number(depot.lat), Number(depot.lng)], 14, { duration: 0.6 });
    }
  };

  const handleFocusDriver = (driverRoute) => {
    const points = getDriverRoutePoints(driverRoute);
    const bounds = computeCoordinateBounds(points);
    if (bounds) {
      map.fitBounds(bounds, { padding: [40, 40], maxZoom: 15, animate: true });
    }
  };

  return (
    <div className="absolute bottom-4 left-4 z-[1000] flex flex-col gap-1.5">
      <div className="inline-flex items-center gap-1.5 rounded-xl bg-slate-900/90 border border-slate-700/80 p-1.5 shadow-lg backdrop-blur-md">
        <button
          type="button"
          onClick={handleFitAll}
          className="inline-flex items-center gap-1.5 rounded-lg px-3 py-2 text-xs font-semibold text-slate-100 hover:bg-slate-800 transition-colors cursor-pointer"
          title="Fit all stops in view"
        >
          <Crosshair className="w-3.5 h-3.5 text-emerald-400" />
          Fit All
        </button>

        <button
          type="button"
          onClick={handleFocusDepot}
          disabled={!depot}
          className="inline-flex items-center gap-1.5 rounded-lg px-3 py-2 text-xs font-semibold transition-colors cursor-pointer ${
            depot
              ? 'text-slate-100 hover:bg-slate-800'
              : 'text-slate-500 cursor-not-allowed'
          }"
          title="Center on Depot"
        >
          <MapPin className="w-3.5 h-3.5 text-emerald-400" />
          Depot
        </button>
      </div>

      {hasMultiDriver && (
        <div className="inline-flex items-center gap-1 rounded-xl bg-slate-900/90 border border-slate-700/80 p-1.5 shadow-lg backdrop-blur-md">
          {driverRoutes.map((driver) => (
            <button
              key={driver.driverIndex}
              type="button"
              onClick={() => handleFocusDriver(driver)}
              className="inline-flex items-center gap-1 rounded-lg px-2.5 py-1.5 text-xs font-semibold text-slate-100 hover:bg-slate-800 transition-colors cursor-pointer"
              title={`Focus Driver ${driver.driverIndex + 1}${driver.name ? ` (${driver.name})` : ''}`}
            >
              <User className="w-3 h-3" style={{ color: driver.color || '#10b981' }} />
              D{driver.driverIndex + 1}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}