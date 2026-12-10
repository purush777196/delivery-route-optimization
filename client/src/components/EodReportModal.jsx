import { useState, useEffect, useCallback } from 'react';
import {
  CheckCircle2,
  XCircle,
  AlertTriangle,
  Truck,
  MapPin,
  DollarSign,
  Percent,
  Printer,
  Copy,
  Download,
  ChevronDown,
  ChevronUp,
} from 'lucide-react';
import { buildEndOfDayReport, exportEodReportCsv, formatEodPlainText } from '../utils/eodReportBuilder';

const STORAGE_KEY = 'dro_delivery_status_v1';

function loadStatusMap() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    return raw ? JSON.parse(raw) : {};
  } catch {
    return {};
  }
}

export default function EodReportModal({ driverRoutes, drivers }) {
  const [isOpen, setIsOpen] = useState(false);
  const [report, setReport] = useState(null);
  const [copied, setCopied] = useState(false);

  const hasRoute = driverRoutes && driverRoutes.length > 0;

  const rebuildReport = useCallback(() => {
    const statusMap = loadStatusMap();
    const newReport = buildEndOfDayReport(driverRoutes, drivers, statusMap);
    setReport(newReport);
  }, [driverRoutes, drivers]);

  useEffect(() => {
    if (isOpen) {
      rebuildReport();
    }
  }, [isOpen, rebuildReport]);

  useEffect(() => {
    const handleStorage = (e) => {
      if (e.key === STORAGE_KEY && isOpen) {
        rebuildReport();
      }
    };
    window.addEventListener('storage', handleStorage);
    window.addEventListener('focus', rebuildReport);
    return () => {
      window.removeEventListener('storage', handleStorage);
      window.removeEventListener('focus', rebuildReport);
    };
  }, [isOpen, rebuildReport]);

  const handleCopySummary = () => {
    if (!report) return;
    const text = formatEodPlainText(report);
    navigator.clipboard.writeText(text);
    setCopied(true);
    setTimeout(() => setCopied(false), 1500);
  };

  const handleDownloadCsv = () => {
    if (!report) return;
    exportEodReportCsv(report);
  };

  const handlePrint = () => {
    window.print();
  };

  if (!hasRoute) return null;

  return (
    <>
      <button
        type="button"
        onClick={() => setIsOpen(true)}
        className="inline-flex items-center gap-1.5 rounded-lg border border-emerald-500/40 bg-emerald-500/10 px-3 py-1.5 text-xs font-semibold text-emerald-300 hover:bg-emerald-500/20 transition-colors cursor-pointer"
      >
        <MapPin className="w-3.5 h-3.5" />
        EOD Report
      </button>

      {isOpen && (
        <div className="fixed inset-0 z-[1000] flex items-center justify-center p-4 bg-slate-950/80 backdrop-blur-sm animate-fade-in">
          <div
            className="w-full max-w-4xl max-h-[90vh] overflow-y-auto rounded-2xl border border-slate-700 bg-slate-900 animate-slide-down"
            style={{ minWidth: '720px' }}
          >
            {/* Header */}
            <div className="sticky top-0 z-10 flex items-center justify-between border-b border-slate-800 bg-slate-950/95 backdrop-blur px-5 py-4 rounded-t-2xl">
              <div className="flex items-center gap-2.5">
                <div className="w-8 h-8 rounded-lg bg-emerald-500/20 flex items-center justify-center">
                  <MapPin className="w-4 h-4 text-emerald-400" />
                </div>
                <div>
                  <h2 className="text-sm font-bold text-slate-100">End-of-Day Dispatch Summary</h2>
                  <p className="text-[11px] text-slate-400">{report?.dateStr || new Date().toISOString().split('T')[0]}</p>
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

            {/* KPI Cards */}
            <div className="p-5 grid grid-cols-2 gap-3 sm:grid-cols-4">
              <KpiCard
                icon={<CheckCircle2 className="w-5 h-5 text-emerald-400" />}
                label="Delivered"
                value={report?.deliveredCount ?? 0}
                color="emerald"
              />
              <KpiCard
                icon={<Percent className="w-5 h-5 text-sky-400" />}
                label="Success Rate"
                value={`${report?.successRatePct ?? 0}%`}
                color="sky"
              />
              <KpiCard
                icon={<MapPin className="w-5 h-5 text-amber-400" />}
                label="Total Distance"
                value={`${(report?.totalDistanceKm ?? 0).toFixed(1)} km`}
                color="amber"
              />
              <KpiCard
                icon={<DollarSign className="w-5 h-5 text-rose-400" />}
                label="Est. Fleet Cost"
                value={`₹${(report?.totalEstimatedCost ?? 0).toLocaleString()}`}
                color="rose"
              />
            </div>

            {/* Per-Driver Scorecard */}
            <div className="px-5 pb-2">
              <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-400 mb-3">Per-Driver Scorecard</h3>
              <div className="rounded-xl border border-slate-800 bg-slate-950/50 overflow-hidden">
                <table className="w-full text-sm">
                  <thead>
                    <tr className="bg-slate-900/80 border-b border-slate-800 text-left text-[11px] font-semibold text-slate-400 uppercase tracking-wider">
                      <th className="px-4 py-2.5">Driver</th>
                      <th className="px-4 py-2.5 text-center">Assigned</th>
                      <th className="px-4 py-2.5 text-center">Delivered</th>
                      <th className="px-4 py-2.5 text-center">Failed</th>
                      <th className="px-4 py-2.5 text-center">Pending</th>
                      <th className="px-4 py-2.5 text-center">Completion</th>
                      <th className="px-4 py-2.5 text-right pr-4">Distance</th>
                      <th className="px-4 py-2.5 text-right pr-4">Est. Cost</th>
                    </tr>
                  </thead>
                  <tbody>
                    {report?.perDriver?.map((d) => (
                      <tr key={d.driverIndex} className="border-b border-slate-800/50 hover:bg-slate-900/50">
                        <td className="px-4 py-3 font-medium text-slate-100">{d.driverName}</td>
                        <td className="px-4 py-3 text-center text-slate-300">{d.assignedStops}</td>
                        <td className="px-4 py-3 text-center text-emerald-400 font-semibold">{d.delivered}</td>
                        <td className="px-4 py-3 text-center text-rose-400 font-semibold">{d.failed}</td>
                        <td className="px-4 py-3 text-center text-amber-400">{d.pending}</td>
                        <td className="px-4 py-3 text-center">
                          <CompletionPill pct={d.completionPct} />
                        </td>
                        <td className="px-4 py-3 text-right pr-4 text-slate-300 font-medium">{d.distanceKm.toFixed(1)} km</td>
                        <td className="px-4 py-3 text-right pr-4 text-slate-300 font-medium">₹{d.estimatedCost.toLocaleString()}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>

            {/* Exceptions / Failed Deliveries */}
            <div className="px-5 pb-5">
              <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-400 mb-3 flex items-center gap-2">
                <AlertTriangle className="w-4 h-4 text-amber-400" />
                Exceptions / Failed Deliveries
                <span className="text-[10px] text-slate-500">({report?.exceptions?.length ?? 0})</span>
              </h3>
              {report?.exceptions?.length > 0 ? (
                <div className="rounded-xl border border-slate-800 bg-slate-950/50 overflow-hidden">
                  {report.exceptions.map((ex, i) => (
                    <div key={i} className="border-b border-slate-800/50 p-3 last:border-0">
                      <div className="flex items-start justify-between gap-3">
                        <div className="flex-1 min-w-0">
                          <p className="text-sm font-medium text-slate-100">{ex.driverName} — {ex.stopLabel}</p>
                          <p className="text-[11px] text-slate-400 mt-0.5">Reason: {ex.failureReason}</p>
                          <p className="text-[10px] text-slate-500 mt-0.5">{new Date(ex.updatedAt).toLocaleString()}</p>
                        </div>
                        <span className="shrink-0 inline-flex items-center gap-1 rounded bg-rose-500/20 px-2 py-0.5 text-[10px] font-bold text-rose-300 border border-rose-500/40">
                          <XCircle className="w-3 h-3" />
                          Failed
                        </span>
                      </div>
                    </div>
                  ))}
                </div>
              ) : (
                <div className="rounded-xl border border-slate-800 bg-slate-950/50 p-6 text-center">
                  <CheckCircle2 className="w-10 h-10 text-emerald-500 mx-auto mb-2" />
                  <p className="text-slate-300">Zero delivery exceptions recorded.</p>
                </div>
              )}
            </div>

            {/* Actions */}
            <div className="sticky bottom-0 z-10 border-t border-slate-800 bg-slate-950/95 backdrop-blur px-5 py-4 rounded-b-2xl flex flex-wrap items-center justify-end gap-2">
              <button
                type="button"
                onClick={handlePrint}
                className="inline-flex items-center gap-1.5 rounded-lg border border-slate-700 bg-slate-900 hover:bg-slate-800 px-3 py-1.5 text-xs font-medium text-slate-200 transition-colors cursor-pointer"
              >
                <Printer className="w-3.5 h-3.5" />
                Print / Save PDF
              </button>
              <button
                type="button"
                onClick={handleCopySummary}
                className="inline-flex items-center gap-1.5 rounded-lg border border-sky-500/40 bg-sky-500/10 px-3 py-1.5 text-xs font-semibold text-sky-300 hover:bg-sky-500/20 transition-colors cursor-pointer"
              >
                <Copy className="w-3.5 h-3.5" />
                {copied ? 'Copied!' : 'Copy Summary'}
              </button>
              <button
                type="button"
                onClick={handleDownloadCsv}
                className="inline-flex items-center gap-1.5 rounded-lg border border-emerald-500/40 bg-emerald-500/10 px-3 py-1.5 text-xs font-semibold text-emerald-300 hover:bg-emerald-500/20 transition-colors cursor-pointer"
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

function CompletionPill({ pct }) {
  let bg, text, border;
  if (pct === 100) {
    bg = 'bg-emerald-500/20';
    text = 'text-emerald-300';
    border = 'border-emerald-500/40';
  } else if (pct >= 75) {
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