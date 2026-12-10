import { useState } from 'react';
import { ChevronDown, ChevronUp, AlertTriangle, CheckCircle, AlertCircle } from 'lucide-react';
import { detectRouteAnomalies } from '../utils/routeAnomalies';

export default function RouteAnomalyCard({ driverRoutes, drivers }) {
  const [isOpen, setIsOpen] = useState(false);

  const result = detectRouteAnomalies(driverRoutes, drivers);
  const { totalAnomalies, detourCount, backtrackCount, anomalies, healthStatus } = result;

  const getStatusConfig = () => {
    switch (healthStatus) {
      case 'clean':
        return {
          label: 'Clean Geometry',
          icon: CheckCircle,
          iconColor: 'text-emerald-400',
          bgColor: 'bg-emerald-500/10 border-emerald-500/30',
          pillColor: 'bg-emerald-500/20 text-emerald-300 border-emerald-500/40',
          textColor: 'text-emerald-300',
        };
      case 'minor':
        return {
          label: `${totalAnomalies} Anomal${totalAnomalies === 1 ? 'y' : 'ies'}`,
          icon: AlertTriangle,
          iconColor: 'text-amber-400',
          bgColor: 'bg-amber-500/10 border-amber-500/30',
          pillColor: 'bg-amber-500/20 text-amber-300 border-amber-500/40',
          textColor: 'text-amber-300',
        };
      case 'review':
        return {
          label: 'Review Route',
          icon: AlertCircle,
          iconColor: 'text-rose-400',
          bgColor: 'bg-rose-500/10 border-rose-500/30',
          pillColor: 'bg-rose-500/20 text-rose-300 border-rose-500/40',
          textColor: 'text-rose-300',
        };
    }
  };

  const status = getStatusConfig();
  const Icon = status.icon;

  return (
    <div className={`rounded-xl border ${status.bgColor} overflow-hidden`}>
      <button
        type="button"
        onClick={() => setIsOpen((prev) => !prev)}
        className="w-full flex items-center justify-between p-3 cursor-pointer hover:bg-slate-800/50 transition-colors"
      >
        <div className="flex items-center gap-2">
          <Icon className={`w-4 h-4 ${status.iconColor}`} />
          <span className="text-sm font-semibold text-slate-100">Route Anomaly Detector</span>
          <span className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold ${status.pillColor}`}>
            {status.label}
          </span>
        </div>
        {isOpen ? <ChevronUp className="w-4 h-4 text-slate-400" /> : <ChevronDown className="w-4 h-4 text-slate-400" />}
      </button>

      {isOpen && (
        <div className="animate-slide-down border-t border-slate-700/60 p-3">
          {totalAnomalies === 0 ? (
            <div className="flex items-center gap-2 text-slate-300 text-sm">
              <CheckCircle className="w-4 h-4 text-emerald-400 shrink-0" />
              No unusual detours or sharp backtracking detected.
            </div>
          ) : (
            <div className="space-y-2">
              <div className="flex items-center gap-3 text-[11px] text-slate-400">
                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-slate-800">
                  <AlertTriangle className="w-3 h-3 text-amber-400" />
                  {detourCount} detour{detourCount !== 1 ? 's' : ''}
                </span>
                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-slate-800">
                  <AlertCircle className="w-3 h-3 text-rose-400" />
                  {backtrackCount} backtrack{backtrackCount !== 1 ? 's' : ''}
                </span>
              </div>

              <div className="space-y-1.5 max-h-60 overflow-y-auto pr-1">
                {anomalies.map((anomaly, idx) => (
                  <div
                    key={idx}
                    className="rounded-lg bg-slate-950/60 border border-slate-800/80 p-2.5"
                  >
                    <div className="flex items-start gap-2">
                      <span
                        className={`inline-flex items-center gap-1 px-1.5 py-0.5 rounded text-[10px] font-bold uppercase ${
                          anomaly.type === 'detour'
                            ? 'bg-amber-500/20 text-amber-300'
                            : 'bg-rose-500/20 text-rose-300'
                        }`}
                      >
                        {anomaly.type === 'detour' ? 'Detour' : 'Backtrack'}
                      </span>
                      <span className="text-xs font-medium text-slate-200">{anomaly.driverName}</span>
                    </div>
                    <div className="mt-1.5 ml-5.5 text-[11px] text-slate-300">
                      <span className="font-mono text-slate-100">{anomaly.fromLabel}</span>
                      <span className="text-slate-500 mx-1">→</span>
                      <span className="font-mono text-slate-100">{anomaly.toLabel}</span>
                    </div>
                    <div className="mt-1 ml-5.5 text-[11px] text-slate-500 font-mono">{anomaly.metricText}</div>
                    <div className="mt-2 ml-5.5 text-[11px] text-sky-300 italic">{anomaly.suggestion}</div>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}