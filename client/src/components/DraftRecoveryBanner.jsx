import { RotateCcw, X } from 'lucide-react';

export default function DraftRecoveryBanner({
  draftTimestamp,
  onRestore,
  onDismiss,
}) {
  if (!draftTimestamp) return null;

  const formatTime = (ts) => {
    const date = new Date(ts);
    const now = new Date();
    const diffMs = now - date;
    const diffMins = Math.floor(diffMs / 60000);
    const diffHours = Math.floor(diffMs / 3600000);
    const diffDays = Math.floor(diffMs / 86400000);

    if (diffMins < 1) return 'just now';
    if (diffMins < 60) return `${diffMins}m ago`;
    if (diffHours < 24) return `${diffHours}h ago`;
    if (diffDays < 7) return `${diffDays}d ago`;
    return date.toLocaleDateString(undefined, { month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' });
  };

  return (
    <div
      className="rounded-xl border border-amber-500/40 bg-amber-500/10 px-4 py-3 flex items-center justify-between gap-3 animate-slide-down"
      role="alert"
      aria-live="polite"
    >
      <div className="flex items-center gap-2.5 flex-1 min-w-0">
        <div className="shrink-0 w-7 h-7 rounded-lg bg-amber-500/20 flex items-center justify-center">
          <RotateCcw className="w-4 h-4 text-amber-400" />
        </div>
        <div className="min-w-0">
          <p className="text-sm font-semibold text-amber-200">Unsaved draft detected</p>
          <p className="text-[11px] text-amber-400/80">
            Last edited {formatTime(draftTimestamp)}. Restore your previous stops?
          </p>
        </div>
      </div>
      <div className="flex items-center gap-2 shrink-0">
        <button
          type="button"
          onClick={onDismiss}
          className="rounded-lg border border-slate-700 bg-slate-900 hover:bg-slate-800 px-3 py-1.5 text-xs font-medium text-slate-300 transition-colors cursor-pointer"
        >
          Dismiss
        </button>
        <button
          type="button"
          onClick={onRestore}
          className="rounded-lg bg-amber-500 hover:bg-amber-400 px-3 py-1.5 text-xs font-bold text-slate-950 transition-colors cursor-pointer flex items-center gap-1.5"
        >
          <RotateCcw className="w-3.5 h-3.5" />
          Restore
        </button>
      </div>
    </div>
  );
}