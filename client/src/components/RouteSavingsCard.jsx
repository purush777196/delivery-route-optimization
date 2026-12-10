import { useState } from 'react';
import { ChevronDown, ChevronUp, TrendingDown, Minus, Check } from 'lucide-react';

export default function RouteSavingsCard({ savings }) {
  const [expanded, setExpanded] = useState(false);

  if (!savings) return null;

  const { baselineKm, optimizedKm, distanceSavedKm, savingsPct, timeSavedMin, costSaved, hasSavings } = savings;

  if (!hasSavings) {
    return (
      <div className="rounded-xl border border-slate-700/80 bg-slate-900/70 p-3">
        <div className="flex items-center gap-2 text-sm text-slate-400">
          <Check className="w-4 h-4 text-slate-500" />
          <span className="font-medium">Route is already near optimal</span>
        </div>
      </div>
    );
  }

  const savedLabel = `Saved ${distanceSavedKm} km (${savingsPct}%) · ~${timeSavedMin} min · ₹${costSaved.toFixed(0)}`;

  return (
    <div className="rounded-xl border border-emerald-500/30 bg-gradient-to-br from-slate-900 via-emerald-950/20 to-slate-900 p-3">
      <button
        type="button"
        onClick={() => setExpanded((prev) => !prev)}
        className="flex w-full items-center justify-between gap-2 text-left"
      >
        <div className="inline-flex items-center gap-2">
          <TrendingDown className="w-4.5 h-4.5 text-emerald-400" />
          <span className="text-[11px] font-bold uppercase tracking-wider text-emerald-300">Optimization Savings</span>
        </div>
        <div className="inline-flex items-center gap-1.5 shrink-0">
          <span className="rounded-full bg-emerald-500/20 px-2 py-0.5 text-[10px] font-bold text-emerald-300 border border-emerald-500/40">
            {savedLabel}
          </span>
          {expanded ? <ChevronUp className="w-4 h-4 text-slate-400" /> : <ChevronDown className="w-4 h-4 text-slate-400" />}
        </div>
      </button>

      {expanded && (
        <div className="mt-3 space-y-3 animate-slide-down">
          {/* Before vs After Comparison Bars */}
          <div className="space-y-2">
            <div className="flex items-center gap-2 text-[11px]">
              <span className="w-16 text-slate-400 font-medium">Before</span>
              <div className="flex-1 h-3 rounded-full bg-slate-800 overflow-hidden relative">
                <div
                  className="h-full rounded-full bg-rose-500/80 transition-all duration-500"
                  style={{ width: '100%' }}
                />
              </div>
              <span className="w-20 text-right text-rose-300 font-mono text-xs">{baselineKm} km</span>
            </div>
            <div className="flex items-center gap-2 text-[11px]">
              <span className="w-16 text-emerald-400 font-medium">After</span>
              <div className="flex-1 h-3 rounded-full bg-slate-800 overflow-hidden relative">
                <div
                  className="h-full rounded-full bg-emerald-500/80 transition-all duration-500"
                  style={{ width: `${Math.max(5, (optimizedKm / baselineKm) * 100)}%` }}
                />
              </div>
              <span className="w-20 text-right text-emerald-300 font-mono text-xs">{optimizedKm} km</span>
            </div>
          </div>

          {/* Detailed Savings Breakdown */}
          <div className="grid grid-cols-3 gap-2 pt-1 border-t border-slate-800/50">
            <div className="rounded-lg bg-slate-950/70 border border-slate-800/80 p-2 text-center">
              <div className="flex items-center justify-center gap-1 text-[10px] text-slate-400">
                <Minus className="w-3 h-3 text-rose-400" />
                Distance Saved
              </div>
              <div className="mt-0.5 text-sm font-bold text-rose-300">{distanceSavedKm} km</div>
            </div>
            <div className="rounded-lg bg-slate-950/70 border border-slate-800/80 p-2 text-center">
              <div className="flex items-center justify-center gap-1 text-[10px] text-slate-400">
                <span className="w-3 h-3 rounded-full bg-amber-500" />
                Time Saved
              </div>
              <div className="mt-0.5 text-sm font-bold text-amber-300">~{timeSavedMin} min</div>
            </div>
            <div className="rounded-lg bg-slate-950/70 border border-slate-800/80 p-2 text-center">
              <div className="flex items-center justify-center gap-1 text-[10px] text-slate-400">
                <span className="w-3 h-3 rounded-full bg-emerald-500" />
                Cost Saved
              </div>
              <div className="mt-0.5 text-sm font-bold text-emerald-300">₹{costSaved.toFixed(0)}</div>
            </div>
          </div>

          <div className="text-[11px] text-slate-500 text-center">
            Baseline: Depot → stops in input order → Depot (Haversine straight-line) | Optimized: OSRM road network
          </div>
        </div>
      )}
    </div>
  );
}