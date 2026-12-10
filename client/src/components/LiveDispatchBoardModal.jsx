import { useState, useEffect, useRef, useCallback } from 'react';
import { Download, RefreshCw, AlertTriangle, Truck, CheckCircle, Clock, X, ChevronDown, ChevronUp, Users, Package } from 'lucide-react';
import { useDeliveryStatus } from '../hooks/useDeliveryStatus';
import { computeLiveDispatchMetrics } from '../utils/dispatchLiveMetrics';

export default function LiveDispatchBoardModal({ driverRoutes, drivers }) {
  const [isOpen, setIsOpen] = useState(false);
  const [lastRefresh, setLastRefresh] = useState(Date.now());
  const modalRef = useRef(null);
  const { statusMap } = useDeliveryStatus();

  const hasRoutes = driverRoutes && driverRoutes.length > 0;

  const metrics = computeLiveDispatchMetrics(driverRoutes, drivers || [], statusMap);

  const triggerRefresh = useCallback(() => {
    setLastRefresh((prev) => prev + 1);
  }, []);

  useEffect(() => {
    function handleStorageChange(e) {
      if (e.key === 'dro_delivery_status_v1') {
        triggerRefresh();
      }
    }
    function handleFocus() {
      triggerRefresh();
    }
    window.addEventListener('storage', handleStorageChange);
    window.addEventListener('focus', handleFocus);
    return () => {
      window.removeEventListener('storage', handleStorageChange);
      window.removeEventListener('focus', handleFocus);
    };
  }, [triggerRefresh]);

  useEffect(() => {
    function handleClickOutside(e) {
      if (modalRef.current && !modalRef.current.contains(e.target)) {
        setIsOpen(false);
      }
    }
    if (isOpen) {
      document.addEventListener('mousedown', handleClickOutside);
      document.body.style.overflow = 'hidden';
    }
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
      document.body.style.overflow = '';
    };
  }, [isOpen]);

  const formatTime = (timeStr) => {
    if (!timeStr) return '—';
    return timeStr;
  };

  const renderKPICard = (label, value, icon, color, bgColor, borderColor) => (
    <div className="rounded-xl border p-3 text-center">
      <div className="flex items-center justify-center gap-1.5 mb-1">
        <icon className={`w-4 h-4 ${color}`} />
        <span className="text-[10px] font-semibold uppercase tracking-wider text-slate-400">{label}</span>
      </div>
      <div className="text-2xl font-bold text-slate-100">{value}</div>
    </div>
  );

  const renderProgressSegments = (driver) => {
    const segments = [];
    const total = driver.totalStops;
    if (total === 0) return <div className="h-2.5 w-full rounded-full bg-slate-800" />;

    if (driver.delivered > 0) {
      segments.push(
        <div
          key="delivered"
          className="h-full bg-emerald-500"
          style={{ width: `${(driver.delivered / total) * 100}%` }}
          title={`${driver.delivered} Delivered`}
        />
      );
    }
    if (driver.inTransit > 0) {
      segments.push(
        <div
          key="inTransit"
          className="h-full bg-sky-500"
          style={{ width: `${(driver.inTransit / total) * 100}%` }}
          title={`${driver.inTransit} En Route`}
        />
      );
    }
    if (driver.failed > 0) {
      segments.push(
        <div
          key="failed"
          className="h-full bg-rose-500"
          style={{ width: `${(driver.failed / total) * 100}%` }}
          title={`${driver.failed} Failed`}
        />
      );
    }
    const pendingPct = (driver.pending / total) * 100;
    if (pendingPct > 0) {
      segments.push(
        <div
          key="pending"
          className="h-full bg-slate-700"
          style={{ width: `${pendingPct}%` }}
          title={`${driver.pending} Pending`}
        />
      );
    }

    return (
      <div className="h-2.5 w-full rounded-full bg-slate-800 overflow-hidden flex">
        {segments}
      </div>
    );
  };

  if (!hasRoutes) return null;

  return (
    <div ref={modalRef}>
      <button
        type="button"
        onClick={() => { triggerRefresh(); setIsOpen(true); }}
        className="inline-flex items-center gap-1.5 rounded-xl px-3 py-2 text-xs font-semibold shadow-lg backdrop-blur-md border transition-all cursor-pointer bg-slate-900/90 text-slate-100 border-slate-700/80 hover:bg-slate-800"
        title="Open Live Dispatch Board"
      >
        <Users className="w-3.5 h-3.5" />
        Live Dispatch
        <span className={`inline-flex items-center justify-center rounded-full px-2 py-0.5 text-[10px] font-bold uppercase ${
          metrics.overallCompletionPct === 100 ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/30'
          : metrics.overallCompletionPct > 0 ? 'bg-sky-500/20 text-sky-300 border border-sky-500/30'
          : 'bg-slate-800 text-slate-400 border border-slate-700'
        }`}>
          {metrics.deliveredCount + metrics.failedCount} / {metrics.totalStops}
        </span>
      </button>

      {isOpen && (
        <div className="fixed inset-0 z-[1000] animate-fade-in">
          <div className="absolute inset-0 bg-black/50" onClick={() => setIsOpen(false)} />
          <div className="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 w-full max-w-5xl max-h-[90vh] overflow-y-auto rounded-2xl bg-slate-950 border border-slate-700/80 shadow-2xl animate-slide-down">
            <div className="flex items-center justify-between border-b border-slate-700/60 px-4 py-3">
              <div className="flex items-center gap-2">
                <Users className="w-5 h-5 text-sky-400" />
                <span className="text-lg font-bold text-slate-100">Live Dispatch Operations</span>
                <span className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[10px] font-bold ${
                  metrics.overallCompletionPct === 100 ? 'bg-emerald-500/20 text-emerald-300'
                  : metrics.overallCompletionPct > 0 ? 'bg-sky-500/20 text-sky-300'
                  : 'bg-slate-800 text-slate-400'
                }`}>
                  {metrics.overallCompletionPct}% Complete
                </span>
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={triggerRefresh}
                  className="inline-flex items-center gap-1 rounded-lg border border-slate-700 bg-slate-900 hover:bg-slate-800 px-2.5 py-1.5 text-xs font-medium text-slate-200 transition-colors cursor-pointer"
                  title="Refresh from localStorage"
                >
                  <RefreshCw className="w-3.5 h-3.5" />
                  Refresh
                </button>
                <button
                  type="button"
                  onClick={() => setIsOpen(false)}
                  className="inline-flex items-center gap-1 p-1.5 rounded-lg text-slate-400 hover:text-slate-100 hover:bg-slate-800 transition-colors cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            </div>

            <div className="p-4 space-y-4">
              {/* Fleet KPI Cards */}
              <div className="grid grid-cols-4 gap-3">
                {renderKPICard('Delivered', metrics.deliveredCount, CheckCircle, 'text-emerald-400', 'bg-emerald-500/10', 'border-emerald-500/30')}
                {renderKPICard('En Route', metrics.inTransitCount, Truck, 'text-sky-400', 'bg-sky-500/10', 'border-sky-500/30')}
                {renderKPICard('Pending', metrics.pendingCount, Package, 'text-slate-400', 'bg-slate-800/50', 'border-slate-700/50')}
                {renderKPICard('Exceptions', metrics.failedCount, AlertTriangle, 'text-rose-400', 'bg-rose-500/10', 'border-rose-500/30')}
              </div>

              {/* Per-Driver Live Progress */}
              <div className="rounded-xl border border-slate-700/60 bg-slate-900/50 p-3 space-y-3">
                <div className="flex items-center justify-between">
                  <span className="text-sm font-semibold text-slate-300 flex items-center gap-1.5">
                    <Users className="w-4 h-4 text-sky-400" />
                    Per-Driver Progress
                  </span>
                  <span className="text-[10px] text-slate-500">{metrics.perDriverProgress.length} Active Drivers</span>
                </div>

                <div className="space-y-2">
                  {metrics.perDriverProgress.map((driver) => (
                    <div key={driver.driverIndex} className="rounded-lg border border-slate-700/50 bg-slate-950/60 p-3 space-y-2">
                      <div className="flex items-center justify-between">
                        <div className="flex items-center gap-2">
                          <span
                            className="w-3 h-3 rounded-full"
                            style={{ backgroundColor: driver.driverIndex < 8 ? [
                              '#10b981', '#0ea5e9', '#f59e0b', '#ec4899', '#8b5cf6', '#14b8a6', '#f97316', '#6366f1'
                            ][driver.driverIndex] : '#10b981' }}
                          />
                          <span className="font-medium text-slate-100">{driver.driverName}</span>
                          <span className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[10px] font-bold ${
                            driver.completionPct === 100 ? 'bg-emerald-500/20 text-emerald-300'
                            : driver.completionPct > 0 ? 'bg-sky-500/20 text-sky-300'
                            : 'bg-slate-800 text-slate-400'
                          }`}>
                            {driver.completionPct}%
                          </span>
                        </div>
                        {driver.lastUpdatedAt && (
                          <span className="text-[10px] text-slate-500 font-mono">Updated: {driver.lastUpdatedAt}</span>
                        )}
                      </div>

                      <div className="flex items-center gap-2">
                        {renderProgressSegments(driver)}
                        <span className="text-xs font-mono text-slate-400 shrink-0 w-20 text-right">
                          {driver.delivered + driver.failed}/{driver.totalStops}
                        </span>
                      </div>

                      <div className="flex items-center gap-3 text-[10px] text-slate-400">
                        <span className="flex items-center gap-1 text-emerald-400"><CheckCircle className="w-3 h-3" /> {driver.delivered}</span>
                        <span className="flex items-center gap-1 text-sky-400"><Truck className="w-3 h-3" /> {driver.inTransit}</span>
                        <span className="flex items-center gap-1 text-rose-400"><AlertTriangle className="w-3 h-3" /> {driver.failed}</span>
                        <span className="flex items-center gap-1 text-slate-500"><Package className="w-3 h-3" /> {driver.pending}</span>
                      </div>

                      <div className="pt-1 border-t border-slate-800/50 flex items-center gap-2 text-[11px]">
                        <span className="text-slate-500">Current:</span>
                        <span className={`font-medium ${driver.currentStopLabel === 'Route Complete' || driver.currentStopLabel === 'No Stops' ? 'text-emerald-300' : 'text-sky-300'}`}>
                          {driver.currentStopLabel}
                        </span>
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              {/* Delivery Exceptions Alert List */}
              {metrics.exceptionFeed.length > 0 && (
                <div className="rounded-xl border border-rose-500/40 bg-rose-500/10 p-3 space-y-3 animate-slide-down">
                  <div className="flex items-center gap-2 text-sm font-bold text-rose-300">
                    <AlertTriangle className="w-4 h-4" />
                    Delivery Exceptions ({metrics.exceptionFeed.length})
                  </div>
                  <div className="space-y-2">
                    {metrics.exceptionFeed.map((exc, idx) => (
                      <div
                        key={`${exc.stopId}-${idx}`}
                        className="rounded-lg border border-rose-500/30 bg-rose-500/5 p-2.5 space-y-1.5"
                      >
                        <div className="flex items-start justify-between gap-2">
                          <div className="flex-1 min-w-0">
                            <div className="font-medium text-rose-200">{exc.stopLabel}</div>
                            <div className="text-[10px] text-slate-400">{exc.driverName}</div>
                          </div>
                          {exc.updatedAt && (
                            <span className="text-[10px] text-slate-500 font-mono shrink-0">{exc.updatedAt}</span>
                          )}
                        </div>
                        <div className="flex items-center gap-1.5 text-[11px] text-rose-300">
                          <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
                          <span><strong>Reason:</strong> {exc.failureReason}</span>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {metrics.exceptionFeed.length === 0 && metrics.totalStops > 0 && (
                <div className="rounded-xl border border-emerald-500/30 bg-emerald-500/5 p-3 text-center">
                  <div className="flex items-center justify-center gap-2 text-emerald-300">
                    <CheckCircle className="w-4 h-4" />
                    <span className="font-medium">No Delivery Exceptions</span>
                  </div>
                  <p className="text-[11px] text-slate-400 mt-1">All stops progressing normally</p>
                </div>
              )}

              {metrics.totalStops === 0 && (
                <div className="rounded-xl border border-dashed border-slate-700/60 bg-slate-900/30 p-6 text-center">
                  <Package className="w-8 h-8 text-slate-600 mx-auto mb-2" />
                  <p className="text-sm text-slate-400">No active route loaded</p>
                  <p className="text-xs text-slate-500 mt-1">Optimize a route to monitor live dispatch</p>
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}