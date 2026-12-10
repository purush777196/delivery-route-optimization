import { useState, useMemo } from 'react';
import { ChevronDown, ChevronUp, TrendingUp, Clock, Scale, MapPin } from 'lucide-react';
import { buildHourlyWorkload } from '../utils/hourlyWorkload';

export default function HourlyWorkloadCard({ driverRoutes, drivers }) {
  const [isExpanded, setIsExpanded] = useState(false);

  const hasRoute = driverRoutes && driverRoutes.length > 0;

  const workload = useMemo(() => {
    if (!hasRoute) return null;
    return buildHourlyWorkload(driverRoutes, drivers);
  }, [driverRoutes, drivers]);

  if (!hasRoute || !workload || workload.buckets.length === 0) {
    return (
      <div className="rounded-xl border border-slate-800 bg-slate-900/70 p-4 text-center">
        <div className="flex items-center justify-center gap-2 text-slate-400 mb-2">
          <Clock className="w-5 h-5" />
          <span className="text-sm font-medium">Hourly Workload</span>
        </div>
        <p className="text-xs text-slate-500">No scheduled delivery stops to display hourly distribution.</p>
      </div>
    );
  }

  const maxStops = Math.max(...workload.buckets.map((b) => b.stopCount));
  const maxWeight = Math.max(...workload.buckets.map((b) => b.totalWeightKg));

  return (
    <div className="rounded-xl border border-slate-800 bg-slate-900/70 overflow-hidden">
      {/* Header */}
      <button
        type="button"
        onClick={() => setIsExpanded(!isExpanded)}
        className="w-full px-4 py-3 flex items-center justify-between hover:bg-slate-900/50 transition-colors cursor-pointer"
      >
        <div className="flex items-center gap-2.5">
          <div className="w-8 h-8 rounded-lg bg-indigo-500/20 flex items-center justify-center">
            <Clock className="w-4 h-4 text-indigo-400" />
          </div>
          <div>
            <h3 className="text-sm font-bold text-slate-100">Hourly Delivery Workload</h3>
            <p className="text-[11px] text-slate-400">
              {workload.totalStops} stops across {workload.activeHoursCount} active hours
            </p>
          </div>
        </div>
        <div className="flex items-center gap-2">
          <span className="inline-flex items-center gap-1 rounded bg-indigo-500/20 px-2 py-0.5 text-[10px] font-bold text-indigo-300 border border-indigo-500/40">
            <TrendingUp className="w-3 h-3" />
            Peak: {workload.peakHourLabel} ({workload.peakStopCount} stops)
          </span>
          {isExpanded ? (
            <ChevronUp className="w-5 h-5 text-slate-400" />
          ) : (
            <ChevronDown className="w-5 h-5 text-slate-400" />
          )}
        </div>
      </button>

      {/* Expanded Chart */}
      {isExpanded && (
        <div className="border-t border-slate-800 p-4 space-y-4 animate-slide-down">
          {/* Summary Stats */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-center">
            <StatPill
              icon={<MapPin className="w-4 h-4 text-emerald-400" />}
              label="Total Stops"
              value={workload.totalStops}
            />
            <StatPill
              icon={<Clock className="w-4 h-4 text-sky-400" />}
              label="Active Hours"
              value={workload.activeHoursCount}
            />
            <StatPill
              icon={<TrendingUp className="w-4 h-4 text-amber-400" />}
              label="Avg Stops/Hr"
              value={workload.avgStopsPerHour}
            />
            <StatPill
              icon={<Scale className="w-4 h-4 text-rose-400" />}
              label="Peak Load"
              value={`${workload.peakStopCount} @ ${workload.peakHourLabel}`}
            />
          </div>

          {/* Horizontal Bar Chart */}
          <div className="space-y-3">
            {workload.buckets.map((bucket) => {
              const isPeak = bucket.stopCount === workload.peakStopCount && workload.peakStopCount > 0;
              const barWidth = maxStops > 0 ? (bucket.stopCount / maxStops) * 100 : 0;
              const weightBarWidth = maxWeight > 0 ? (bucket.totalWeightKg / maxWeight) * 100 : 0;

              return (
                <div key={bucket.hourNum} className="group">
                  <div className="flex items-center gap-3 mb-1">
                    <span className={`w-20 shrink-0 text-xs font-medium ${isPeak ? 'text-indigo-300' : 'text-slate-300'}`}>
                      {bucket.hourLabel}
                    </span>
                    <div className="flex-1 relative h-6">
                      {/* Background track */}
                      <div className="absolute inset-0 rounded-full bg-slate-800/50" />
                      {/* Weight bar (wider, behind) */}
                      {weightBarWidth > 0 && (
                        <div
                          className="absolute left-0 top-0.5 bottom-0.5 rounded-full bg-amber-500/30 transition-all duration-300"
                          style={{ width: `${weightBarWidth}%` }}
                        />
                      )}
                      {/* Stops bar (narrower, on top) */}
                      <div
                        className={`absolute left-0 top-1 bottom-1 rounded-full transition-all duration-300 ${
                          isPeak ? 'bg-indigo-500' : 'bg-sky-500'
                        }`}
                        style={{ width: `${barWidth}%` }}
                      />
                    </div>
                    <span className="shrink-0 w-12 text-right text-xs text-slate-400 font-mono">
                      {bucket.stopCount}
                    </span>
                  </div>

                  {/* Tooltip / Detail Row */}
                  <div className="pl-20 grid grid-cols-2 gap-2 text-[10px] text-slate-500">
                    <span>
                      <Scale className="w-3 h-3 inline -bottom-0.5 mr-1" /> {bucket.totalWeightKg.toFixed(1)} kg
                    </span>
                    <span>
                      {bucket.driverBreakdown.map((d) => `${d.driverName}: ${d.count}`).join(', ')}
                    </span>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}

function StatPill({ icon, label, value }) {
  return (
    <div className="rounded-lg border border-slate-800 bg-slate-950/50 p-3">
      <div className="flex items-center justify-center gap-1.5 mb-1">{icon}</div>
      <div className="text-lg font-bold text-slate-100">{value}</div>
      <div className="text-[10px] text-slate-400 uppercase tracking-wider">{label}</div>
    </div>
  );
}