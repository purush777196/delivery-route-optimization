import { useState } from 'react';
import { ChevronDown, Users, Scale, TrendingUp, AlertTriangle, CheckCircle2, BarChart2 } from 'lucide-react';
import { getStatusConfig } from '../utils/workloadBalance';

export default function WorkloadBalanceCard({ workload }) {
  const [isExpanded, setIsExpanded] = useState(false);

  if (!workload) return null;

  const { isSingleDriver, score, status, metrics, callout, fleetAverage, minMax } = workload;
  const cfg = getStatusConfig(status);

  if (isSingleDriver) {
    return (
      <div className="rounded-2xl border border-emerald-500/30 bg-emerald-500/10 p-3.5 space-y-2.5 animate-slide-down">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <div className="w-8 h-8 rounded-lg bg-emerald-500/20 flex items-center justify-center">
              <Users className="w-4 h-4 text-emerald-400" />
            </div>
            <div>
              <h3 className="text-sm font-bold text-emerald-300">Workload Balance</h3>
              <p className="text-[11px] text-slate-400">Single driver route — no comparison needed</p>
            </div>
          </div>
          <span className="inline-flex items-center gap-1 rounded bg-emerald-500/20 px-2 py-0.5 text-[10px] font-bold text-emerald-300 border border-emerald-500/40">
            <CheckCircle2 className="w-3 h-3" />
            Balanced
          </span>
        </div>
      </div>
    );
  }

  return (
    <div className="rounded-2xl border border-slate-800 bg-slate-900/80 p-3.5 space-y-2.5 animate-slide-down">
      <button
        type="button"
        onClick={() => setIsExpanded(!isExpanded)}
        className="w-full flex items-center justify-between gap-2 rounded-xl p-2 hover:bg-slate-800/50 transition-colors cursor-pointer text-left"
      >
        <div className="flex items-center gap-2">
          <div className="w-8 h-8 rounded-lg bg-violet-500/20 flex items-center justify-center">
            <Scale className="w-4 h-4 text-violet-400" />
          </div>
          <div>
            <h3 className="text-sm font-bold text-slate-100">Driver Workload Balance</h3>
            <p className="text-[11px] text-slate-400">{metrics.length} active drivers · Fairness analysis</p>
          </div>
        </div>
        <div className="flex items-center gap-2">
          <div className="flex items-center gap-1.5 text-slate-300">
            <span className="text-lg font-bold text-slate-100">{score}</span>
            <span className="text-xs text-slate-400">/100</span>
          </div>
          <span className={`inline-flex items-center gap-1 rounded px-2 py-0.5 text-[10px] font-bold ${cfg.bg} ${cfg.border} ${cfg.color}`}>
            {cfg.label}
          </span>
          <ChevronDown className={`w-4 h-4 text-slate-400 transition-transform ${isExpanded ? 'rotate-180' : ''}`} />
        </div>
      </button>

      {isExpanded && (
        <div className="space-y-3 pt-1 border-t border-slate-800 animate-slide-down">
          {callout && (
            <div className="rounded-lg bg-amber-500/15 border border-amber-500/30 p-3 text-xs text-amber-300 flex items-start gap-2">
              <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
              <span>{callout}</span>
            </div>
          )}

          <div className="overflow-x-auto">
            <table className="w-full text-xs">
              <thead>
                <tr className="bg-slate-900/80 border-b border-slate-800 text-slate-400">
                  <th className="p-2 text-left w-10"></th>
                  <th className="p-2 text-left">Driver</th>
                  <th className="p-2 text-right w-20">Stops</th>
                  <th className="p-2 text-right w-24">Distance</th>
                  <th className="p-2 text-right w-24">Weight</th>
                  <th className="p-2 text-right w-28">Duration</th>
                </tr>
              </thead>
              <tbody>
                {metrics.map((m) => (
                  <tr key={m.driverIndex} className="border-b border-slate-800/50 hover:bg-slate-900/50">
                    <td className="p-2">
                      <div
                        className="w-2.5 h-2.5 rounded-full"
                        style={{ backgroundColor: m.driverIndex === 0 ? '#10b981' : m.driverIndex === 1 ? '#3b82f6' : m.driverIndex === 2 ? '#f59e0b' : '#ef4444' }}
                      />
                    </td>
                    <td className="p-2 font-medium text-slate-100">{m.driverName}</td>
                    <td className="p-2 text-right text-slate-300">{m.stopCount}</td>
                    <td className="p-2 text-right text-slate-300">{m.distanceKm} km</td>
                    <td className="p-2 text-right text-slate-300">{m.totalWeightKg} kg</td>
                    <td className="p-2 text-right text-slate-300">{m.estimatedDurationMin} min</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <div className="space-y-3">
            <h4 className="text-xs font-semibold uppercase tracking-wider text-slate-400">Visual Comparison (relative to busiest driver)</h4>
            {metrics.map((m) => (
              <div key={m.driverIndex} className="space-y-1.5">
                <div className="flex items-center justify-between text-xs">
                  <span className="text-slate-300 flex items-center gap-1.5">
                    <div
                      className="w-2.5 h-2.5 rounded-full"
                      style={{ backgroundColor: m.driverIndex === 0 ? '#10b981' : m.driverIndex === 1 ? '#3b82f6' : m.driverIndex === 2 ? '#f59e0b' : '#ef4444' }}
                    />
                    {m.driverName}
                  </span>
                  <span className="text-slate-400">{m.stopCount} stops · {m.distanceKm} km · {m.estimatedDurationMin} min</span>
                </div>
                <div className="h-2 w-full rounded-full bg-slate-950 border border-slate-800 overflow-hidden">
                  <div
                    className="h-full rounded-full bg-gradient-to-r from-violet-500 to-blue-400 transition-all duration-300"
                    style={{ width: `${m.stopBar}%` }}
                  />
                </div>
                <div className="flex items-center justify-between text-[10px] text-slate-500">
                  <span>Stops: {m.stopBar}%</span>
                  <span>Dist: {m.distanceBar}%</span>
                  <span>Wt: {m.weightBar}%</span>
                  <span>Dur: {m.durationBar}%</span>
                </div>
              </div>
            ))}
          </div>

          <div className="rounded-xl border border-slate-700/50 bg-slate-950/50 p-3 text-xs space-y-1">
            <h4 className="text-xs font-semibold uppercase tracking-wider text-slate-400">Fleet Averages</h4>
            <div className="grid grid-cols-4 gap-2 text-center">
              <div>
                <p className="text-slate-500">Avg Stops</p>
                <p className="font-bold text-slate-100">{fleetAverage.stopCount?.toFixed(1) ?? 0}</p>
              </div>
              <div>
                <p className="text-slate-500">Avg Distance</p>
                <p className="font-bold text-sky-400">{fleetAverage.distanceKm?.toFixed(1) ?? 0} km</p>
              </div>
              <div>
                <p className="text-slate-500">Avg Weight</p>
                <p className="font-bold text-amber-400">{fleetAverage.totalWeightKg?.toFixed(1) ?? 0} kg</p>
              </div>
              <div>
                <p className="text-slate-500">Avg Duration</p>
                <p className="font-bold text-emerald-400">{fleetAverage.estimatedDurationMin?.toFixed(1) ?? 0} min</p>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}