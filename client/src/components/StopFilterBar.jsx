import { useEffect, useRef } from 'react';
import { Flame, RotateCcw, Search, StickyNote, X } from 'lucide-react';

export const FILTER_TIME_WINDOWS = [
  'Anytime',
  'Morning (9-12)',
  'Afternoon (12-4)',
  'Evening (4-8)',
];

export const SORT_OPTIONS = [
  { value: 'current', label: 'Current Order' },
  { value: 'name-asc', label: 'Name (A–Z)' },
  { value: 'weight-desc', label: 'Weight (High → Low)' },
  { value: 'priority-first', label: 'Priority First' },
];

export const DEFAULT_FILTER_STATE = {
  searchQuery: '',
  priorityOnly: false,
  hasNotes: false,
  timeWindow: '',
  sortBy: 'current',
};

function isHighPriority(stop) {
  return stop?.priority === 'high' || stop?.priority === true;
}

function getStopNotes(stop) {
  return String(stop?.deliveryNotes ?? stop?.delivery_notes ?? '').trim();
}

function compareStops(a, b, sortBy) {
  if (sortBy === 'name-asc') {
    return String(a.stop.label || '').localeCompare(String(b.stop.label || ''));
  }
  if (sortBy === 'weight-desc') {
    const wa = Number(a.stop.weightKg ?? a.stop.weight_kg ?? 0) || 0;
    const wb = Number(b.stop.weightKg ?? b.stop.weight_kg ?? 0) || 0;
    if (wb !== wa) return wb - wa;
    return a.originalIndex - b.originalIndex;
  }
  if (sortBy === 'priority-first') {
    const pa = isHighPriority(a.stop) ? 0 : 1;
    const pb = isHighPriority(b.stop) ? 0 : 1;
    if (pa !== pb) return pa - pb;
    return a.originalIndex - b.originalIndex;
  }
  return a.originalIndex - b.originalIndex;
}

/**
 * Filters and sorts delivery stops while keeping any Depot pinned first.
 * Returns an array of { stop, originalIndex } entries without mutating `stops`.
 */
export function filterAndSortStops(stops = [], filters = DEFAULT_FILTER_STATE) {
  const query = String(filters.searchQuery || '').trim().toLowerCase();
  const priorityOnly = Boolean(filters.priorityOnly);
  const hasNotes = Boolean(filters.hasNotes);
  const timeWindow = String(filters.timeWindow || '');
  const sortBy = filters.sortBy || 'current';

  const depotEntries = [];
  const deliveryEntries = [];

  stops.forEach((stop, originalIndex) => {
    if (stop?.isDepot) {
      depotEntries.push({ stop, originalIndex });
      return;
    }

    if (query) {
      const label = String(stop?.label || '').toLowerCase();
      const customer = String(stop?.customerName ?? stop?.customer_name ?? '').toLowerCase();
      const notes = getStopNotes(stop).toLowerCase();
      if (!label.includes(query) && !customer.includes(query) && !notes.includes(query)) {
        return;
      }
    }

    if (priorityOnly && !isHighPriority(stop)) {
      return;
    }

    if (hasNotes && !getStopNotes(stop)) {
      return;
    }

    if (timeWindow && (stop?.timeWindow || 'Anytime') !== timeWindow) {
      return;
    }

    deliveryEntries.push({ stop, originalIndex });
  });

  if (sortBy !== 'current') {
    deliveryEntries.sort((a, b) => compareStops(a, b, sortBy));
  }

  return [...depotEntries, ...deliveryEntries];
}

/**
 * Returns a new stops array with Depot pinned first and all delivery stops sorted by `sortBy`.
 */
export function sortAllStopsPreservingDepot(stops = [], sortBy = 'current') {
  if (sortBy === 'current' || stops.length <= 1) return stops;

  const depots = [];
  const deliveries = [];

  stops.forEach((stop, originalIndex) => {
    if (stop?.isDepot) {
      depots.push({ ...stop, legDistanceKm: 0, legDurationMin: 0 });
    } else {
      deliveries.push({
        stop: { ...stop, legDistanceKm: 0, legDurationMin: 0 },
        originalIndex,
      });
    }
  });

  deliveries.sort((a, b) => compareStops(a, b, sortBy));

  return [...depots, ...deliveries.map((d) => d.stop)];
}

