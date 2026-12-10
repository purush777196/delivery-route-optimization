import { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowDown,
  ArrowUp,
  Clock,
  Flame,
  Loader2,
  MapPin,
  Scale,
  Search,
  Sparkles,
  Trash2,
  Upload,
  Warehouse,
  X,
} from 'lucide-react';
import { geocodeAddress } from '../services/api';
import CsvImporterModal from './CsvImporterModal';
import BatchActionsBar from './BatchActionsBar';
import StopFilterBar, {
  DEFAULT_FILTER_STATE,
  filterAndSortStops,
  sortAllStopsPreservingDepot,
} from './StopFilterBar';

const TIME_WINDOWS = [
  'Anytime',
  'Morning (9-12)',
  'Afternoon (12-4)',
  'Evening (4-8)',
];

const DRIVER_BADGE_COLORS = [
  'bg-emerald-500/20 text-emerald-300 border-emerald-500/35',
  'bg-sky-500/20 text-sky-300 border-sky-500/35',
  'bg-amber-500/20 text-amber-300 border-amber-500/35',
  'bg-pink-500/20 text-pink-300 border-pink-500/35',
  'bg-violet-500/20 text-violet-300 border-violet-500/35',
];

export default function StopList({
  stops,
  optimizedStopOrder,
  numDrivers,
  onAddStop,
  onUpdateStop,
  onRemoveStop,
  onSetDepot,
  onMoveStop,
  onFocusStop,
  onLoadDemo,
  onClearStops,
  onImportCsv,
  onApplySort,
  onBatchUpdateStops,
  onBatchRemoveStops,
}) {
  const [showCsvModal, setShowCsvModal] = useState(false);
  const [filters, setFilters] = useState(DEFAULT_FILTER_STATE);
  const [selectedStopIds, setSelectedStopIds] = useState([]);
  const [query, setQuery] = useState('');
  const [suggestions, setSuggestions] = useState([]);
  const [searching, setSearching] = useState(false);
  const [searchError, setSearchError] = useState('');
  const [openDropdown, setOpenDropdown] = useState(false);
  const containerRef = useRef(null);

  useEffect(() => {
    const handleOutside = (e) => {
      if (containerRef.current && !containerRef.current.contains(e.target)) {
        setOpenDropdown(false);
      }
    };
    document.addEventListener('mousedown', handleOutside);
    return () => document.removeEventListener('mousedown', handleOutside);
  }, []);

  useEffect(() => {
    const trimmed = query.trim();
    if (trimmed.length < 2) {
      setSuggestions([]);
      setSearchError('');
      setSearching(false);
      return undefined;
    }

    let cancelled = false;
    const timer = setTimeout(async () => {
      setSearching(true);
      setSearchError('');
      try {
        const results = await geocodeAddress(trimmed);
        if (!cancelled) {
          setSuggestions(results);
          setOpenDropdown(true);
        }
      } catch (err) {
        if (!cancelled) {
          setSearchError(err.message || 'Address lookup failed');
          setSuggestions([]);
        }
      } finally {
        if (!cancelled) {
          setSearching(false);
        }
      }
    }, 350);

    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [query]);

  const handleSelectSuggestion = (item) => {
    onAddStop({
      label: item.label,
      address: item.address,
      lat: item.lat,
      lng: item.lng,
    });
    setQuery('');
    setSuggestions([]);
    setOpenDropdown(false);
  };

  useEffect(() => {
    setSelectedStopIds((prev) => {
      if (prev.length === 0) return prev;
      const validIds = new Set(stops.filter((s) => !s.isDepot).map((s) => s.id));
      const next = prev.filter((id) => validIds.has(id));
      return next.length === prev.length ? prev : next;
    });
  }, [stops]);

  const displayedEntries = useMemo(
    () => filterAndSortStops(stops, filters),
    [stops, filters]
  );

  const selectedSet = useMemo(() => new Set(selectedStopIds), [selectedStopIds]);
  const selectableIds = useMemo(
    () => displayedEntries.filter((e) => !e.stop.isDepot).map((e) => e.stop.id),
    [displayedEntries]
  );
  const allSelected =
    selectableIds.length > 0 && selectableIds.every((id) => selectedSet.has(id));

  const toggleStopSelection = (id) => {
    setSelectedStopIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
    );
  };

  const handleToggleSelectAll = () => {
    if (allSelected) {
      setSelectedStopIds([]);
    } else {
      setSelectedStopIds((prev) => Array.from(new Set([...prev, ...selectableIds])));
    }
  };

  const handleBatchPatch = (patch) => {
    if (selectedStopIds.length === 0) return;
    if (onBatchUpdateStops) {
      onBatchUpdateStops(selectedStopIds, patch);
    } else {
      selectedStopIds.forEach((id) => onUpdateStop(id, patch));
    }
  };

  const handleBatchDelete = () => {
    if (selectedStopIds.length === 0) return;
    if (onBatchRemoveStops) {
      onBatchRemoveStops(selectedStopIds);
    } else {
      selectedStopIds.forEach((id) => onRemoveStop(id));
    }
    setSelectedStopIds([]);
  };

  const handleApplySort = () => {
    if (!onApplySort || filters.sortBy === 'current') return;
    const sorted = sortAllStopsPreservingDepot(stops, filters.sortBy);
    onApplySort(sorted);
    setFilters((prev) => ({ ...prev, sortBy: 'current' }));
  };

  return (
    <div className="flex flex-col gap-3">
      {/* Address Search Box */}
      <div ref={containerRef} className="relative">
        <div className="relative flex items-center">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 pointer-events-none" />
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            onFocus={() => {
              if (suggestions.length > 0) setOpenDropdown(true);
            }}
            placeholder="Search address or place (OpenStreetMap)..."
            className="w-full rounded-xl border border-slate-700/90 bg-slate-950/90 pl-9 pr-9 py-2.5 text-sm text-slate-100 placeholder:text-slate-500 focus:border-emerald-500 focus:outline-none focus:ring-1 focus:ring-emerald-500/40"
          />
          {searching ? (
            <Loader2 className="w-4 h-4 text-emerald-400 animate-spin absolute right-3" />
          ) : query ? (
            <button
              type="button"
              onClick={() => {
                setQuery('');
                setSuggestions([]);
                setOpenDropdown(false);
              }}
              className="absolute right-2.5 text-slate-400 hover:text-slate-200 p-0.5 cursor-pointer"
              aria-label="Clear search"
            >
              <X className="w-4 h-4" />
            </button>
          ) : null}
        </div>

        {searchError && (
          <p className="mt-1.5 text-xs text-rose-400">{searchError}</p>
        )}

        {openDropdown && suggestions.length > 0 && (
          <ul className="absolute z-30 mt-1.5 w-full max-h-60 overflow-y-auto rounded-xl border border-slate-700 bg-slate-900 shadow-2xl divide-y divide-slate-800">
            {suggestions.map((item) => (
              <li key={item.placeId || `${item.lat}-${item.lng}`}>
                <button
                  type="button"
                  onClick={() => handleSelectSuggestion(item)}
                  className="w-full text-left px-3 py-2.5 hover:bg-slate-800/90 transition-colors flex items-start gap-2.5 cursor-pointer"
                >
                  <MapPin className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" />
                  <div className="min-w-0">
                    <div className="text-xs font-semibold text-slate-100 truncate">
                      {item.label}
                    </div>
                    <div className="text-[11px] text-slate-400 line-clamp-2">
                      {item.address}
                    </div>
                  </div>
                </button>
              </li>
            ))}
          </ul>
        )}
      </div>

      {/* Quick Actions Bar */}
      <div className="flex items-center justify-between text-xs">
        <span className="text-slate-400 font-medium">
          Stops ({stops.length})
          {optimizedStopOrder && (
            <span className="ml-1.5 inline-flex items-center gap-1 rounded-full bg-emerald-500/15 px-2 py-0.5 text-[10px] font-semibold text-emerald-300 border border-emerald-500/30">
              Optimized
            </span>
          )}
        </span>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={onLoadDemo}
            className="inline-flex items-center gap-1 rounded-lg bg-slate-800/90 hover:bg-slate-700 px-2.5 py-1 text-[11px] font-medium text-sky-300 border border-slate-700/80 transition-colors cursor-pointer"
          >
            <Sparkles className="w-3 h-3" />
            8-Stop Demo
          </button>
          <button
            type="button"
            onClick={() => setShowCsvModal(true)}
            className="inline-flex items-center gap-1 rounded-lg bg-slate-800/90 hover:bg-slate-700 px-2.5 py-1 text-[11px] font-medium text-emerald-300 border border-slate-700/80 transition-colors cursor-pointer"
          >
            <Upload className="w-3 h-3" />
            Import CSV
          </button>
          {stops.length > 0 && (
            <button
              type="button"
              onClick={onClearStops}
              className="rounded-lg px-2 py-1 text-[11px] font-medium text-slate-400 hover:text-rose-300 hover:bg-rose-500/10 transition-colors cursor-pointer"
            >
              Clear
            </button>
          )}
        </div>
      </div>

      {stops.length > 0 && (
        <StopFilterBar
          filters={filters}
          onChangeFilters={setFilters}
          onResetFilters={() => setFilters(DEFAULT_FILTER_STATE)}
          onApplySort={onApplySort ? handleApplySort : undefined}
          visibleCount={displayedEntries.length}
          totalCount={stops.length}
        />
      )}

      {selectedStopIds.length > 0 && (
        <BatchActionsBar
          selectedCount={selectedStopIds.length}
          totalSelectableCount={selectableIds.length}
          allSelected={allSelected}
          onToggleSelectAll={handleToggleSelectAll}
          onMarkPriority={() => handleBatchPatch({ priority: 'high' })}
          onRemovePriority={() => handleBatchPatch({ priority: 'normal' })}
          onSetTimeWindow={(timeWindow) => handleBatchPatch({ timeWindow })}
          onSetWeight={(weightKg) => handleBatchPatch({ weightKg })}
          onDeleteSelected={handleBatchDelete}
          onClearSelection={() => setSelectedStopIds([])}
        />
      )}

      {/* Stop Cards */}
      {stops.length === 0 ? (
        <div className="rounded-xl border border-dashed border-slate-800 bg-slate-900/40 p-6 text-center">
          <MapPin className="w-7 h-7 text-slate-600 mx-auto mb-2" />
          <p className="text-xs font-medium text-slate-300">No delivery stops yet</p>
          <p className="text-[11px] text-slate-500 mt-1">
            Search an address above, click anywhere on the map, or load the 8-stop demo.
          </p>
        </div>
      ) : displayedEntries.length === 0 ? (
        <div className="rounded-xl border border-dashed border-slate-800 bg-slate-900/40 p-5 text-center">
          <p className="text-xs font-medium text-slate-300">No stops match the active filters</p>
          <button
            type="button"
            onClick={() => setFilters(DEFAULT_FILTER_STATE)}
            className="mt-2 rounded-lg bg-slate-800 hover:bg-slate-700 px-3 py-1 text-[11px] font-semibold text-sky-300 cursor-pointer"
          >
            Reset Filters
          </button>
        </div>
      ) : (
        <div className="space-y-2">
          {displayedEntries.map(({ stop, originalIndex: idx }) => {
            const driverIdx = stop.driverIndex ?? 0;
            const driverColorClass =
              DRIVER_BADGE_COLORS[driverIdx % DRIVER_BADGE_COLORS.length];
            const isSelected = !stop.isDepot && selectedSet.has(stop.id);

            return (
              <div
                key={stop.id}
                onClick={() => onFocusStop(stop)}
                className={`group rounded-xl border p-2.5 transition-all cursor-pointer ${
                  stop.isDepot
                    ? 'border-emerald-500/40 bg-emerald-500/10 hover:bg-emerald-500/15'
                    : isSelected
                    ? 'border-sky-500/60 bg-sky-500/10 hover:border-sky-400'
                    : 'border-slate-800 bg-slate-900/80 hover:border-slate-700 hover:bg-slate-900'
                }`}
              >
                <div className="flex items-start gap-2.5">
                  {!stop.isDepot && (
                    <input
                      type="checkbox"
                      checked={isSelected}
                      onChange={() => toggleStopSelection(stop.id)}
                      onClick={(e) => e.stopPropagation()}
                      aria-label={`Select ${stop.label}`}
                      className="mt-2 h-3.5 w-3.5 shrink-0 rounded border-slate-600 bg-slate-950 text-sky-500 focus:ring-sky-500 cursor-pointer"
                    />
                  )}
                  {/* Sequence Badge */}
                  <div
                    className={`shrink-0 w-7 h-7 rounded-lg flex items-center justify-center text-xs font-bold mt-0.5 ${
                      stop.isDepot
                        ? 'bg-emerald-500 text-slate-950 shadow-sm shadow-emerald-500/40'
                        : 'bg-sky-500/20 text-sky-300 border border-sky-500/30'
                    }`}
                    title={stop.isDepot ? 'Starting Depot' : `Stop #${idx}`}
                  >
                    {stop.isDepot ? 'D' : idx}
                  </div>

                  {/* Details */}
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-1.5 flex-wrap">
                      <span className="text-xs font-semibold text-slate-100 truncate">
                        {stop.label}
                      </span>
                      {stop.isDepot && (
                        <span className="shrink-0 rounded bg-emerald-500/20 px-1.5 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-emerald-300">
                          Depot
                        </span>
                      )}
                      {!stop.isDepot && optimizedStopOrder && numDrivers > 1 && (
                        <span
                          className={`shrink-0 rounded border px-1.5 py-0.5 text-[10px] font-semibold ${driverColorClass}`}
                        >
                          D{driverIdx + 1}
                        </span>
                      )}
                      {!stop.isDepot && stop.status && stop.status !== 'Pending' && (
                        <span
                          className={`shrink-0 rounded px-1.5 py-0.5 text-[10px] font-semibold ${
                            stop.status === 'Delivered'
                              ? 'bg-emerald-500/20 text-emerald-300'
                              : 'bg-amber-500/20 text-amber-300'
                          }`}
                        >
                          {stop.status}
                        </span>
                      )}
                    </div>
                    <p className="text-[11px] text-slate-400 truncate mt-0.5">
                      {stop.address || `${stop.lat.toFixed(4)}, ${stop.lng.toFixed(4)}`}
                    </p>

                    {stop.legDistanceKm > 0 && (
                      <div className="mt-1 inline-flex items-center gap-1.5 rounded-md bg-slate-950/70 px-1.5 py-0.5 text-[10px] text-slate-300 border border-slate-800">
                        <span className="text-emerald-400 font-medium">+{stop.legDistanceKm} km</span>
                        <span className="text-slate-600">•</span>
                        <span>{stop.legDurationMin} min leg</span>
                      </div>
                    )}

                    {/* Phase 5 Inline Constraints (Weight, Time Window, Priority) */}
                    {!stop.isDepot && (
                      <div
                        className="mt-2 flex flex-wrap items-center gap-1.5"
                        onClick={(e) => e.stopPropagation()}
                      >
                        <label className="inline-flex items-center gap-1 rounded-lg border border-slate-800 bg-slate-950/80 px-1.5 py-1 text-[11px] text-slate-300">
                          <Scale className="w-3 h-3 text-slate-400" />
                          <input
                            type="number"
                            min="0.5"
                            max="500"
                            step="0.5"
                            value={stop.weightKg ?? 2}
                            onChange={(e) =>
                              onUpdateStop(stop.id, {
                                weightKg: Math.max(0, Number(e.target.value) || 0),
                              })
                            }
                            aria-label={`Weight in kg for ${stop.label}`}
                            className="w-11 bg-transparent text-[11px] font-medium text-slate-100 focus:outline-none"
                          />
                          <span className="text-[10px] text-slate-500">kg</span>
                        </label>

                        <label className="inline-flex items-center gap-1 rounded-lg border border-slate-800 bg-slate-950/80 px-1.5 py-1 text-[11px] text-slate-300">
                          <Clock className="w-3 h-3 text-sky-400" />
                          <select
                            value={stop.timeWindow || 'Anytime'}
                            onChange={(e) =>
                              onUpdateStop(stop.id, { timeWindow: e.target.value })
                            }
                            aria-label={`Time window for ${stop.label}`}
                            className="bg-slate-950 text-[11px] text-slate-200 focus:outline-none cursor-pointer"
                          >
                            {TIME_WINDOWS.map((tw) => (
                              <option key={tw} value={tw}>
                                {tw}
                              </option>
                            ))}
                          </select>
                        </label>

                        <button
                          type="button"
                          onClick={() =>
                            onUpdateStop(stop.id, {
                              priority: stop.priority === 'high' ? 'normal' : 'high',
                            })
                          }
                          title="Toggle high priority"
                          className={`inline-flex items-center gap-0.5 rounded-lg border px-1.5 py-1 text-[10px] font-semibold transition-colors cursor-pointer ${
                            stop.priority === 'high'
                              ? 'border-amber-500/50 bg-amber-500/15 text-amber-300'
                              : 'border-slate-800 bg-slate-950/70 text-slate-500 hover:text-slate-300'
                          }`}
                        >
                          <Flame className="w-3 h-3" />
                          {stop.priority === 'high' ? 'Priority' : 'Std'}
                        </button>
                      </div>
                    )}
                  </div>

                  {/* Row Actions */}
                  <div
                    className="flex items-center gap-0.5 shrink-0"
                    onClick={(e) => e.stopPropagation()}
                  >
                    {!stop.isDepot && (
                      <button
                        type="button"
                        onClick={() => onSetDepot(stop.id)}
                        title="Set as Depot (Start/End)"
                        className="p-1.5 rounded-lg text-slate-400 hover:text-emerald-300 hover:bg-emerald-500/15 transition-colors cursor-pointer"
                      >
                        <Warehouse className="w-3.5 h-3.5" />
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => onMoveStop(idx, -1)}
                      disabled={
                        filters.sortBy !== 'current' ||
                        idx === 0 ||
                        (idx === 1 && stops[0]?.isDepot)
                      }
                      title="Move up"
                      className="p-1.5 rounded-lg text-slate-400 hover:text-slate-100 hover:bg-slate-800 disabled:opacity-30 disabled:pointer-events-none transition-colors cursor-pointer"
                    >
                      <ArrowUp className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => onMoveStop(idx, 1)}
                      disabled={
                        filters.sortBy !== 'current' ||
                        idx === stops.length - 1 ||
                        stop.isDepot
                      }
                      title="Move down"
                      className="p-1.5 rounded-lg text-slate-400 hover:text-slate-100 hover:bg-slate-800 disabled:opacity-30 disabled:pointer-events-none transition-colors cursor-pointer"
                    >
                      <ArrowDown className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => onRemoveStop(stop.id)}
                      title="Remove stop"
                      className="p-1.5 rounded-lg text-slate-400 hover:text-rose-400 hover:bg-rose-500/15 transition-colors cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}
      <CsvImporterModal isOpen={showCsvModal} onClose={() => setShowCsvModal(false)} onImport={onImportCsv} />
    </div>
  );
}
