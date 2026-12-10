import { useEffect, useMemo, useState } from 'react';
import {
  MapContainer,
  Marker,
  Polyline,
  Popup,
  TileLayer,
  useMap,
  useMapEvents,
} from 'react-leaflet';
import L from 'leaflet';
import { Crosshair, Eye, EyeOff, MapPinPlus, Users, Target } from 'lucide-react';
import MapLayerSwitcher from './MapLayerSwitcher';
import MapFocusControls from './MapFocusControls';
import MapDriverFilter from './MapDriverFilter';
import DepotServiceRings from './DepotServiceRings';
import DriverTerritoryOverlay from './DriverTerritoryOverlay';
import MapMeasureTool from './MapMeasureTool';
import RoutePlaybackControl from './RoutePlaybackControl';
import TrafficDelaySimulator from './TrafficDelaySimulator';
import { getTileLayer, getDefaultTileLayer } from '../utils/mapTileLayers';

const DRIVER_COLORS = [
  '#10b981',
  '#0ea5e9',
  '#f59e0b',
  '#ec4899',
  '#8b5cf6',
  '#14b8a6',
  '#f97316',
  '#6366f1',
];

function createMarkerIcon(index, isDepot, { driverColor, status, isUpcoming }) {
  const label = isDepot ? 'D' : status === 'Delivered' ? '✓' : String(index);
  const bg = isDepot
    ? 'linear-gradient(135deg, #10b981, #059669)'
    : status === 'Delivered'
    ? '#059669'
    : status === 'Skipped'
    ? '#64748b'
    : driverColor || 'linear-gradient(135deg, #0ea5e9, #2563eb)';

  const ring = isUpcoming
    ? 'rgba(251, 191, 36, 0.75)'
    : isDepot
    ? 'rgba(16, 185, 129, 0.35)'
    : 'rgba(14, 165, 233, 0.3)';

  const borderColor = isUpcoming ? '#fbbf24' : '#ffffff';
  const ringWidth = isUpcoming ? '6px' : '4px';
  const size = isUpcoming ? 38 : 34;

  return L.divIcon({
    className: 'custom-div-icon',
    iconSize: [size, size],
    iconAnchor: [size / 2, size / 2],
    popupAnchor: [0, -(size / 2)],
    html: `
      <div style="
        width: ${size}px;
        height: ${size}px;
        border-radius: 9999px;
        background: ${bg};
        border: 2.5px solid ${borderColor};
        box-shadow: 0 0 0 ${ringWidth} ${ring}, 0 6px 14px rgba(2, 6, 23, 0.45);
        display: flex;
        align-items: center;
        justify-content: center;
        color: #ffffff;
        font-weight: 800;
        font-size: 13px;
        line-height: 1;
        transition: transform 0.2s ease;
      ">${label}</div>
    `,
  });
}

function createTruckIcon(bearing = 0) {
  return L.divIcon({
    className: 'custom-div-icon',
    iconSize: [42, 42],
    iconAnchor: [21, 21],
    html: `
      <div style="
        width: 42px;
        height: 42px;
        border-radius: 9999px;
        background: linear-gradient(135deg, #38bdf8, #0284c7);
        border: 3px solid #ffffff;
        box-shadow: 0 0 0 6px rgba(56, 189, 248, 0.35), 0 8px 20px rgba(2, 6, 23, 0.55);
        display: flex;
        align-items: center;
        justify-content: center;
        transform: rotate(${Math.round(bearing)}deg);
      ">
        <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="#ffffff" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round">
          <path d="M12 2L19 21l-7-4-7 4 7-19z" fill="#ffffff"/>
        </svg>
      </div>
    `,
  });
}

function MapClickHandler({ enabled, onMapClick }) {
  useMapEvents({
    click(e) {
      if (enabled) {
        onMapClick(e.latlng.lat, e.latlng.lng);
      }
    },
  });
  return null;
}

function MapController({ stops, geometry, focusedStop, fitNonce }) {
  const map = useMap();

  useEffect(() => {
    if (focusedStop) {
      map.flyTo([focusedStop.lat, focusedStop.lng], Math.max(map.getZoom(), 14), {
        duration: 0.6,
      });
    }
  }, [focusedStop, map]);

  useEffect(() => {
    const points =
      geometry && geometry.length > 1
        ? geometry
        : stops.map((s) => [Number(s.lat), Number(s.lng)]);

    if (points.length === 0) return;

    if (points.length === 1) {
      map.flyTo(points[0], 13, { duration: 0.5 });
      return;
    }

    const bounds = L.latLngBounds(points);
    if (bounds.isValid()) {
      map.fitBounds(bounds, { padding: [56, 56], maxZoom: 15, animate: true });
    }
  }, [fitNonce, geometry, map, stops.length]);

  return null;
}

