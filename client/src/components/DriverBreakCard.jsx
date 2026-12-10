import { useState } from 'react';
import { ChevronDown, Clock, Coffee, AlertTriangle, CheckCircle2 } from 'lucide-react';

export default function DriverBreakCard({
  breakSchedules,
  workThresholdMin,
  breakDurationMin,
  onWorkThresholdChange,
  onBreakDurationChange,
}) {
  const [expanded, setExpanded] = useState(true);

  if (!breakSchedules || breakSchedules.length === 0) return null;

  const renderDriverBreaks = (schedule) => {
    const { driverName, requiredBreaks, totalBreakMin, suggestedAfterStops, adjustedFinishTime, totalWorkMin } = schedule;

    if (requiredBreaks === 0) {
      return (
        <div key={driverName} className="p-3 rounded-xl border border-slate-800 bg-slate-950/50">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2 min-w-0 flex-1">
              <div className="shrink-0 w-7 h-7 rounded-lg bg-slate-800/50 flex items-center justify-center">
                <CheckCircle2 className="w-4 h-4 text-emerald-400" />
              </div>
              <div className="min-w-0">
                <p className="text-xs font-semibold text-slate-100 truncate">{driverName}</p>
                <p className="text-[10px] text-slate-400">Work: {totalWorkMin}m</p>
              </div>
            </div>
            <span className="inline-flex items-center gap-1 rounded-full border bg-emerald-500/20 border-emerald-500/40 px-2 py-0.5 text-[9px] font-bold text-emerald-300">
              <CheckCircle2 className="w-2.5 h-2.5" />
              No breaks required
            </span>
          </div>
        </div>
      );
    }

    return (
      <div key={driverName} className="p-3 rounded-xl border border-slate-800 bg-slate-950/50">
        <div className="flex items-center justify-between gap-2 mb-1.5">
          <div className="flex items-center gap-2 min-w-0 flex-1">
            <div className="shrink-0 w-7 h-7 rounded-lg bg-slate-800/50 flex items-center justify-center">
              <Coffee className="w-4 h-4 text-amber-400" />
            </div>
            <div className="min-w-0">
              <p className="text-xs font-semibold text-slate-100 truncate">{driverName}</p>
              <p className="text-[10px] text-slate-400">Work: {totalWorkMin}m · Shift starts: {schedule.shiftStart}</p>
            </div>
          </div>
          <span className="inline-flex items-center gap-1 rounded-full border bg-amber-500/20 border-amber-500/40 px-2 py-0.5 text-[9px] font-bold text-amber-300">
            <Coffee className="w-2.5 h-2.5" />
            {requiredBreaks} break{requiredBreaks > 1 ? 's' : ''} ({totalBreakMin}m)
          </span>
        </div>

        <div className="grid grid-cols-2 gap-2 text-[10px] text-slate-400 mb-1.5">
          <div className="flex items-center gap-1">
            <Clock className="w-2.5 h-2.5" />
            <span>Break len: {breakDurationMin}m each</span>
          </div>
          <div className="flex items-center gap-1">
            <AlertTriangle className="w-2.5 h-2.5 text-amber-400" />
            <span>After {workThresholdMin / 60}h work</span>
          </div>
        </div>

        <p className="text-[10px] text-slate-500">
          Suggested: <span className="font-mono text-slate-300">
            {suggestedAfterStops.map((s, i) => `Stop #${s}`).join(' · ')}
          </span>
        </p>
        <p className="text-[10px] text-slate-500">
          Adjusted finish: <span className="font-mono text-slate-300">{adjustedFinishTime}</span>
        </p>
      </div>
    );
  };

  const allNoBreaks = breakSchedules.every((s) => s.requiredBreaks === 0);
  const totalBreaks = breakSchedules.reduce((sum, s) => sum + s.requiredBreaks, 0);
  const totalBreakMinutes = breakSchedules.reduce((sum, s) => sum + s.totalBreakMin, 0);

  return (
    <div className="rounded-2xl border border-slate-800 bg-slate-900/60 overflow-hidden">
      <button
        type="button"
        onClick={() => setExpanded((prev) => !prev)}
        className="w-full px-4 py-3 flex items-center justify-between gap-3 text-left border-b border-slate-800 hover:bg-slate-950/50 transition-colors cursor-pointer"
      >
        <div className="flex items-center gap-2.5">
          <div className="shrink-0 w-8 h-8 rounded-lg bg-slate-800/50 flex items-center justify-center">
            <Coffee className="w-4 h-4 text-amber-400" />
          </div>
          <div>
            <p className="text-sm font-semibold text-slate-100">Driver Break Scheduler</p>
            <p className="text-[11px] text-slate-400">
              {breakSchedules.length} driver{breakSchedules.length !== 1 ? 's' : ''} · {totalBreaks} break{totalBreaks !== 1 ? 's' : ''} required ({totalBreakMinutes}m total)
            </p>
          </div>
        </div>
        <div className="flex items-center gap-2 shrink-0">
          {allNoBreaks && (
            <span className="inline-flex items-center gap-1 rounded-full border bg-emerald-500/20 border-emerald-500/40 px-2 py-0.5 text-[10px] font-bold text-emerald-300">
              <CheckCircle2 className="w-2.5 h-2.5" />
              No Breaks
            </span>
          )}
          <ChevronDown className={`w-4 h-4 text-slate-400 transition-transform ${expanded ? 'rotate-180' : ''}`} />
        </div>
      </button>

      {expanded && (
        <div className="p-4 space-y-3 animate-slide-down">
          <div className="rounded-lg border border-slate-700 bg-slate-950/50 px-3 py-2 grid grid-cols-2 gap-3">
            <label className="flex items-center gap-2 text-xs text-slate-300 cursor-pointer">
              <span className="font-medium">Break After (hrs):</span>
              <input
                type="number"
                min="1"
                max="12"
                step="0.5"
                value={workThresholdMin / 60}
                onChange={(e) => onWorkThresholdChange(Math.max(0.5, Number(e.target.value) || 1) * 60)}
                className="w-14 rounded border border-slate-700 bg-slate-900 px-1.5 py-0.5 text-xs font-bold text-slate-100 text-center focus:border-emerald-500 focus:outline-none"
                aria-label="Work hours before break"
              />
            </label>
            <label className="flex items-center gap-2 text-xs text-slate-300 cursor-pointer">
              <span className="font-medium">Break Length (min):</span>
              <input
                type="number"
                min="5"
                max="120"
                step="5"
                value={breakDurationMin}
                onChange={(e) => onBreakDurationChange(Math.max(5, Number(e.target.value) || 15))}
                className="w-14 rounded border border-slate-700 bg-slate-900 px-1.5 py-0.5 text-xs font-bold text-slate-100 text-center focus:border-emerald-500 focus:outline-none"
                aria-label="Break duration in minutes"
              />
            </label>
          </div>
          <div className="space-y-2">
            {breakSchedules.map(renderDriverBreaks)}
          </div>
        </div>
      )}
    </div>
  );
}