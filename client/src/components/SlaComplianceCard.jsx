import { useState } from 'react';
import { ChevronDown, ChevronUp, AlertTriangle, Clock, CheckCircle2, ArrowUpRight, ArrowDownRight } from 'lucide-react';

export default function SlaComplianceCard({ sla }) {
  const [expanded, setExpanded] = useState(false);

  if (!sla) return null;

  const { totalWindowedStops, slaCompliancePct, earlyCount, atRiskCount, lateCount, flaggedStops } = sla;

  if (totalWindowedStops === 0) {
    return (
      <div className="rounded-xl border border-slate-700/80 bg-slate-900/70 p-3">
        <div className="flex items-center gap-2 text-sm text-slate-400">
          <Clock className="w-4 h-4 text-slate-500" />
          <span>No time windows configured on active stops</span>
        </div>
      </div>
    );
  }

  const isPerfect = slaCompliancePct === 100 && atRiskCount === 0 && lateCount === 0;
  const hasRisk = atRiskCount > 0;
  const hasLate = lateCount > 0;

  const badgeBg = isPerfect ? 'bg-emerald-500/20 border-emerald-500/40 text-emerald-300'
    : hasLate ? 'bg-rose-500/20 border-rose-500/40 text-rose-300'
    : hasRisk ? 'bg-amber-500/20 border-amber-500/40 text-amber-300'
    : 'bg-emerald-500/20 border-emerald-500/40 text-emerald-300';

  const badgeIcon = isPerfect ? <CheckCircle2 className="w-3.5 h-3.5" />
    : hasLate ? <AlertTriangle className="w-3.5 h-3.5" />
    : hasRisk ? <Clock className="w-3.5 h-3.5" />
    : <CheckCircle2 className="w-3.5 h-3.5" />;

  return (
    <div className={`rounded-xl border ${
      isPerfect ? 'border-emerald-500/30 bg-gradient-to-br from-slate-900 via-emerald-950/20 to-slate-900'
      : hasLate ? 'border-rose-500/30 bg-gradient-to-br from-slate-900 via-rose-950/20 to-slate-900'
      : hasRisk ? 'border-amber-500/30 bg-gradient-to-br from-slate-900 via-amber-950/20 to-slate-900'
      : 'border-emerald-500/30 bg-gradient-to-br from-slate-900 via-emerald-950/20 to-slate-900'
    } p-3`}>
      <button
        type="button"
        onClick={() => setExpanded((prev) => !prev)}
        className="flex w-full items-center justify-between gap-2 text-left"
      >
        <div className="inline-flex items-center gap-2">
          {badgeIcon}
          <span className="text-[11px] font-bold uppercase tracking-wider text-slate-300">SLA Compliance</span>
        </div>
        <div className="inline-flex items-center gap-1.5 shrink-0">
          <span className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[10px] font-bold border ${badgeBg}`}>
            {badgeIcon}
            {slaCompliancePct}%
          </span>
          {expanded ? <ChevronUp className="w-4 h-4 text-slate-400" /> : <ChevronDown className="w-4 h-4 text-slate-400" />}
        </div>
      </button>

      {expanded && (
        <div className="mt-3 space-y-3 animate-slide-down">
          {/* Summary Counts */}
          <div className="grid grid-cols-4 gap-2 text-center">
            <div className="rounded-lg bg-slate-950/70 border border-slate-800/80 p-2">
              <div className="text-[10px] text-slate-400">Total Windowed</div>
              <div className="mt-0.5 text-sm font-bold text-slate-100">{totalWindowedStops}</div>
            </div>
            <div className="rounded-lg bg-slate-950/70 border border-slate-800/80 p-2">
              <div className="text-[10px] text-emerald-400">On Time</div>
              <div className="mt-0.5 text-sm font-bold text-emerald-300">{sla.onTimeCount}</div>
            </div>
            <div className="rounded-lg bg-slate-950/70 border border-slate-800/80 p-2">
              <div className="text-[10px] text-amber-400">At Risk</div>
              <div className="mt-0.5 text-sm font-bold text-amber-300">{atRiskCount}</div>
            </div>
            <div className="rounded-lg bg-slate-950/70 border border-slate-800/80 p-2">
              <div className="text-[10px] text-rose-400">Late</div>
              <div className="mt-0.5 text-sm font-bold text-rose-300">{lateCount}</div>
            </div>
          </div>

          {/* Early Count (if any) */}
          {earlyCount > 0 && (
            <div className="rounded-lg bg-slate-950/70 border border-slate-800/80 p-2 text-center">
              <div className="flex items-center justify-center gap-1 text-[10px] text-sky-400">
                <ArrowUpRight className="w-3 h-3" />
                Early Arrivals (wait required): <span className="font-bold">{earlyCount}</span>
              </div>
            </div>
          )}

          {/* Flagged Stops List */}
          {flaggedStops.length > 0 && (
            <div className="space-y-1.5 max-h-64 overflow-y-auto pr-1">
              <div className="text-[11px] font-medium text-slate-400 uppercase tracking-wider mb-1">Flagged Stops</div>
              {flaggedStops.map((fs, idx) => {
                const isLate = fs.status === 'late';
                const isAtRisk = fs.status === 'at_risk';
                const isEarly = fs.status === 'early';
                const statusCfg = isLate
                  ? { label: `Late +${fs.deltaMin}m`, bg: 'bg-rose-500/20', text: 'text-rose-300', border: 'border-rose-500/40', icon: <ArrowDownRight className="w-2.5 h-2.5" /> }
                  : isAtRisk
                  ? { label: `At Risk (${fs.deltaMin}m)`, bg: 'bg-amber-500/20', text: 'text-amber-300', border: 'border-amber-500/40', icon: <AlertTriangle className="w-2.5 h-2.5" /> }
                  : { label: `Early ${fs.deltaMin}m`, bg: 'bg-sky-500/20', text: 'text-sky-300', border: 'border-sky-500/40', icon: <ArrowUpRight className="w-2.5 h-2.5" /> };

                return (
                  <div key={idx} className="rounded-lg border border-slate-800/50 bg-slate-950/50 p-2.5">
                    <div className="flex items-center justify-between gap-2 mb-1">
                      <span className="font-medium text-slate-200 truncate">{fs.stopLabel}</span>
                      <span className={`inline-flex items-center gap-1 rounded px-1.5 py-0.5 text-[9px] font-bold border ${statusCfg.bg} ${statusCfg.text} ${statusCfg.border} shrink-0`}>
                        {statusCfg.icon}
                        {statusCfg.label}
                      </span>
                    </div>
                    <div className="flex items-center gap-2 text-[11px] text-slate-400">
                      <span className="font-medium text-sky-300">{fs.driverName}</span>
                      <span className="text-slate-500">|</span>
                      <span>Window: <span className="font-mono text-slate-300">{fs.timeWindow}</span></span>
                      <span className="text-slate-500">|</span>
                      <span>ETA: <span className="font-mono text-sky-300">{fs.eta}</span></span>
                    </div>
                  </div>
                );
              })}
            </div>
          )}

          {flaggedStops.length === 0 && (
            <div className="text-center text-slate-500 py-4">
              <CheckCircle2 className="w-10 h-10 mx-auto text-emerald-400 mb-2" />
              <p className="text-sm">All stops within SLA</p>
            </div>
          )}
        </div>
      )}
    </div>
  );
}