import { Clock, History, Navigation, Trash2, TrendingDown, X } from 'lucide-react';
import { formatDuration } from './RouteStats';

export default function HistoryDrawer({
  open,
  onClose,
  routes,
  loading,
  onLoadRoute,
  onDeleteRoute,
}) {
  if (!open) return null;

  return (
    <div className="fixed inset-0 z-50 flex justify-end bg-slate-950/70 backdrop-blur-xs">
      <div className="w-full max-w-md bg-slate-900 border-l border-slate-800 h-full flex flex-col shadow-2xl">
        {/* Header */}
        <div className="flex items-center justify-between px-5 py-4 border-b border-slate-800">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-lg bg-emerald-500/15 border border-emerald-500/30 flex items-center justify-center">
              <History className="w-4 h-4 text-emerald-400" />
            </div>
            <div>
              <h2 className="text-sm font-bold text-slate-100">Saved Route History</h2>
              <p className="text-[11px] text-slate-400">Stored locally in SQLite</p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg text-slate-400 hover:text-slate-100 hover:bg-slate-800 transition-colors cursor-pointer"
            aria-label="Close history"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto p-4 space-y-3">
          {loading ? (
            <div className="text-center py-12 text-xs text-slate-400">Loading saved routes...</div>
          ) : routes.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-slate-800 p-8 text-center">
              <History className="w-8 h-8 text-slate-600 mx-auto mb-2" />
              <p className="text-sm font-medium text-slate-300">No saved routes yet</p>
              <p className="text-xs text-slate-500 mt-1">
                Optimize a route and click Save to keep it here for future dispatch.
              </p>
            </div>
          ) : (
            routes.map((route) => (
              <div
                key={route.id}
                className="rounded-xl border border-slate-800 bg-slate-950/60 p-3.5 hover:border-slate-700 transition-colors"
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <h3 className="text-sm font-semibold text-slate-100 truncate">{route.name}</h3>
                    <p className="text-[11px] text-slate-500 mt-0.5">
                      {route.stopCount} stops
                      {route.numDrivers > 1 ? ` · ${route.numDrivers} drivers` : ''} ·{' '}
                      {route.roundTrip ? 'Round Trip' : 'One-Way'} ·{' '}
                      {new Date(`${route.createdAt}Z`).toLocaleString()}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => onDeleteRoute(route.id)}
                    className="p-1.5 rounded-lg text-slate-500 hover:text-rose-400 hover:bg-rose-500/10 transition-colors cursor-pointer"
                    title="Delete route"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>

                <div className="mt-3 flex flex-wrap items-center gap-2 text-xs">
                  <span className="inline-flex items-center gap-1 rounded-md bg-slate-900 px-2 py-1 text-slate-300 border border-slate-800">
                    <Navigation className="w-3 h-3 text-sky-400" />
                    {route.totalDistanceKm} km
                  </span>
                  <span className="inline-flex items-center gap-1 rounded-md bg-slate-900 px-2 py-1 text-slate-300 border border-slate-800">
                    <Clock className="w-3 h-3 text-amber-400" />
                    {formatDuration(route.totalDurationMin)}
                  </span>
                  {route.savingsPercent > 0 && (
                    <span className="inline-flex items-center gap-1 rounded-md bg-emerald-500/10 px-2 py-1 text-emerald-300 border border-emerald-500/25">
                      <TrendingDown className="w-3 h-3" />
                      {route.savingsPercent}% saved
                    </span>
                  )}
                </div>

                <button
                  type="button"
                  onClick={() => onLoadRoute(route.id)}
                  className="mt-3 w-full rounded-lg bg-slate-800 hover:bg-emerald-500 hover:text-slate-950 py-1.5 text-xs font-semibold text-slate-200 transition-colors cursor-pointer"
                >
                  Load Route onto Map
                </button>
              </div>
            ))
          )}
        </div>
      </div>
    </div>
  );
}
