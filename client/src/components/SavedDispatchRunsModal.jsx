import { useState, useEffect, useCallback } from 'react';
import {
  X,
  Trash2,
  Eye,
  RotateCcw,
  ChevronDown,
  ChevronUp,
  Download,
  FileText,
  Loader2,
  AlertCircle,
  CheckCircle,
} from 'lucide-react';
import {
  listDispatchRuns,
  getDispatchRun,
  saveDispatchRun,
  deleteDispatchRun,
} from '../utils/dispatchRunsApi';

export default function SavedDispatchRunsModal({
  isOpen,
  onClose,
  driverRoutes = [],
  depot = null,
  drivers = [],
}) {
  const [runs, setRuns] = useState([]);
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [expandedId, setExpandedId] = useState(null);
  const [toast, setToast] = useState(null);
  const [titleInput, setTitleInput] = useState('');
  const [notesInput, setNotesInput] = useState('');
  const [previewRun, setPreviewRun] = useState(null);

  const showToast = useCallback((message, type = 'info') => {
    setToast({ message, type });
    setTimeout(() => setToast(null), 3000);
  }, []);

  const loadRuns = useCallback(async () => {
    setLoading(true);
    try {
      const data = await listDispatchRuns();
      setRuns(data);
    } catch (err) {
      showToast(err.message || 'Failed to load dispatch runs', 'error');
    } finally {
      setLoading(false);
    }
  }, [showToast]);

  useEffect(() => {
    if (isOpen) loadRuns();
  }, [isOpen, loadRuns]);

  const handleSave = async () => {
    const title = titleInput.trim();
    if (!title) {
      showToast('Please enter a title for this dispatch run', 'error');
      return;
    }
    if (driverRoutes.length === 0) {
      showToast('No driver routes to save', 'error');
      return;
    }
    setSaving(true);
    try {
      await saveDispatchRun({
        title,
        notes: notesInput.trim(),
        driverRoutes,
        depot,
        drivers,
      });
      showToast('Dispatch run saved successfully', 'success');
      setTitleInput('');
      setNotesInput('');
      loadRuns();
    } catch (err) {
      showToast(err.message || 'Failed to save dispatch run', 'error');
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (id) => {
    if (!window.confirm('Delete this dispatch run? This cannot be undone.')) return;
    try {
      await deleteDispatchRun(id);
      showToast('Dispatch run deleted', 'success');
      loadRuns();
    } catch (err) {
      showToast(err.message || 'Failed to delete dispatch run', 'error');
    }
  };

  const handlePreview = async (id) => {
    if (expandedId === id) {
      setExpandedId(null);
      setPreviewRun(null);
      return;
    }
    setLoading(true);
    try {
      const run = await getDispatchRun(id);
      setPreviewRun(run);
      setExpandedId(id);
    } catch (err) {
      showToast(err.message || 'Failed to load run details', 'error');
    } finally {
      setLoading(false);
    }
  };

  const handleLoad = (run) => {
    if (!run?.driverRoutes?.length) {
      showToast('No route data in this run', 'error');
      return;
    }
    onClose(run);
  };

  if (!isOpen) return null;

  const totalSavedStops = runs.reduce((sum, r) => sum + (r.totalStops || 0), 0);
  const totalSavedDistance = runs.reduce((sum, r) => sum + (r.totalDistanceKm || 0), 0);

  return (
    <div className="fixed inset-0 z-[1000] flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm animate-fade-in">
      <div className="w-full max-w-4xl max-h-[85vh] bg-slate-900 rounded-2xl border border-slate-700 shadow-2xl flex flex-col overflow-hidden animate-slide-up">
        <div className="flex items-center justify-between p-4 border-b border-slate-700 bg-slate-950/50 sticky top-0 z-10">
          <h2 className="text-lg font-semibold text-white flex items-center gap-2">
            <FileText className="w-5 h-5 text-sky-400" />
            Saved Dispatch Runs
          </h2>
          <button onClick={onClose} className="p-2 rounded-lg hover:bg-slate-800 text-slate-400 hover:text-white transition-colors">
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-4 border-b border-slate-700 bg-slate-950/30">
          <div className="flex flex-wrap items-center gap-3 mb-3">
            <input
              type="text"
              value={titleInput}
              onChange={(e) => setTitleInput(e.target.value)}
              placeholder="Enter dispatch run title (e.g., 'Morning Routes - Dec 10')"
              className="flex-1 min-w-[200px] px-3 py-2 bg-slate-800 border border-slate-600 rounded-lg text-white placeholder-slate-500 focus:outline-none focus:ring-2 focus:ring-sky-500 focus:border-transparent"
            />
            <textarea
              value={notesInput}
              onChange={(e) => setNotesInput(e.target.value)}
              placeholder="Optional notes..."
              rows={1}
              className="w-full md:w-64 px-3 py-2 bg-slate-800 border border-slate-600 rounded-lg text-white placeholder-slate-500 focus:outline-none focus:ring-2 focus:ring-sky-500 focus:border-transparent resize-none"
            />
            <button
              onClick={handleSave}
              disabled={saving || driverRoutes.length === 0}
              className="px-4 py-2 bg-sky-600 hover:bg-sky-500 disabled:bg-slate-700 disabled:cursor-not-allowed text-white font-medium rounded-lg transition-colors flex items-center gap-2"
            >
              <RotateCcw className={`w-4 h-4 ${saving ? 'animate-spin' : ''}`} />
              {saving ? 'Saving...' : 'Save Current Run'}
            </button>
          </div>
          <div className="flex items-center gap-4 text-sm text-slate-400">
            <span className="flex items-center gap-1">
              <CheckCircle className="w-4 h-4 text-emerald-400" />
              {driverRoutes.length} driver route{s} ready
            </span>
            <span className="flex items-center gap-1">
              <FileText className="w-4 h-4 text-sky-400" />
              {runs.length} saved run{s}
            </span>
            <span className="flex items-center gap-1">
              <Download className="w-4 h-4 text-amber-400" />
              {totalSavedStops} total stops
            </span>
            <span className="flex items-center gap-1">
              <AlertCircle className="w-4 h-4 text-rose-400" />
              {totalSavedDistance.toFixed(1)} km total
            </span>
          </div>
        </div>

        <div className="flex-1 overflow-y-auto p-4 space-y-3">
          {loading && runs.length === 0 ? (
            <div className="flex items-center justify-center h-48">
              <Loader2 className="w-8 h-8 animate-spin text-sky-400" />
            </div>
          ) : runs.length === 0 ? (
            <div className="flex flex-col items-center justify-center h-48 text-slate-500 gap-3">
              <FileText className="w-12 h-12 opacity-30" />
              <p>No saved dispatch runs yet</p>
              <p className="text-sm">Save your current route plan to get started</p>
            </div>
          ) : (
            runs.map((run) => {
              const isExpanded = expandedId === run.id;
              const isPreview = previewRun?.id === run.id;
              return (
                <div key={run.id} className="bg-slate-800/50 border border-slate-700 rounded-xl overflow-hidden transition-all">
                  <button
                    onClick={() => handlePreview(run.id)}
                    className="w-full p-4 flex items-center justify-between hover:bg-slate-800 transition-colors text-left"
                  >
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-3">
                        <h3 className="font-medium text-white truncate">{run.title}</h3>
                        {run.notes && (
                          <span className="px-2 py-0.5 text-xs bg-slate-700 text-slate-300 rounded whitespace-nowrap">
                            {run.notes}
                          </span>
                        )}
                      </div>
                      <div className="flex flex-wrap items-center gap-4 mt-1 text-xs text-slate-400">
                        <span className="flex items-center gap-1">
                          <FileText className="w-3 h-3" /> {run.driverCount} driver{run.driverCount !== 1 ? 's' : ''}
                        </span>
                        <span className="flex items-center gap-1">
                          <CheckCircle className="w-3 h-3 text-emerald-400" /> {run.totalStops} stops
                        </span>
                        <span className="flex items-center gap-1">
                          <AlertCircle className="w-3 h-3 text-amber-400" /> {run.totalDistanceKm?.toFixed(1)} km
                        </span>
                        <span className="flex items-center gap-1 text-slate-500">
                          {new Date(run.createdAt).toLocaleString()}
                        </span>
                      </div>
                    </div>
                    <div className="flex items-center gap-2 ml-4">
                      <button
                        onClick={(e) => { e.stopPropagation(); handleLoad(isPreview ? previewRun : run); }}
                        className="px-3 py-1.5 text-sm bg-emerald-600 hover:bg-emerald-500 text-white rounded-lg transition-colors flex items-center gap-1"
                      >
                        <RotateCcw className="w-3.5 h-3.5" /> Load
                      </button>
                      <button
                        onClick={(e) => { e.stopPropagation(); handleDelete(run.id); }}
                        className="px-3 py-1.5 text-sm bg-rose-600 hover:bg-rose-500 text-white rounded-lg transition-colors flex items-center gap-1"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                      <button
                        onClick={(e) => { e.stopPropagation(); handlePreview(run.id); }}
                        className="p-2 rounded-lg hover:bg-slate-700 text-slate-400 hover:text-white transition-colors"
                        aria-label={isExpanded ? 'Collapse' : 'Expand'}
                      >
                        {isExpanded ? (
                          <ChevronUp className="w-5 h-5" />
                        ) : (
                          <ChevronDown className="w-5 h-5" />
                        )}
                      </button>
                    </div>
                  </button>

                  {isExpanded && isPreview && (
                    <div className="border-t border-slate-700 p-4 bg-slate-900/50 animate-slide-down">
                      <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
                        {previewRun.driverRoutes.map((route, idx) => (
                          <div key={idx} className="bg-slate-800 rounded-lg p-3 border border-slate-700">
                            <div className="flex items-center gap-2 mb-2">
                              <div
                                className="w-3 h-3 rounded-full"
                                style={{ backgroundColor: route.color || '#38bdf8' }}
                              />
                              <span className="font-medium text-white">
                                {route.name || `Driver ${idx + 1}`}
                              </span>
                            </div>
                            <div className="text-sm text-slate-400 space-y-1">
                              <div className="flex justify-between">
                                <span>Stops:</span>
                                <span className="text-white">
                                  {route.stops?.filter((s) => !s.isDepot).length || 0}
                                </span>
                              </div>
                              <div className="flex justify-between">
                                <span>Distance:</span>
                                <span className="text-white">
                                  {route.totalDistanceKm?.toFixed(1) || 0} km
                                </span>
                              </div>
                              <div className="flex justify-between">
                                <span>Duration:</span>
                                <span className="text-white">
                                  {route.totalDurationMin?.toFixed(0) || 0} min
                                </span>
                              </div>
                              <div className="flex justify-between">
                                <span>Weight:</span>
                                <span className="text-white">
                                  {route.totalWeightKg?.toFixed(1) || 0} kg
                                </span>
                              </div>
                              {route.capacityWarning && (
                                <span className="text-amber-400 text-xs flex items-center gap-1">
                                  <AlertCircle className="w-3 h-3" /> Over capacity
                                </span>
                              )}
                            </div>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}
                </div>
              );
            })
          )}
        </div>

        {toast && (
          <div
            className={`fixed bottom-6 right-6 z-[1100] px-4 py-3 rounded-lg shadow-lg animate-slide-up flex items-center gap-3 ${
              toast.type === 'success' ? 'bg-emerald-600' : toast.type === 'error' ? 'bg-rose-600' : 'bg-sky-600'
            } text-white`}
          >
            {toast.type === 'success' && <CheckCircle className="w-5 h-5" />}
            {toast.type === 'error' && <AlertCircle className="w-5 h-5" />}
            {toast.type === 'info' && <Loader2 className="w-5 h-5 animate-spin" />}
            <span>{toast.message}</span>
          </div>
        )}
      </div>
    </div>
  );
}