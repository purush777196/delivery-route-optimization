import { useState, useCallback } from 'react';
import { useMap, useMapEvents } from 'react-leaflet';
import { Polyline, CircleMarker } from 'react-leaflet';
import { Ruler, Undo2, Trash2, X } from 'lucide-react';
import { calculatePolylineStats } from '../utils/mapMeasure';

function MeasureLayer({ points, onUndo, onClear }) {
  const map = useMap();
  const stats = calculatePolylineStats(points);

  useMapEvents({
    click(e) {
      if (points.length === 0) return;
    },
  });

  return (
    <>
      {points.length >= 2 && (
        <Polyline
          positions={points.map((p) => [Number(p.lat), Number(p.lng)])}
          pathOptions={{
            color: '#6366f1',
            weight: 2,
            opacity: 0.85,
            dashArray: '8, 6',
            lineCap: 'round',
            lineJoin: 'round',
            interactive: false,
          }}
        />
      )}
      {points.map((pt, idx) => (
        <CircleMarker
          key={idx}
          center={[Number(pt.lat), Number(pt.lng)]}
          radius={idx === points.length - 1 ? 6 : 4}
          pathOptions={{
            color: '#ffffff',
            weight: 2,
            fillColor: '#6366f1',
            fillOpacity: 1,
            interactive: false,
          }}
        />
      ))}
    </>
  );
}

export default function MapMeasureTool() {
  const [isActive, setIsActive] = useState(false);
  const [points, setPoints] = useState([]);
  const map = useMap();

  const handleMapClick = useCallback(
    (e) => {
      if (!isActive) return;
      setPoints((prev) => [...prev, { lat: e.latlng.lat, lng: e.latlng.lng }]);
    },
    [isActive]
  );

  useMapEvents({
    click: handleMapClick,
  });

  const undo = () => {
    setPoints((prev) => prev.slice(0, -1));
  };

  const clear = () => {
    setPoints([]);
  };

  const stats = calculatePolylineStats(points);

  return (
    <>
      {isActive && points.length > 0 && (
        <MeasureLayer points={points} onUndo={undo} onClear={clear} />
      )}

      <button
        type="button"
        onClick={() => setIsActive((prev) => !prev)}
        className={`absolute top-4 left-4 z-[1000] inline-flex items-center gap-1.5 rounded-xl px-3 py-2 text-xs font-semibold shadow-lg backdrop-blur-md border transition-all cursor-pointer ${
          isActive
            ? 'bg-indigo-500/20 text-indigo-300 border-indigo-500/40'
            : 'bg-slate-900/90 text-slate-100 border-slate-700/80 hover:bg-slate-800'
        }`}
        title="Toggle distance ruler"
      >
        <Ruler className="w-3.5 h-3.5" />
        Measure
      </button>

      {isActive && (
        <div className="absolute top-14 left-4 z-[1000] animate-slide-down">
          <div className="rounded-xl bg-slate-900/95 border border-slate-700/80 shadow-xl backdrop-blur-md p-2.5 flex items-center gap-2 min-w-[220px]">
            <div className="inline-flex items-center gap-1 text-[11px] text-indigo-300 font-mono">
              <Ruler className="w-3 h-3" />
              {points.length} pts
            </div>
            <div className="w-px h-4 bg-slate-700/60" />
            <div className="inline-flex items-center gap-1 text-[11px] text-slate-200 font-mono">
              {stats.totalDistanceKm} km
            </div>
            <div className="w-px h-4 bg-slate-700/60" />
            <div className="inline-flex items-center gap-1 text-[11px] text-slate-400 font-mono">
              ~{stats.estimatedDriveMin} min
            </div>
            {points.length > 0 && (
              <>
                <div className="w-px h-4 bg-slate-700/60" />
                <button
                  type="button"
                  onClick={undo}
                  disabled={points.length === 0}
                  className="inline-flex items-center gap-1 px-2 py-1 rounded-lg text-[10px] text-slate-300 hover:text-slate-100 hover:bg-slate-800 transition-colors cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
                  title="Undo last point"
                >
                  <Undo2 className="w-3 h-3" />
                </button>
                <button
                  type="button"
                  onClick={clear}
                  className="inline-flex items-center gap-1 px-2 py-1 rounded-lg text-[10px] text-slate-300 hover:text-rose-300 hover:bg-slate-800 transition-colors cursor-pointer"
                  title="Clear all points"
                >
                  <Trash2 className="w-3 h-3" />
                </button>
              </>
            )}
            <button
              type="button"
              onClick={() => setIsActive(false)}
              className="ml-auto inline-flex items-center gap-1 px-2 py-1 rounded-lg text-[10px] text-slate-300 hover:text-slate-100 hover:bg-slate-800 transition-colors cursor-pointer"
              title="Exit measure mode"
            >
              <X className="w-3 h-3" />
            </button>
          </div>
        </div>
      )}
    </>
  );
}