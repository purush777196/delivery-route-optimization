import { useState } from 'react';
import { ChevronDown, AlertTriangle, Scale, Truck, CheckCircle2 } from 'lucide-react';

const STATUS_COLORS = {
  ok: { bg: 'bg-emerald-500', bar: 'bg-emerald-500', text: 'text-emerald-400', badge: 'bg-emerald-500/20 border-emerald-500/40 text-emerald-300' },
  warning: { bg: 'bg-amber-500', bar: 'bg-amber-500', text: 'text-amber-400', badge: 'bg-amber-500/20 border-amber-500/40 text-amber-300' },
  overload: { bg: 'bg-rose-500', bar: 'bg-rose-500', text: 'text-rose-400', badge: 'bg-rose-500/20 border-rose-500/40 text-rose-300' },
};

export default function FleetUtilizationCard({
  driverUtilization,
  totalFleetWeightKg,
  totalFleetCapacityKg,
  overallUtilizationPct,
  overloadedCount,
}) {
  const [expanded, setExpanded] = useState(true);

  if (!driverUtilization || driverUtilization.length === 0) return null;

  const renderDriverBar = (driver) => {
    const colors = STATUS_COLORS[driver.status];
    const pct = Math.min(driver.utilizationPct, 100);

    return (
      <div key={driver.driverId} className="space-y-1.5 p-3 rounded-xl border border-slate-800 bg-slate-950/50">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2 min-w-0 flex-1">
            <div className="shrink-0 w-7 h-7 rounded-lg bg-slate-800/50 flex items-center justify-center">
              <Truck className={`w-4 h-4 ${colors.text}`} />
            </div>
            <div className="min-w-0">
              <p className="text-xs font-semibold text-slate-100 truncate">{driver.driverName}</p>
              <p className="text-[10px] text-slate-400 truncate">{driver.vehicleName} ({driver.maxCapacityKg} kg)</p>
            </div>
          </div>
          <div className="flex items-center gap-1.5 shrink-0">
            <span className={`inline-flex items-center gap-1 rounded-full border px-1.5 py-0.5 text-[9px] font-bold ${colors.badge}`}>
              {driver.status === 'ok' ? (
                <>
                  <CheckCircle2 className="w-2.5 h-2.5" />
                  OK
                </>
              ) : driver.status === 'warning' ? (
                <>
                  <AlertTriangle className="w-2.5 h-2.5" />
                  Warning
                </>
              ) : (
                <>
                  <AlertTriangle className="w-2.5 h-2.5" />
                  Overload
                </>
              )}
            </span>
          </div>
        </div>

        <div className="flex items-center justify-between text-[10px] text-slate-400">
          <span className="flex items-center gap-1">
            <Scale className="w-2.5 h-2.5" />
            {driver.totalWeightKg} / {driver.maxCapacityKg} kg
          </span>
          <span className={`font-mono font-semibold ${colors.text}`}>{driver.utilizationPct}%</span>
        </div>

        <div className="h-2 rounded-full bg-slate-800/50 overflow-hidden">
          <div
            className={`h-full rounded-full transition-all duration-300 ${colors.bar}`}
            style={{ width: `${pct}%` }}
          />
        </div>

        <p className="text-[10px] text-slate-500">
          {driver.stopCount} delivery stop{driver.stopCount !== 1 ? 's' : ''}
        </p>
      </div>
    );
  };

  const fleetColors = STATUS_COLORS[overloadedCount > 0 ? 'overload' : overallUtilizationPct > 85 ? 'warning' : 'ok'];

  return (
    <div className="rounded-2xl border border-slate-800 bg-slate-900/60 overflow-hidden">
      <button
        type="button"
        onClick={() => setExpanded((prev) => !prev)}
        className="w-full px-4 py-3 flex items-center justify-between gap-3 text-left border-b border-slate-800 hover:bg-slate-950/50 transition-colors cursor-pointer"
      >
        <div className="flex items-center gap-2.5">
          <div className="shrink-0 w-8 h-8 rounded-lg bg-slate-800/50 flex items-center justify-center">
            <Scale className="w-4 h-4 text-sky-400" />
          </div>
          <div>
            <p className="text-sm font-semibold text-slate-100">Fleet Load Utilization</p>
            <p className="text-[11px] text-slate-400">
              {driverUtilization.length} driver{driverUtilization.length !== 1 ? 's' : ''} · {totalFleetWeightKg} / {totalFleetCapacityKg} kg total
            </p>
          </div>
        </div>
        <div className="flex items-center gap-2 shrink-0">
          <span className={`inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[10px] font-bold ${fleetColors.badge}`}>
            {overallUtilizationPct}%
          </span>
          <ChevronDown className={`w-4 h-4 text-slate-400 transition-transform ${expanded ? 'rotate-180' : ''}`} />
        </div>
      </button>

      {expanded && (
        <div className="p-4 space-y-3 animate-slide-down">
          {overloadedCount > 0 && (
            <div className="rounded-lg border border-rose-500/40 bg-rose-500/10 px-3 py-2.5 flex items-center gap-2">
              <AlertTriangle className="w-4 h-4 text-rose-400 shrink-0" />
              <div className="text-xs text-rose-200">
                <strong>{overloadedCount} driver{overloadedCount !== 1 ? 's are' : ' is'} overloaded</strong> — exceeds assigned vehicle capacity.
              </div>
            </div>
          )}
          <div className="space-y-2">
            {driverUtilization.map(renderDriverBar)}
          </div>
          <div className="pt-2 border-t border-slate-800">
            <div className="flex items-center justify-between text-[11px] text-slate-400 mb-1.5">
              <span className="flex items-center gap-1">
                <Scale className="w-3 h-3" />
                Fleet Total
              </span>
              <span className={`font-mono font-semibold ${fleetColors.text}`}>{overallUtilizationPct}%</span>
            </div>
            <div className="h-2 rounded-full bg-slate-800/50 overflow-hidden">
              <div
                className={`h-full rounded-full ${fleetColors.bar}`}
                style={{ width: `${Math.min(overallUtilizationPct, 100)}%` }}
              />
            </div>
          </div>
        </div>
      )}
    </div>
  );
}