export default function StopFilterBar({
  filters,
  onChangeFilters,
  onResetFilters,
  onApplySort,
  visibleCount,
  totalCount,
}) {
  const { searchQuery, priorityOnly, hasNotes, timeWindow, sortBy } = filters;
  const searchInputRef = useRef(null);

  useEffect(() => {
    const handleKeyDown = (event) => {
      if (event.key !== '/') return;

      const target = event.target;
      if (
        target instanceof HTMLElement &&
        (target.isContentEditable || ['INPUT', 'TEXTAREA', 'SELECT'].includes(target.tagName))
      ) {
        return;
      }

      if (!searchInputRef.current) return;
      event.preventDefault();
      searchInputRef.current.focus();
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, []);

  const hasActiveFilter =
    searchQuery.trim() !== '' ||
    priorityOnly ||
    hasNotes ||
    timeWindow !== '' ||
    sortBy !== 'current';

  const isAllPillActive = !priorityOnly && !hasNotes && timeWindow === '';

  return (
    <div className="rounded-xl border border-slate-800/90 bg-slate-900/60 p-2.5 space-y-2">
      {/* Search + Sort Row */}
      <div className="flex flex-wrap items-center gap-1.5">
        <div className="relative flex-1 min-w-[150px]">
          <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            ref={searchInputRef}
            type="text"
            value={searchQuery}
            onChange={(e) =>
              onChangeFilters({ ...filters, searchQuery: e.target.value })
            }
            onKeyDown={(e) => {
              if (e.key === 'Escape' && searchQuery) {
                onChangeFilters({ ...filters, searchQuery: '' });
              }
            }}
            placeholder="Filter stops by name or notes..."
            aria-label="Filter stops"
            className="w-full rounded-lg border border-slate-700/80 bg-slate-950/90 pl-8 pr-7 py-1.5 text-xs text-slate-100 placeholder:text-slate-500 focus:border-emerald-500 focus:outline-none"
          />
          {searchQuery && (
            <button
              type="button"
              onClick={() => onChangeFilters({ ...filters, searchQuery: '' })}
              aria-label="Clear stop filter search"
              className="absolute right-2 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-200 cursor-pointer"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          )}
        </div>

        <select
          value={sortBy}
          onChange={(e) => onChangeFilters({ ...filters, sortBy: e.target.value })}
          aria-label="Sort stops"
          className="rounded-lg border border-slate-700/80 bg-slate-950/90 px-2 py-1.5 text-[11px] font-medium text-slate-200 focus:border-emerald-500 focus:outline-none cursor-pointer"
        >
          {SORT_OPTIONS.map((opt) => (
            <option key={opt.value} value={opt.value}>
              {opt.label}
            </option>
          ))}
        </select>

        {sortBy !== 'current' && onApplySort && (
          <button
            type="button"
            onClick={onApplySort}
            className="rounded-lg bg-emerald-500 hover:bg-emerald-400 px-2.5 py-1.5 text-[11px] font-bold text-slate-950 transition-colors cursor-pointer shrink-0"
          >
            Apply Sort
          </button>
        )}
      </div>

      {/* Filter Pills + Time Window */}
      <div className="flex flex-wrap items-center gap-1.5">
        <button
          type="button"
          onClick={() =>
            onChangeFilters({
              ...filters,
              priorityOnly: false,
              hasNotes: false,
              timeWindow: '',
            })
          }
          className={`rounded-full px-2.5 py-0.5 text-[11px] font-semibold border transition-colors cursor-pointer ${
            isAllPillActive
              ? 'bg-emerald-500/20 border-emerald-500/45 text-emerald-300'
              : 'bg-slate-950/70 border-slate-800 text-slate-400 hover:text-slate-200'
          }`}
        >
          All
        </button>

        <button
          type="button"
          onClick={() =>
            onChangeFilters({ ...filters, priorityOnly: !priorityOnly })
          }
          className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[11px] font-semibold border transition-colors cursor-pointer ${
            priorityOnly
              ? 'bg-amber-500/20 border-amber-500/50 text-amber-300'
              : 'bg-slate-950/70 border-slate-800 text-slate-400 hover:text-slate-200'
          }`}
        >
          <Flame className="w-3 h-3" />
          Priority Only
        </button>

        <button
          type="button"
          onClick={() => onChangeFilters({ ...filters, hasNotes: !hasNotes })}
          className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[11px] font-semibold border transition-colors cursor-pointer ${
            hasNotes
              ? 'bg-sky-500/20 border-sky-500/45 text-sky-300'
              : 'bg-slate-950/70 border-slate-800 text-slate-400 hover:text-slate-200'
          }`}
        >
          <StickyNote className="w-3 h-3" />
          Has Notes
        </button>

        <select
          value={timeWindow}
          onChange={(e) =>
            onChangeFilters({ ...filters, timeWindow: e.target.value })
          }
          aria-label="Filter by time window"
          className={`rounded-full border px-2 py-0.5 text-[11px] font-medium focus:outline-none cursor-pointer ${
            timeWindow
              ? 'bg-sky-500/20 border-sky-500/45 text-sky-200'
              : 'bg-slate-950/70 border-slate-800 text-slate-400'
          }`}
        >
          <option value="">All Time Windows</option>
          {FILTER_TIME_WINDOWS.map((tw) => (
            <option key={tw} value={tw}>
              {tw}
            </option>
          ))}
        </select>
      </div>

      {/* Result Counter & Reset */}
      <div className="flex items-center justify-between text-[11px] text-slate-400 pt-0.5">
        <span>
          Showing <strong className="text-slate-200">{visibleCount}</strong> of{' '}
          <strong className="text-slate-200">{totalCount}</strong> stop
          {totalCount === 1 ? '' : 's'}
        </span>

        {hasActiveFilter && (
          <button
            type="button"
            onClick={onResetFilters}
            className="inline-flex items-center gap-1 rounded-md px-1.5 py-0.5 text-[11px] font-semibold text-sky-300 hover:text-sky-200 hover:bg-slate-800 transition-colors cursor-pointer"
          >
            <RotateCcw className="w-3 h-3" />
            Reset Filters
          </button>
        )}
      </div>
    </div>
  );
}
