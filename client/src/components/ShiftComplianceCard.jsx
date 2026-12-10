import { useState } from 'react';
import { ChevronDown, Clock, AlertTriangle, CheckCircle2, Zap } from 'lucide-react';

const STATUS_CONFIG = {
  within_shift: { icon: CheckCircle2, color: 'text-emerald-400', bg: 'bg-emerald-500/20', border: 'border-emerald-500/40', label: 'On Time' },
  tight: { icon: AlertTriangle, color: 'text-amber-400', bg: 'bg-amber-500/20', border: 'border-amber-500/40', label: 'Tight' },
  overtime: { icon: Zap, color: 'text-rose-400', bg: 'bg-rose-500/20', border: 'border-rose-500/40', label: 'Overtime' },
};

export default function ShiftComplianceCard({
  shiftStatuses,
  serviceMinutesPerStop,
  onServiceTimeChange,
}) {
  const [expanded, setExpanded] = useState(true);

  if (!shiftStatuses || shiftStatuses.length === 0) return null;

  const renderDriverShift = (status) => {
    const config = STATUS_CONFIG[status.status];

    return (
      <div key={status.driverId || status.shiftStart} className="space-y-1.5 p-3 rounded-xl border border-slate-800 bg-slate-950/50">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2 min-w-0 flex-1">
            <div className="shrink-0 w-7 h-7 rounded-lg bg-slate-800/50 flex items-center justify-center">
              <Clock className={`w-4 h-4 ${config.color}`} />
            </div>
            <div className="min-w-0">
              <p className="text-xs font-semibold text-slate-100 truncate">
                {status.driverName || `Driver (${status.shiftStart}–${status.shiftEnd})`}
              </p>
              <p className="text-[10px] text-slate-400">Shift: {status.shiftStart} – {status.shiftEnd}</p>
            </div>
          </div>
          <div className="flex items-center gap-1.5 shrink-0">
            <span className={`inline-flex items-center gap-1 rounded-full border px-1.5 py-0.5 text-[9px] font-bold ${config.bg} ${config.border} ${config.color}`}>
              <config.icon className="w-2.5 h-2.5" />
              {status.status === 'overtime' ? `+${status.overtimeMin}m` : config.label}
            </span>
          </div>
        </div>

        <div className="grid grid-cols-3 gap-2 text-[10px] text-slate-400">
          <div className="flex items-center gap-1">
            <Clock className="w-2.5 h-2.5" />
            <span>Drive: {status.drivingMin}m</span>
          </div>
          <div className="flex items-center gap-1">
            <Zap className="w-2.5 h-2.5 text-amber-400" />
            <span>Service: {status.serviceMin}m</span>
          </div>
          <div className="flex items-center gap-1">
            <Clock className="w-2.5 h-2.5 text-sky-400" />
            <span>Total: {status.totalRouteMin}m</span>
          </div>
        </div>

        <p className="text-[10px] text-slate-500">
          Est. finish: <span className="font-mono text-slate-300">{status.estimatedFinishTime}</span>
          {status.overtimeMin > 0 && (
            <span className="ml-1 text-rose-400 font-bold">(+{status.overtimeMin}m overtime)</span>
          )}
        </p>
      </div>
    );
  };

  const hasOvertime = shiftStatuses.some((s) => s.status === 'overtime');
  const hasTight = shiftStatuses.some((s) => s.status === 'tight');
  const overallConfig = hasOvertime ? STATUS_CONFIG.overtime : hasTight ? STATUS_CONFIG.tight : STATUS_CONFIG.within_shift;

  return (
    <div className="rounded-2xl border border-slate-800 bg-slate-900/60 overflow-hidden">
      <button
        type="button"
        onClick={() => setExpanded((prev) => !prev)}
        className="w-full px-4 py-3 flex items-center justify-between gap-3 text-left border-b border-slate-800 hover:bg-slate-950/50 transition-colors cursor-pointer"
      >
        <div className="flex items-center gap-2.5">
          <div className="shrink-0 w-8 h-8 rounded-lg bg-slate-800/50 flex items-center justify-center">
            <Clock className="w-4 h-4 text-amber-400" />
          </div>
          <div>
            <p className="text-sm font-semibold text-slate-100">Driver Shift Compliance</p>
            <p className="text-[11px] text-slate-400">
              {shiftStatuses.length} driver{shiftStatuses.length !== 1 ? 's' : ''} · Avg service: {serviceMinutesPerStop} min/stop
            </p>
          </div>
        </div>
        <div className="flex items-center gap-2 shrink-0">
          <span className={`inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[10px] font-bold ${overallConfig.bg} ${overallConfig.border} ${overallConfig.color}`}>
            <overallConfig.icon className="w-2.5 h-2.5" />
            {hasOvertime ? 'Overtime' : hasTight ? 'Tight' : 'All On Time'}
          </span>
          <ChevronDown className={`w-4 h-4 text-slate-400 transition-transform ${expanded ? 'rotate-180' : ''}`} />
        </div>
      </button>

      {expanded && (
        <div className="p-4 space-y-3 animate-slide-down">
          <div className="rounded-lg border border-slate-700 bg-slate-950/50 px-3 py-2 flex items-center gap-3">
            <Clock className="w-4 h-4 text-slate-400 shrink-0" />
            <label className="flex items-center gap-2 text-xs text-slate-300 cursor-pointer">
              <span className="font-medium">Avg. Stop Service Time (min):</span>
              <input
                type="number"
                min="0"
                max="120"
                step="1"
                value={serviceMinutesPerStop}
                onChange={(e) => onServiceTimeChange(Number(e.target.value) || 0)}
                className="w-14 rounded border border-slate-700 bg-slate-900 px-1.5 py-0.5 text-xs font-bold text-slate-100 text-center focus:border-emerald-500 focus:outline-none"
                aria-label="Service minutes per stop"
              />
            </label>
          </div>
          <div className="space-y-2">
            {shiftStatuses.map(renderDriverShift)}
          </div>
        </div>
      )}
    </div>
  );
}