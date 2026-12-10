import { useState, useEffect, useCallback, useMemo } from 'react';
import {
  X,
  Database,
  Plus,
  Search,
  Trash2,
  Download,
  Loader2,
  CheckCircle,
  AlertCircle,
  ChevronDown,
  ChevronUp,
  Save,
  Calendar,
  FileText,
} from 'lucide-react';
import {
  fetchRouteBlueprints,
  getRouteBlueprint,
  createRouteBlueprint,
  markRouteBlueprintUsed,
  deleteRouteBlueprint,
  exportBlueprintStopsCsv,
} from '../utils/routeBlueprintsApi';

const SCHEDULE_OPTIONS = [
  { value: 'Daily', label: 'Daily' },
  { value: 'Mon/Wed/Fri', label: 'Mon / Wed / Fri' },
  { value: 'Tue/Thu/Sat', label: 'Tue / Thu / Sat' },
  { value: 'Weekends', label: 'Weekends' },
  { value: 'Ad-Hoc', label: 'Ad-Hoc' },
];

const SCHEDULE_COLORS = {
  Daily: 'bg-emerald-500/20 text-emerald-400',
  'Mon/Wed/Fri': 'bg-sky-500/20 text-sky-400',
  'Tue/Thu/Sat': 'bg-amber-500/20 text-amber-400',
  Weekends: 'bg-purple-500/20 text-purple-400',
  'Ad-Hoc': 'bg-slate-500/20 text-slate-400',
};

