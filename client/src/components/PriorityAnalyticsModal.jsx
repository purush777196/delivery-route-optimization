import { useState, useEffect, useCallback } from 'react';
import {
  XCircle,
  Zap,
  Package,
  TrendingUp,
  AlertTriangle,
  Clock,
  CheckCircle2,
  Loader2,
  XCircle as XCircleIcon,
} from 'lucide-react';
import { analyzePriorityFulfillment } from '../utils/priorityAnalytics';

const STORAGE_KEY = 'dro_delivery_status_v1';

function loadStatusMap() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    return raw ? JSON.parse(raw) : {};
  } catch {
    return {};
  }
}

export default function PriorityAnalyticsModal({ driverRoutes, drivers }) {
  const [isOpen, setIsOpen] = useState(false);
  const [analysis, setAnalysis] = useState(null);

  const hasRoute = driverRoutes && driverRoutes.length > 0;

  const rebuildAnalysis = useCallback(() => {
    const statusMap = loadStatusMap();
    const newAnalysis = analyzePriorityFulfillment(driverRoutes, drivers, statusMap);
    setAnalysis(newAnalysis);
  }, [driverRoutes, drivers]);

  useEffect(() => {
    if (isOpen) {
      rebuildAnalysis();
    }
  }, [isOpen, rebuildAnalysis]);

  useEffect(() => {
    const handleStorage = (e) => {
      if (e.key === STORAGE_KEY && isOpen) {
        rebuildAnalysis();
      }
    };
    window.addEventListener('storage', handleStorage);
    window.addEventListener('focus', rebuildAnalysis);
    return () => {
      window.removeEventListener('storage', handleStorage);
      window.removeEventListener('focus', rebuildAnalysis);
    };
  }, [isOpen, rebuildAnalysis]);

  if (!hasRoute) return null;

  const priority = analysis?.priority;
  const standard = analysis?.standard;
  const alerts = analysis?.openPriorityAlerts;
  const firstHalfPct = analysis?.firstHalfPriorityPct ?? 0;
  const totalPriorityStops = priority?.totalStops ?? 0;
  const openAlertCount = alerts?.length ?? 0;

  return (
    <>
      <button
        type="button"
        onClick={() => setIsOpen(true)}
        className="inline-flex items-center gap-1.5 rounded-lg border border-rose-500/40 bg-rose-500/10 px-3 py-1.5 text-xs font-semibold text-rose-300 hover:bg-rose-500/20 transition-colors cursor-pointer"
      >
        <Zap className="w-3.5 h-3.5" />
        Priority SLA
        {(totalPriorityStops > 0 || openAlertCount > 0) && (
          <span className="inline-flex items-center justify-center rounded-full bg-rose-500 text-[10px] font-bold px-1.5 h-4 min-w-4">
            {openAlertCount > 0 ? openAlertCount : totalPriorityStops}
          </span>
        )}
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
                <div className="w-8 h-8 rounded-lg bg-rose-500/20 flex items-center justify-center">
                  <Zap className="w-4 h-4 text-rose-400" />
                </div>
                <div>
                  <h2 className="text-sm font-bold text-slate-100">Priority &amp; Express Tier Fulfillment Analytics</h2>
                  <p className="text-[11px] text-slate-400">Completion, sequencing efficiency &amp; open priority watchlist</p>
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

            {/* Tier Comparison Cards */}
            <div className="p-5 grid grid-cols-1 gap-3 sm:grid-cols-2">
              <TierComparisonCard
                title="Priority / Express"
                icon={<Zap className="w-5 h-5 text-rose-400" />}
                stats={priority}
                color="rose"
              />
              <TierComparisonCard
                title="Standard"
                icon={<Package className="w-5 h-5 text-sky-400" />}
                stats={standard}
                color="sky"
              />
            </div>

            {/* Priority Sequencing Efficiency */}
            <div className="px-5 pb-4">
              <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-400 mb-3 flex items-center gap-2">
                <TrendingUp className="w-4 h-4 text-amber-400" />
                Priority Sequencing Efficiency
              </h3>
              <div className="rounded-xl border border-slate-800 bg-slate-950/50 p-4">
                <div className="flex items-center justify-between mb-2">
                  <span className="text-sm font-medium text-slate-300">Priority First-Half Rate</span>
                  <span className="text-lg font-bold text-amber-300">{firstHalfPct}%</span>
                </div>
                <div className="h-3 bg-slate-800 rounded-full overflow-hidden">
                  <div
                    className="h-full bg-gradient-to-r from-rose-500 to-amber-400 rounded-full"
                    style={{ width: `${firstHalfPct}%` }}
                  />
                </div>
                <p className="text-[11px] text-slate-400 mt-2">
                  {firstHalfPct}% of priority stops dispatched in the first half of driver routes
                  {firstHalfPct < 70 && ' — consider re-sequencing for earlier priority delivery'}
                </p>
              </div>
            </div>

            {/* Open Priority Watchlist */}
            <div className="px-5 pb-5">
              <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-400 mb-3 flex items-center gap-2">
                <AlertTriangle className="w-4 h-4 text-rose-400" />
                Open Priority Watchlist
                <span className="text-[10px] text-slate-500">({openAlertCount})</span>
              </h3>
              {openAlertCount > 0 ? (
                <div className="rounded-xl border border-slate-800 bg-slate-950/50 overflow-hidden">
                  <table className="w-full text-sm">
                    <thead>
                      <tr className="bg-slate-900/80 border-b border-slate-800 text-left text-[11px] font-semibold text-slate-400 uppercase tracking-wider">
                        <th className="px-4 py-2.5">Stop</th>
                        <th className="px-4 py-2.5 text-center">Seq</th>
                        <th className="px-4 py-2.5">Driver</th>
                        <th className="px-4 py-2.5">Time Window</th>
                        <th className="px-4 py-2.5 text-center">Status</th>
                      </tr>
                    </thead>
                    <tbody>
                      {alerts.map((alert, i) => (
                        <tr key={i} className="border-b border-slate-800/50 hover:bg-slate-900/50">
                          <td className="px-4 py-3 font-medium text-slate-100">{alert.stopLabel}</td>
                          <td className="px-4 py-3 text-center text-slate-300 font-mono">
                            #{alert.stopSeq} of {alert.totalDriverStops}
                          </td>
                          <td className="px-4 py-3 text-slate-300">{alert.driverName}</td>
                          <td className="px-4 py-3 text-slate-400 text-[11px]">{alert.timeWindow}</td>
                          <td className="px-4 py-3 text-center">
                            <PriorityStatusPill status={alert.status} />
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              ) : (
                <div className="rounded-xl border border-emerald-500/30 bg-emerald-500/10 p-6 text-center">
                  <CheckCircle2 className="w-12 h-12 text-emerald-500 mx-auto mb-2" />
                  <p className="text-emerald-300 font-medium">All priority stops delivered.</p>
                  <p className="text-[11px] text-slate-500 mt-1">No open priority alerts at this time.</p>
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </>
  );
}

function TierComparisonCard({ title, icon, stats, color }) {
  const colors = {
    rose: 'bg-rose-500/10 border-rose-500/30 text-rose-300',
    sky: 'bg-sky-500/10 border-sky-500/30 text-sky-300',
    amber: 'bg-amber-500/10 border-amber-500/30 text-amber-300',
  };
  const statsData = stats || {
    totalStops: 0,
    deliveredCount: 0,
    completionPct: 0,
    avgSequencePosition: 0,
    totalWeightKg: 0,
  };

  return (
    <div className={`rounded-xl border p-4 ${colors[color]}`}>
      <div className="flex items-center gap-2 mb-3">
        {icon}
        <span className="text-xs font-semibold uppercase tracking-wider">{title}</span>
      </div>
      <div className="grid grid-cols-2 gap-3">
        <div>
          <div className="text-2xl font-bold text-slate-100">{statsData.completionPct}%</div>
          <div className="text-[11px] text-slate-400">Completion</div>
        </div>
        <div>
          <div className="text-2xl font-bold text-slate-100">{statsData.deliveredCount} / {statsData.totalStops}</div>
          <div className="text-[11px] text-slate-400">Delivered / Total</div>
        </div>
        <div>
          <div className="text-2xl font-bold text-slate-100">{statsData.avgSequencePosition}</div>
          <div className="text-[11px] text-slate-400">Avg Stop Order #</div>
        </div>
        <div>
          <div className="text-2xl font-bold text-slate-100">{statsData.totalWeightKg} kg</div>
          <div className="text-[11px] text-slate-400">Total Weight</div>
        </div>
      </div>
    </div>
  );
}

function PriorityStatusPill({ status }) {
  const styles = {
    failed: 'bg-rose-500/20 text-rose-300 border-rose-500/40',
    in_transit: 'bg-sky-500/20 text-sky-300 border-sky-500/40',
    pending: 'bg-amber-500/20 text-amber-300 border-amber-500/40',
    delivered: 'bg-emerald-500/20 text-emerald-300 border-emerald-500/40',
  };
  const icons = {
    failed: <XCircleIcon className="w-3 h-3" />,
    in_transit: <Loader2 className="w-3 h-3 animate-spin" />,
    pending: <Clock className="w-3 h-3" />,
    delivered: <CheckCircle2 className="w-3 h-3" />,
  };
  const labels = {
    failed: 'Failed',
    in_transit: 'En Route',
    pending: 'Pending',
    delivered: 'Delivered',
  };
  return (
    <span className={`inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[10px] font-bold ${styles[status] || styles.pending}`}>
      {icons[status] || icons.pending}
      {labels[status] || 'Unknown'}
    </span>
  );
}