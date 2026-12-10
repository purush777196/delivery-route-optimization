import { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  ArrowDown,
  ArrowUp,
  BookmarkPlus,
  Check,
  Clock,
  Copy,
  Flame,
  GitMerge,
  GripVertical,
  Loader2,
  MapPin,
  Plus,
  Scale,
  Search,
  Sparkles,
  Trash2,
  Upload,
  Warehouse,
  X,
} from 'lucide-react';
import { geocodeAddress } from '../services/api';
import { findDuplicateStops } from '../utils/geoUtils';
import { downloadStopsCsv } from '../utils/stopCsvExport';
import { getGoogleMapsDirectionsUrl } from '../utils/googleMaps';
import CsvImporterModal from './CsvImporterModal';
import SavedDepotsModal from './SavedDepotsModal';
import BatchActionsBar from './BatchActionsBar';
import StopFilterBar, {
  DEFAULT_FILTER_STATE,
  filterAndSortStops,
  sortAllStopsPreservingDepot,
} from './StopFilterBar';
import FrequentStopsPicker from './FrequentStopsPicker';
import useFrequentStops from '../hooks/useFrequentStops';
import StopTagSelector from './StopTagSelector';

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
const STOP_SEARCH_STORAGE_KEY = 'routeflow-stop-search-query';

