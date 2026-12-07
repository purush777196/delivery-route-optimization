import { useState } from 'react';
import {
  BookmarkPlus,
  Check,
  ChevronDown,
  ChevronUp,
  Clock,
  Download,
  Navigation,
  Route,
  Sparkles,
  TrendingDown,
} from 'lucide-react';

export function formatDuration(minutes) {
  const mins = Math.round(Number(minutes) || 0);
  if (mins < 60) return `${mins} min`;
  const hrs = Math.floor(mins / 60);
  const rem = mins % 60;
  return rem > 0 ? `${hrs}h ${rem}m` : `${hrs}h`;
}

export default function RouteStats({
  optimizedRoute,
  onSaveRoute,
  saving,
  justSaved,
}) {
  const [routeName, setRouteName] = useState('');
  const [showLegs, setShowLegs] = useState(false);

  if (!optimizedRoute) {
    return (
      <div className="rounded-2xl border border-slate-800/90 bg-slate-900/70 p-4 text-sm text-slate-400">
        <div className="flex items-center gap-2.5 text-slate-200 font-medium mb-1">
          <Route className="w-4 h-4 text-emerald-400" />
          Ready to Optimize
        </div>
        <p className="text-xs leading-relaxed text-slate-400">
          Add at least 2 stops (1 Depot + 1 Delivery) via search, map click, or the demo preset,
          then click <span className="text-emerald-400 font-medium">Optimize Route</span>.
        </p>
      </div>
    );
  }

  const handleSave = (e) => {
    e.preventDefault();
    onSaveRoute(routeName.trim() || optimizedRoute.name);
  };

  const handleExportCsv = () => {
    const header = 'Order,Role,Label,Address,Latitude,Longitude,Leg Distance (km),Leg ETA (min)\n';
    const rows = optimizedRoute.stops
      .map((s, idx) => {
        const escapeCsv = (val) => `"${String(val ?? '').replace(/"/g, '""')}"`;
        return [
          idx + 1,
          s.isDepot ? 'Depot' : 'Stop',
          escapeCsv(s.label),
          escapeCsv(s.address),
          s.lat,
          s.lng,
          s.legDistanceKm ?? 0,
          s.legDurationMin ?? 0,
        ].join(',');
      })
      .join('\n');

    const blob = new Blob([header + rows], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `${(optimizedRoute.name || 'delivery-route').toLowerCase().replace(/[^a-z0-9]+/g, '-')}.csv`;
    link.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-3">
      {/* KPI Cards */}
      <div className="grid grid-cols-3 gap-2">
        <div className="rounded-xl border border-slate-800 bg-slate-900/90 p-3">
          <div className="flex items-center gap-1.5 text-[11px] font-medium text-slate-400 uppercase tracking-wider">
            <Navigation className="w-3.5 h-3.5 text-sky-400" />
            Distance
          </div>
          <div className="mt-1 text-lg font-bold text-slate-100">
            {optimizedRoute.totalDistanceKm} <span className="text-xs font-normal text-slate-400">km</span>
          </div>
          {optimizedRoute.unoptimizedDistanceKm > optimizedRoute.totalDistanceKm && (
            <div className="text-[11px] text-slate-500 line-through">
              {optimizedRoute.unoptimizedDistanceKm} km
            </div>
          )}
        </div>

        <div className="rounded-xl border border-slate-800 bg-slate-900/90 p-3">
          <div className="flex items-center gap-1.5 text-[11px] font-medium text-slate-400 uppercase tracking-wider">
            <Clock className="w-3.5 h-3.5 text-amber-400" />
            Est. ETA
          </div>
          <div className="mt-1 text-lg font-bold text-slate-100">
            {formatDuration(optimizedRoute.totalDurationMin)}
          </div>
          <div className="text-[11px] text-slate-400">
            {optimizedRoute.roundTrip ? 'Round trip' : 'One-way'}
          </div>
        </div>

        <div className="rounded-xl border border-emerald-500/30 bg-emerald-500/10 p-3">
          <div className="flex items-center gap-1.5 text-[11px] font-medium text-emerald-300 uppercase tracking-wider">
            <TrendingDown className="w-3.5 h-3.5 text-emerald-400" />
            Saved
          </div>
          <div className="mt-1 text-lg font-bold text-emerald-300">
            {optimizedRoute.savingsPercent}%
          </div>
          <div className="text-[11px] text-emerald-400/90">
            -{optimizedRoute.savingsKm} km
          </div>
        </div>
      </div>

      {/* Routing source & Save form */}
      <div className="rounded-xl border border-slate-800 bg-slate-900/70 p-3 space-y-2.5">
        <div className="flex items-center justify-between text-xs">
          <span className="inline-flex items-center gap-1.5 text-slate-300">
            <Sparkles className="w-3.5 h-3.5 text-emerald-400" />
            {optimizedRoute.routingSource === 'osrm'
              ? 'OSRM Live Road Network'
              : 'Haversine Fallback Estimate'}
          </span>
          <button
            type="button"
            onClick={handleExportCsv}
            className="inline-flex items-center gap-1 text-xs text-sky-400 hover:text-sky-300 transition-colors cursor-pointer"
            title="Download driver manifest CSV"
          >
            <Download className="w-3.5 h-3.5" />
            Export CSV
          </button>
        </div>

        <form onSubmit={handleSave} className="flex gap-2">
          <input
            type="text"
            value={routeName}
            onChange={(e) => setRouteName(e.target.value)}
            placeholder={optimizedRoute.name || 'Name this route...'}
            className="flex-1 min-w-0 rounded-lg border border-slate-700/80 bg-slate-950/80 px-2.5 py-1.5 text-xs text-slate-100 placeholder:text-slate-500 focus:border-emerald-500 focus:outline-none"
          />
          <button
            type="submit"
            disabled={saving}
            className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition-all cursor-pointer ${
              justSaved
                ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/40'
                : 'bg-slate-800 hover:bg-slate-700 text-slate-100 border border-slate-700'
            }`}
          >
            {justSaved ? (
              <>
                <Check className="w-3.5 h-3.5" />
                Saved
              </>
            ) : (
              <>
                <BookmarkPlus className="w-3.5 h-3.5 text-emerald-400" />
                {saving ? 'Saving...' : 'Save'}
              </>
            )}
          </button>
        </form>

        {/* Leg-by-leg breakdown toggle */}
        {optimizedRoute.legs?.length > 0 && (
          <div className="pt-1 border-t border-slate-800/80">
            <button
              type="button"
              onClick={() => setShowLegs((prev) => !prev)}
              className="flex w-full items-center justify-between text-xs font-medium text-slate-400 hover:text-slate-200 transition-colors cursor-pointer"
            >
              <span>Leg-by-Leg Breakdown ({optimizedRoute.legs.length} legs)</span>
              {showLegs ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
            </button>

            {showLegs && (
              <div className="mt-2 max-h-40 overflow-y-auto space-y-1.5 pr-1">
                {optimizedRoute.legs.map((leg, i) => (
                  <div
                    key={`${leg.fromLabel}-${leg.toLabel}-${i}`}
                    className="flex items-center justify-between rounded-lg bg-slate-950/60 px-2.5 py-1.5 text-[11px]"
                  >
                    <span className="truncate text-slate-300 pr-2">
                      <span className="text-slate-500 mr-1">{i + 1}.</span>
                      {leg.fromLabel} → {leg.toLabel}
                    </span>
                    <span className="shrink-0 font-medium text-slate-400">
                      {leg.distanceKm} km · {formatDuration(leg.durationMin)}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
