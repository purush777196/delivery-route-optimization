import { useState, useEffect, useCallback } from 'react';
import {
  XCircle,
  Clock,
  AlertCircle,
  TrendingUp,
  Download,
  Minus,
  Plus,
} from 'lucide-react';
import { auditOnTimePerformance, exportOtpAuditCsv } from '../utils/otpVarianceAudit';

const STORAGE_KEY = 'dro_delivery_status_v1';

function loadStatusMap() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    return raw ? JSON.parse(raw) : {};
  } catch {
    return {};
  }
}

export default function OtpVarianceModal({ driverRoutes, drivers }) {
  const [isOpen, setIsOpen] = useState(false);
  const [audit, setAudit] = useState(null);
  const [graceBufferMin, setGraceBufferMin] = useState(10);

  const hasRoute = driverRoutes && driverRoutes.length > 0;

  const rebuildAudit = useCallback(() => {
    const statusMap = loadStatusMap();
    const newAudit = auditOnTimePerformance(driverRoutes, drivers, statusMap, { graceBufferMin });
    setAudit(newAudit);
  }, [driverRoutes, drivers, graceBufferMin]);

  useEffect(() => {
    if (isOpen) {
      rebuildAudit();
    }
  }, [isOpen, rebuildAudit]);

  useEffect(() => {
    const handleStorage = (e) => {
      if (e.key === STORAGE_KEY && isOpen) {
        rebuildAudit();
      }
    };
    window.addEventListener('storage', handleStorage);
    window.addEventListener('focus', rebuildAudit);
    return () => {
      window.removeEventListener('storage', handleStorage);
      window.removeEventListener('focus', rebuildAudit);
    };
  }, [isOpen, rebuildAudit]);

  const graceOptions = [
    { value: 5, label: '5 min' },
    { value: 10, label: '10 min' },
    { value: 15, label: '15 min' },
  ];

  const handleDownloadCsv = () => {
    if (!audit) return;
    const routeName = driverRoutes?.[0]?.name || 'otp-audit';
    exportOtpAuditCsv(audit, routeName);
  };

  if (!hasRoute) return null;

  const kpis = audit?.fleetKpis;
  const hasTimestamped = kpis && kpis.completedWithTimestampCount > 0;

  return (
    <>
      <button
        type="button"
        onClick={() => setIsOpen(true)}
        disabled={!hasRoute}
        className="inline-flex items-center gap-1.5 rounded-lg border border-sky-500/40 bg-sky-500/10 px-3 py-1.5 text-xs font-semibold text-sky-300 hover:bg-sky-500/20 transition-colors cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
      >
        <Clock className="w-3.5 h-3.5" />
        OTP Audit
      </button>

      {isOpen && (
        <div className="fixed inset-0 z-[1000] flex items-center justify-center p-4 bg-slate-950/80 backdrop-blur-sm animate-fade-in">
          <div
            className="w-full max-w-5xl max-h-[90vh] overflow-y-auto rounded-2xl border border-slate-700 bg-slate-900 animate-slide-down"
            style={{ minWidth: '800px' }}
          >
            {/* Header */}
            <div className="sticky top-0 z-10 flex items-center justify-between border-b border-slate-800 bg-slate-950/95 backdrop-blur px-5 py-4 rounded-t-2xl">
              <div className="flex items-center gap-2.5">
                <div className="w-8 h-8 rounded-lg bg-sky-500/20 flex items-center justify-center">
                  <Clock className="w-4 h-4 text-sky-400" />
                </div>
                <div>
                  <h2 className="text-sm font-bold text-slate-100">On-Time Performance &amp; ETA Variance Audit</h2>
                  <p className="text-[11px] text-slate-400">Planned ETA vs. Actual POD completion timestamps</p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setIsOpen(false)}
                className="rounded-lg p-1.5 text-slate-400 hover:text-slate-200 hover:bg-slate-800 transition-colors"
              >
                <XCircle className="w-5 h-5" />
              </button>
            </div>

            {/* Grace Buffer Selector */}
            <div className="px-5 py-3 border-b border-slate-800 bg-slate-950/50 flex flex-wrap items-center gap-3">
              <span className="text-[10px] font-semibold uppercase tracking-wider text-slate-400 shrink-0">Grace Buffer:</span>
              {graceOptions.map((opt) => (
                <button
                  key={opt.value}
                  type="button"
                  onClick={() => setGraceBufferMin(opt.value)}
                  className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1.5 text-[10px] font-bold transition-all ${
                    graceBufferMin === opt.value
                      ? 'bg-sky-500 text-slate-950'
                      : 'bg-slate-900/80 text-slate-400 hover:text-slate-200'
                  }`}
                >
                  {opt.label}
                </button>
              ))}
              <span className="text-[10px] text-slate-500 ml-2">± tolerance for on-time classification</span>
            </div>

            {/* KPI Cards */}
            <div className="p-5 grid grid-cols-2 gap-3 sm:grid-cols-4">
              <KpiCard
                icon={<TrendingUp className="w-5 h-5 text-emerald-400" />}
                label="On-Time Rate"
                value={kpis?.otpRatePct !== null ? `${kpis.otpRatePct}%` : '—'}
                color="emerald"
              />
              <KpiCard
                icon={<Clock className="w-5 h-5 text-amber-400" />}
                label="Avg Variance"
                value={kpis?.avgVarianceMin !== null ? `${kpis.avgVarianceMin >= 0 ? '+' : ''}${kpis.avgVarianceMin} min` : '—'}
                color="amber"
              />
              <KpiCard
                icon={<Clock className="w-5 h-5 text-sky-400" />}
                label="Early / On-Time"
                value={hasTimestamped ? `${(kpis?.onTimeCount ?? 0) + (kpis?.earlyCount ?? 0)} / ${kpis?.completedWithTimestampCount ?? 0}` : '—'}
                color="sky"
              />
              <KpiCard
                icon={<AlertCircle className="w-5 h-5 text-rose-400" />}
                label="Delayed"
                value={kpis?.delayedCount ?? 0}
                color="rose"
              />
            </div>

            {/* Per-Driver OTP Summary */}
            <div className="px-5 pb-2">
              <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-400 mb-3">Per-Driver OTP Summary</h3>
              <div className="rounded-xl border border-slate-800 bg-slate-950/50 overflow-hidden">
                <table className="w-full text-sm">
                  <thead>
                    <tr className="bg-slate-900/80 border-b border-slate-800 text-left text-[11px] font-semibold text-slate-400 uppercase tracking-wider">
                      <th className="px-4 py-2.5">Driver</th>
                      <th className="px-4 py-2.5 text-center">Audited</th>
                      <th className="px-4 py-2.5 text-center">On-Time</th>
                      <th className="px-4 py-2.5 text-center">Delayed</th>
                      <th className="px-4 py-2.5 text-center">OTP Rate</th>
                      <th className="px-4 py-2.5 text-center">Avg Variance</th>
                    </tr>
                  </thead>
                  <tbody>
                    {audit?.driverOtpSummary?.map((d) => (
                      <tr key={d.driverName} className="border-b border-slate-800/50 hover:bg-slate-900/50">
                        <td className="px-4 py-3 font-medium text-slate-100">{d.driverName}</td>
                        <td className="px-4 py-3 text-center text-slate-300">{d.auditedStops}</td>
                        <td className="px-4 py-3 text-center text-emerald-400 font-semibold">{d.onTimeCount}</td>
                        <td className="px-4 py-3 text-center text-rose-400 font-semibold">{d.delayedCount}</td>
                        <td className="px-4 py-3 text-center">
                          <OtpRatePill pct={d.otpRatePct} />
                        </td>
                        <td className="px-4 py-3 text-center font-mono text-slate-300">
                          {d.avgVarianceMin !== null ? `${d.avgVarianceMin >= 0 ? '+' : ''}${d.avgVarianceMin} min` : '—'}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>

            {/* Stop-by-Stop Variance Table */}
            <div className="px-5 pb-5">
              <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-400 mb-3 flex items-center gap-2">
                <Clock className="w-4 h-4 text-sky-400" />
                Stop-by-Stop Variance (Planned ETA vs. Actual POD)
                <span className="text-[10px] text-slate-500">({audit?.stopAuditRows?.length ?? 0})</span>
              </h3>
              {audit?.stopAuditRows?.length > 0 ? (
                <div className="rounded-xl border border-slate-800 bg-slate-950/50 overflow-hidden">
                  <table className="w-full text-sm">
                    <thead>
                      <tr className="bg-slate-900/80 border-b border-slate-800 text-left text-[11px] font-semibold text-slate-400 uppercase tracking-wider">
                        <th className="px-4 py-2.5">Driver</th>
                        <th className="px-4 py-2.5">Stop</th>
                        <th className="px-4 py-2.5 text-center">Planned ETA</th>
                        <th className="px-4 py-2.5 text-center">Actual POD</th>
                        <th className="px-4 py-2.5 text-center">Variance</th>
                        <th className="px-4 py-2.5 text-center">Status</th>
                      </tr>
                    </thead>
                    <tbody>
                      {audit.stopAuditRows.map((row, i) => (
                        <tr key={i} className="border-b border-slate-800/50 hover:bg-slate-900/50">
                          <td className="px-4 py-3 font-medium text-slate-100">{row.driverName}</td>
                          <td className="px-4 py-3 text-slate-300">{row.stopLabel}</td>
                          <td className="px-4 py-3 text-center font-mono text-slate-300">{row.plannedEta}</td>
                          <td className="px-4 py-3 text-center font-mono text-slate-300">{row.actualTime}</td>
                          <td className="px-4 py-3 text-center">
                            <VarianceBadge varianceMin={row.varianceMin} />
                          </td>
                          <td className="px-4 py-3 text-center">
                            <StatusPill status={row.status} />
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              ) : (
                <div className="rounded-xl border border-slate-800 bg-slate-950/50 p-8 text-center">
                  <Clock className="w-12 h-12 text-slate-700 mx-auto mb-3" />
                  <p className="text-slate-400">Mark stops as <span className="font-semibold text-emerald-300">Delivered</span> in Driver Mode to audit planned vs. actual ETAs.</p>
                  <p className="text-[11px] text-slate-500 mt-1">POD timestamps are captured when delivery status is set to Delivered.</p>
                </div>
              )}
            </div>

            {/* Worst Delay Callout */}
            {kpis?.worstDelayStop && (
              <div className="px-5 pb-4">
                <div className="rounded-xl border border-rose-500/40 bg-rose-500/10 p-3 flex items-center gap-3">
                  <AlertCircle className="w-5 h-5 text-rose-400 shrink-0" />
                  <div>
                    <p className="text-sm font-semibold text-rose-200">Largest Delay</p>
                    <p className="text-[11px] text-rose-300/90">
                      {kpis.worstDelayStop.driverName} — {kpis.worstDelayStop.stopLabel}:{' '}
                      <span className="font-bold font-mono">+{kpis.worstDelayStop.varianceMin} min</span> behind schedule
                    </p>
                  </div>
                </div>
              </div>
            )}

            {/* Actions */}
            <div className="sticky bottom-0 z-10 border-t border-slate-800 bg-slate-950/95 backdrop-blur px-5 py-4 rounded-b-2xl flex flex-wrap items-center justify-end gap-2">
              <button
                type="button"
                onClick={() => setGraceBufferMin(Math.max(5, graceBufferMin - 5))}
                disabled={graceBufferMin <= 5}
                className="inline-flex items-center gap-1.5 rounded-lg border border-slate-700 bg-slate-900 hover:bg-slate-800 px-3 py-1.5 text-xs font-medium text-slate-200 transition-colors cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
              >
                <Minus className="w-3.5 h-3.5" />
                Grace -5m
              </button>
              <button
                type="button"
                onClick={() => setGraceBufferMin(Math.min(15, graceBufferMin + 5))}
                disabled={graceBufferMin >= 15}
                className="inline-flex items-center gap-1.5 rounded-lg border border-slate-700 bg-slate-900 hover:bg-slate-800 px-3 py-1.5 text-xs font-medium text-slate-200 transition-colors cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
              >
                <Plus className="w-3.5 h-3.5" />
                Grace +5m
              </button>
              <button
                type="button"
                onClick={handleDownloadCsv}
                disabled={!hasTimestamped}
                className="inline-flex items-center gap-1.5 rounded-lg border border-sky-500/40 bg-sky-500/10 px-3 py-1.5 text-xs font-semibold text-sky-300 hover:bg-sky-500/20 transition-colors cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
              >
                <Download className="w-3.5 h-3.5" />
                Download CSV
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}

function KpiCard({ icon, label, value, color }) {
  const colors = {
    emerald: 'bg-emerald-500/10 border-emerald-500/30 text-emerald-300',
    sky: 'bg-sky-500/10 border-sky-500/30 text-sky-300',
    amber: 'bg-amber-500/10 border-amber-500/30 text-amber-300',
    rose: 'bg-rose-500/10 border-rose-500/30 text-rose-300',
  };
  return (
    <div className={`rounded-xl border p-3 ${colors[color]}`}>
      <div className="flex items-center gap-2 mb-1">
        {icon}
        <span className="text-[10px] font-semibold uppercase tracking-wider">{label}</span>
      </div>
      <div className="text-xl font-bold">{value}</div>
    </div>
  );
}

function OtpRatePill({ pct }) {
  if (pct === null || pct === undefined) {
    return <span className="inline-flex items-center justify-center rounded-full border border-slate-700 bg-slate-800 px-2 py-0.5 text-[10px] font-bold text-slate-400">—</span>;
  }
  let bg, text, border;
  if (pct >= 90) {
    bg = 'bg-emerald-500/20';
    text = 'text-emerald-300';
    border = 'border-emerald-500/40';
  } else if (pct >= 70) {
    bg = 'bg-amber-500/20';
    text = 'text-amber-300';
    border = 'border-amber-500/40';
  } else {
    bg = 'bg-rose-500/20';
    text = 'text-rose-300';
    border = 'border-rose-500/40';
  }
  return (
    <span className={`inline-flex items-center justify-center rounded-full border px-2 py-0.5 text-[10px] font-bold ${bg} ${text} ${border}`}>
      {pct}%
    </span>
  );
}

function VarianceBadge({ varianceMin }) {
  if (varianceMin < -5) {
    return (
      <span className="inline-flex items-center justify-center rounded-full border bg-emerald-500/20 text-emerald-300 border-emerald-500/40 px-2 py-0.5 text-[10px] font-bold font-mono">
        {varianceMin} min
      </span>
    );
  }
  if (varianceMin > 5) {
    return (
      <span className="inline-flex items-center justify-center rounded-full border bg-rose-500/20 text-rose-300 border-rose-500/40 px-2 py-0.5 text-[10px] font-bold font-mono">
        +{varianceMin} min
      </span>
    );
  }
  return (
    <span className="inline-flex items-center justify-center rounded-full border bg-sky-500/20 text-sky-300 border-sky-500/40 px-2 py-0.5 text-[10px] font-bold font-mono">
      {varianceMin >= 0 ? '+' : ''}{varianceMin} min
    </span>
  );
}

function StatusPill({ status }) {
  const styles = {
    early: 'bg-emerald-500/20 text-emerald-300 border-emerald-500/40',
    on_time: 'bg-sky-500/20 text-sky-300 border-sky-500/40',
    delayed: 'bg-rose-500/20 text-rose-300 border-rose-500/40',
  };
  const labels = {
    early: 'Early',
    on_time: 'On-Time',
    delayed: 'Delayed',
  };
  return (
    <span className={`inline-flex items-center justify-center rounded-full border px-2 py-0.5 text-[10px] font-bold ${styles[status]}`}>
      {labels[status]}
    </span>
  );
}