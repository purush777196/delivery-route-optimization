import { useCallback, useEffect, useState } from 'react';
import {
  AlertCircle,
  History,
  Loader2,
  RotateCcw,
  Route,
  Truck,
  Zap,
} from 'lucide-react';
import MapView from './components/MapView';
import StopList from './components/StopList';
import RouteStats from './components/RouteStats';
import HistoryDrawer from './components/HistoryDrawer';
import {
  deleteRoute,
  fetchRouteById,
  fetchRoutes,
  optimizeRoute,
  reverseGeocode,
  saveRoute,
} from './services/api';

const DEMO_STOPS = [
  {
    id: 'demo-1',
    label: 'Ferry Building Depot',
    address: '1 Ferry Building, San Francisco, CA',
    lat: 37.7955,
    lng: -122.3937,
    isDepot: true,
  },
  {
    id: 'demo-2',
    label: 'Golden Gate Overlook',
    address: 'Langdon Ct, San Francisco, CA',
    lat: 37.8016,
    lng: -122.4754,
    isDepot: false,
  },
  {
    id: 'demo-3',
    label: 'Mission Dolores Park',
    address: '19th & Dolores St, San Francisco, CA',
    lat: 37.7596,
    lng: -122.4269,
    isDepot: false,
  },
  {
    id: 'demo-4',
    label: 'Fisherman’s Wharf',
    address: 'Jefferson St, San Francisco, CA',
    lat: 37.808,
    lng: -122.4177,
    isDepot: false,
  },
  {
    id: 'demo-5',
    label: 'Chase Center',
    address: '1 Warriors Way, San Francisco, CA',
    lat: 37.768,
    lng: -122.3877,
    isDepot: false,
  },
  {
    id: 'demo-6',
    label: 'Twin Peaks Hub',
    address: '501 Twin Peaks Blvd, San Francisco, CA',
    lat: 37.7544,
    lng: -122.4477,
    isDepot: false,
  },
];

