import { useState, useRef, useEffect, useCallback } from 'react';
import {
  AlertCircle,
  RotateCcw,
  Download,
  CheckSquare,
  Square,
  Filter,
  X,
  ChevronDown,
  ChevronUp,
  User,
  Truck,
  MapPin,
  Clock,
  Package,
  RefreshCw,
} from 'lucide-react';
import { useDeliveryStatus } from '../hooks/useDeliveryStatus';
import { buildRecoveryQueue, exportRecoveryQueueCsv, triggerFileDownload } from '../utils/failedRecoveryQueue';

export default function FailedRecoveryModal({ driverRoutes, drivers }) {
  const [isOpen, setIsOpen] = useState(false);
  const [selectedIds, setSelectedIds] = useState(new Set());
  const [triggerRefresh, setTriggerRefresh] = useState(0);
  const modalRef = useRef(null);

  const hasRoutes = driverRoutes && driverRoutes.length > 0;
  const { statusMap, updateStopStatus } = useDeliveryStatus();

  const queue = buildRecoveryQueue(driverRoutes, drivers || [], statusMap);
  const { items, reasonBreakdown, totalFailed, totalRecoveryWeightKg } = queue;

  const handleRefresh = useCallback(() => {
    setTriggerRefresh((n) => n + 1);
  }, []);

  useEffect(() => {
    function handleStorageChange(e) {
      if (e.key === 'dro_delivery_status_v1') {
        handleRefresh();
      }
    }
    window.addEventListener('storage', handleStorageChange);
    return () => window.removeEventListener('storage', handleStorageChange);
  }, [handleRefresh]);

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

  const handleSelectAll = () => {
    if (selectedIds.size === items.length) {
      setSelectedIds(new Set());
    } else {
      setSelectedIds(new Set(items.map((i) => i.stopId)));
    }
  };

  const handleSelectOne = (stopId) => {
    setSelectedIds((prev) => {
      const next = new Set(prev);
      if (next.has(stopId)) {
        next.delete(stopId);
      } else {
        next.add(stopId);
      }
      return next;
    });
  };

  const handleResetToPending = () => {
    if (selectedIds.size === 0) return;
    if (!window.confirm(`Reset ${selectedIds.size} failed stop(s) to Pending? Drivers can re-attempt them immediately.`)) return;

    selectedIds.forEach((stopId) => {
      updateStopStatus(stopId, { status: 'pending', failureReason: undefined });
    });
    setSelectedIds(new Set());
    handleRefresh();
  };

  const handleExportCsv = () => {
    if (selectedIds.size === 0) {
      if (!window.confirm('No stops selected. Export all failed stops?')) return;
      const csv = exportRecoveryQueueCsv(items);
      const dateStr = new Date().toISOString().split('T')[0];
      triggerFileDownload(csv, `failed-recovery-${dateStr}.csv`);
      return;
    }
    const selectedItems = items.filter((i) => selectedIds.has(i.stopId));
    const csv = exportRecoveryQueueCsv(selectedItems);
    const dateStr = new Date().toISOString().split('T')[0];
    triggerFileDownload(csv, `failed-recovery-${dateStr}.csv`);
  };

  const reasonPills = Object.entries(reasonBreakdown).map(([reason, count]) => (
    <span
      key={reason}
      className="inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[10px] font-semibold bg-rose-500/20 text-rose-300 border border-rose-500/30"
    >
      {reason} <span className="bg-rose-500 text-rose-50 rounded-full px-1.5 text-[9px]">{count}</span>
    </span>
  ));

  if (!hasRoutes) return null;

  return (
    <div ref={modalRef}>
      <button
        type="button"
        onClick={() => { handleRefresh(); setIsOpen(true); }}
        className={`inline-flex items-center gap-1.5 rounded-xl px-3 py-2 text-xs font-semibold shadow-lg backdrop-blur-md border transition-all cursor-pointer ${
          totalFailed > 0
            ? 'bg-rose-500/15 text-rose-300 border-rose-500/40 hover:bg-rose-500/25'
            : 'bg-slate-900/90 text-slate-100 border-slate-700/80 hover:bg-slate-800'
        }`}
        title="View and manage failed delivery recovery queue"
      >
        <AlertCircle className="w-3.5 h-3.5" />
        Recovery Queue
        <span className={`inline-flex items-center justify-center w-5 h-5 rounded-full text-[10px] font-bold ${
          totalFailed > 0 ? 'bg-rose-500/20 text-rose-300 border border-rose-500/30' : 'bg-slate-800 text-slate-400 border border-slate-700'
        }`}>
          {totalFailed}
        </span>
      </button>

      {isOpen && (
        <div className="fixed inset-0 z-[1000] animate-fade-in">
          <div className="absolute inset-0 bg-black/50" onClick={() => setIsOpen(false)} />
          <div className="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 w-full max-w-4xl max-h-[90vh] overflow-y-auto rounded-2xl bg-slate-950 border border-slate-700/80 shadow-2xl animate-slide-down">
            <div className="flex items-center justify-between border-b border-slate-700/60 px-4 py-3">
              <div className="flex items-center gap-2">
                <AlertCircle className="w-5 h-5 text-rose-400" />
                <span className="text-lg font-bold text-slate-100">Failed Delivery Recovery Queue</span>
                <span className="text-[10px] text-slate-400">({totalFailed} failed stops)</span>
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={handleRefresh}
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
              {totalFailed === 0 ? (
                <div className="rounded-xl border border-emerald-500/30 bg-emerald-500/5 p-8 text-center animate-fade-in">
                  <CheckSquare className="w-12 h-12 text-emerald-400 mx-auto mb-3" />
                  <p className="text-lg font-medium text-emerald-300">All stops are on track</p>
                  <p className="text-sm text-slate-400 mt-1">No failed deliveries to recover.</p>
                </div>
              ) : (
                <>
                  {/* Summary Bar */}
                  <div className="rounded-xl border border-slate-700/60 bg-slate-900/50 p-3 space-y-3">
                    <div className="grid grid-cols-3 gap-3 text-center">
                      <div className="rounded-lg border border-slate-700/50 bg-slate-950/80 p-3">
                        <div className="text-2xl font-bold text-rose-300">{totalFailed}</div>
                        <div className="text-[10px] text-slate-400 uppercase tracking-wider">Failed Stops</div>
                      </div>
                      <div className="rounded-lg border border-slate-700/50 bg-slate-950/80 p-3">
                        <div className="text-2xl font-bold text-amber-300">{totalRecoveryWeightKg} kg</div>
                        <div className="text-[10px] text-slate-400 uppercase tracking-wider">Weight to Re-Dispatch</div>
                      </div>
                      <div className="rounded-lg border border-slate-700/50 bg-slate-950/80 p-3">
                        <div className="text-2xl font-bold text-sky-300">{Object.keys(reasonBreakdown).length}</div>
                        <div className="text-[10px] text-slate-400 uppercase tracking-wider">Unique Reasons</div>
                      </div>
                    </div>

                    {/* Reason Breakdown Pills */}
                    <div className="flex flex-wrap gap-2 pt-1">
                      <span className="text-[10px] text-slate-400 shrink-0 self-center">Reasons:</span>
                      {reasonPills.length > 0 ? reasonPills : (
                        <span className="text-[10px] text-slate-500">No reason data</span>
                      )}
                    </div>
                  </div>

                  {/* Failed Stops List */}
                  <div className="rounded-xl border border-slate-700/60 bg-slate-900/50 p-3 space-y-2">
                    <div className="flex items-center justify-between">
                      <span className="text-sm font-semibold text-slate-300">Failed Stops ({items.length})</span>
                      <div className="flex items-center gap-2">
                        <label className="inline-flex items-center gap-1.5 cursor-pointer">
                          <input
                            type="checkbox"
                            checked={selectedIds.size === items.length && items.length > 0}
                            onChange={handleSelectAll}
                            className="rounded border-slate-600 bg-slate-900 text-emerald-500 focus:ring-emerald-500"
                          />
                          <span className="text-[10px] text-slate-400">Select All</span>
                        </label>
                      </div>
                    </div>

                    <div className="space-y-1.5 max-h-64 overflow-y-auto pr-1">
                      {items.map((item) => {
                        const isSelected = selectedIds.has(item.stopId);
                        return (
                          <label
                            key={item.stopId}
                            className={`flex items-center gap-2 rounded-lg border p-2.5 cursor-pointer transition-all ${
                              isSelected
                                ? 'bg-emerald-500/10 border-emerald-500/40 ring-1 ring-emerald-500/30'
                                : 'bg-slate-950/60 border-slate-700/50 hover:bg-slate-900/80'
                            }`}
                          >
                            <input
                              type="checkbox"
                              checked={isSelected}
                              onChange={() => handleSelectOne(item.stopId)}
                              className="rounded border-slate-600 bg-slate-900 text-emerald-500 focus:ring-emerald-500 shrink-0"
                            />
                            <div className="flex-1 min-w-0 space-y-0.5">
                              <div className="flex items-center gap-1.5 flex-wrap">
                                <span className="font-medium text-slate-100 truncate">{item.label}</span>
                                <span className="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded text-[9px] font-medium bg-rose-500/20 text-rose-300 border border-rose-500/30">
                                  {item.failureReason}
                                </span>
                                <span className="text-[10px] text-slate-500 font-mono">{item.failedAt}</span>
                              </div>
                              <div className="flex flex-wrap gap-2 text-[10px] text-slate-400">
                                {item.customerName && (
                                  <span className="flex items-center gap-0.5">
                                    <User className="w-3 h-3" />
                                    {item.customerName}
                                  </span>
                                )}
                                {item.phone && (
                                  <span className="flex items-center gap-0.5">
                                    <MapPin className="w-3 h-3" />
                                    {item.phone}
                                  </span>
                                )}
                                <span className="flex items-center gap-0.5">
                                  <Truck className="w-3 h-3" />
                                  {item.driverName}
                                </span>
                                <span className="flex items-center gap-0.5">
                                  <Package className="w-3 h-3" />
                                  {item.weightKg} kg
                                </span>
                                {item.timeWindow !== 'Anytime' && (
                                  <span className="flex items-center gap-0.5">
                                    <Clock className="w-3 h-3" />
                                    {item.timeWindow}
                                  </span>
                                )}
                              </div>
                            </div>
                          </label>
                        );
                      })}
                    </div>

                    {/* Actions */}
                    <div className="flex flex-wrap gap-2 pt-2 border-t border-slate-800/50">
                      <button
                        type="button"
                        onClick={handleExportCsv}
                        disabled={items.length === 0}
                        className="inline-flex items-center gap-1.5 rounded-lg px-3 py-2 text-xs font-semibold bg-sky-500/20 text-sky-300 border border-sky-500/40 hover:bg-sky-500/30 transition-colors cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
                      >
                        <Download className="w-3.5 h-3.5" />
                        {selectedIds.size > 0
                          ? `Export Selected (${selectedIds.size}) CSV`
                          : 'Export All Failed Stops CSV'}
                      </button>
                      <button
                        type="button"
                        onClick={handleResetToPending}
                        disabled={selectedIds.size === 0}
                        className="inline-flex items-center gap-1.5 rounded-lg px-3 py-2 text-xs font-semibold bg-emerald-500/20 text-emerald-300 border border-emerald-500/40 hover:bg-emerald-500/30 transition-colors cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
                      >
                        <RotateCcw className="w-3.5 h-3.5" />
                        Reset Selected to Pending ({selectedIds.size})
                      </button>
                      <span className="text-[10px] text-slate-500 self-center ml-auto">
                        CSV is re-import ready for next delivery run
                      </span>
                    </div>
                  </div>
                </>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}