export default function MapView({
  stops,
  originalStops,
  optimizedRoute,
  roundTrip = true,
  focusedStop,
  pinMode,
  driverMode,
  selectedDriverIndex,
  truckPosition,
  upcomingStopKey,
  onTogglePinMode,
  onMapClick,
  onSetDepot,
  onRemoveStop,
}) {
  const [tileLayerId, setTileLayerId] = useState(() => getDefaultTileLayer().id);
  const [showOriginal, setShowOriginal] = useState(false);
  const [fitNonce, setFitNonce] = useState(0);
  const [hiddenDriverIds, setHiddenDriverIds] = useState(new Set());

  const activeStops = optimizedRoute?.stops || stops;

  const driverRoutes = useMemo(() => {
    if (optimizedRoute?.drivers?.length) {
      return optimizedRoute.drivers;
    }
    if (optimizedRoute?.geometry?.length > 1) {
      return [
        {
          driverIndex: 0,
          name: 'Driver 1',
          color: '#10b981',
          geometry: optimizedRoute.geometry,
        },
      ];
    }
    return [];
  }, [optimizedRoute]);

  // Reset hidden drivers when driver routes change
  useEffect(() => {
    setHiddenDriverIds(new Set());
  }, [driverRoutes]);

  const toggleDriver = (driverIndex) => {
    setHiddenDriverIds((prev) => {
      const next = new Set(prev);
      if (next.has(driverIndex)) {
        next.delete(driverIndex);
      } else {
        next.add(driverIndex);
      }
      return next;
    });
  };

  const showAllDrivers = () => {
    setHiddenDriverIds(new Set());
  };

  const visibleDriverRoutes = driverRoutes.filter((d) => !hiddenDriverIds.has(d.driverIndex));
  const visibleDriverIndices = new Set(visibleDriverRoutes.map((d) => d.driverIndex));

  const combinedGeometry = useMemo(
    () => driverRoutes.flatMap((d) => d.geometry || []),
    [driverRoutes]
  );

  const originalPolyline = useMemo(() => {
    const baselineStops = optimizedRoute ? originalStops : stops;
    if (!baselineStops || baselineStops.length < 2) return [];
    const pts = baselineStops.map((s) => [Number(s.lat), Number(s.lng)]);
    const isRoundTrip = optimizedRoute ? optimizedRoute.roundTrip : roundTrip;
    if (isRoundTrip && pts.length > 1) {
      pts.push(pts[0]);
    }
    return pts;
  }, [optimizedRoute, originalStops, roundTrip, stops]);

  const tile = getTileLayer(tileLayerId);

  const handleLayerChange = (newLayerId) => {
    setTileLayerId(newLayerId);
  };

  return (
    <div className={`relative w-full h-full ${pinMode ? 'cursor-crosshair' : ''}`}>
      <MapContainer
        center={[37.7749, -122.4194]}
        zoom={12}
        className="w-full h-full z-0"
        zoomControl={true}
      >
        <TileLayer key={tileLayerId} attribution={tile.attribution} url={tile.url} />

        <MapClickHandler enabled={pinMode} onMapClick={onMapClick} />
        <MapController
          stops={activeStops}
          geometry={combinedGeometry}
          focusedStop={focusedStop}
          fitNonce={fitNonce}
        />

        {/* Original unoptimized comparison path */}
        {showOriginal && originalPolyline.length > 1 && (
          <Polyline
            positions={originalPolyline}
            pathOptions={{
              color: '#64748b',
              weight: 3,
              opacity: 0.85,
              dashArray: '7, 8',
            }}
          />
        )}

        {/* Driver OSRM road-following polylines */}
        {visibleDriverRoutes.map((driver) => {
          if (!driver.geometry || driver.geometry.length < 2) return null;
          const isFocusedDriver =
            !driverMode || driver.driverIndex === selectedDriverIndex;
          const color =
            driver.color ||
            DRIVER_COLORS[driver.driverIndex % DRIVER_COLORS.length];

          return (
            <div key={`driver-poly-${driver.driverIndex}`}>
              {isFocusedDriver && (
                <Polyline
                  positions={driver.geometry}
                  pathOptions={{
                    color,
                    weight: 10,
                    opacity: 0.24,
                    lineCap: 'round',
                    lineJoin: 'round',
                  }}
                />
              )}
              <Polyline
                positions={driver.geometry}
                pathOptions={{
                  color,
                  weight: isFocusedDriver ? 4.5 : 3,
                  opacity: isFocusedDriver ? 0.95 : 0.3,
                  lineCap: 'round',
                  lineJoin: 'round',
                }}
              />
            </div>
          );
        })}

        {/* Stop Markers */}
        {activeStops.map((stop, idx) => {
          const driverIdx = stop.driverIndex ?? 0;
          // Hide stops for hidden drivers (but always show depot)
          if (!stop.isDepot && !visibleDriverIndices.has(driverIdx)) return null;

          const driverColor =
            driverRoutes.length > 1 && !stop.isDepot
              ? DRIVER_COLORS[driverIdx % DRIVER_COLORS.length]
              : undefined;
          const stopKey = `${stop.lat}-${stop.lng}-${stop.label}`;
          const isUpcoming = upcomingStopKey === stopKey;

          return (
            <Marker
              key={stop.id || `${stopKey}-${idx}`}
              position={[Number(stop.lat), Number(stop.lng)]}
              icon={createMarkerIcon(idx, Boolean(stop.isDepot), {
                driverColor,
                status: stop.status,
                isUpcoming,
              })}
            >
              <Popup>
                <div className="min-w-[190px] text-slate-900">
                  <div className="flex items-center justify-between gap-2 mb-1">
                    <span
                      className={`inline-block rounded px-1.5 py-0.5 text-[10px] font-bold uppercase ${
                        stop.isDepot
                          ? 'bg-emerald-100 text-emerald-800'
                          : 'bg-sky-100 text-sky-800'
                      }`}
                    >
                      {stop.isDepot
                        ? 'Depot'
                        : driverRoutes.length > 1
                        ? `D${driverIdx + 1} · Stop #${idx}`
                        : `Stop #${idx}`}
                    </span>
                    {stop.legDistanceKm > 0 && (
                      <span className="text-[11px] font-semibold text-slate-600">
                        +{stop.legDistanceKm} km
                      </span>
                    )}
                  </div>
                  <div className="font-bold text-sm leading-tight">{stop.label}</div>
                  {stop.address && (
                    <div className="text-xs text-slate-600 mt-1 line-clamp-2">{stop.address}</div>
                  )}
                  {!stop.isDepot && (
                    <div className="mt-1.5 text-[11px] text-slate-600">
                      {stop.weightKg ?? 2} kg · {stop.timeWindow || 'Anytime'} ·{' '}
                      <strong>{stop.status || 'Pending'}</strong>
                    </div>
                  )}
                  <div className="mt-2 pt-2 border-t border-slate-200 flex items-center gap-2">
                    {!stop.isDepot && stop.id && (
                      <button
                        type="button"
                        onClick={() => onSetDepot(stop.id)}
                        className="text-[11px] font-semibold text-emerald-700 hover:underline cursor-pointer"
                      >
                        Make Depot
                      </button>
                    )}
                    {stop.id && (
                      <button
                        type="button"
                        onClick={() => onRemoveStop(stop.id)}
                        className="text-[11px] font-semibold text-rose-600 hover:underline ml-auto cursor-pointer"
                      >
                        Remove
                      </button>
                    )}
                  </div>
                </div>
              </Popup>
            </Marker>
          );
        })}

        {/* Animated Delivery Truck Marker */}
        {driverMode && truckPosition && (
          <Marker
            position={[truckPosition.lat, truckPosition.lng]}
            icon={createTruckIcon(truckPosition.bearing)}
            zIndexOffset={1000}
          />
        )}

        {/* Quick-Focus Controls */}
        <MapFocusControls stops={activeStops} driverRoutes={driverRoutes} />

        {/* Driver Visibility Filter */}
        <MapDriverFilter
          driverRoutes={driverRoutes}
          hiddenDriverIds={hiddenDriverIds}
          onToggleDriver={toggleDriver}
          onShowAll={showAllDrivers}
        />

        {/* Depot Service Radius Rings */}
        <DepotServiceRings depot={activeStops.find((s) => s.isDepot)} stops={activeStops} />

        {/* Driver Territory Polygons */}
        <DriverTerritoryOverlay driverRoutes={driverRoutes} hiddenDriverIds={hiddenDriverIds} />

        {/* Interactive Distance Ruler */}
        <MapMeasureTool />

        {/* Route Playback Simulator */}
        <RoutePlaybackControl driverRoutes={driverRoutes} hiddenDriverIds={hiddenDriverIds} />

        {/* Traffic Delay Simulator */}
        <TrafficDelaySimulator driverRoutes={driverRoutes} hiddenDriverIds={hiddenDriverIds} />
      </MapContainer>

      {/* Top-Right Floating Map Toolbar */}
      <div className="absolute top-4 right-4 z-[400] flex flex-wrap items-center gap-2">
        {!driverMode && (
          <button
            type="button"
            onClick={onTogglePinMode}
            className={`inline-flex items-center gap-1.5 rounded-xl px-3 py-2 text-xs font-semibold shadow-lg backdrop-blur-md border transition-all cursor-pointer ${
              pinMode
                ? 'bg-emerald-500 text-slate-950 border-emerald-400'
                : 'bg-slate-900/90 text-slate-100 border-slate-700/80 hover:bg-slate-800'
            }`}
          >
            <MapPinPlus className="w-3.5 h-3.5" />
            {pinMode ? 'Click Map to Drop Pin (On)' : 'Drop Pin Mode'}
          </button>
        )}

        {originalPolyline.length > 1 && (
          <button
            type="button"
            onClick={() => setShowOriginal((prev) => !prev)}
            aria-pressed={showOriginal}
            className={`inline-flex items-center gap-1.5 rounded-xl px-3 py-2 text-xs font-semibold shadow-lg backdrop-blur-md border transition-all cursor-pointer ${
              showOriginal
                ? 'bg-slate-600 text-white border-slate-400'
                : 'bg-slate-900/90 text-slate-200 border-slate-700/80 hover:bg-slate-800'
            }`}
          >
            {showOriginal ? <Eye className="w-3.5 h-3.5" /> : <EyeOff className="w-3.5 h-3.5" />}
            Show Unoptimized Path
          </button>
        )}

        <button
          type="button"
          onClick={() => setTileKey((prev) => (prev === 'voyager' ? 'osm' : 'voyager'))}
          className="inline-flex items-center gap-1.5 rounded-xl bg-slate-900/90 hover:bg-slate-800 text-slate-200 border border-slate-700/80 px-3 py-2 text-xs font-semibold shadow-lg backdrop-blur-md transition-all cursor-pointer"
          title="Switch map tile style"
        >
          <Layers className="w-3.5 h-3.5 text-sky-400" />
          {tile.name}
        </button>

        <>
          <MapLayerSwitcher tileLayerId={tileLayerId} onChange={handleLayerChange} />
          {activeStops.length > 0 && (
            <button
              type="button"
              onClick={() => setFitNonce((n) => n + 1)}
              className="inline-flex items-center gap-1.5 rounded-xl bg-slate-900/90 hover:bg-slate-800 text-slate-200 border border-slate-700/80 px-3 py-2 text-xs font-semibold shadow-lg backdrop-blur-md transition-all cursor-pointer"
              title="Fit all stops in view"
            >
              <Crosshair className="w-3.5 h-3.5 text-emerald-400" />
              Fit
            </button>
          )}
        </>
      </div>

      {/* Bottom-Left Map Legend */}
      <div className="absolute bottom-5 left-4 z-[400] hidden sm:flex items-center gap-3 rounded-xl bg-slate-900/90 border border-slate-700/80 px-3.5 py-2 text-[11px] text-slate-200 shadow-lg backdrop-blur-md">
        <span className="inline-flex items-center gap-1.5">
          <span className="w-3 h-3 rounded-full bg-emerald-500 border border-white inline-block" />
          Depot (D)
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="w-3 h-3 rounded-full bg-sky-500 border border-white inline-block" />
          Delivery Stop
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="w-4 h-1 rounded bg-emerald-400 inline-block" />
          Road Route
        </span>
        {showOriginal && (
          <span className="inline-flex items-center gap-1.5">
            <span className="w-4 border-t-2 border-dashed border-slate-400 inline-block" />
            Unoptimized Path
          </span>
        )}
      </div>
    </div>
  );
}
