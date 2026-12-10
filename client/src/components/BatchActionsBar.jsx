import { useState } from 'react';
import {
  Check,
  CheckSquare,
  Clock,
  Copy,
  Download,
  Flame,
  RotateCcw,
  Scale,
  Square,
  Trash2,
  X,
} from 'lucide-react';

const TIME_WINDOWS = [
  'Anytime',
  'Morning (9-12)',
  'Afternoon (12-4)',
  'Evening (4-8)',
];

export default function BatchActionsBar({
  selectedCount,
  totalSelectableCount,
  allSelected,
  onToggleSelectAll,
  onMarkPriority,
  onRemovePriority,
  onSetTimeWindow,
  onSetWeight,
  eligiblePendingResetCount,
  resettingPending,
  bulkStatusNotice,
  onResetSelectedToPending,
  eligibleSkippedCount,
  markingSkipped,
  onMarkSelectedSkipped,
  onDuplicateSelected,
  onExportSelected,
  eligibleDeliveredCount,
  markingDelivered,
  onMarkSelectedDelivered,
  onDeleteSelected,
  onClearSelection,
}) {
  const [weightInput, setWeightInput] = useState('2');
  const [confirmingDelete, setConfirmingDelete] = useState(false);
  const [selectedTimeWindow, setSelectedTimeWindow] = useState('');

  if (selectedCount <= 0) return null;

  const handleWeightApply = (e) => {
    e.preventDefault();
    const numeric = Number(weightInput);
    if (!Number.isFinite(numeric) || numeric < 0) return;
    onSetWeight(Math.max(0, numeric));
  };

  return (
    <div
      role="region"
      aria-label="Bulk stop batch actions"
      className="sticky top-0 z-20 rounded-xl border border-sky-500/45 bg-slate-900/95 backdrop-blur-md p-2.5 shadow-xl shadow-slate-950/60 space-y-2"
    >
      {/* Top Row: Selection Count + Filtered Selection + Clear */}
      <div className="flex items-center justify-between gap-2 text-xs">
        <div className="flex items-center gap-2">
          <span className="inline-flex items-center rounded-md bg-sky-500/20 border border-sky-500/40 px-2 py-0.5 text-[11px] font-bold text-sky-300">
            {selectedCount} selected
          </span>
          <button
            type="button"
            onClick={onToggleSelectAll}
            disabled={totalSelectableCount === 0}
            className="inline-flex items-center gap-1 rounded-lg border border-slate-700/80 bg-slate-800/80 hover:bg-slate-700 px-2 py-1 text-[11px] font-medium text-slate-200 transition-colors cursor-pointer"
          >
            {allSelected ? (
              <>
                <Square className="w-3 h-3 text-slate-400" />
                Deselect Filtered
              </>
            ) : (
              <>
                <CheckSquare className="w-3 h-3 text-sky-400" />
                Select All Filtered
              </>
            )}
          </button>
        </div>

        <button
          type="button"
          onClick={() => {
            setConfirmingDelete(false);
            onClearSelection();
          }}
          title="Clear selection"
          aria-label="Clear selection"
          className="p-1 rounded-lg text-slate-400 hover:text-slate-200 hover:bg-slate-800 transition-colors cursor-pointer"
        >
          <X className="w-3.5 h-3.5" />
        </button>
      </div>

      {/* Batch Controls Row */}
      <div className="flex flex-wrap items-center gap-1.5">
        <button
          type="button"
          onClick={onMarkPriority}
          className="inline-flex items-center gap-1 rounded-lg border border-amber-500/40 bg-amber-500/15 hover:bg-amber-500/25 px-2 py-1 text-[11px] font-semibold text-amber-300 transition-colors cursor-pointer"
        >
          <Flame className="w-3 h-3" />
          Mark Priority
        </button>

        <button
          type="button"
          onClick={onRemovePriority}
          className="inline-flex items-center gap-1 rounded-lg border border-slate-700 bg-slate-800/90 hover:bg-slate-700 px-2 py-1 text-[11px] font-medium text-slate-300 transition-colors cursor-pointer"
        >
          Remove Priority
        </button>

        <label className="inline-flex items-center gap-1 rounded-lg border border-slate-700 bg-slate-950/90 px-2 py-1 text-[11px] text-slate-300">
          <Clock className="w-3 h-3 text-sky-400 shrink-0" />
          <select
            aria-label="Set Time Window for selected stops"
            value={selectedTimeWindow}
            onChange={(e) => {
              const val = e.target.value;
              if (!val) return;
              onSetTimeWindow(val);
              setSelectedTimeWindow('');
            }}
            className="bg-slate-950 text-[11px] text-slate-200 focus:outline-none cursor-pointer"
          >
            <option value="">Set Time Window...</option>
            {TIME_WINDOWS.map((tw) => (
              <option key={tw} value={tw}>
                {tw}
              </option>
            ))}
          </select>
        </label>

        <form onSubmit={handleWeightApply} className="inline-flex items-center gap-1">
          <label className="inline-flex items-center gap-1 rounded-lg border border-slate-700 bg-slate-950/90 px-1.5 py-1 text-[11px] text-slate-300">
            <Scale className="w-3 h-3 text-slate-400" />
            <input
              type="number"
              min="0"
              max="500"
              step="0.5"
              value={weightInput}
              onChange={(e) => setWeightInput(e.target.value)}
              aria-label="Batch weight in kg"
              className="w-11 bg-transparent text-[11px] font-medium text-slate-100 focus:outline-none"
            />
            <span className="text-[10px] text-slate-500">kg</span>
          </label>
          <button
            type="submit"
            className="rounded-lg bg-sky-500 hover:bg-sky-400 px-2 py-1 text-[11px] font-bold text-slate-950 transition-colors cursor-pointer"
          >
            Apply
          </button>
        </form>

        <button
          type="button"
          onClick={onResetSelectedToPending}
          disabled={eligiblePendingResetCount === 0 || resettingPending}
          className="inline-flex items-center gap-1 rounded-lg border border-slate-600/70 bg-slate-800/80 px-2 py-1 text-[11px] font-semibold text-slate-200 transition-colors hover:bg-slate-700 disabled:cursor-not-allowed disabled:opacity-45"
        >
          <RotateCcw className="w-3 h-3" aria-hidden="true" />
          {resettingPending ? 'Updating…' : 'Reset to Pending'}
        </button>

        <button
          type="button"
          onClick={onMarkSelectedSkipped}
          disabled={eligibleSkippedCount === 0 || markingSkipped}
          className="inline-flex items-center gap-1 rounded-lg border border-amber-500/40 bg-amber-500/10 px-2 py-1 text-[11px] font-semibold text-amber-300 transition-colors hover:bg-amber-500/20 disabled:cursor-not-allowed disabled:opacity-45"
        >
          <Check className="w-3 h-3" aria-hidden="true" />
          {markingSkipped ? 'Updating…' : 'Mark as Skipped'}
        </button>

        <button
          type="button"
          onClick={onMarkSelectedDelivered}
          disabled={eligibleDeliveredCount === 0 || markingDelivered}
          className="inline-flex items-center gap-1 rounded-lg border border-emerald-500/40 bg-emerald-500/10 px-2 py-1 text-[11px] font-semibold text-emerald-300 transition-colors hover:bg-emerald-500/20 disabled:cursor-not-allowed disabled:opacity-45"
        >
          <Check className="w-3 h-3" aria-hidden="true" />
          {markingDelivered ? 'Updating…' : 'Mark as Delivered'}
        </button>

        <button
          type="button"
          onClick={onDuplicateSelected}
          className="inline-flex items-center gap-1 rounded-lg border border-violet-500/40 bg-violet-500/10 px-2 py-1 text-[11px] font-semibold text-violet-300 transition-colors hover:bg-violet-500/20 cursor-pointer"
        >
          <Copy className="w-3 h-3" aria-hidden="true" />
          Duplicate Selected
        </button>

        <button
          type="button"
          onClick={onExportSelected}
          className="inline-flex items-center gap-1 rounded-lg border border-sky-500/40 bg-sky-500/10 hover:bg-sky-500/20 px-2 py-1 text-[11px] font-semibold text-sky-300 transition-colors cursor-pointer"
        >
          <Download className="w-3 h-3" aria-hidden="true" />
          Export Selected CSV
        </button>

        {!confirmingDelete ? (
          <button
            type="button"
            onClick={() => setConfirmingDelete(true)}
            className="ml-auto inline-flex items-center gap-1 rounded-lg border border-rose-500/40 bg-rose-500/15 hover:bg-rose-500/25 px-2 py-1 text-[11px] font-semibold text-rose-300 transition-colors cursor-pointer"
          >
            <Trash2 className="w-3 h-3" />
            Delete Selected
          </button>
        ) : null}
      </div>

      {bulkStatusNotice && (
        <p
          role={bulkStatusNotice.type === 'error' ? 'alert' : 'status'}
          className={`text-xs ${
            bulkStatusNotice.type === 'error' ? 'text-rose-300' : 'text-emerald-300'
          }`}
        >
          {bulkStatusNotice.message}
        </p>
      )}

      {confirmingDelete && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 backdrop-blur-sm">
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="bulk-delete-title"
            aria-describedby="bulk-delete-description"
            className="w-full max-w-sm rounded-2xl border border-slate-700 bg-slate-900 p-5 shadow-2xl"
          >
            <h2 id="bulk-delete-title" className="text-base font-bold text-slate-100">
              Delete selected stops?
            </h2>
            <p id="bulk-delete-description" className="mt-2 text-sm text-slate-300">
              Delete {selectedCount} selected stop{selectedCount === 1 ? '' : 's'}? This action cannot be undone.
            </p>
            <div className="mt-5 flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
              <button
                type="button"
                autoFocus
                onClick={() => setConfirmingDelete(false)}
                className="rounded-lg border border-slate-700 bg-slate-800 px-3 py-2 text-sm font-medium text-slate-300 transition-colors hover:bg-slate-700 cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={() => {
                  setConfirmingDelete(false);
                  onDeleteSelected();
                }}
                className="rounded-lg bg-rose-500 px-3 py-2 text-sm font-bold text-slate-950 transition-colors hover:bg-rose-400 cursor-pointer"
              >
                Confirm Delete
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
