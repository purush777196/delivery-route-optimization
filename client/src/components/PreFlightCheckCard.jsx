import { useState } from 'react';
import { AlertCircle, AlertTriangle, CheckCircle2, ChevronDown, ChevronUp, Scale, Flame, Tag } from 'lucide-react';

export default function PreFlightCheckCard({ errors, warnings, summary }) {
  const [expanded, setExpanded] = useState(errors.length > 0 || warnings.length > 0);
  const hasErrors = errors.length > 0;
  const hasWarnings = warnings.length > 0;

  const getStatusConfig = () => {
    if (hasErrors) {
      return { label: `${errors.length} Issue${errors.length > 1 ? 's' : ''}`, className: 'bg-rose-500/20 text-rose-400 border-rose-500/40', icon: AlertCircle };
    }
    if (hasWarnings) {
      return { label: `${warnings.length} Warning${warnings.length > 1 ? 's' : ''}`, className: 'bg-amber-500/20 text-amber-400 border-amber-500/40', icon: AlertTriangle };
    }
    return { label: 'Ready to Optimize', className: 'bg-emerald-500/20 text-emerald-400 border-emerald-500/40', icon: CheckCircle2 };
  };

  const { label, className, icon: StatusIcon } = getStatusConfig();

  const formatWeight = (kg) => (Number(kg) || 0).toFixed(1);

  return (
    <div className="rounded-xl border border-slate-800 bg-slate-900/80 overflow-hidden animate-slide-down">
      <button
        type="button"
        onClick={() => setExpanded(!expanded)}
        className="w-full flex items-center justify-between gap-3 p-3 text-left"
        aria-expanded={expanded}
      >
        <div className="flex items-center gap-2.5">
          <StatusIcon className={`w-4 h-4 ${hasErrors ? 'text-rose-400' : hasWarnings ? 'text-amber-400' : 'text-emerald-400'}`} />
          <span className={`inline-flex items-center gap-1.5 rounded-full border px-2 py-0.5 text-[11px] font-semibold ${className}`}>
            {label}
          </span>
        </div>
        <div className="flex items-center gap-3 text-[11px] text-slate-400 shrink-0">
          <span className="inline-flex items-center gap-1">
            <Scale className="w-3 h-3" />
            {formatWeight(summary.totalWeightKg)} / {formatWeight(summary.fleetCapacityKg)} kg
          </span>
          {summary.priorityCount > 0 && (
            <span className="inline-flex items-center gap-1 text-amber-300">
              <Flame className="w-3 h-3" />
              {summary.priorityCount} high
            </span>
          )}
          {summary.taggedCount > 0 && (
            <span className="inline-flex items-center gap-1 text-sky-300">
              <Tag className="w-3 h-3" />
              {summary.taggedCount} tagged
            </span>
          )}
          {expanded ? <ChevronUp className="w-4 h-4 text-slate-500" /> : <ChevronDown className="w-4 h-4 text-slate-500" />}
        </div>
      </button>

      {expanded && (
        <div className="border-t border-slate-800 p-3 space-y-2">
          {errors.length > 0 && (
            <div className="space-y-1.5">
              <p className="text-xs font-semibold text-rose-300">Blocking Issues</p>
              {errors.map((err, idx) => (
                <div key={idx} className="flex items-start gap-2 text-[11px] text-rose-200 bg-rose-500/10 rounded-lg p-2 border border-rose-500/20">
                  <AlertCircle className="w-3.5 h-3.5 shrink-0 mt-0.5 text-rose-400" />
                  <span>{err.message}</span>
                </div>
              ))}
            </div>
          )}
          {warnings.length > 0 && (
            <div className="space-y-1.5">
              <p className="text-xs font-semibold text-amber-300">Warnings</p>
              {warnings.map((warn, idx) => (
                <div key={idx} className="flex items-start gap-2 text-[11px] text-amber-200 bg-amber-500/10 rounded-lg p-2 border border-amber-500/20">
                  <AlertTriangle className="w-3.5 h-3.5 shrink-0 mt-0.5 text-amber-400" />
                  <span>{warn.message}</span>
                </div>
              ))}
            </div>
          )}
          {(errors.length === 0 && warnings.length === 0) && (
            <div className="flex items-center gap-2 text-[11px] text-emerald-300 bg-emerald-500/10 rounded-lg p-2 border border-emerald-500/20">
              <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
              <span>All checks passed. Route is ready to optimize.</span>
            </div>
          )}
        </div>
      )}
    </div>
  );
}