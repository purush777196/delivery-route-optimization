import { useState, useRef, useEffect } from 'react';
import { Download, Trash2, X, ChevronDown, ChevronUp, RotateCcw, BarChart2, FilePlus, Copy } from 'lucide-react';
import {
  loadScenarios,
  saveScenario,
  deleteScenario,
  clearScenarios,
  compareScenarios,
  createScenarioSnapshot,
  MAX_SCENARIOS,
} from '../utils/routeScenarios';

export default function RouteScenarioModal({ driverRoutes, driverRoster = [] }) {
  const [isOpen, setIsOpen] = useState(false);
  const [scenarios, setScenarios] = useState([]);
  const [selectedA, setSelectedA] = useState(null);
  const [selectedB, setSelectedB] = useState(null);
  const [newLabel, setNewLabel] = useState('');
  const [comparison, setComparison] = useState(null);
  const modalRef = useRef(null);

  const hasRoutes = driverRoutes && driverRoutes.length > 0;

  useEffect(() => {
    setScenarios(loadScenarios());
  }, []);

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

  useEffect(() => {
    if (selectedA && selectedB && selectedA.id !== selectedB.id) {
      setComparison(compareScenarios(selectedA, selectedB));
    } else {
      setComparison(null);
    }
  }, [selectedA, selectedB]);

  const handleSaveCurrent = () => {
    if (!hasRoutes) return;
    const label = newLabel.trim() || `${driverRoutes.length} Driver${driverRoutes.length !== 1 ? 's' : ''} · ${driverRoutes[0]?.roundTrip ? 'Round-Trip' : 'One-Way'}`;
    const snapshot = createScenarioSnapshot(label, driverRoutes, {
      numDrivers: driverRoutes.length,
      isRoundTrip: driverRoutes[0]?.roundTrip ?? true,
    });
    const updated = saveScenario(snapshot);
    setScenarios(updated);
    setNewLabel('');
  };

  const handleDelete = (id) => {
    const updated = deleteScenario(id);
    setScenarios(updated);
    if (selectedA?.id === id) setSelectedA(null);
    if (selectedB?.id === id) setSelectedB(null);
  };

  const handleClearAll = () => {
    if (window.confirm('Clear all saved route scenarios?')) {
      clearScenarios();
      setScenarios([]);
      setSelectedA(null);
      setSelectedB(null);
    }
  };

  const handleSelectA = (scenario) => {
    setSelectedA(scenario);
    if (selectedB?.id === scenario.id) setSelectedB(null);
  };

  const handleSelectB = (scenario) => {
    setSelectedB(scenario);
    if (selectedA?.id === scenario.id) setSelectedA(null);
  };

  const formatTime = (min) => {
    const h = Math.floor(min / 60);
    const m = min % 60;
    return h ? `${h}h ${m}m` : `${m}m`;
  };

  const renderComparisonRow = (label, valA, valB, winner, unit = '') => {
    const isA = winner === 'A';
    const isB = winner === 'B';
    return (
      <div key={label} className="grid grid-cols-4 gap-2 items-center text-[11px]">
        <span className="text-slate-400 text-right pr-2">{label}</span>
        <span className={`font-mono font-semibold ${isA ? 'text-emerald-300' : isB ? 'text-slate-400' : 'text-slate-300'}`}>
          {valA} {unit}
        </span>
        <span className="text-slate-500 text-center">vs</span>
        <span className={`font-mono font-semibold ${isB ? 'text-emerald-300' : isA ? 'text-slate-400' : 'text-slate-300'}`}>
          {valB} {unit}
        </span>
      </div>
    );
  };

  return (
    <div ref={modalRef}>
      <button
        type="button"
        onClick={() => { setIsOpen(true); setScenarios(loadScenarios()); }}
        disabled={!hasRoutes}
        className={`inline-flex items-center gap-1.5 rounded-xl px-3 py-2 text-xs font-semibold shadow-lg backdrop-blur-md border transition-all cursor-pointer ${
          !hasRoutes
            ? 'bg-slate-800/50 text-slate-500 border-slate-700/50 cursor-not-allowed'
            : 'bg-slate-900/90 text-slate-100 border-slate-700/80 hover:bg-slate-800'
        }`}
        title="Compare saved route scenarios"
      >
        <BarChart2 className="w-3.5 h-3.5" />
        Compare Scenarios
        {scenarios.length > 0 && (
          <span className="inline-flex items-center justify-center w-5 h-5 rounded-full bg-sky-500/20 text-sky-400 text-[10px] font-bold">
            {scenarios.length}
          </span>
        )}
      </button>

      {isOpen && (
        <div className="fixed inset-0 z-[1000] animate-fade-in">
          <div className="absolute inset-0 bg-black/50" onClick={() => setIsOpen(false)} />
          <div className="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 w-full max-w-3xl max-h-[85vh] overflow-y-auto rounded-2xl bg-slate-950 border border-slate-700/80 shadow-2xl animate-slide-down">
            <div className="flex items-center justify-between border-b border-slate-700/60 px-4 py-3">
              <div className="flex items-center gap-2">
                <BarChart2 className="w-5 h-5 text-sky-400" />
                <span className="text-lg font-bold text-slate-100">Route Scenario Comparison</span>
              </div>
              <button
                type="button"
                onClick={() => setIsOpen(false)}
                className="inline-flex items-center gap-1 p-1.5 rounded-lg text-slate-400 hover:text-slate-100 hover:bg-slate-800 transition-colors cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-4 space-y-4">
              {/* Save Current Route */}
              <div className="rounded-xl border border-slate-700/60 bg-slate-900/50 p-3 space-y-2">
                <div className="flex items-center gap-2 text-sm font-medium text-slate-300">
                  <FilePlus className="w-4 h-4 text-emerald-400" />
                  Save Current Route as Snapshot
                </div>
                <div className="flex gap-2">
                  <input
                    type="text"
                    value={newLabel}
                    onChange={(e) => setNewLabel(e.target.value)}
                    placeholder={`${driverRoutes.length} Drivers · ${driverRoutes[0]?.roundTrip ? 'Round-Trip' : 'One-Way'} · ${driverRoutes.reduce((s, d) => s + (d.stops || []).filter(x => !x.isDepot).length, 0)} stops`}
                    className="flex-1 min-w-0 rounded-lg border border-slate-700/80 bg-slate-950/80 px-2.5 py-1.5 text-xs text-slate-100 placeholder:text-slate-500 focus:border-emerald-500 focus:outline-none"
                  />
                  <button
                    type="button"
                    onClick={handleSaveCurrent}
                    disabled={!hasRoutes || scenarios.length >= MAX_SCENARIOS}
                    className="inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold bg-emerald-500/20 text-emerald-300 border border-emerald-500/40 hover:bg-emerald-500/30 transition-colors cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
                    title={scenarios.length >= MAX_SCENARIOS ? `Maximum ${MAX_SCENARIOS} scenarios reached` : 'Save snapshot'}
                  >
                    <Download className="w-3.5 h-3.5" />
                    Save
                  </button>
                </div>
                {scenarios.length >= MAX_SCENARIOS && (
                  <p className="text-[10px] text-rose-400">Maximum 5 scenarios stored. Delete old ones to save more.</p>
                )}
              </div>

              {/* Saved Scenarios List */}
              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <span className="text-sm font-semibold text-slate-300">Saved Scenarios ({scenarios.length}/{MAX_SCENARIOS})</span>
                  {scenarios.length > 0 && (
                    <button
                      type="button"
                      onClick={handleClearAll}
                      className="inline-flex items-center gap-1 px-2 py-1 rounded-lg text-[10px] text-rose-300 hover:text-rose-200 hover:bg-rose-500/10 transition-colors cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                      Clear All
                    </button>
                  )}
                </div>

                {scenarios.length === 0 ? (
                  <div className="rounded-xl border border-dashed border-slate-700/60 bg-slate-900/30 p-6 text-center">
                    <BarChart2 className="w-8 h-8 text-slate-600 mx-auto mb-2" />
                    <p className="text-sm text-slate-400">No scenarios saved yet</p>
                    <p className="text-xs text-slate-500 mt-1">Optimize a route and click Save to create a snapshot</p>
                  </div>
                ) : (
                  <div className="space-y-1.5 max-h-64 overflow-y-auto pr-1">
                    {scenarios.map((scenario) => (
                      <button
                        key={scenario.id}
                        type="button"
                        onClick={() => {
                          if (!selectedA) handleSelectA(scenario);
                          else if (!selectedB && selectedA.id !== scenario.id) handleSelectB(scenario);
                        }}
                        className={`w-full text-left rounded-lg border p-2.5 transition-all cursor-pointer ${
                          selectedA?.id === scenario.id || selectedB?.id === scenario.id
                            ? 'bg-sky-500/15 border-sky-500/40'
                            : 'bg-slate-900/50 border-slate-700/60 hover:bg-slate-800/50'
                        }`}
                      >
                        <div className="flex items-center justify-between gap-2">
                          <div className="flex-1 min-w-0">
                            <div className="flex items-center gap-1.5 text-sm font-medium text-slate-100 truncate">
                              {selectedA?.id === scenario.id && <span className="text-sky-400 font-bold">A</span>}
                              {selectedB?.id === scenario.id && <span className="text-amber-400 font-bold">B</span>}
                              <span className="truncate">{scenario.label}</span>
                            </div>
                            <div className="flex flex-wrap gap-2 mt-1 text-[10px] text-slate-400">
                              <span>{scenario.driverCount} Driver{scenario.driverCount !== 1 ? 's' : ''}</span>
                              <span>{scenario.isRoundTrip ? 'Round-Trip' : 'One-Way'}</span>
                              <span>{scenario.totalStops} stops</span>
                              <span>{scenario.totalDistanceKm} km</span>
                              <span>{formatTime(scenario.totalDurationMin)}</span>
                              <span>₹{scenario.estimatedCost.toLocaleString()}</span>
                            </div>
                          </div>
                          <button
                            type="button"
                            onClick={(e) => { e.stopPropagation(); handleDelete(scenario.id); }}
                            className="shrink-0 p-1 rounded text-slate-500 hover:text-rose-300 hover:bg-rose-500/10 transition-colors cursor-pointer"
                            title="Delete"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </button>
                    ))}
                  </div>
                )}
              </div>

              {/* Comparison View */}
              {comparison && (
                <div className="rounded-xl border border-emerald-500/30 bg-emerald-500/5 p-3 space-y-3 animate-slide-down">
                  <div className="flex items-center justify-between">
                    <span className="text-sm font-bold text-emerald-300">Comparison Result</span>
                    <span className="text-[10px] text-slate-400">
                      {comparison.scenarioA.label} <span className="text-sky-400">vs</span> {comparison.scenarioB.label}
                    </span>
                  </div>

                  <div className="space-y-1.5">
                    {renderComparisonRow(
                      'Total Distance',
                      comparison.scenarioA.totalDistanceKm,
                      comparison.scenarioB.totalDistanceKm,
                      comparison.shorterDistance,
                      'km'
                    )}
                    {renderComparisonRow(
                      'Est. Cost',
                      `₹${comparison.scenarioA.estimatedCost.toLocaleString()}`,
                      `₹${comparison.scenarioB.estimatedCost.toLocaleString()}`,
                      comparison.lowerCost
                    )}
                    {renderComparisonRow(
                      'Total Time',
                      formatTime(comparison.scenarioA.totalDurationMin),
                      formatTime(comparison.scenarioB.totalDurationMin),
                      comparison.shorterTime
                    )}
                    {renderComparisonRow(
                      'Longest Driver Shift',
                      formatTime(comparison.scenarioA.maxDriverDurationMin),
                      formatTime(comparison.scenarioB.maxDriverDurationMin),
                      comparison.shorterMaxShift
                    )}
                  </div>

                  <div className="pt-2 border-t border-emerald-500/20">
                    <div className="flex items-center gap-2 text-[11px] text-slate-300">
                      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-emerald-500/20 text-emerald-300">
                        Winner: Shorter Distance &amp; Lower Cost
                      </span>
                      <span className="font-semibold text-emerald-300">
                        Scenario {comparison.shorterDistance === comparison.lowerCost ? comparison.shorterDistance : 'mixed'}
                      </span>
                    </div>
                  </div>
                </div>
              )}

              {selectedA && !selectedB && (
                <div className="rounded-xl border border-sky-500/30 bg-sky-500/5 p-3 text-center text-sm text-sky-300">
                  <span className="font-bold text-sky-400">Scenario A</span> selected. Click another scenario to compare as <span className="font-bold text-amber-400">Scenario B</span>.
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}