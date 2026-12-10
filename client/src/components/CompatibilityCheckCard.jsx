import { useState } from 'react';
import { AlertTriangle, CheckCircle2, ChevronDown, Truck, Tag, AlertCircle } from 'lucide-react';

export default function CompatibilityCheckCard({ compatibility }) {
  const [isExpanded, setIsExpanded] = useState(false);

  if (!compatibility) return null;

  const { mismatches, mismatchCount, isAllCompatible } = compatibility;

  if (isAllCompatible) {
    return (
      <div className="rounded-2xl border border-emerald-500/30 bg-emerald-500/10 p-3.5 space-y-2.5 animate-slide-down">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <div className="w-8 h-8 rounded-lg bg-emerald-500/20 flex items-center justify-center">
              <CheckCircle2 className="w-4 h-4 text-emerald-400" />
            </div>
            <div>
              <h3 className="text-sm font-bold text-emerald-300">All Vehicles Compatible</h3>
              <p className="text-[11px] text-slate-400">No handling conflicts detected across fleet</p>
            </div>
          </div>
          <span className="inline-flex items-center gap-1 rounded bg-emerald-500/20 px-2 py-0.5 text-[10px] font-bold text-emerald-300 border border-emerald-500/40">
            <CheckCircle2 className="w-3 h-3" />
            OK
          </span>
        </div>
      </div>
    );
  }

  const statusColor = mismatchCount > 3 ? 'rose' : 'amber';
  const statusIcon = mismatchCount > 3 ? AlertTriangle : AlertCircle;
  const statusLabel = mismatchCount > 3 ? 'Critical' : 'Warnings';
  const statusBg = statusColor === 'rose' ? 'bg-rose-500/20 border-rose-500/40 text-rose-300' : 'bg-amber-500/20 border-amber-500/40 text-amber-300';

  return (
    <div className="rounded-2xl border border-slate-800 bg-slate-900/80 p-3.5 space-y-2.5 animate-slide-down">
      <button
        type="button"
        onClick={() => setIsExpanded(!isExpanded)}
        className="w-full flex items-center justify-between gap-2 rounded-xl p-2 hover:bg-slate-800/50 transition-colors cursor-pointer text-left"
      >
        <div className="flex items-center gap-2">
          <div className={`w-8 h-8 rounded-lg ${statusColor === 'rose' ? 'bg-rose-500/20' : 'bg-amber-500/20'} flex items-center justify-center`}>
            <statusIcon className={`w-4 h-4 ${statusColor === 'rose' ? 'text-rose-400' : 'text-amber-400'}`} />
          </div>
          <div>
            <h3 className="text-sm font-bold text-slate-100">Vehicle Compatibility Alerts</h3>
            <p className="text-[11px] text-slate-400">{mismatchCount} stop(s) with unsupported handling requirements</p>
          </div>
        </div>
        <div className="flex items-center gap-2">
          <span className={`inline-flex items-center gap-1 rounded px-2 py-0.5 text-[10px] font-bold border ${statusBg}`}>
            <statusIcon className="w-3 h-3" />
            {mismatchCount} {statusLabel}
          </span>
          <ChevronDown className={`w-4 h-4 text-slate-400 transition-transform ${isExpanded ? 'rotate-180' : ''}`} />
        </div>
      </button>

      {isExpanded && (
        <div className="space-y-2 pt-1 border-t border-slate-800 animate-slide-down">
          {mismatches.map((mismatch, idx) => (
            <div key={idx} className="rounded-xl border border-slate-700/50 bg-slate-950/50 p-3 space-y-2">
              <div className="flex items-start gap-2.5">
                <div className="shrink-0 w-7 h-7 rounded-lg bg-slate-800 flex items-center justify-center">
                  <Truck className="w-3.5 h-3.5 text-slate-400" />
                </div>
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-1.5 flex-wrap">
                    <span className="text-xs font-semibold text-slate-100">{mismatch.stopLabel}</span>
                    <span className="text-[10px] text-slate-500">assigned to</span>
                    <span className="text-xs font-medium text-sky-400">{mismatch.driverName}</span>
                    <span className="text-[10px] text-slate-500">in</span>
                    <span className="text-xs font-medium text-slate-300">{mismatch.vehicleName}</span>
                  </div>
                  <p className="text-[11px] text-slate-400 mt-1">
                    Unsupported handling tags: {mismatch.unsupportedTags.join(', ')}
                  </p>
                </div>
              </div>
              <div className="flex items-center justify-between pt-1">
                <span className="text-[10px] text-slate-500">Suggested vehicle:</span>
                <span className="inline-flex items-center gap-1 rounded bg-sky-500/20 px-2 py-0.5 text-[10px] font-bold text-sky-300 border border-sky-500/40">
                  <Tag className="w-3 h-3" />
                  {mismatch.suggestedVehicle}
                </span>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}