function makeId() {
  return `stop-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
}

export default function App() {
  const [stops, setStops] = useState(DEMO_STOPS);
  const [originalStopsSnapshot, setOriginalStopsSnapshot] = useState(DEMO_STOPS);
  const [optimizedRoute, setOptimizedRoute] = useState(null);
  const [focusedStop, setFocusedStop] = useState(null);

  const [roundTrip, setRoundTrip] = useState(true);
  const [optimizeBy, setOptimizeBy] = useState('duration');
  const [pinMode, setPinMode] = useState(false);

  const [optimizing, setOptimizing] = useState(false);
  const [saving, setSaving] = useState(false);
  const [justSaved, setJustSaved] = useState(false);
  const [error, setError] = useState('');

  const [historyOpen, setHistoryOpen] = useState(false);
  const [savedRoutes, setSavedRoutes] = useState([]);
  const [historyLoading, setHistoryLoading] = useState(false);

  const loadHistory = useCallback(async () => {
    setHistoryLoading(true);
    try {
      const list = await fetchRoutes();
      setSavedRoutes(list);
    } catch {
      // Ignore silent background history error until drawer is opened
    } finally {
      setHistoryLoading(false);
    }
  }, []);

  useEffect(() => {
    loadHistory();
  }, [loadHistory]);

  const invalidateOptimization = () => {
    setOptimizedRoute(null);
    setJustSaved(false);
    setError('');
  };

  const handleAddStop = (stopInput) => {
    invalidateOptimization();
    setStops((prev) => {
      const isFirst = prev.length === 0;
      const next = [
        ...prev.map((s) => ({ ...s, legDistanceKm: 0, legDurationMin: 0 })),
        {
          id: makeId(),
          label: stopInput.label,
          address: stopInput.address || '',
          lat: Number(stopInput.lat),
          lng: Number(stopInput.lng),
          isDepot: isFirst,
          legDistanceKm: 0,
          legDurationMin: 0,
        },
      ];
      setOriginalStopsSnapshot(next);
      return next;
    });
  };

  const handleMapClick = async (lat, lng) => {
    const tempId = makeId();
    const fallbackLabel = `Map Pin (${lat.toFixed(4)}, ${lng.toFixed(4)})`;

    invalidateOptimization();
    setStops((prev) => {
      const isFirst = prev.length === 0;
      const next = [
        ...prev.map((s) => ({ ...s, legDistanceKm: 0, legDurationMin: 0 })),
        {
          id: tempId,
          label: fallbackLabel,
          address: 'Resolving street address...',
          lat,
          lng,
          isDepot: isFirst,
          legDistanceKm: 0,
          legDurationMin: 0,
        },
      ];
      setOriginalStopsSnapshot(next);
      return next;
    });

    try {
      const info = await reverseGeocode(lat, lng);
      setStops((prev) =>
        prev.map((s) =>
          s.id === tempId
            ? { ...s, label: info.label || fallbackLabel, address: info.address || '' }
            : s
        )
      );
    } catch {
      setStops((prev) =>
        prev.map((s) =>
          s.id === tempId ? { ...s, address: `${lat.toFixed(5)}, ${lng.toFixed(5)}` } : s
        )
      );
    }
  };

  const handleRemoveStop = (id) => {
    invalidateOptimization();
    setStops((prev) => {
      const filtered = prev
        .filter((s) => s.id !== id)
        .map((s) => ({ ...s, legDistanceKm: 0, legDurationMin: 0 }));
      if (filtered.length > 0 && !filtered.some((s) => s.isDepot)) {
        filtered[0].isDepot = true;
      }
      setOriginalStopsSnapshot(filtered);
      return filtered;
    });
  };

  const handleSetDepot = (id) => {
    invalidateOptimization();
    setStops((prev) => {
      const target = prev.find((s) => s.id === id);
      if (!target) return prev;
      const reordered = [
        { ...target, isDepot: true, legDistanceKm: 0, legDurationMin: 0 },
        ...prev
          .filter((s) => s.id !== id)
          .map((s) => ({ ...s, isDepot: false, legDistanceKm: 0, legDurationMin: 0 })),
      ];
      setOriginalStopsSnapshot(reordered);
      return reordered;
    });
  };

  const handleMoveStop = (index, direction) => {
    const targetIdx = index + direction;
    if (targetIdx < 0 || targetIdx >= stops.length) return;
    if (stops[targetIdx]?.isDepot) return;

    invalidateOptimization();
    setStops((prev) => {
      const copy = prev.map((s) => ({ ...s, legDistanceKm: 0, legDurationMin: 0 }));
      const [moved] = copy.splice(index, 1);
      copy.splice(targetIdx, 0, moved);
      setOriginalStopsSnapshot(copy);
      return copy;
    });
  };

  const handleLoadDemo = () => {
    invalidateOptimization();
    const freshDemo = DEMO_STOPS.map((s) => ({ ...s, id: makeId() }));
    setStops(freshDemo);
    setOriginalStopsSnapshot(freshDemo);
  };

  const handleClearStops = () => {
    invalidateOptimization();
    setStops([]);
    setOriginalStopsSnapshot([]);
  };

  const handleOptimize = async () => {
    if (stops.length < 2) {
      setError('Add at least 2 stops (1 Depot and 1 Delivery) to optimize.');
      return;
    }

    setError('');
    setOptimizing(true);
    setJustSaved(false);
    setOriginalStopsSnapshot(stops);

    try {
      const result = await optimizeRoute({
        stops,
        roundTrip,
        useRoadMatrix: true,
        optimizeBy,
      });

      const updatedStops = result.stops.map((s) => ({
        ...s,
        id: s.id || makeId(),
      }));

      setStops(updatedStops);
      setOptimizedRoute({
        ...result,
        stops: updatedStops,
      });
    } catch (err) {
      setError(err.message || 'Optimization failed.');
    } finally {
      setOptimizing(false);
    }
  };

  const handleSaveRoute = async (customName) => {
    if (!optimizedRoute) return;
    setSaving(true);
    setError('');
    try {
      await saveRoute({
        ...optimizedRoute,
        name: customName || optimizedRoute.name,
      });
      setJustSaved(true);
      await loadHistory();
    } catch (err) {
      setError(err.message || 'Failed to save route.');
    } finally {
      setSaving(false);
    }
  };

  const handleLoadSavedRoute = async (id) => {
    setError('');
    try {
      const loaded = await fetchRouteById(id);
      if (!loaded) return;
      const hydratedStops = loaded.stops.map((s) => ({
        ...s,
        id: makeId(),
      }));
      setStops(hydratedStops);
      setOriginalStopsSnapshot(hydratedStops);
      setRoundTrip(loaded.roundTrip);
      setOptimizedRoute({
        ...loaded,
        stops: hydratedStops,
      });
      setJustSaved(true);
      setHistoryOpen(false);
    } catch (err) {
      setError(err.message || 'Failed to load route.');
    }
  };

  const handleDeleteSavedRoute = async (id) => {
    try {
      await deleteRoute(id);
      setSavedRoutes((prev) => prev.filter((r) => r.id !== id));
    } catch (err) {
      setError(err.message || 'Failed to delete route.');
    }
  };

  return (
    <div className="h-screen w-screen overflow-hidden flex flex-col lg:flex-row bg-slate-950 text-slate-100">
      {/* Left Control Sidebar */}
      <aside className="w-full lg:w-[430px] xl:w-[460px] shrink-0 h-[52vh] lg:h-full flex flex-col border-b lg:border-b-0 lg:border-r border-slate-800/90 bg-slate-950 z-10">
        {/* Brand Header */}
        <header className="px-5 py-3.5 border-b border-slate-800/90 flex items-center justify-between bg-slate-900/40">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-emerald-400 to-teal-600 flex items-center justify-center shadow-lg shadow-emerald-500/20">
              <Truck className="w-5 h-5 text-slate-950" />
            </div>
            <div>
              <h1 className="text-sm font-extrabold tracking-tight text-slate-100">
                RouteFlow Optimizer
              </h1>
              <p className="text-[11px] text-slate-400">
                OSRM + OpenStreetMap · Zero-Cost TSP
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={() => {
              setHistoryOpen(true);
              loadHistory();
            }}
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-700/80 bg-slate-900 hover:bg-slate-800 px-3 py-1.5 text-xs font-semibold text-slate-200 transition-colors cursor-pointer"
          >
            <History className="w-3.5 h-3.5 text-emerald-400" />
            History
            {savedRoutes.length > 0 && (
              <span className="rounded-full bg-emerald-500/20 px-1.5 py-0.5 text-[10px] font-bold text-emerald-300">
                {savedRoutes.length}
              </span>
            )}
          </button>
        </header>

        {/* Scrollable Workspace */}
        <div className="flex-1 overflow-y-auto p-4 space-y-4">
          {error && (
            <div className="rounded-xl border border-rose-500/40 bg-rose-500/10 px-3.5 py-2.5 text-xs text-rose-200 flex items-start gap-2">
              <AlertCircle className="w-4 h-4 text-rose-400 shrink-0 mt-0.5" />
              <span>{error}</span>
            </div>
          )}

          {/* Optimization Settings + Primary CTA */}
          <div className="rounded-2xl border border-slate-800 bg-slate-900/60 p-3.5 space-y-3">
            <div className="grid grid-cols-2 gap-2 text-xs">
              <button
                type="button"
                onClick={() => {
                  setRoundTrip((prev) => !prev);
                  invalidateOptimization();
                }}
                className={`flex items-center justify-center gap-1.5 rounded-xl px-2.5 py-2 font-medium border transition-colors cursor-pointer ${
                  roundTrip
                    ? 'bg-emerald-500/15 border-emerald-500/40 text-emerald-300'
                    : 'bg-slate-950/70 border-slate-800 text-slate-400 hover:text-slate-200'
                }`}
              >
                <RotateCcw className="w-3.5 h-3.5" />
                {roundTrip ? 'Round Trip: On' : 'One-Way Route'}
              </button>

              <button
                type="button"
                onClick={() => {
                  setOptimizeBy((prev) => (prev === 'duration' ? 'distance' : 'duration'));
                  invalidateOptimization();
                }}
                className="flex items-center justify-center gap-1.5 rounded-xl px-2.5 py-2 font-medium border bg-slate-950/70 border-slate-800 text-slate-300 hover:border-slate-700 transition-colors cursor-pointer"
              >
                <Route className="w-3.5 h-3.5 text-sky-400" />
                {optimizeBy === 'duration' ? 'Goal: Fastest ETA' : 'Goal: Shortest Km'}
              </button>
            </div>

            <button
              type="button"
              onClick={handleOptimize}
              disabled={optimizing || stops.length < 2}
              className="w-full rounded-xl bg-gradient-to-r from-emerald-500 to-teal-500 hover:from-emerald-400 hover:to-teal-400 disabled:opacity-45 disabled:pointer-events-none py-2.5 px-4 text-sm font-bold text-slate-950 shadow-lg shadow-emerald-500/20 flex items-center justify-center gap-2 transition-all cursor-pointer"
            >
              {optimizing ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" />
                  Calculating Optimal Road Route...
                </>
              ) : (
                <>
                  <Zap className="w-4 h-4" />
                  Optimize Route ({stops.length} Stops)
                </>
              )}
            </button>
          </div>

          {/* Route Stats & Savings */}
          <RouteStats
            optimizedRoute={optimizedRoute}
            onSaveRoute={handleSaveRoute}
            saving={saving}
            justSaved={justSaved}
          />

          {/* Stop Search & Sequence List */}
          <StopList
            stops={stops}
            optimizedStopOrder={Boolean(optimizedRoute)}
            onAddStop={handleAddStop}
            onRemoveStop={handleRemoveStop}
            onSetDepot={handleSetDepot}
            onMoveStop={handleMoveStop}
            onFocusStop={setFocusedStop}
            onLoadDemo={handleLoadDemo}
            onClearStops={handleClearStops}
          />
        </div>
      </aside>

      {/* Right Interactive Map Pane */}
      <main className="flex-1 h-[48vh] lg:h-full relative">
        <MapView
          stops={stops}
          originalStops={originalStopsSnapshot}
          optimizedRoute={optimizedRoute}
          focusedStop={focusedStop}
          pinMode={pinMode}
          onTogglePinMode={() => setPinMode((prev) => !prev)}
          onMapClick={handleMapClick}
          onSetDepot={handleSetDepot}
          onRemoveStop={handleRemoveStop}
        />
      </main>

      {/* Saved Routes History Drawer */}
      <HistoryDrawer
        open={historyOpen}
        onClose={() => setHistoryOpen(false)}
        routes={savedRoutes}
        loading={historyLoading}
        onLoadRoute={handleLoadSavedRoute}
        onDeleteRoute={handleDeleteSavedRoute}
      />
    </div>
  );
}