export default function RouteBlueprintsModal({ depot = null, driverRoutes = [] }) {
  const [isOpen, setIsOpen] = useState(false);
  const [blueprints, setBlueprints] = useState([]);
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [filterSchedule, setFilterSchedule] = useState('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [showSaveForm, setShowSaveForm] = useState(false);
  const [expandedId, setExpandedId] = useState(null);
  const [toast, setToast] = useState(null);

  const [formData, setFormData] = useState({
    name: '',
    scheduleTag: 'Daily',
    notes: '',
  });

  const showToast = useCallback((message, type = 'info') => {
    setToast({ message, type });
    setTimeout(() => setToast(null), 3000);
  }, []);

  const loadBlueprints = useCallback(async () => {
    setLoading(true);
    try {
      const data = await fetchRouteBlueprints({
        scheduleTag: filterSchedule === 'all' ? undefined : filterSchedule,
        q: searchQuery || undefined,
      });
      setBlueprints(data.blueprints || []);
    } catch (err) {
      showToast(err.message || 'Failed to load route blueprints', 'error');
    } finally {
      setLoading(false);
    }
  }, [filterSchedule, searchQuery, showToast]);

  useEffect(() => {
    if (isOpen) loadBlueprints();
  }, [isOpen, loadBlueprints]);

  const buildBlueprintFromRoute = useCallback(() => {
    if (!depot && driverRoutes.length === 0) return null;

    const allStops = [];
    let driverCount = 0;

    if (depot) {
      allStops.push({
        ...depot,
        isDepot: true,
        stopOrder: 0,
      });
    }

    driverRoutes.forEach((route) => {
      if (route?.stops?.length > 0) {
        driverCount++;
        route.stops.forEach((stop) => {
          if (!stop.isDepot) {
            allStops.push({
              ...stop,
              driverIndex: route.driverIndex,
              driverName: route.name,
            });
          }
        });
      }
    });

    if (allStops.length <= (depot ? 1 : 0)) return null;

    return {
      stops: allStops,
      depot: depot ? { ...depot, isDepot: true } : null,
      driverCount: driverCount || 1,
    };
  }, [depot, driverRoutes]);

  const handleSaveBlueprint = useCallback(async (e) => {
    e.preventDefault();
    const name = formData.name.trim();
    if (!name) {
      showToast('Template name is required', 'error');
      return;
    }

    const routeData = buildBlueprintFromRoute();
    if (!routeData) {
      showToast('No depot or stops to save as blueprint', 'error');
      return;
    }

    setSaving(true);
    try {
      const payload = {
        name,
        scheduleTag: formData.scheduleTag,
        driverCount: routeData.driverCount,
        stops: routeData.stops,
        depot: routeData.depot,
        notes: formData.notes.trim(),
      };
      await createRouteBlueprint(payload);
      showToast(`Saved "${name}" as ${formData.scheduleTag} blueprint`, 'success');
      setFormData({ name: '', scheduleTag: 'Daily', notes: '' });
      setShowSaveForm(false);
      loadBlueprints();
    } catch (err) {
      showToast(err.message || 'Failed to save blueprint', 'error');
    } finally {
      setSaving(false);
    }
  }, [formData, showToast, loadBlueprints, buildBlueprintFromRoute]);

  const handleDownload = useCallback(async (blueprint) => {
    try {
      await markRouteBlueprintUsed(blueprint.id);
      exportBlueprintStopsCsv(blueprint);
      showToast('CSV downloaded & last used updated', 'success');
      loadBlueprints();
    } catch (err) {
      showToast(err.message || 'Failed to download CSV', 'error');
    }
  }, [showToast, loadBlueprints]);

  const handleDelete = useCallback(async (id) => {
    if (!window.confirm('Delete this route blueprint?')) return;
    try {
      await deleteRouteBlueprint(id);
      showToast('Blueprint deleted', 'success');
      if (expandedId === id) setExpandedId(null);
      loadBlueprints();
    } catch (err) {
      showToast(err.message || 'Failed to delete blueprint', 'error');
    }
  }, [showToast, loadBlueprints, expandedId]);

  const hasActiveRoute = depot || driverRoutes.length > 0;

  if (!isOpen) {
    return (
      <button
        onClick={() => setIsOpen(true)}
        disabled={!hasActiveRoute}
        className={`inline-flex items-center gap-2 px-3 py-1.5 rounded-lg text-xs font-medium transition-all ${
          hasActiveRoute
            ? 'bg-indigo-600 hover:bg-indigo-500 text-white'
            : 'bg-slate-700 text-slate-500 cursor-not-allowed'
        }`}
        title={hasActiveRoute ? 'Open Route Blueprints DB' : 'No active route to save as blueprint'}
      >
        <Database className="w-3.5 h-3.5" />
        Blueprints DB
        {blueprints.length > 0 && (
          <span className="px-1.5 py-0.5 text-[10px] font-bold bg-emerald-500/20 text-emerald-400 rounded-full">
            {blueprints.length}
          </span>
        )}
      </button>
    );
  }

  return (
    <div className="fixed inset-0 z-[1000] flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm animate-fade-in">
      <div className="w-full max-w-5xl max-h-[85vh] bg-slate-900 rounded-2xl border border-slate-700 shadow-2xl flex flex-col overflow-hidden animate-slide-up">
        <div className="flex items-center justify-between p-4 border-b border-slate-700 bg-slate-950/50 sticky top-0 z-10">
          <h2 className="text-lg font-semibold text-white flex items-center gap-2">
            <Database className="w-5 h-5 text-indigo-400" />
            Route Blueprints DB
          </h2>
          <button onClick={() => setIsOpen(false)} className="p-2 rounded-lg hover:bg-slate-800 text-slate-400 hover:text-white transition-colors">
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-4 border-b border-slate-700 bg-slate-950/30 space-y-3">
          <div className="flex flex-wrap items-center gap-3">
            <button
              onClick={() => setShowSaveForm(!showSaveForm)}
              disabled={saving || !hasActiveRoute}
              className="px-4 py-2 bg-indigo-600 hover:bg-indigo-500 disabled:bg-slate-700 disabled:cursor-not-allowed text-white font-medium rounded-lg transition-colors flex items-center gap-2"
            >
              <Save className={`w-4 h-4 ${saving ? 'animate-spin' : ''}`} />
              {saving ? 'Saving...' : showSaveForm ? 'Hide Form' : 'Save Current Route as Blueprint'}
            </button>
            <div className="flex-1" />
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <div className="flex gap-1 bg-slate-800 rounded-lg p-1">
              {['all', ...SCHEDULE_OPTIONS.map((s) => s.value)].map((sch) => (
                <button
                  key={sch}
                  onClick={() => setFilterSchedule(sch)}
                  className={`px-3 py-1.5 text-sm rounded-md transition-colors ${
                    filterSchedule === sch
                      ? 'bg-indigo-600 text-white'
                      : 'text-slate-400 hover:text-white hover:bg-slate-700'
                  }`}
                >
                  {sch === 'all' ? 'All Schedules' : SCHEDULE_OPTIONS.find((s) => s.value === sch)?.label || sch}
                </button>
              ))}
            </div>
            <div className="relative flex-1 min-w-[200px]">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-500" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search template name, notes..."
                className="w-full pl-10 pr-4 py-2 bg-slate-800 border border-slate-600 rounded-lg text-white placeholder-slate-500 focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:border-transparent"
              />
            </div>
          </div>

          {showSaveForm && (
            <form onSubmit={handleSaveBlueprint} className="bg-slate-800/50 rounded-lg p-4 space-y-3 animate-slide-down border border-slate-700">
              <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                <input
                  type="text"
                  value={formData.name}
                  onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                  placeholder="Template Name * (e.g., 'Morning Express Route')"
                  className="md:col-span-2 rounded border border-slate-600 bg-slate-900 px-2 py-1.5 text-white placeholder-slate-500 focus:border-indigo-500 focus:outline-none"
                  required
                />
                <select
                  value={formData.scheduleTag}
                  onChange={(e) => setFormData({ ...formData, scheduleTag: e.target.value })}
                  className="rounded border border-slate-600 bg-slate-900 px-2 py-1.5 text-white focus:border-indigo-500 focus:outline-none"
                >
                  {SCHEDULE_OPTIONS.map((opt) => (
                    <option key={opt.value} value={opt.value}>{opt.label}</option>
                  ))}
                </select>
              </div>
              <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                <textarea
                  value={formData.notes}
                  onChange={(e) => setFormData({ ...formData, notes: e.target.value })}
                  placeholder="Notes (optional)"
                  rows={2}
                  className="md:col-span-3 rounded border border-slate-600 bg-slate-900 px-2 py-1.5 text-white placeholder-slate-500 focus:border-indigo-500 focus:outline-none resize-none"
                />
              </div>
              <div className="flex gap-2 pt-2">
                <button
                  type="submit"
                  disabled={saving}
                  className="px-4 py-2 bg-indigo-600 hover:bg-indigo-500 disabled:bg-slate-700 text-white rounded-lg transition-colors flex items-center gap-1"
                >
                  <Save className="w-4 h-4" />
                  Save Blueprint
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setShowSaveForm(false);
                    setFormData({ name: '', scheduleTag: 'Daily', notes: '' });
                  }}
                  className="px-4 py-2 bg-slate-700 hover:bg-slate-600 text-white rounded-lg transition-colors"
                >
                  Cancel
                </button>
              </div>
            </form>
          )}
        </div>

        <div className="flex-1 overflow-hidden">
          {loading ? (
            <div className="flex items-center justify-center h-64">
              <Loader2 className="w-8 h-8 animate-spin text-indigo-400" />
            </div>
          ) : blueprints.length === 0 ? (
            <div className="flex flex-col items-center justify-center h-64 text-slate-500 gap-3">
              <Database className="w-12 h-12 opacity-30" />
              <p>No route blueprints saved</p>
              <p className="text-sm">Save current route as a recurring template</p>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="bg-slate-950/50 border-b border-slate-700 text-left text-xs font-semibold text-slate-400 uppercase tracking-wider">
                    <th className="p-3">Template Name</th>
                    <th className="p-3">Schedule</th>
                    <th className="p-3">Drivers</th>
                    <th className="p-3">Stops</th>
                    <th className="p-3">Weight (kg)</th>
                    <th className="p-3">Notes</th>
                    <th className="p-3">Last Used</th>
                    <th className="p-3">Created</th>
                    <th className="p-3 w-[120px]">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-800">
                  {blueprints.map((bp) => (
                    <React.Fragment key={bp.id}>
                      <tr
                        onClick={() => setExpandedId(expandedId === bp.id ? null : bp.id)}
                        className="hover:bg-slate-800/50 transition-colors cursor-pointer"
                      >
                        <td className="p-3 text-slate-200 font-medium flex items-center gap-2">
                          {expandedId === bp.id ? <ChevronUp className="w-4 h-4 text-slate-400" /> : <ChevronDown className="w-4 h-4 text-slate-400" />}
                          {bp.name}
                        </td>
                        <td className="p-3">
                          <span className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-xs font-medium ${SCHEDULE_COLORS[bp.scheduleTag] || SCHEDULE_COLORS['Ad-Hoc']}`}>
                            <Calendar className="w-3 h-3" />
                            {bp.scheduleTag}
                          </span>
                        </td>
                        <td className="p-3 text-slate-300">{bp.driverCount}</td>
                        <td className="p-3 text-slate-300">{bp.stopCount}</td>
                        <td className="p-3 text-slate-300">{bp.totalWeightKg}</td>
                        <td className="p-3 text-slate-400 truncate max-w-[200px]">{bp.notes || '—'}</td>
                        <td className="p-3 text-slate-500 whitespace-nowrap text-xs">
                          {bp.lastUsedAt ? new Date(bp.lastUsedAt).toLocaleString() : '—'}
                        </td>
                        <td className="p-3 text-slate-500 whitespace-nowrap text-xs">
                          {bp.createdAt ? new Date(bp.createdAt).toLocaleDateString() : '—'}
                        </td>
                        <td className="p-3">
                          <div className="flex items-center gap-1">
                            <button
                              onClick={(e) => { e.stopPropagation(); handleDownload(bp); }}
                              className="p-1.5 rounded hover:bg-emerald-500/20 text-slate-400 hover:text-emerald-400 transition-colors"
                              title="Download CSV & Mark Used"
                            >
                              <Download className="w-4 h-4" />
                            </button>
                            <button
                              onClick={(e) => { e.stopPropagation(); handleDelete(bp.id); }}
                              className="p-1.5 rounded hover:bg-rose-500/20 text-slate-400 hover:text-rose-400 transition-colors"
                              title="Delete Blueprint"
                            >
                              <Trash2 className="w-4 h-4" />
                            </button>
                          </div>
                        </td>
                      </tr>
                      {expandedId === bp.id && (
                        <tr className="bg-slate-950/50">
                          <td colSpan={9} className="p-0">
                            <div className="overflow-x-auto">
                              <table className="w-full text-[11px]">
                                <thead>
                                  <tr className="border-b border-slate-700 text-left text-xs font-semibold text-slate-500 uppercase tracking-wider">
                                    <th className="p-2">#</th>
                                    <th className="p-2">Label</th>
                                    <th className="p-2">Address</th>
                                    <th className="p-2">Lat, Lng</th>
                                    <th className="p-2">Weight (kg)</th>
                                    <th className="p-2">Time Window</th>
                                    <th className="p-2">Depot</th>
                                    <th className="p-2">Driver</th>
                                  </tr>
                                </thead>
                                <tbody className="divide-y divide-slate-800/50">
                                  {bp.stops?.map((stop, idx) => (
                                    <tr key={`${bp.id}-${idx}`} className="hover:bg-slate-800/30">
                                      <td className="p-2 text-slate-400">{idx + 1}</td>
                                      <td className="p-2 text-slate-200 font-medium">{stop.label || `Stop ${idx + 1}`}</td>
                                      <td className="p-2 text-slate-400 truncate max-w-[180px]">{stop.address || '—'}</td>
                                      <td className="p-2 text-slate-400 font-mono text-xs">
                                        {stop.lat?.toFixed(6)}, {stop.lng?.toFixed(6)}
                                      </td>
                                      <td className="p-2 text-slate-300">{stop.weightKg || 0}</td>
                                      <td className="p-2 text-slate-500">{stop.timeWindow || 'Anytime'}</td>
                                      <td className="p-2">
                                        {stop.isDepot && (
                                          <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded-full text-xs font-medium bg-purple-500/20 text-purple-400">
                                            <FileText className="w-2.5 h-2.5" />
                                            Depot
                                          </span>
                                        )}
                                      </td>
                                      <td className="p-2 text-slate-400">{stop.driverName || '—'}</td>
                                    </tr>
                                  ))}
                                </tbody>
                              </table>
                            </div>
                          </td>
                        </tr>
                      )}
                    </React.Fragment>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>

        {toast && (
          <div
            className={`fixed bottom-6 right-6 z-[1100] px-4 py-3 rounded-lg shadow-lg animate-slide-up flex items-center gap-3 ${
              toast.type === 'success' ? 'bg-emerald-600' : toast.type === 'error' ? 'bg-rose-600' : 'bg-indigo-600'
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