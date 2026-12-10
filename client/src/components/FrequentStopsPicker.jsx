import { useEffect, useRef, useState } from 'react';
import { BookmarkPlus, Trash2, X, MapPin, Clock, Scale, Flame } from 'lucide-react';

const TIME_WINDOWS = ['Anytime', 'Morning (9-12)', 'Afternoon (12-4)', 'Evening (4-8)'];

function FrequentStopsPickerInner({
  frequentStops,
  onSelectStop,
  onAddCurrentStop,
  currentStops,
  isOpen,
  onClose,
  anchorRef,
}) {
  const [openDropdown, setOpenDropdown] = useState(isOpen);
  const dropdownRef = useRef(null);

  useEffect(() => {
    setOpenDropdown(isOpen);
  }, [isOpen]);

  useEffect(() => {
    if (!openDropdown) return;
    const handleOutside = (e) => {
      if (dropdownRef.current && !dropdownRef.current.contains(e.target)) {
        setOpenDropdown(false);
        onClose?.();
      }
    };
    document.addEventListener('mousedown', handleOutside);
    return () => document.removeEventListener('mousedown', handleOutside);
  }, [openDropdown, onClose]);

  if (!openDropdown) return null;

  const formatLastUsed = (ts) => {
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
    return date.toLocaleDateString(undefined, { month: 'short', day: 'numeric' });
  };

  const renderEmptyState = () => (
    <div className="px-4 py-6 text-center">
      <MapPin className="w-8 h-8 text-slate-600 mx-auto mb-2" />
      <p className="text-xs font-medium text-slate-300">No frequent stops yet</p>
      <p className="text-[11px] text-slate-500 mt-1">
        Add stops from your route to build your address book.
      </p>
    </div>
  );

  const renderStopItem = (stop) => (
    <div key={stop.id} className="p-2.5 hover:bg-slate-800/50 transition-colors" role="menuitem">
      <button
        type="button"
        onClick={() => {
          onSelectStop(stop);
          setOpenDropdown(false);
          onClose?.();
        }}
        className="w-full text-left flex items-start gap-2.5 cursor-pointer"
      >
        <div className="shrink-0 w-7 h-7 rounded-lg bg-emerald-500/20 flex items-center justify-center">
          <MapPin className="w-3.5 h-3.5 text-emerald-400" />
        </div>
        <div className="flex-1 min-w-0">
          <div className="flex items-center gap-1.5 flex-wrap">
            <span className="text-xs font-semibold text-slate-100 truncate">{stop.label}</span>
            {stop.useCount > 1 && (
              <span className="shrink-0 rounded bg-sky-500/20 px-1.5 py-0.5 text-[9px] font-bold text-sky-300 border border-sky-500/30">
                Used {stop.useCount}x
              </span>
            )}
            {stop.priority === 'high' && (
              <span className="shrink-0 rounded border border-amber-500/40 bg-amber-500/15 px-1.5 py-0.5 text-[9px] font-semibold text-amber-300">
                <Flame className="w-2.5 h-2.5 inline" /> High
              </span>
            )}
          </div>
          <p className="text-[11px] text-slate-400 truncate mt-0.5">
            {stop.address || `${stop.lat.toFixed(4)}, ${stop.lng.toFixed(4)}`}
          </p>
          <div className="mt-1.5 flex flex-wrap items-center gap-2 text-[10px] text-slate-400">
            <span className="inline-flex items-center gap-1">
              <Scale className="w-2.5 h-2.5" />
              {stop.weightKg} kg
            </span>
            <span className="inline-flex items-center gap-1">
              <Clock className="w-2.5 h-2.5 text-sky-400" />
              {stop.timeWindow}
            </span>
          </div>
          <p className="text-[10px] text-slate-500 mt-1">Last used: {formatLastUsed(stop.lastUsed)}</p>
        </div>
      </button>
      <button
        type="button"
        onClick={(e) => {
          e.stopPropagation();
          onRemoveStop?.(stop.id);
        }}
        className="mt-1.5 ml-auto p-1 rounded text-slate-500 hover:text-rose-400 hover:bg-rose-500/15 transition-colors cursor-pointer"
        aria-label={`Remove ${stop.label} from frequent stops`}
      >
        <Trash2 className="w-3.5 h-3.5" />
      </button>
    </div>
  );

  const renderStopsList = () => (
    <div>
      {frequentStops.map(renderStopItem)}
      <div className="px-3 py-2 border-t border-slate-800">
        <button
          type="button"
          onClick={() => {
            setOpenDropdown(false);
            onClose?.();
          }}
          className="w-full rounded-lg border border-slate-700 bg-slate-950/70 hover:bg-slate-800 px-3 py-1.5 text-xs font-medium text-slate-300 transition-colors cursor-pointer"
        >
          Close
        </button>
      </div>
    </div>
  );

  const content = frequentStops.length === 0 ? renderEmptyState() : renderStopsList();

  return (
    <div ref={dropdownRef} className="absolute z-40 mt-1.5 w-80 max-h-96 overflow-y-auto rounded-xl border border-slate-700 bg-slate-900 shadow-2xl divide-y divide-slate-800 animate-slide-down" role="menu">
      <div className="px-3 py-2.5 flex items-center justify-between border-b border-slate-800 sticky top-0 bg-slate-900/95 backdrop-blur-sm">
        <div className="flex items-center gap-2">
          <BookmarkPlus className="w-4 h-4 text-emerald-400" />
          <span className="text-xs font-semibold text-slate-100">Frequent Stops</span>
          {frequentStops.length > 0 && (
            <span className="rounded-full bg-emerald-500/20 px-1.5 py-0.5 text-[10px] font-bold text-emerald-300">
              {frequentStops.length}
            </span>
          )}
        </div>
        <button
          type="button"
          onClick={() => {
            setOpenDropdown(false);
            onClose?.();
          }}
          className="p-1 rounded text-slate-400 hover:text-slate-200 hover:bg-slate-800 cursor-pointer"
          aria-label="Close frequent stops"
        >
          <X className="w-3.5 h-3.5" />
        </button>
      </div>
      {content}
    </div>
  );
}

export default FrequentStopsPickerInner;