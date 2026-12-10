import { useState } from 'react';
import { ChevronDown, Leaf, DollarSign, TrendingDown, CheckCircle2, Zap } from 'lucide-react';

export default function FleetCostCard({
  driverCosts,
  totalDistanceKm,
  totalEstimatedCost,
  totalCo2Kg,
  evCo2SavingsKg,
  allElectric,
}) {
  const [expanded, setExpanded] = useState(true);

  if (!driverCosts || driverCosts.length === 0) return null;

  const renderDriverRow = (driver) => {
    const isEV = driver.vehicleId === 'ev_van';

    return (
      <div key={driver.driverName} className="p-3 rounded-xl border border-slate-800 bg-slate-950/50">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2 min-w-0 flex-1">
            <div className="shrink-0 w-7 h-7 rounded-lg bg-slate-800/50 flex items-center justify-center">
              {isEV ? <Zap className="w-4 h-4 text-emerald-400" /> : <Leaf className="w-4 h-4 text-amber-400" />}
            </div>
            <div className="min-w-0">
              <p className="text-xs font-semibold text-slate-100 truncate">{driver.driverName}</p>
              <p className="text-[10px] text-slate-400 truncate">{driver.vehicleName}</p>
            </div>
          </div>
          <div className="flex items-center gap-2 shrink-0 text-right">
            <span className="text-xs font-mono font-semibold text-slate-100 whitespace-nowrap">
              {driver.distanceKm.toFixed(1)} km
            </span>
          </div>
        </div>

        <div className="mt-2 grid grid-cols-2 gap-2 text-[10px] text-slate-400">
          <div className="flex items-center gap-1">
            <DollarSign className="w-2.5 h-2.5 text-emerald-400" />
            <span className="font-mono text-slate-300">{driver.estimatedCost.toFixed(2)}</span>
          </div>
          <div className="flex items-center gap-1">
            <Leaf className="w-2.5 h-2.5 {isEV ? 'text-emerald-400' : 'text-rose-400'}" />
            <span className={`font-mono ${isEV ? 'text-emerald-300' : 'text-rose-300'}`}>
              {driver.co2Kg.toFixed(2)} kg CO₂
            </span>
          </div>
        </div>
      </div>
    );
  };

  return (
    <div className="rounded-2xl border border-slate-800 bg-slate-900/60 overflow-hidden">
      <button
        type="button"
        onClick={() => setExpanded((prev) => !prev)}
        className="w-full px-4 py-3 flex items-center justify-between gap-3 text-left border-b border-slate-800 hover:bg-slate-950/50 transition-colors cursor-pointer"
      >
        <div className="flex items-center gap-2.5">
          <div className="shrink-0 w-8 h-8 rounded-lg bg-slate-800/50 flex items-center justify-center">
            <Leaf className="w-4 h-4 text-emerald-400" />
          </div>
          <div>
            <p className="text-sm font-semibold text-slate-100">Fleet Cost &amp; Emissions</p>
            <p className="text-[11px] text-slate-400">
              {totalDistanceKm} km total · {driverCosts.length} driver{driverCosts.length !== 1 ? 's' : ''}
            </p>
          </div>
        </div>
        <div className="flex items-center gap-2 shrink-0">
          <span className="inline-flex items-center gap-1 rounded-full border bg-emerald-500/20 border-emerald-500/40 px-2 py-0.5 text-[10px] font-bold text-emerald-300">
            <DollarSign className="w-2.5 h-2.5" />
            {totalEstimatedCost.toFixed(2)}
          </span>
          <span className="inline-flex items-center gap-1 rounded-full border bg-rose-500/20 border-rose-500/40 px-2 py-0.5 text-[10px] font-bold text-rose-300">
            <Leaf className="w-2.5 h-2.5" />
            {totalCo2Kg.toFixed(2)} kg
          </span>
          <ChevronDown className={`w-4 h-4 text-slate-400 transition-transform ${expanded ? 'rotate-180' : ''}`} />
        </div>
      </button>

      {expanded && (
        <div className="p-4 space-y-3 animate-slide-down">
          {allElectric ? (
            <div className="rounded-lg border-2 border-emerald-500/50 bg-emerald-500/10 px-3 py-2.5 flex items-center gap-2">
              <CheckCircle2 className="w-5 h-5 text-emerald-400 shrink-0" />
              <div className="text-xs text-emerald-200">
                <strong>100% Zero-Emission Fleet</strong> — All active drivers use Electric Vans.
              </div>
            </div>
          ) : evCo2SavingsKg > 0 ? (
            <div className="rounded-lg border border-emerald-500/40 bg-emerald-500/10 px-3 py-2.5 flex items-center gap-2">
              <TrendingDown className="w-4 h-4 text-emerald-400 shrink-0" />
              <div className="text-xs text-emerald-200">
                <strong>EV Switch Savings:</strong> Up to {evCo2SavingsKg.toFixed(2)} kg CO₂ saved if non-EV routes switched to Electric Vans.
              </div>
            </div>
          ) : null}

          <div className="space-y-2">
            {driverCosts.map(renderDriverRow)}
          </div>

          <div className="pt-2 border-t border-slate-800">
            <div className="grid grid-cols-2 gap-4 text-center">
              <div className="rounded-lg bg-slate-950/50 border border-slate-800/50 px-3 py-2">
                <div className="flex items-center justify-center gap-1 text-[10px] text-slate-400">
                  <DollarSign className="w-3 h-3 text-emerald-400" />
                  Total Est. Cost
                </div>
                <div className="mt-0.5 text-sm font-bold text-emerald-300">
                  {totalEstimatedCost.toFixed(2)}
                </div>
              </div>
              <div className="rounded-lg bg-slate-950/50 border border-slate-800/50 px-3 py-2">
                <div className="flex items-center justify-center gap-1 text-[10px] text-slate-400">
                  <Leaf className="w-3 h-3 text-rose-400" />
                  Total CO₂
                </div>
                <div className="mt-0.5 text-sm font-bold text-rose-300">
                  {totalCo2Kg.toFixed(2)} kg
                </div>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}