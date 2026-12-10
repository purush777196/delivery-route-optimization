import { useState, useEffect, useCallback, useMemo } from 'react';
import {
  Archive,
  Plus,
  Trash2,
  Download,
  Calendar,
  FileText,
  TrendingUp,
  TrendingDown,
  Minus,
  XCircle,
  Clock,
  AlertCircle,
  CheckCircle2,
  BarChart2,
} from 'lucide-react';
import {
  loadDispatchArchive,
  archiveCurrentDispatchRun,
  deleteArchivedRun,
  clearDispatchArchive,
  computeMultiDayTrends,
  exportArchiveCsv,
} from '../utils/dispatchHistoryArchive';

const POD_STORAGE_KEY = 'dro_delivery_status_v1';

function loadPodStatus() {
  try {
    const raw = localStorage.getItem(POD_STORAGE_KEY);
    return raw ? JSON.parse(raw) : {};
  } catch {
    return {};
  }
}

export default function DispatchHistoryModal({ driverRoutes, drivers }) {
  const [isOpen, setIsOpen] = useState(false);
  const [archiveRuns, setArchiveRuns] = useState([]);
  const [archiveDate, setArchiveDate] = useState(() => new Date().toISOString().split('T')[0]);
  const [archiveLabel, setArchiveLabel] = useState('');
  const [archiving, setArchiving] = useState(false);
  const [confirmClear, setConfirmClear] = useState(false);

  const hasRoute = driverRoutes && driverRoutes.length > 0;

  const loadArchive = useCallback(() => {
    setArchiveRuns(loadDispatchArchive());
  }, []);

  useEffect(() => {
    loadArchive();
  }, [loadArchive]);

  useEffect(() => {
    const handleStorage = (e) => {
      if (e.key === POD_STORAGE_KEY || e.key === 'dro_dispatch_archive_v1') {
        loadArchive();
      }
    };
    window.addEventListener('storage', handleStorage);
    window.addEventListener('focus', loadArchive);
    return () => {
      window.removeEventListener('storage', handleStorage);
      window.removeEventListener('focus', loadArchive);
    };
  }, [loadArchive]);

  // Auto-generate default label when date changes or on open
  useEffect(() => {
    if (isOpen && hasRoute && !archiveLabel) {
      const routes = driverRoutes || [];
      const driverCount = routes.filter((r) => (r.stops || []).some((s) => !s.isDepot)).length;
      const totalStops = routes.reduce((sum, r) => sum + (r.stops || []).filter((s) => !s.isDepot).length, 0);
      setArchiveLabel(`Daily Dispatch · ${driverCount} Driver${driverCount !== 1 ? 's' : ''} · ${totalStops} Stops`);
    }
  }, [isOpen, hasRoute, driverRoutes, archiveLabel]);

  const handleArchive = () => {
    if (!hasRoute) return;
    setArchiving(true);
    const statusMap = loadPodStatus();
    archiveCurrentDispatchRun(driverRoutes, drivers, statusMap, {
      runDate: archiveDate,
      label: archiveLabel,
    });
    setArchiveLabel('');
    setArchiveDate(new Date().toISOString().split('T')[0]);
    setArchiving(false);
    loadArchive();
  };

  const handleDelete = (id) => {
    deleteArchivedRun(id);
    loadArchive();
  };

  const handleClear = () => {
    if (confirmClear) {
      clearDispatchArchive();
      loadArchive();
      setConfirmClear(false);
    } else {
      setConfirmClear(true);
      setTimeout(() => setConfirmClear(false), 3000);
    }
  };

  const handleExportCsv = () => {
    exportArchiveCsv(archiveRuns);
  };

  const trends = useMemo(() => computeMultiDayTrends(archiveRuns), [archiveRuns]);

  if (!hasRoute) return null;

  return (
    <>
      <button
        type="button"
        onClick={() => setIsOpen(true)}
        className="inline-flex items-center gap-1.5 rounded-lg border border-indigo-500/40 bg-indigo-500/10 px-3 py-1.5 text-xs font-semibold text-indigo-300 hover:bg-indigo-500/20 transition-colors cursor-pointer"
      >
        <Archive className="w-3.5 h-3.5" />
        Run History
        {archiveRuns.length > 0 && (
          <span className="inline-flex items-center justify-center w-5 h-5 rounded-full bg-indigo-500/30 text-[10px] font-bold text-indigo-300">
            {archiveRuns.length}
          </span>
        )}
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
                <div className="w-8 h-8 rounded-lg bg-indigo-500/20 flex items-center justify-center">
                  <Archive className="w-4 h-4 text-indigo-400" />
                </div>
                <div>
                  <h2 className="text-sm font-bold text-slate-100">Historical Dispatch Run Archive</h2>
                  <p className="text-[11px] text-slate-400">Multi-day trends &amp; run history</p>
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

            {/* Archive Current Run Bar */}
            <div className="p-4 border-b border-slate-800 bg-slate-950/50 rounded-t-xl">
              <div className="flex flex-wrap items-end gap-3 mb-3">
                <div className="flex-1 min-w-[180px]">
                  <label className="block text-[10px] font-semibold uppercase tracking-wider text-slate-400 mb-1">
                    <Calendar className="w-3 h-3 inline -bottom-0.5 mr-1" /> Date
                  </label>
                  <input
                    type="date"
                    value={archiveDate}
                    onChange={(e) => setArchiveDate(e.target.value)}
                    className="w-full rounded-lg border border-slate-700 bg-slate-900/80 px-2.5 py-1.5 text-xs text-slate-100 focus:border-indigo-500 focus:outline-none"
                  />
                </div>
                <div className="flex-1 min-w-[200px]">
                  <label className="block text-[10px] font-semibold uppercase tracking-wider text-slate-400 mb-1">
                    <FileText className="w-3 h-3 inline -bottom-0.5 mr-1" /> Run Label
                  </label>
                  <input
                    type="text"
                    value={archiveLabel}
                    onChange={(e) => setArchiveLabel(e.target.value)}
                    placeholder="e.g., Morning Route · 3 Drivers · 12 Stops"
                    className="w-full rounded-lg border border-slate-700 bg-slate-900/80 px-2.5 py-1.5 text-xs text-slate-100 placeholder:text-slate-500 focus:border-indigo-500 focus:outline-none"
                  />
                </div>
                <button
                  type="button"
                  onClick={handleArchive}
                  disabled={archiving}
                  className="shrink-0 inline-flex items-center gap-1.5 rounded-lg bg-indigo-500 hover:bg-indigo-400 text-slate-950 font-bold text-xs py-2 px-4 transition-colors cursor-pointer disabled:opacity-50"
                >
                  <Plus className="w-3.5 h-3.5" />
                  {archiving ? 'Archiving...' : 'Archive Current Run'}
                </button>
              </div>
              <p className="text-[10px] text-slate-500">
                Reads live POD statuses from Driver Mode. Max 30 runs retained (oldest auto-removed).
              </p>
            </div>

            {/* Multi-Day KPI Cards */}
            <div className="p-4 grid grid-cols-2 gap-3 sm:grid-cols-4">
              <TrendKpiCard
                icon={<Archive className="w-5 h-5 text-indigo-400" />}
                label="Archived Runs"
                value={trends.totalRuns}
                color="indigo"
              />
              <TrendKpiCard
                icon={<CheckCircle2 className="w-5 h-5 text-emerald-400" />}
                label="Total Delivered"
                value={trends.totalDeliveredStops}
                color="emerald"
              />
              <TrendKpiCard
                icon={<BarChart2 className="w-5 h-5 text-sky-400" />}
                label="Avg Success Rate"
                value={`${trends.avgSuccessRatePct}%`}
                delta={trends.successRateDelta !== 0 ? `${trends.successRateDelta > 0 ? '+' : ''}${trends.successRateDelta}% vs prev` : null}
                deltaPositive={trends.successRateDelta > 0}
                color="sky"
              />
              <TrendKpiCard
                icon={<Clock className="w-5 h-5 text-amber-400" />}
                label="Total Distance"
                value={`${trends.totalDistanceKm} km`}
                delta={trends.distanceDeltaKm !== 0 ? `${trends.distanceDeltaKm > 0 ? '+' : ''}${trends.distanceDeltaKm} km vs prev` : null}
                deltaPositive={trends.distanceDeltaKm < 0}
                color="amber"
              />
            </div>

            {/* Trend Visualization */}
            {archiveRuns.length > 0 && (
              <div className="px-4 pb-4 border-b border-slate-800">
                <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-400 mb-3 flex items-center gap-2">
                  <BarChart2 className="w-4 h-4 text-indigo-400" />
                  Recent Runs Trend (last {Math.min(7, archiveRuns.length)} runs)
                </h3>
                <div className="grid grid-cols-2 gap-4">
                  {/* Stops Volume Bars */}
                  <div className="space-y-2">
                    <div className="flex items-center justify-between text-[10px] text-slate-400">
                      <span>Stops Volume</span>
                      <span className="font-medium text-slate-300">Delivered / Total</span>
                    </div>
                    {archiveRuns.slice(0, 7).reverse().map((run, idx) => (
                      <TrendBar
                        key={run.id}
                        label={run.runDate}
                        primary={run.deliveredCount}
                        secondary={run.totalStops - run.deliveredCount}
                        max={Math.max(...archiveRuns.slice(0, 7).map((r) => r.totalStops), 1)}
                        primaryColor="emerald"
                        secondaryColor="slate"
                      />
                    ))}
                  </div>

                  {/* Success Rate Bars */}
                  <div className="space-y-2">
                    <div className="flex items-center justify-between text-[10px] text-slate-400">
                      <span>Success Rate</span>
                      <span className="font-medium text-slate-300">% delivered</span>
                    </div>
                    {archiveRuns.slice(0, 7).reverse().map((run, idx) => (
                      <SuccessRateBar
                        key={run.id}
                        label={run.runDate}
                        rate={run.successRatePct}
                        max={100}
                      />
                    ))}
                  </div>
                </div>
              </div>
            )}

            {/* Archived Runs Table */}
            <div className="p-4">
              <div className="flex items-center justify-between mb-3">
                <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-400 flex items-center gap-2">
                  <FileText className="w-4 h-4 text-indigo-400" />
                  Archived Runs ({archiveRuns.length})
                </h3>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={handleExportCsv}
                    disabled={archiveRuns.length === 0}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-emerald-500/40 bg-emerald-500/10 px-2.5 py-1.5 text-xs font-semibold text-emerald-300 hover:bg-emerald-500/20 transition-colors cursor-pointer disabled:opacity-50"
                  >
                    <Download className="w-3.5 h-3.5" />
                    Export CSV
                  </button>
                  {archiveRuns.length > 0 && (
                    <button
                      type="button"
                      onClick={handleClear}
                      className={`inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-xs font-semibold transition-colors cursor-pointer ${
                        confirmClear
                          ? 'bg-rose-500/20 border-rose-500/40 text-rose-300'
                          : 'bg-slate-900/80 border-slate-700 text-slate-400 hover:bg-slate-800'
                      }`}
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                      {confirmClear ? 'Confirm Clear?' : 'Clear History'}
                    </button>
                  )}
                </div>
              </div>

              {archiveRuns.length > 0 ? (
                <div className="rounded-xl border border-slate-800 bg-slate-950/50 overflow-hidden">
                  <table className="w-full text-sm">
                    <thead>
                      <tr className="bg-slate-900/80 border-b border-slate-800 text-left text-[10px] font-semibold text-slate-400 uppercase tracking-wider">
                        <th className="px-4 py-2.5">Date</th>
                        <th className="px-4 py-2.5">Label</th>
                        <th className="px-4 py-2.5 text-center">Drivers</th>
                        <th className="px-4 py-2.5 text-center">Stops</th>
                        <th className="px-4 py-2.5 text-center">Delivered</th>
                        <th className="px-4 py-2.5 text-center">Failed</th>
                        <th className="px-4 py-2.5 text-center">Success %</th>
                        <th className="px-4 py-2.5 text-center">Distance</th>
                        <th className="px-4 py-2.5 text-center">Cost</th>
                        <th className="px-4 py-2.5 text-center">Actions</th>
                      </tr>
                    </thead>
                    <tbody>
                      {archiveRuns.map((run) => (
                        <tr key={run.id} className="border-b border-slate-800/50 hover:bg-slate-900/50">
                          <td className="px-4 py-3 text-[11px] text-slate-300 font-mono">{run.runDate}</td>
                          <td className="px-4 py-3 text-slate-100 truncate max-w-[200px]">{run.label}</td>
                          <td className="px-4 py-3 text-center text-slate-300">{run.driverCount}</td>
                          <td className="px-4 py-3 text-center text-slate-300">{run.totalStops}</td>
                          <td className="px-4 py-3 text-center text-emerald-400 font-semibold">{run.deliveredCount}</td>
                          <td className="px-4 py-3 text-center text-rose-400 font-semibold">{run.failedCount}</td>
                          <td className="px-4 py-3 text-center">
                            <span className={`inline-flex items-center justify-center rounded-full px-2 py-0.5 text-[10px] font-bold ${
                              run.successRatePct === 100 ? 'bg-emerald-500/20 text-emerald-300 border-emerald-500/40' :
                              run.successRatePct >= 80 ? 'bg-sky-500/20 text-sky-300 border-sky-500/40' :
                              run.successRatePct >= 60 ? 'bg-amber-500/20 text-amber-300 border-amber-500/40' :
                              'bg-rose-500/20 text-rose-300 border-rose-500/40'
                            } border`}>
                              {run.successRatePct}%
                            </span>
                          </td>
                          <td className="px-4 py-3 text-center text-slate-300 font-mono">{run.totalDistanceKm} km</td>
                          <td className="px-4 py-3 text-center text-slate-300 font-mono">₹{run.estimatedCost.toLocaleString()}</td>
                          <td className="px-4 py-3 text-center">
                            <button
                              type="button"
                              onClick={() => handleDelete(run.id)}
                              className="inline-flex items-center justify-center rounded p-1 text-slate-500 hover:text-rose-400 hover:bg-rose-500/10 transition-colors cursor-pointer"
                              title="Delete this run"
                            >
                              <Trash2 className="w-4 h-4" />
                            </button>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              ) : (
                <div className="rounded-xl border border-slate-800 bg-slate-950/50 p-8 text-center">
                  <Archive className="w-12 h-12 text-slate-700 mx-auto mb-2" />
                  <p className="text-slate-400">No archived runs yet.</p>
                  <p className="text-[11px] text-slate-500 mt-1">Click "Archive Current Run" above to save today's dispatch.</p>
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </>
  );
}

function TrendKpiCard({ icon, label, value, delta, deltaPositive, color }) {
  const colors = {
    indigo: 'bg-indigo-500/10 border-indigo-500/30 text-indigo-300',
    emerald: 'bg-emerald-500/10 border-emerald-500/30 text-emerald-300',
    sky: 'bg-sky-500/10 border-sky-500/30 text-sky-300',
    amber: 'bg-amber-500/10 border-amber-500/30 text-amber-300',
  };
  return (
    <div className={`rounded-xl border p-3 ${colors[color]}`}>
      <div className="flex items-center gap-2 mb-1">
        {icon}
        <span className="text-[10px] font-semibold uppercase tracking-wider">{label}</span>
      </div>
      <div className="text-xl font-bold">{value}</div>
      {delta && (
        <div className="flex items-center gap-1 mt-1">
          {deltaPositive ? (
            <TrendingUp className="w-3 h-3 text-emerald-400" />
          ) : (
            <TrendingDown className="w-3 h-3 text-rose-400" />
          )}
          <span className={`text-[10px] font-medium ${deltaPositive ? 'text-emerald-400' : 'text-rose-400'}`}>
            {delta}
          </span>
        </div>
      )}
    </div>
  );
}

function TrendBar({ label, primary, secondary, max, primaryColor, secondaryColor }) {
  const primaryPct = max > 0 ? (primary / max) * 100 : 0;
  const secondaryPct = max > 0 ? (secondary / max) * 100 : 0;
  const primaryColors = {
    emerald: 'bg-emerald-500',
    slate: 'bg-slate-600',
  };
  const secondaryColors = {
    emerald: 'bg-emerald-500',
    slate: 'bg-slate-600',
  };
  return (
    <div className="flex items-center gap-2 text-[10px]">
      <span className="w-16 shrink-0 text-slate-400 font-mono">{label}</span>
      <div className="flex-1 h-3 rounded-full bg-slate-800/50 overflow-hidden relative">
        {secondaryPct > 0 && (
          <div
            className="absolute left-0 top-0 bottom-0 rounded-l-full"
            style={{ width: `${secondaryPct}%`, backgroundColor: secondaryColors[secondaryColor] }}
          />
        )}
        {primaryPct > 0 && (
          <div
            className="absolute left-0 top-0 bottom-0 rounded-r-full"
            style={{ width: `${primaryPct}%`, backgroundColor: primaryColors[primaryColor] }}
          />
        )}
      </div>
      <span className="shrink-0 w-16 text-right text-slate-300 font-mono">{primary + secondary}</span>
    </div>
  );
}

function SuccessRateBar({ label, rate, max }) {
  const pct = max > 0 ? (rate / max) * 100 : 0;
  let color = 'bg-rose-500';
  if (rate === 100) color = 'bg-emerald-500';
  else if (rate >= 80) color = 'bg-sky-500';
  else if (rate >= 60) color = 'bg-amber-500';

  return (
    <div className="flex items-center gap-2 text-[10px]">
      <span className="w-16 shrink-0 text-slate-400 font-mono">{label}</span>
      <div className="flex-1 h-3 rounded-full bg-slate-800/50 overflow-hidden">
        <div className={`h-full rounded-full ${color}`} style={{ width: `${pct}%` }} />
      </div>
      <span className="shrink-0 w-14 text-right text-slate-300 font-mono">{rate}%</span>
    </div>
  );
}