import {
  AlertTriangle,
  CheckCircle2,
  Clock,
  Navigation,
  Pause,
  Play,
  RotateCcw,
  Scale,
  SkipForward,
  Truck,
  X,
} from 'lucide-react';
import { formatDuration } from './RouteStats';
import PreTripChecklistModal from './PreTripChecklistModal';
import StopPodTracker from './StopPodTracker';
import { usePreTripChecklist } from '../hooks/usePreTripChecklist';
import { StopTagBadges } from './StopTagSelector';

export default function DriverPanel({
  optimizedRoute,
  selectedDriverIndex,
  onSelectDriver,
  onUpdateStopStatus,
  onFocusStop,
  simPlaying,
  simProgress,
  simSpeed,
  upcomingStopKey,
  onToggleSimPlay,
  onResetSim,
  onChangeSimSpeed,
  onExitDriverMode,
  driverRoster = [],
  getDriverByIndex = (i) => ({ name: `Driver ${i + 1}`, phone: '' }),
}) {
  if (!optimizedRoute) return null;

  const { getChecklist, toggleItem, setNotes, resetChecklist } = usePreTripChecklist();

  const drivers = optimizedRoute.drivers?.length
    ? optimizedRoute.drivers
    : [
        {
          driverIndex: 0,
          name: 'Driver 1',
          color: '#10b981',
          totalDistanceKm: optimizedRoute.totalDistanceKm,
          totalDurationMin: optimizedRoute.totalDurationMin,
          totalWeightKg: optimizedRoute.totalWeightKg ?? 0,
          maxCapacityKg: optimizedRoute.maxCapacityKg ?? 50,
          capacityWarning: Boolean(optimizedRoute.capacityWarning),
          stops: optimizedRoute.stops || [],
        },
      ];

  const activeDriver =
    drivers.find((d) => d.driverIndex === selectedDriverIndex) || drivers[0];

  const rosterDriver = getDriverByIndex(selectedDriverIndex);
  const displayName = rosterDriver?.name || activeDriver.name;
  const displayPhone = rosterDriver?.phone;

  const checklist = getChecklist(activeDriver.driverIndex);

  const driverStops = activeDriver?.stops || [];
  const deliveryStops = driverStops.filter((s) => !s.isDepot);
  const deliveredCount = deliveryStops.filter((s) => s.status === 'Delivered').length;
  const skippedCount = deliveryStops.filter((s) => s.status === 'Skipped').length;
  const completedCount = deliveredCount + skippedCount;
  const progressPercent =
    deliveryStops.length > 0
      ? Math.round((completedCount / deliveryStops.length) * 100)
      : 0;

  const firstPendingStop = deliveryStops.find(
    (s) => !s.status || s.status === 'Pending'
  );

  return (
    <div className="flex flex-col h-full">
      {/* Driver Mode Header Banner */}
      <div className="px-4 py-3 border-b border-slate-800 bg-gradient-to-r from-emerald-950/60 via-slate-900 to-slate-900 flex items-center justify-between">
        <div className="flex items-center gap-2.5">
          <div className="w-8 h-8 rounded-lg bg-emerald-500 flex items-center justify-center text-slate-950">
            <Truck className="w-4 h-4" />
          </div>
          <div>
            <h2 className="text-xs font-bold uppercase tracking-wider text-emerald-300">
              Driver Mode Active
            </h2>
            <p className="text-[11px] text-slate-400">
              Live Checklist &amp; Route Playback
            </p>
          </div>
        </div>
        <button
          type="button"
          onClick={onExitDriverMode}
          className="inline-flex items-center gap-1 rounded-lg border border-slate-700 bg-slate-900 hover:bg-slate-800 px-2.5 py-1.5 text-xs font-medium text-slate-200 transition-colors cursor-pointer"
        >
          <X className="w-3.5 h-3.5" />
          Exit
        </button>
      </div>

      {/* Pre-Trip Checklist Modal */}
      <PreTripChecklistModal
        driverId={activeDriver.driverIndex}
        driverName={displayName}
        checklist={checklist}
        onToggleItem={toggleItem}
        onSetNotes={setNotes}
        onReset={resetChecklist}
      />

      {/* Driver Selector Tabs (Multi-driver) */}
      {drivers.length > 1 && (
        <div className="px-4 py-2.5 border-b border-slate-800/80 flex gap-1.5 overflow-x-auto bg-slate-950/60">
          {drivers.map((d) => {
            const active = d.driverIndex === activeDriver.driverIndex;
            return (
              <button
                key={d.driverIndex}
                type="button"
                onClick={() => onSelectDriver(d.driverIndex)}
                className={`shrink-0 inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-xs font-semibold border transition-all cursor-pointer ${
                  active
                    ? 'bg-slate-800 border-emerald-500/60 text-slate-100'
                    : 'bg-slate-900/60 border-slate-800 text-slate-400 hover:text-slate-200'
                }`}
              >
                <span
                  className="w-2.5 h-2.5 rounded-full"
                  style={{ backgroundColor: d.color }}
                />
                {d.name}
              </button>
            );
          })}
        </div>
      )}

      <div className="flex-1 overflow-y-auto p-4 space-y-4">
        {/* Active Driver Summary & Capacity */}
        <div className="rounded-2xl border border-slate-800 bg-slate-900/80 p-3.5 space-y-3">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <span
                className="w-3 h-3 rounded-full"
                style={{ backgroundColor: activeDriver.color || '#10b981' }}
              />
              <span className="text-sm font-bold text-slate-100">
                {displayName}
              </span>
              {displayPhone && (
                <span className="text-xs text-slate-400 font-normal ml-1">
                  ({displayPhone})
                </span>
              )}
            </div>
            <div className="flex items-center gap-2 text-xs text-slate-400">
              <span className="inline-flex items-center gap-1">
                <Navigation className="w-3 h-3 text-sky-400" />
                {activeDriver.totalDistanceKm} km
              </span>
              <span>·</span>
              <span>{formatDuration(activeDriver.totalDurationMin)}</span>
            </div>
          </div>

          <div className="flex items-center justify-between text-xs">
            <span className="inline-flex items-center gap-1.5 text-slate-300">
              <Scale className="w-3.5 h-3.5 text-slate-400" />
              Load:{' '}
              <strong
                className={
                  activeDriver.capacityWarning ? 'text-rose-400' : 'text-slate-100'
                }
              >
                {activeDriver.totalWeightKg ?? 0} / {activeDriver.maxCapacityKg ?? 50} kg
              </strong>
            </span>
            {activeDriver.capacityWarning && (
              <span className="inline-flex items-center gap-1 rounded bg-rose-500/20 px-2 py-0.5 text-[10px] font-bold text-rose-300 border border-rose-500/40">
                <AlertTriangle className="w-3 h-3" />
                Over Capacity
              </span>
            )}
          </div>

          {/* Completion Progress Bar */}
          <div>
            <div className="flex items-center justify-between text-xs mb-1.5">
              <span className="text-slate-400 font-medium">
                Delivery Progress ({deliveredCount} delivered
                {skippedCount > 0 ? `, ${skippedCount} skipped` : ''})
              </span>
              <span className="font-bold text-emerald-400">{progressPercent}%</span>
            </div>
            <div className="h-2.5 w-full rounded-full bg-slate-950 border border-slate-800 overflow-hidden">
              <div
                className="h-full rounded-full bg-gradient-to-r from-emerald-500 to-teal-400 transition-all duration-300"
                style={{ width: `${progressPercent}%` }}
              />
            </div>
          </div>
        </div>

        {/* Live Delivery Status & POD Tracker */}
        <StopPodTracker stops={driverStops} />

        {/* Simulate Drive Controls */}
        <div className="rounded-2xl border border-sky-500/30 bg-sky-500/10 p-3.5 space-y-2.5">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-sky-200 flex items-center gap-1.5">
              <Truck className="w-4 h-4 text-sky-400" />
              Simulate Drive
            </span>
            <div className="flex items-center gap-1">
              {[1, 2, 4].map((spd) => (
                <button
                  key={spd}
                  type="button"
                  onClick={() => onChangeSimSpeed(spd)}
                  className={`rounded-md px-1.5 py-0.5 text-[10px] font-bold cursor-pointer ${
                    simSpeed === spd
                      ? 'bg-sky-400 text-slate-950'
                      : 'bg-slate-900/80 text-slate-400 hover:text-slate-200'
                  }`}
                >
                  {spd}x
                </button>
              ))}
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onToggleSimPlay}
              className="flex-1 inline-flex items-center justify-center gap-1.5 rounded-xl bg-sky-500 hover:bg-sky-400 text-slate-950 font-bold text-xs py-2 px-3 transition-colors cursor-pointer"
            >
              {simPlaying ? (
                <>
                  <Pause className="w-3.5 h-3.5" />
                  Pause Drive
                </>
              ) : (
                <>
                  <Play className="w-3.5 h-3.5" />
                  {simProgress > 0 && simProgress < 1 ? 'Resume Drive' : 'Simulate Drive'}
                </>
              )}
            </button>

            <button
              type="button"
              onClick={onResetSim}
              title="Reset truck to Depot"
              className="rounded-xl border border-slate-700 bg-slate-900 hover:bg-slate-800 p-2 text-slate-300 transition-colors cursor-pointer"
            >
              <RotateCcw className="w-3.5 h-3.5" />
            </button>
          </div>

          <div className="h-1.5 w-full rounded-full bg-slate-950 overflow-hidden">
            <div
              className="h-full bg-sky-400 transition-all duration-75"
              style={{ width: `${Math.round(simProgress * 100)}%` }}
            />
          </div>
        </div>

        {/* Ordered Stop Checklist */}
        <div className="space-y-2">
          <div className="text-xs font-semibold uppercase tracking-wider text-slate-400">
            Stop Checklist ({driverStops.length})
          </div>

          {driverStops.map((stop, idx) => {
            const stopKey = `${stop.lat}-${stop.lng}-${stop.label}`;
            const isSimUpcoming = upcomingStopKey === stopKey;
            const isNextPending =
              !upcomingStopKey &&
              firstPendingStop &&
              firstPendingStop.id === stop.id;
            const highlightNext = !stop.isDepot && (isSimUpcoming || isNextPending) && stop.status !== 'Delivered';

            const status = stop.status || 'Pending';

            return (
              <div
                key={stop.id || `${stopKey}-${idx}`}
                onClick={() => onFocusStop(stop)}
                className={`rounded-xl border p-3 transition-all cursor-pointer ${
                  highlightNext
                    ? 'border-amber-400/70 bg-amber-500/10 ring-1 ring-amber-400/40'
                    : status === 'Delivered'
                    ? 'border-emerald-500/35 bg-emerald-500/10 opacity-80'
                    : status === 'Skipped'
                    ? 'border-slate-800 bg-slate-900/40 opacity-65'
                    : 'border-slate-800 bg-slate-900/80 hover:border-slate-700'
                }`}
              >
                <div className="flex items-start gap-2.5">
                  <div
                    className={`shrink-0 w-7 h-7 rounded-lg flex items-center justify-center text-xs font-bold ${
                      stop.isDepot
                        ? 'bg-emerald-500 text-slate-950'
                        : status === 'Delivered'
                        ? 'bg-emerald-500/30 text-emerald-300'
                        : highlightNext
                        ? 'bg-amber-400 text-slate-950'
                        : 'bg-slate-800 text-slate-200'
                    }`}
                  >
                    {stop.isDepot ? 'D' : idx}
                  </div>

                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-1.5 flex-wrap">
                      <span
                        className={`text-xs font-semibold truncate ${
                          status === 'Delivered'
                            ? 'line-through text-slate-400'
                            : 'text-slate-100'
                        }`}
                      >
                        {stop.label}
                      </span>
                      {highlightNext && (
                        <span className="rounded bg-amber-400/20 px-1.5 py-0.5 text-[10px] font-bold text-amber-300 border border-amber-400/40">
                          Next Stop
                        </span>
                      )}
                      {!stop.isDepot && status !== 'Pending' && (
                        <span
                          className={`rounded px-1.5 py-0.5 text-[10px] font-bold ${
                            status === 'Delivered'
                              ? 'bg-emerald-500/20 text-emerald-300'
                              : 'bg-slate-700 text-slate-300'
                          }`}
                        >
                          {status}
                        </span>
                      )}
                    </div>

                    <p className="text-[11px] text-slate-400 truncate mt-0.5">
                      {stop.address || `${stop.lat.toFixed(4)}, ${stop.lng.toFixed(4)}`}
                    </p>

                    {!stop.isDepot && stop.tags?.length && (
                      <div className="mt-1 flex flex-wrap items-center gap-1">
                        <StopTagBadges tags={stop.tags} className="mt-0.5" />
                      </div>
                    )}

                    {!stop.isDepot && (
                      <div className="mt-1.5 flex flex-wrap items-center gap-2 text-[10px] text-slate-400">
                        <span className="inline-flex items-center gap-1">
                          <Scale className="w-3 h-3" />
                          {stop.weightKg ?? 2} kg
                        </span>
                        <span className="inline-flex items-center gap-1">
                          <Clock className="w-3 h-3 text-sky-400" />
                          {stop.timeWindow || 'Anytime'}
                        </span>
                        {stop.legDistanceKm > 0 && (
                          <span className="text-emerald-400 font-medium">
                            +{stop.legDistanceKm} km ({stop.legDurationMin}m)
                          </span>
                        )}
                      </div>
                    )}

                    {!stop.isDepot && (
                      <div
                        className="mt-2.5 flex items-center gap-1.5"
                        onClick={(e) => e.stopPropagation()}
                      >
                        <button
                          type="button"
                          onClick={() =>
                            onUpdateStopStatus(
                              stop,
                              status === 'Delivered' ? 'Pending' : 'Delivered'
                            )
                          }
                          className={`flex-1 inline-flex items-center justify-center gap-1 rounded-lg px-2.5 py-1.5 text-[11px] font-semibold transition-colors cursor-pointer ${
                            status === 'Delivered'
                              ? 'bg-emerald-500 text-slate-950'
                              : 'bg-emerald-500/15 hover:bg-emerald-500/25 text-emerald-300 border border-emerald-500/35'
                          }`}
                        >
                          <CheckCircle2 className="w-3.5 h-3.5" />
                          {status === 'Delivered' ? 'Delivered' : 'Mark Delivered'}
                        </button>

                        <button
                          type="button"
                          onClick={() =>
                            onUpdateStopStatus(
                              stop,
                              status === 'Skipped' ? 'Pending' : 'Skipped'
                            )
                          }
                          className={`inline-flex items-center justify-center gap-1 rounded-lg px-2.5 py-1.5 text-[11px] font-semibold transition-colors cursor-pointer ${
                            status === 'Skipped'
                              ? 'bg-amber-500 text-slate-950'
                              : 'bg-slate-800 hover:bg-slate-700 text-slate-300 border border-slate-700'
                          }`}
                        >
                          <SkipForward className="w-3.5 h-3.5" />
                          {status === 'Skipped' ? 'Skipped' : 'Skip'}
                        </button>
                      </div>
                    )}
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
