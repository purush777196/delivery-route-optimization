import { useState } from 'react';
import { Check, X, Truck, Package, User, MessageSquare, AlertCircle, RotateCcw, ChevronDown, ChevronUp } from 'lucide-react';
import { useDeliveryStatus, DELIVERY_STATUSES } from '../hooks/useDeliveryStatus';

export default function StopPodTracker({ stops }) {
  const deliveryStops = stops?.filter((s) => !s.isDepot) || [];
  const {
    getStopStatus,
    updateStopStatus,
    getSummary,
    resetStatuses,
    FAILURE_REASONS,
  } = useDeliveryStatus();

  const summary = getSummary(deliveryStops);
  const [expandedStopId, setExpandedStopId] = useState(null);
  const [recipientName, setRecipientName] = useState('');
  const [podNote, setPodNote] = useState('');
  const [failureReason, setFailureReason] = useState('');

  const handleStatusClick = (stopId, newStatus) => {
    if (newStatus === 'delivered') {
      setRecipientName('');
      setPodNote('');
      setExpandedStopId(stopId);
    } else if (newStatus === 'failed') {
      setFailureReason('');
      setExpandedStopId(stopId);
    } else {
      updateStopStatus(stopId, { status: newStatus });
      setExpandedStopId(null);
    }
  };

  const handleConfirmDelivered = (stopId) => {
    updateStopStatus(stopId, {
      status: 'delivered',
      recipientName: recipientName.trim() || undefined,
      podNote: podNote.trim() || undefined,
      failureReason: undefined,
    });
    setExpandedStopId(null);
  };

  const handleConfirmFailed = (stopId) => {
    updateStopStatus(stopId, {
      status: 'failed',
      failureReason: failureReason || undefined,
      recipientName: undefined,
      podNote: undefined,
    });
    setExpandedStopId(null);
  };

  const renderStatusBadge = (status) => {
    const cfg = DELIVERY_STATUSES[status] || DELIVERY_STATUSES.pending;
    return (
      <span className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[10px] font-bold uppercase ${cfg.bg} ${cfg.text} border ${cfg.border}`}>
        {cfg.label}
      </span>
    );
  };

  const renderQuickActions = (stop) => {
    const currentStatus = getStopStatus(stop.id).status;
    const isDelivered = currentStatus === 'delivered';
    const isFailed = currentStatus === 'failed';
    const isInTransit = currentStatus === 'in_transit';

    return (
      <div className="flex items-center gap-1.5">
        <button
          type="button"
          onClick={() => handleStatusClick(stop.id, 'in_transit')}
          disabled={isInTransit}
          className={`inline-flex items-center gap-1 rounded-lg px-2 py-1 text-[10px] font-semibold transition-all cursor-pointer ${
            isInTransit
              ? 'bg-sky-500/20 text-sky-300 border border-sky-500/40 cursor-default'
              : 'bg-slate-800/50 text-slate-300 border border-slate-700/60 hover:bg-sky-500/10 hover:border-sky-500/30 hover:text-sky-300'
          }`}
          title="Mark En Route"
        >
          <Truck className="w-3 h-3" />
          En Route
        </button>
        <button
          type="button"
          onClick={() => handleStatusClick(stop.id, 'delivered')}
          disabled={isDelivered}
          className={`inline-flex items-center gap-1 rounded-lg px-2 py-1 text-[10px] font-semibold transition-all cursor-pointer ${
            isDelivered
              ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/40 cursor-default'
              : 'bg-slate-800/50 text-slate-300 border border-slate-700/60 hover:bg-emerald-500/10 hover:border-emerald-500/30 hover:text-emerald-300'
          }`}
          title="Mark Delivered"
        >
          <Check className="w-3 h-3" />
          Delivered
        </button>
        <button
          type="button"
          onClick={() => handleStatusClick(stop.id, 'failed')}
          disabled={isFailed}
          className={`inline-flex items-center gap-1 rounded-lg px-2 py-1 text-[10px] font-semibold transition-all cursor-pointer ${
            isFailed
              ? 'bg-rose-500/20 text-rose-300 border border-rose-500/40 cursor-default'
              : 'bg-slate-800/50 text-slate-300 border border-slate-700/60 hover:bg-rose-500/10 hover:border-rose-500/30 hover:text-rose-300'
          }`}
          title="Mark Failed"
        >
          <X className="w-3 h-3" />
          Failed
        </button>
      </div>
    );
  };

  const renderExpandedForm = (stop) => {
    const currentStatus = getStopStatus(stop.id).status;
    const isDelivered = currentStatus === 'delivered';
    const isFailed = currentStatus === 'failed';

    if (expandedStopId !== stop.id) return null;

    if (isDelivered) {
      return (
        <div className="mt-2 animate-slide-down rounded-lg border border-emerald-500/30 bg-emerald-500/5 p-3 space-y-2">
          <div className="flex items-center gap-2 text-xs font-medium text-emerald-300">
            <Package className="w-3.5 h-3.5" />
            Proof of Delivery
          </div>
          <label className="flex flex-col gap-1 text-[11px] text-slate-300">
            <span className="font-medium">Recipient Name</span>
            <input
              type="text"
              value={recipientName}
              onChange={(e) => setRecipientName(e.target.value)}
              placeholder="e.g., John Smith"
              className="rounded border border-slate-700 bg-slate-900 px-2 py-1 text-slate-100 focus:border-emerald-500 focus:outline-none"
            />
          </label>
          <label className="flex flex-col gap-1 text-[11px] text-slate-300">
            <span className="font-medium">POD Note</span>
            <textarea
              value={podNote}
              onChange={(e) => setPodNote(e.target.value)}
              placeholder="Signature, photo ref, instructions..."
              rows={2}
              className="rounded border border-slate-700 bg-slate-900 px-2 py-1 text-slate-100 focus:border-emerald-500 focus:outline-none"
            />
          </label>
          <div className="flex gap-2 pt-1">
            <button
              type="button"
              onClick={() => handleConfirmDelivered(stop.id)}
              className="flex-1 inline-flex items-center justify-center gap-1 rounded-lg px-2 py-1.5 text-xs font-semibold bg-emerald-500/20 text-emerald-300 border border-emerald-500/40 hover:bg-emerald-500/30 transition-colors cursor-pointer"
            >
              <Check className="w-3.5 h-3.5" />
              Confirm Delivered
            </button>
            <button
              type="button"
              onClick={() => setExpandedStopId(null)}
              className="inline-flex items-center justify-center gap-1 rounded-lg px-2 py-1.5 text-xs font-semibold bg-slate-800 text-slate-300 border border-slate-700 hover:bg-slate-700 transition-colors cursor-pointer"
            >
              <X className="w-3.5 h-3.5" />
              Cancel
            </button>
          </div>
        </div>
      );
    }

    if (isFailed) {
      return (
        <div className="mt-2 animate-slide-down rounded-lg border border-rose-500/30 bg-rose-500/5 p-3 space-y-2">
          <div className="flex items-center gap-2 text-xs font-medium text-rose-300">
            <AlertCircle className="w-3.5 h-3.5" />
            Delivery Failed
          </div>
          <label className="flex flex-col gap-1 text-[11px] text-slate-300">
            <span className="font-medium">Failure Reason</span>
            <select
              value={failureReason}
              onChange={(e) => setFailureReason(e.target.value)}
              className="rounded border border-slate-700 bg-slate-900 px-2 py-1 text-slate-100 focus:border-rose-500 focus:outline-none"
            >
              <option value="">Select reason...</option>
              {FAILURE_REASONS.map((r) => (
                <option key={r} value={r}>{r}</option>
              ))}
            </select>
          </label>
          <div className="flex gap-2 pt-1">
            <button
              type="button"
              onClick={() => handleConfirmFailed(stop.id)}
              disabled={!failureReason}
              className="flex-1 inline-flex items-center justify-center gap-1 rounded-lg px-2 py-1.5 text-xs font-semibold bg-rose-500/20 text-rose-300 border border-rose-500/40 hover:bg-rose-500/30 transition-colors cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
            >
              <X className="w-3.5 h-3.5" />
              Confirm Failed
            </button>
            <button
              type="button"
              onClick={() => setExpandedStopId(null)}
              className="inline-flex items-center justify-center gap-1 rounded-lg px-2 py-1.5 text-xs font-semibold bg-slate-800 text-slate-300 border border-slate-700 hover:bg-slate-700 transition-colors cursor-pointer"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              Cancel
            </button>
          </div>
        </div>
      );
    }

    return null;
  };

  if (!deliveryStops.length) return null;

  return (
    <div className="rounded-xl border border-slate-700/60 bg-slate-900/70 p-3 space-y-3 animate-slide-down">
      {/* Progress Bar */}
      <div className="space-y-1.5">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Package className="w-4 h-4 text-sky-400" />
            <span className="text-sm font-semibold text-slate-100">Live Delivery Status</span>
          </div>
          <div className="flex items-center gap-2">
            <span className="text-xs font-mono text-sky-300">
              {summary.delivered + summary.failed} / {summary.total} Delivered
            </span>
            <span className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[10px] font-bold uppercase ${
              summary.completionPct === 100 ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/30'
              : summary.completionPct > 0 ? 'bg-sky-500/20 text-sky-300 border border-sky-500/30'
              : 'bg-slate-800 text-slate-400 border border-slate-700'
            }`}>
              {summary.completionPct}%
            </span>
          </div>
        </div>
        <div className="h-1.5 rounded-full bg-slate-800 overflow-hidden">
          <div
            className={`h-full rounded-full transition-all duration-300 ${
              summary.completionPct === 100 ? 'bg-emerald-500'
              : summary.completionPct > 0 ? 'bg-sky-500'
              : 'bg-slate-700'
            }`}
            style={{ width: `${summary.completionPct}%` }}
          />
        </div>
        <div className="flex gap-4 text-[10px] text-slate-500">
          <span className="flex items-center gap-1 text-emerald-400">{summary.delivered} Delivered</span>
          <span className="flex items-center gap-1 text-rose-400">{summary.failed} Failed</span>
          <span className="flex items-center gap-1 text-sky-400">{summary.inTransit} En Route</span>
          <span className="flex items-center gap-1 text-slate-500">{summary.pending} Pending</span>
        </div>
      </div>

      {/* Stop List */}
      <div className="space-y-2 max-h-64 overflow-y-auto pr-1">
        {deliveryStops.map((stop) => {
          const status = getStopStatus(stop.id);
          return (
            <div key={stop.id} className="rounded-lg border border-slate-700/60 bg-slate-950/60 p-2.5 space-y-2">
              <div className="flex items-start justify-between gap-2">
                <div className="flex-1 min-w-0 flex items-center gap-2">
                  <span className="w-6 h-6 flex items-center justify-center rounded-full bg-slate-800 text-[10px] font-bold text-slate-400 shrink-0">
                    {stop.stopNumber ?? stop.sequence ?? '?'}
                  </span>
                  <div className="min-w-0">
                    <div className="font-medium text-slate-100 truncate">{stop.label}</div>
                    <div className="text-[10px] text-slate-500 truncate">{stop.address}</div>
                  </div>
                </div>
                <div className="flex items-center gap-1.5 shrink-0">
                  {renderStatusBadge(status.status)}
                  {status.updatedAt && (
                    <span className="text-[10px] text-slate-500 font-mono">{status.updatedAt}</span>
                  )}
                </div>
              </div>

              <div className="flex items-center justify-between">
                <div className="flex items-center gap-1.5 text-[10px] text-slate-400">
                  {stop.weightKg && (
                    <span className="flex items-center gap-0.5">
                      <Package className="w-3 h-3" />
                      {stop.weightKg} kg
                    </span>
                  )}
                  {stop.timeWindow && stop.timeWindow !== 'Anytime' && (
                    <span className="flex items-center gap-0.5">
                      <MessageSquare className="w-3 h-3" />
                      {stop.timeWindow}
                    </span>
                  )}
                </div>
                {renderQuickActions(stop)}
              </div>

              {renderExpandedForm(stop)}

              {(status.status === 'delivered' || status.status === 'failed') && (
                <div className="pt-1 border-t border-slate-800/50 space-y-1 text-[10px] text-slate-400">
                  {status.recipientName && (
                    <div className="flex items-center gap-1">
                      <User className="w-3 h-3" />
                      <span>Recipient: <span className="text-slate-300">{status.recipientName}</span></span>
                    </div>
                  )}
                  {status.podNote && (
                    <div className="flex items-center gap-1">
                      <MessageSquare className="w-3 h-3" />
                      <span>Note: <span className="text-slate-300">{status.podNote}</span></span>
                    </div>
                  )}
                  {status.failureReason && (
                    <div className="flex items-center gap-1 text-rose-300">
                      <AlertCircle className="w-3 h-3" />
                      <span>Reason: <span className="font-medium">{status.failureReason}</span></span>
                    </div>
                  )}
                </div>
              )}
            </div>
          );
        })}
      </div>

      {/* Reset Button */}
      {(summary.delivered > 0 || summary.failed > 0 || summary.inTransit > 0) && (
        <button
          type="button"
          onClick={() => {
            if (window.confirm('Reset all delivery statuses for this route?')) {
              resetStatuses();
            }
          }}
          className="w-full inline-flex items-center justify-center gap-1.5 rounded-lg px-3 py-2 text-xs font-semibold bg-slate-800 text-slate-300 border border-slate-700 hover:bg-slate-700 hover:text-rose-300 hover:border-rose-500/50 transition-colors cursor-pointer"
        >
          <RotateCcw className="w-3.5 h-3.5" />
          Reset All Statuses
        </button>
      )}
    </div>
  );
}