export default function StopList({
  stops,
  optimizedStopOrder,
  numDrivers,
  onAddStop,
  onUpdateStop,
  onRemoveStop,
  onSetDepot,
  onMoveStop,
  onReorderStop,
  onFocusStop,
  onLoadDemo,
  onClearStops,
  onImportCsv,
  onApplySort,
  onBatchUpdateStops,
  onBatchRemoveStops,
  onDuplicateStops,
  onUpdateStopStatus,
  onMergeDuplicates,
  savedDepots = [],
  depotsLoading = false,
  onSelectSavedDepot,
  onSaveCurrentDepot,
  onSaveDepot,
  onSetDefaultDepot,
  onDeleteDepot,
}) {
  const [showCsvModal, setShowCsvModal] = useState(false);
  const [filters, setFilters] = useState(() => {
    try {
      const savedQuery =
        typeof window === 'undefined'
          ? null
          : window.localStorage.getItem(STOP_SEARCH_STORAGE_KEY);
      return {
        ...DEFAULT_FILTER_STATE,
        searchQuery: typeof savedQuery === 'string' ? savedQuery : '',
      };
    } catch {
      return DEFAULT_FILTER_STATE;
    }
  });
  const [selectedStopIds, setSelectedStopIds] = useState([]);
  const [resettingPending, setResettingPending] = useState(false);
  const [markingSkipped, setMarkingSkipped] = useState(false);
  const [markingDelivered, setMarkingDelivered] = useState(false);
  const [bulkStatusNotice, setBulkStatusNotice] = useState(null);
  const [copyFeedback, setCopyFeedback] = useState(null);
  const [showDepotsModal, setShowDepotsModal] = useState(false);
  const [savingDepotId, setSavingDepotId] = useState(null);
  const [savedDepotFeedbackId, setSavedDepotFeedbackId] = useState(null);
  const [draggedIdx, setDraggedIdx] = useState(null);
  const [dragOverIdx, setDragOverIdx] = useState(null);
  const [query, setQuery] = useState('');
  const [suggestions, setSuggestions] = useState([]);
  const [searching, setSearching] = useState(false);
  const [searchError, setSearchError] = useState('');
  const [openDropdown, setOpenDropdown] = useState(false);
  const [showFrequentPicker, setShowFrequentPicker] = useState(false);
  const containerRef = useRef(null);
  const frequentPickerAnchorRef = useRef(null);
  const copyFeedbackTimeoutRef = useRef(null);

  useEffect(
    () => () => {
      if (copyFeedbackTimeoutRef.current) {
        clearTimeout(copyFeedbackTimeoutRef.current);
      }
    },
    []
  );

  useEffect(() => {
    try {
      if (typeof window === 'undefined') return;
      if (filters.searchQuery) {
        window.localStorage.setItem(STOP_SEARCH_STORAGE_KEY, filters.searchQuery);
      } else {
        window.localStorage.removeItem(STOP_SEARCH_STORAGE_KEY);
      }
    } catch {
      // Ignore unavailable storage; search filtering remains usable.
    }
  }, [filters.searchQuery]);

  const { frequentStops, loaded: frequentLoaded, addFrequentStop, removeFrequentStop } = useFrequentStops();

  const duplicateInfo = useMemo(() => findDuplicateStops(stops), [stops]);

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
  const canReorderStops =
    !filters.searchQuery.trim() &&
    !filters.priorityOnly &&
    !filters.hasNotes &&
    !filters.timeWindow &&
    filters.sortBy === 'current';

  const selectedSet = useMemo(() => new Set(selectedStopIds), [selectedStopIds]);
  const eligiblePendingResetStops = useMemo(
    () =>
      stops.filter(
        (stop) =>
          !stop.isDepot &&
          (stop.status === 'Delivered' || stop.status === 'Skipped') &&
          selectedSet.has(stop.id)
      ),
    [stops, selectedSet]
  );
  const eligibleSkippedStops = useMemo(
    () => stops.filter((stop) => !stop.isDepot && stop.status !== 'Skipped' && selectedSet.has(stop.id)),
    [stops, selectedSet]
  );
  const eligibleSelectedStops = useMemo(
    () => stops.filter((stop) => !stop.isDepot && stop.status !== 'Delivered' && selectedSet.has(stop.id)),
    [stops, selectedSet]
  );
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
      const visibleIds = new Set(selectableIds);
      setSelectedStopIds((prev) => prev.filter((id) => !visibleIds.has(id)));
    } else {
      setSelectedStopIds((prev) => Array.from(new Set([...prev, ...selectableIds])));
    }
  };

  const handleSelectAllFiltered = () => {
    setSelectedStopIds((prev) => Array.from(new Set([...prev, ...selectableIds])));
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

  const handleDuplicateSelectedStops = () => {
    const selectedDeliveryStops = stops.filter(
      (stop) => !stop.isDepot && selectedSet.has(stop.id)
    );
    if (selectedDeliveryStops.length > 0) onDuplicateStops(selectedDeliveryStops);
  };

  const handleResetSelectedToPending = async () => {
    if (
      resettingPending ||
      eligiblePendingResetStops.length === 0 ||
      !onUpdateStopStatus
    ) {
      return;
    }

    setResettingPending(true);
    setBulkStatusNotice(null);
    let successCount = 0;

    for (const stop of eligiblePendingResetStops) {
      try {
        if (await onUpdateStopStatus(stop, 'Pending')) successCount += 1;
      } catch {
        // Continue updating the remaining selected stops.
      }
    }

    const failedCount = eligiblePendingResetStops.length - successCount;
    setBulkStatusNotice(
      failedCount > 0
        ? {
            type: 'error',
            message: `${successCount} of ${eligiblePendingResetStops.length} stops reset to Pending; ${failedCount} failed.`,
          }
        : {
            type: 'success',
            message: `Reset ${successCount} stop${successCount === 1 ? '' : 's'} to Pending.`,
          }
    );
    setResettingPending(false);
  };

  const handleMarkSelectedSkipped = async () => {
    if (markingSkipped || eligibleSkippedStops.length === 0 || !onUpdateStopStatus) return;

    setMarkingSkipped(true);
    setBulkStatusNotice(null);
    let successCount = 0;

    for (const stop of eligibleSkippedStops) {
      try {
        if (await onUpdateStopStatus(stop, 'Skipped')) successCount += 1;
      } catch {
        // Continue so other selected stops can still be updated.
      }
    }

    const failedCount = eligibleSkippedStops.length - successCount;
    setBulkStatusNotice(
      failedCount > 0
        ? {
            type: 'error',
            message: `${successCount} of ${eligibleSkippedStops.length} stops marked Skipped; ${failedCount} failed.`,
          }
        : {
            type: 'success',
            message: `Marked ${successCount} stop${successCount === 1 ? '' : 's'} as Skipped.`,
          }
    );
    setMarkingSkipped(false);
  };

  const handleMarkSelectedDelivered = async () => {
    if (markingDelivered || eligibleSelectedStops.length === 0 || !onUpdateStopStatus) return;

    setMarkingDelivered(true);
    setBulkStatusNotice(null);
    let successCount = 0;

    for (const stop of eligibleSelectedStops) {
      try {
        if (await onUpdateStopStatus(stop, 'Delivered')) successCount += 1;
      } catch {
        // Continue so other selected stops can still be updated.
      }
    }

    const failedCount = eligibleSelectedStops.length - successCount;
    setBulkStatusNotice(
      failedCount > 0
        ? {
            type: 'error',
            message: `${successCount} of ${eligibleSelectedStops.length} stops marked Delivered; ${failedCount} failed.`,
          }
        : {
            type: 'success',
            message: `Marked ${successCount} stop${successCount === 1 ? '' : 's'} as Delivered.`,
          }
    );
    setMarkingDelivered(false);
  };

  const handleExportSelected = () => {
    const selectedStops = stops.filter(
      (stop) => !stop.isDepot && selectedSet.has(stop.id)
    );
    if (selectedStops.length === 0) return;
    downloadStopsCsv(selectedStops, 'selected-stops.csv');
  };

  const handleCopyText = async (stop, text, kind) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopyFeedback({ stopId: stop.id, kind, status: 'success' });
    } catch {
      setCopyFeedback({ stopId: stop.id, kind, status: 'error' });
    }

    if (copyFeedbackTimeoutRef.current) {
      clearTimeout(copyFeedbackTimeoutRef.current);
    }
    copyFeedbackTimeoutRef.current = setTimeout(
      () => setCopyFeedback(null),
      1800
    );
  };

  const handleCopyCoordinates = (stop) =>
    handleCopyText(stop, `${stop.lat}, ${stop.lng}`, 'coordinates');

  const handleCopyStopName = (stop) => handleCopyText(stop, stop.label, 'name');
  const handleCopyAddress = (stop) => handleCopyText(stop, stop.address, 'address');

  const handleApplySort = () => {
    if (!onApplySort || filters.sortBy === 'current') return;
    const sorted = sortAllStopsPreservingDepot(stops, filters.sortBy);
    onApplySort(sorted);
    setFilters((prev) => ({ ...prev, sortBy: 'current' }));
  };

  const handleDragStart = (e, idx) => {
    if (!canReorderStops || idx === 0 || stops[idx]?.isDepot) {
      e.preventDefault();
      return;
    }
    setDraggedIdx(idx);
    e.dataTransfer.effectAllowed = 'move';
    e.dataTransfer.setData('text/plain', String(idx));
  };

  const handleDragOver = (e, idx) => {
    if (!canReorderStops || draggedIdx === null || idx === 0 || stops[idx]?.isDepot) return;
    e.preventDefault();
    e.dataTransfer.dropEffect = 'move';
    if (dragOverIdx !== idx) {
      setDragOverIdx(idx);
    }
  };

  const handleDragLeave = (e, idx) => {
    if (!e.currentTarget.contains(e.relatedTarget) && dragOverIdx === idx) {
      setDragOverIdx(null);
    }
  };

  const handleDrop = (e, idx) => {
    e.preventDefault();
    const rawFrom = e.dataTransfer.getData('text/plain');
    const fromIdx = draggedIdx !== null ? draggedIdx : Number(rawFrom);
    setDraggedIdx(null);
    setDragOverIdx(null);

    if (
      !Number.isInteger(fromIdx) ||
      fromIdx === idx ||
      fromIdx <= 0 ||
      idx <= 0 ||
      stops[fromIdx]?.isDepot ||
      stops[idx]?.isDepot
    ) {
      return;
    }

    if (onReorderStop) {
      onReorderStop(fromIdx, idx);
    }
  };

  const handleDragEnd = () => {
    setDraggedIdx(null);
    setDragOverIdx(null);
  };

  const currentDepot = stops.find((s) => s.isDepot) || stops[0] || null;
  const matchedDepot = currentDepot
    ? savedDepots.find(
        (d) =>
          d.name === currentDepot.label &&
          Math.abs(Number(d.lat) - Number(currentDepot.lat)) < 1e-5 &&
          Math.abs(Number(d.lng) - Number(currentDepot.lng)) < 1e-5
      )
    : null;

  return (
    <div className="flex flex-col gap-3">
      {/* Saved Depots Quick Selector */}
      <div className="flex items-center gap-2 rounded-xl border border-slate-800/90 bg-slate-900/60 px-2.5 py-1.5 text-xs">
        <Warehouse className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
        <span className="text-[11px] font-semibold text-slate-300 shrink-0">Depots</span>
        <select
          aria-label="Load saved depot"
          value={matchedDepot ? String(matchedDepot.id) : ''}
          onChange={(e) => {
            const depotId = Number(e.target.value);
            const chosen = savedDepots.find((d) => d.id === depotId);
            if (chosen && onSelectSavedDepot) {
              onSelectSavedDepot(chosen);
            }
          }}
          disabled={savedDepots.length === 0}
          className="flex-1 min-w-0 rounded-lg border border-slate-700/80 bg-slate-950/90 px-2 py-1 text-[11px] text-slate-200 focus:border-emerald-500 focus:outline-none disabled:opacity-50 cursor-pointer"
        >
          <option value="">
            {savedDepots.length === 0
              ? 'No saved depots yet'
              : `Select saved depot (${savedDepots.length})...`}
          </option>
          {savedDepots.map((depot) => (
            <option key={depot.id} value={String(depot.id)}>
              {depot.isDefault ? `★ ${depot.name} (Default)` : depot.name}
            </option>
          ))}
        </select>
        <button
          type="button"
          onClick={() => setShowDepotsModal(true)}
          className="shrink-0 rounded-lg border border-slate-700/80 bg-slate-800/90 hover:bg-slate-700 px-2 py-1 text-[11px] font-medium text-emerald-300 transition-colors cursor-pointer"
        >
          Manage
        </button>
      </div>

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

        {/* Frequent Stops Picker Button */}
        <button
          ref={frequentPickerAnchorRef}
          type="button"
          onClick={() => setShowFrequentPicker(!showFrequentPicker)}
          className="mt-2 w-full inline-flex items-center justify-center gap-2 rounded-xl border border-slate-700/80 bg-slate-950/90 hover:bg-slate-800 px-3 py-2 text-xs font-medium text-slate-300 transition-colors cursor-pointer"
          aria-haspopup="true"
          aria-expanded={showFrequentPicker}
          aria-label="Open frequent stops address book"
        >
          <BookmarkPlus className="w-3.5 h-3.5 text-emerald-400" />
          <span>Frequent Stops</span>
          {frequentLoaded && frequentStops.length > 0 && (
            <span className="rounded-full bg-emerald-500/20 px-1.5 py-0.5 text-[10px] font-bold text-emerald-300">
              {frequentStops.length}
            </span>
          )}
        </button>
      </div>

      {/* Frequent Stops Picker Popover */}
      <FrequentStopsPicker
        frequentStops={frequentStops}
        isOpen={showFrequentPicker}
        onClose={() => setShowFrequentPicker(false)}
        onSelectStop={(stop) => {
          onAddStop({
            label: stop.label,
            address: stop.address,
            lat: stop.lat,
            lng: stop.lng,
            weightKg: stop.weightKg,
            timeWindow: stop.timeWindow,
            priority: stop.priority,
          });
        }}
        onAddCurrentStop={() => {}}
        currentStops={stops}
        anchorRef={frequentPickerAnchorRef}
        onRemoveStop={removeFrequentStop}
      />

      {/* Duplicate Stop Warning Banner */}
      {duplicateInfo.groups.length > 0 && (
        <div
          role="alert"
          className="rounded-xl border border-amber-500/45 bg-amber-500/10 px-3 py-2.5 flex items-center justify-between gap-2 text-xs text-amber-200"
        >
          <div className="flex items-center gap-2 min-w-0">
            <AlertTriangle className="w-4 h-4 text-amber-400 shrink-0" />
            <span className="truncate">
              <strong>{duplicateInfo.duplicateCount}</strong> potential duplicate
              {duplicateInfo.duplicateCount === 1 ? '' : 's'} ({duplicateInfo.duplicateIndices.size} stops)
            </span>
          </div>
          <button
            type="button"
            onClick={onMergeDuplicates}
            className="shrink-0 inline-flex items-center gap-1 rounded-lg bg-amber-500 hover:bg-amber-400 px-2.5 py-1 text-[11px] font-bold text-slate-950 transition-colors cursor-pointer"
          >
            <GitMerge className="w-3 h-3" />
            Merge Duplicates
          </button>
        </div>
      )}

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

      {selectedStopIds.length === 0 && selectableIds.length > 0 && (
        <div className="flex justify-end">
          <button
            type="button"
            onClick={handleSelectAllFiltered}
            className="rounded-lg border border-sky-500/40 bg-sky-500/10 px-2.5 py-1 text-[11px] font-semibold text-sky-300 transition-colors hover:bg-sky-500/20 cursor-pointer"
          >
            Select All Filtered
          </button>
        </div>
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
          eligiblePendingResetCount={eligiblePendingResetStops.length}
          resettingPending={resettingPending}
          bulkStatusNotice={bulkStatusNotice}
          onResetSelectedToPending={handleResetSelectedToPending}
          eligibleSkippedCount={eligibleSkippedStops.length}
          markingSkipped={markingSkipped}
          onMarkSelectedSkipped={handleMarkSelectedSkipped}
          eligibleDeliveredCount={eligibleSelectedStops.length}
          markingDelivered={markingDelivered}
          onMarkSelectedDelivered={handleMarkSelectedDelivered}
          onDuplicateSelected={handleDuplicateSelectedStops}
          onExportSelected={handleExportSelected}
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
            const isDuplicate = !stop.isDepot && duplicateInfo.duplicateIndices.has(idx);
            const mapsUrl = stop.isDepot
              ? null
              : getGoogleMapsDirectionsUrl(stop.lat, stop.lng);
            const dupReason = duplicateInfo.reasonsByIndex.get(idx);
            const isDraggable = canReorderStops && !stop.isDepot && idx > 0;
            const isDragging = draggedIdx === idx;
            const isDropTarget =
              dragOverIdx === idx &&
              draggedIdx !== null &&
              draggedIdx !== idx &&
              !stop.isDepot &&
              idx > 0;

            return (
              <div
                key={stop.id}
                draggable={isDraggable}
                onDragStart={(e) => handleDragStart(e, idx)}
                onDragOver={(e) => handleDragOver(e, idx)}
                onDragLeave={(e) => handleDragLeave(e, idx)}
                onDrop={(e) => handleDrop(e, idx)}
                onDragEnd={handleDragEnd}
                onClick={() => onFocusStop(stop)}
                className={`group rounded-xl border p-2.5 transition-all cursor-pointer ${
                  stop.isDepot
                    ? 'border-emerald-500/40 bg-emerald-500/10 hover:bg-emerald-500/15'
                    : isDropTarget
                    ? `border-blue-400 bg-blue-500/10 ring-2 ring-blue-400/35 ${
                        draggedIdx > idx ? 'border-t-2 border-t-blue-400' : 'border-b-2 border-b-blue-400'
                      }`
                    : isDragging
                    ? 'border-blue-500/50 bg-slate-900/50 opacity-50'
                    : isSelected
                    ? 'border-sky-500/60 bg-sky-500/10 hover:border-sky-400'
                    : isDuplicate
                    ? 'border-amber-500/60 bg-amber-500/5 hover:border-amber-400 hover:bg-amber-500/10'
                    : 'border-slate-800 bg-slate-900/80 hover:border-slate-700 hover:bg-slate-900'
                }`}
              >
                <div className="flex items-start gap-2.5">
                  {isDraggable ? (
                    <button
                      type="button"
                      onClick={(e) => e.stopPropagation()}
                      onKeyDown={(e) => {
                        if (e.key === 'ArrowUp') {
                          e.preventDefault();
                          onMoveStop(idx, -1);
                        } else if (e.key === 'ArrowDown') {
                          e.preventDefault();
                          onMoveStop(idx, 1);
                        }
                      }}
                      title="Drag to reorder or press Up/Down arrows"
                      aria-label={`Drag handle for ${stop.label}`}
                      className="shrink-0 mt-1 p-0.5 rounded text-slate-500 hover:text-slate-200 hover:bg-slate-800 cursor-grab active:cursor-grabbing focus:outline-none focus:ring-1 focus:ring-blue-400"
                    >
                      <GripVertical className="w-4 h-4" />
                    </button>
                  ) : (
                    <span className="w-5 shrink-0" aria-hidden="true" />
                  )}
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
                      {!stop.isDepot && typeof stop.label === 'string' && stop.label.trim() && (
                        <div className="inline-flex shrink-0 items-center gap-1">
                          {copyFeedback?.stopId === stop.id && copyFeedback.kind === 'name' && (
                            <span
                              role={copyFeedback.status === 'error' ? 'alert' : 'status'}
                              className={`text-[10px] ${
                                copyFeedback.status === 'error' ? 'text-rose-300' : 'text-emerald-300'
                              }`}
                            >
                              {copyFeedback.status === 'error' ? 'Copy failed' : 'Copied!'}
                            </span>
                          )}
                          <button
                            type="button"
                            onClick={(event) => {
                              event.stopPropagation();
                              handleCopyStopName(stop);
                            }}
                            aria-label={`Copy name for ${stop.label}`}
                            title="Copy stop name"
                            className="rounded p-1 text-slate-500 transition-colors hover:bg-slate-800 hover:text-slate-200 cursor-pointer"
                          >
                            {copyFeedback?.stopId === stop.id &&
                            copyFeedback.kind === 'name' &&
                            copyFeedback.status === 'success' ? (
                              <Check className="h-3 w-3" aria-hidden="true" />
                            ) : (
                              <Copy className="h-3 w-3" aria-hidden="true" />
                            )}
                          </button>
                        </div>
                      )}
                      {stop.isDepot && (
                        <span className="shrink-0 rounded bg-emerald-500/20 px-1.5 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-emerald-300">
                          Depot
                        </span>
                      )}
                      {isDuplicate && (
                        <span
                          className="shrink-0 rounded border border-amber-500/40 bg-amber-500/15 px-1.5 py-0.5 text-[10px] font-semibold text-amber-300"
                          title={
                            dupReason?.isNearby && dupReason?.isSameLabel
                              ? `Same label and within ${dupReason.minDistanceMeters ?? 0}m of another stop`
                              : dupReason?.isNearby
                              ? `Within ${dupReason.minDistanceMeters ?? 0}m of another stop`
                              : 'Duplicate stop label'
                          }
                        >
                          Duplicate / Nearby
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
                    <div className="mt-0.5 flex min-w-0 items-center gap-1.5">
                      <p className="min-w-0 flex-1 truncate text-[11px] text-slate-400">
                        {stop.address || `${stop.lat.toFixed(4)}, ${stop.lng.toFixed(4)}`}
                      </p>
                      {!stop.isDepot && typeof stop.address === 'string' && stop.address.trim() && (
                        <div className="inline-flex shrink-0 items-center gap-1">
                          {copyFeedback?.stopId === stop.id && copyFeedback.kind === 'address' && (
                            <span
                              role={copyFeedback.status === 'error' ? 'alert' : 'status'}
                              className={`text-[10px] ${
                                copyFeedback.status === 'error' ? 'text-rose-300' : 'text-emerald-300'
                              }`}
                            >
                              {copyFeedback.status === 'error' ? 'Copy failed' : 'Copied!'}
                            </span>
                          )}
                          <button
                            type="button"
                            onClick={(event) => {
                              event.stopPropagation();
                              handleCopyAddress(stop);
                            }}
                            aria-label={`Copy address for ${stop.label}`}
                            title="Copy address"
                            className="rounded p-1 text-slate-500 transition-colors hover:bg-slate-800 hover:text-slate-200 cursor-pointer"
                          >
                            {copyFeedback?.stopId === stop.id &&
                            copyFeedback.kind === 'address' &&
                            copyFeedback.status === 'success' ? (
                              <Check className="h-3 w-3" aria-hidden="true" />
                            ) : (
                              <Copy className="h-3 w-3" aria-hidden="true" />
                            )}
                          </button>
                        </div>
                      )}
                      {!stop.isDepot && mapsUrl && (
                        <div className="inline-flex shrink-0 items-center gap-1">
                          {copyFeedback?.stopId === stop.id && copyFeedback.kind === 'coordinates' && (
                            <span
                              role={copyFeedback.status === 'error' ? 'alert' : 'status'}
                              className={`text-[10px] ${
                                copyFeedback.status === 'error'
                                  ? 'text-rose-300'
                                  : 'text-emerald-300'
                              }`}
                            >
                              {copyFeedback.status === 'error' ? 'Copy failed' : 'Copied'}
                            </span>
                          )}
                          <button
                            type="button"
                            onClick={(event) => {
                              event.stopPropagation();
                              handleCopyCoordinates(stop);
                            }}
                            aria-label={`Copy coordinates for ${stop.label}`}
                            title="Copy coordinates"
                            className="rounded p-1 text-slate-500 transition-colors hover:bg-slate-800 hover:text-slate-200 cursor-pointer"
                          >
                            {copyFeedback?.stopId === stop.id &&
                            copyFeedback.kind === 'coordinates' &&
                            copyFeedback.status === 'success' ? (
                              <Check className="h-3 w-3" aria-hidden="true" />
                            ) : (
                              <Copy className="h-3 w-3" aria-hidden="true" />
                            )}
                          </button>
                        </div>
                      )}
                    </div>

                    {(stop.deliveryNotes || stop.delivery_notes) && (
                      <p className="text-[10px] text-amber-200/85 mt-0.5 line-clamp-2">
                        Notes: {stop.deliveryNotes || stop.delivery_notes}
                      </p>
                    )}

                    {stop.legDistanceKm > 0 && (
                      <div className="mt-1 inline-flex items-center gap-1.5 rounded-md bg-slate-950/70 px-1.5 py-0.5 text-[10px] text-slate-300 border border-slate-800">
                        <span className="text-emerald-400 font-medium">+{stop.legDistanceKm} km</span>
                        <span className="text-slate-600">•</span>
                        <span>{stop.legDurationMin} min leg</span>
                      </div>
                    )}

                    {stop.isDepot && (
                      <div
                        className="mt-2 flex items-center gap-2"
                        onClick={(e) => e.stopPropagation()}
                      >
                        <button
                          type="button"
                          onClick={async () => {
                            if (!onSaveCurrentDepot) return;
                            setSavingDepotId(stop.id);
                            try {
                              const saved = await onSaveCurrentDepot(stop);
                              if (saved) {
                                setSavedDepotFeedbackId(stop.id);
                                setTimeout(() => setSavedDepotFeedbackId(null), 2000);
                              }
                            } finally {
                              setSavingDepotId(null);
                            }
                          }}
                          disabled={savingDepotId === stop.id}
                          className="inline-flex items-center gap-1 rounded-lg border border-emerald-500/40 bg-emerald-500/15 hover:bg-emerald-500/25 px-2 py-1 text-[11px] font-semibold text-emerald-300 transition-colors cursor-pointer disabled:opacity-50"
                        >
                          {savingDepotId === stop.id ? (
                            <Loader2 className="w-3 h-3 animate-spin" />
                          ) : savedDepotFeedbackId === stop.id ? (
                            <Check className="w-3 h-3" />
                          ) : (
                            <BookmarkPlus className="w-3 h-3" />
                          )}
                          {savedDepotFeedbackId === stop.id
                            ? 'Saved!'
                            : 'Save Current Depot'}
                        </button>
                      </div>
                    )}

                    {/* Phase 5 Inline Constraints (Weight, Time Window, Priority, Tags) */}
                    {!stop.isDepot && (
                      <div
                        className="mt-2 flex flex-wrap items-center gap-1.5"
                        onClick={(e) => e.stopPropagation()}
                      >
                        <StopTagSelector
                          tags={stop.tags || []}
                          stopId={stop.id}
                          onChange={onUpdateStop}
                        />

                        <label className="inline-flex items-center gap-1 rounded-lg border border-slate-800 bg-slate-950/80 px-1.5 py-1 text-[11px] text-slate-300">
                          <Scale className="w-3 h-3 text-slate-400" />
                          <input
                            type="number"
                            min="0.5"
                            max="500"
                            step="0.5"
                            draggable
                            onDragStart={(e) => {
                              e.preventDefault();
                              e.stopPropagation();
                            }}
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
                    {mapsUrl && (
                      <a
                        href={mapsUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        aria-label={`Navigate to ${stop.label} in Google Maps (opens in new tab)`}
                        title="Navigate to stop in Google Maps"
                        className="p-1.5 rounded-lg text-slate-400 hover:text-sky-300 hover:bg-sky-500/15 transition-colors"
                      >
                        <MapPin className="w-3.5 h-3.5" aria-hidden="true" />
                      </a>
                    )}
                    {!stop.isDepot && (
                      <button
                        type="button"
                        onClick={() => {
                          addFrequentStop(stop);
                        }}
                        title="Add to Frequent Stops"
                        className="p-1.5 rounded-lg text-slate-400 hover:text-emerald-300 hover:bg-emerald-500/15 transition-colors cursor-pointer"
                      >
                        <BookmarkPlus className="w-3.5 h-3.5" />
                      </button>
                    )}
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
                        !canReorderStops ||
                        stop.isDepot ||
                        idx === 0 ||
                        Boolean(stops[idx - 1]?.isDepot)
                      }
                      title="Move up"
                      aria-label={`Move ${stop.label} up`}
                      className="p-1.5 rounded-lg text-slate-400 hover:text-slate-100 hover:bg-slate-800 disabled:opacity-30 disabled:pointer-events-none transition-colors cursor-pointer"
                    >
                      <ArrowUp className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => onMoveStop(idx, 1)}
                      disabled={!canReorderStops || idx === stops.length - 1 || stop.isDepot}
                      title="Move down"
                      aria-label={`Move ${stop.label} down`}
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
      <CsvImporterModal
        isOpen={showCsvModal}
        onClose={() => setShowCsvModal(false)}
        onImport={onImportCsv}
        existingStops={stops}
      />
      <SavedDepotsModal
        isOpen={showDepotsModal}
        onClose={() => setShowDepotsModal(false)}
        depots={savedDepots}
        loading={depotsLoading}
        currentDepot={currentDepot}
        onSelectDepot={onSelectSavedDepot}
        onSaveDepot={onSaveDepot}
        onSetDefaultDepot={onSetDefaultDepot}
        onDeleteDepot={onDeleteDepot}
      />
    </div>
  );
}
