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
  AlertTriangle,
  FileText,
  Shield,
  Clock,
  RotateCcw,
  Edit3,
} from 'lucide-react';
import {
  fetchDeliveryIncidents,
  createDeliveryIncident,
  importFailedPodIncidents,
  updateDeliveryIncidentStatus,
  deleteDeliveryIncident,
  exportIncidentsCsv,
} from '../utils/deliveryIncidentsApi';

const STATUS_KEY = 'dro_delivery_status_v1';

function loadStatusMap() {
  try {
    const raw = localStorage.getItem(STATUS_KEY);
    return raw ? JSON.parse(raw) : {};
  } catch {
    return {};
  }
}

const STATUS_COLORS = {
  open: 'bg-rose-500/20 text-rose-400',
  investigating: 'bg-amber-500/20 text-amber-400',
  resolved: 'bg-emerald-500/20 text-emerald-400',
};

const STATUS_LABELS = {
  open: 'Open',
  investigating: 'Investigating',
  resolved: 'Resolved',
};

const SEVERITY_COLORS = {
  low: 'bg-sky-500/20 text-sky-400',
  medium: 'bg-amber-500/20 text-amber-400',
  high: 'bg-rose-500/20 text-rose-400',
};

const SEVERITY_LABELS = {
  low: 'Low',
  medium: 'Medium',
  high: 'High',
};

const CATEGORIES = [
  'Failed Delivery',
  'SLA Delay',
  'Damaged Parcel',
  'Vehicle Issue',
  'Customer Dispute',
];

export default function IncidentsDbModal({ driverRoutes, drivers }) {
  const [isOpen, setIsOpen] = useState(false);
  const [incidents, setIncidents] = useState([]);
  const [summary, setSummary] = useState({ openCount: 0, investigatingCount: 0, resolvedCount: 0, highSeverityCount: 0 });
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [filterStatus, setFilterStatus] = useState('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [showAddForm, setShowAddForm] = useState(false);
  const [toast, setToast] = useState(null);

  const hasRoute = driverRoutes && driverRoutes.length > 0;

  const showToast = useCallback((message, type = 'info') => {
    setToast({ message, type });
    setTimeout(() => setToast(null), 3000);
  }, []);

  const loadIncidents = useCallback(async () => {
    setLoading(true);
    try {
      const data = await fetchDeliveryIncidents({
        status: filterStatus === 'all' ? undefined : filterStatus,
        q: searchQuery || undefined,
      });
      setIncidents(data.incidents || []);
      setSummary(data.summary || { openCount: 0, investigatingCount: 0, resolvedCount: 0, highSeverityCount: 0 });
    } catch (err) {
      showToast(err.message || 'Failed to load incidents', 'error');
    } finally {
      setLoading(false);
    }
  }, [filterStatus, searchQuery, showToast]);

  useEffect(() => {
    if (isOpen) loadIncidents();
  }, [isOpen, loadIncidents]);

  const buildFailedPodEntries = useCallback(() => {
    if (!driverRoutes?.length) return [];

    const statusMap = loadStatusMap();
    const entries = [];

    driverRoutes.forEach((route) => {
      if (!route?.stops?.length) return;

      const driverName = route.name || `Driver ${(route.driverIndex ?? 0) + 1}`;

      route.stops.forEach((stop) => {
        if (stop.isDepot) return;

        const stopKey = `${route.driverIndex}-${stop.label}`;
        const status = statusMap[stopKey]?.status;

        if (status === 'failed') {
          entries.push({
            stopLabel: stop.label,
            customerName: stop.address || stop.customerName || '',
            driverName,
            failureReason: statusMap[stopKey]?.failureReason || statusMap[stopKey]?.note || 'Marked as failed in POD',
          });
        }
      });
    });

    return entries;
  }, [driverRoutes]);

  const handleImportFailedPods = useCallback(async () => {
    const entries = buildFailedPodEntries();
    if (entries.length === 0) {
      showToast('No failed deliveries found in current route', 'error');
      return;
    }
    setSaving(true);
    try {
      const { importedCount } = await importFailedPodIncidents(entries);
      showToast(`Imported ${importedCount} failed POD${importedCount !== 1 ? 's' : ''} as incidents`, 'success');
      loadIncidents();
    } catch (err) {
      showToast(err.message || 'Failed to import failed PODs', 'error');
    } finally {
      setSaving(false);
    }
  }, [buildFailedPodEntries, showToast, loadIncidents]);

  const [formData, setFormData] = useState({
    stopLabel: '',
    customerName: '',
    driverName: '',
    category: 'Failed Delivery',
    severity: 'medium',
    description: '',
  });

  const handleFormChange = (e) => {
    const { name, value } = e.target;
    setFormData({ ...formData, [name]: value });
  };

  const handleAddIncident = useCallback(async (e) => {
    e.preventDefault();
    const stopLabel = formData.stopLabel.trim();
    if (!stopLabel) {
      showToast('Stop label is required', 'error');
      return;
    }
    setSaving(true);
    try {
      await createDeliveryIncident({
        stopLabel,
        customerName: formData.customerName.trim(),
        driverName: formData.driverName.trim(),
        category: formData.category,
        severity: formData.severity,
        description: formData.description.trim(),
      });
      showToast('Incident logged', 'success');
      setFormData({
        stopLabel: '',
        customerName: '',
        driverName: '',
        category: 'Failed Delivery',
        severity: 'medium',
        description: '',
      });
      setShowAddForm(false);
      loadIncidents();
    } catch (err) {
      showToast(err.message || 'Failed to log incident', 'error');
    } finally {
      setSaving(false);
    }
  }, [formData, showToast, loadIncidents]);

  const handleStatusChange = useCallback(async (id, newStatus, resolutionNote = '') => {
    try {
      await updateDeliveryIncidentStatus(id, newStatus, resolutionNote);
      showToast('Status updated', 'success');
      loadIncidents();
    } catch (err) {
      showToast(err.message || 'Failed to update status', 'error');
    }
  }, [showToast, loadIncidents]);

  const handleDelete = useCallback(async (id) => {
    if (!window.confirm('Delete this incident?')) return;
    try {
      await deleteDeliveryIncident(id);
      showToast('Incident deleted', 'success');
      loadIncidents();
    } catch (err) {
      showToast(err.message || 'Failed to delete incident', 'error');
    }
  }, [showToast, loadIncidents]);

  const handleExportCsv = useCallback(() => {
    if (incidents.length === 0) {
      showToast('No incidents to export', 'error');
      return;
    }
    exportIncidentsCsv(incidents);
    showToast('CSV downloaded', 'success');
  }, [incidents, showToast]);

  if (!isOpen) {
    return (
      <button
        onClick={() => setIsOpen(true)}
        disabled={!hasRoute}
        className={`inline-flex items-center gap-2 px-3 py-1.5 rounded-lg text-xs font-medium transition-all ${
          hasRoute
            ? 'bg-rose-600 hover:bg-rose-500 text-white'
            : 'bg-slate-700 text-slate-500 cursor-not-allowed'
        }`}
        title={hasRoute ? 'Open Incidents DB' : 'No active route'}
      >
        <AlertTriangle className="w-3.5 h-3.5" />
        Incidents DB
        {incidents.length > 0 && (
          <span className="px-1.5 py-0.5 text-[10px] font-bold bg-emerald-500/20 text-emerald-400 rounded-full">
            {incidents.length}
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
            <AlertTriangle className="w-5 h-5 text-rose-400" />
            Delivery Incidents DB
          </h2>
          <button onClick={() => setIsOpen(false)} className="p-2 rounded-lg hover:bg-slate-800 text-slate-400 hover:text-white transition-colors">
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-4 border-b border-slate-700 bg-slate-950/30 space-y-3">
          {/* Summary Cards */}
          <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
            <div className="bg-slate-800/50 rounded-lg p-4 border border-slate-700">
              <div className="flex items-center gap-2 text-slate-400 text-sm">
                <AlertTriangle className="w-4 h-4 text-rose-400" />
                <span>Open Incidents</span>
              </div>
              <div className="text-2xl font-bold text-rose-400 mt-1">
                {summary.openCount}
              </div>
            </div>
            <div className="bg-slate-800/50 rounded-lg p-4 border border-slate-700">
              <div className="flex items-center gap-2 text-slate-400 text-sm">
                <Shield className="w-4 h-4 text-amber-400" />
                <span>Investigating</span>
              </div>
              <div className="text-2xl font-bold text-amber-400 mt-1">
                {summary.investigatingCount}
              </div>
            </div>
            <div className="bg-slate-800/50 rounded-lg p-4 border border-slate-700">
              <div className="flex items-center gap-2 text-slate-400 text-sm">
                <Clock className="w-4 h-4 text-rose-400" />
                <span>High Severity</span>
              </div>
              <div className="text-2xl font-bold text-rose-400 mt-1">
                {summary.highSeverityCount}
              </div>
            </div>
            <div className="bg-slate-800/50 rounded-lg p-4 border border-slate-700">
              <div className="flex items-center gap-2 text-slate-400 text-sm">
                <CheckCircle className="w-4 h-4 text-emerald-400" />
                <span>Resolved</span>
              </div>
              <div className="text-2xl font-bold text-emerald-400 mt-1">
                {summary.resolvedCount}
              </div>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <button
              onClick={handleImportFailedPods}
              disabled={saving || !hasRoute}
              className="px-4 py-2 bg-rose-600 hover:bg-rose-500 disabled:bg-slate-700 disabled:cursor-not-allowed text-white font-medium rounded-lg transition-colors flex items-center gap-2"
            >
              <RotateCcw className={`w-4 h-4 ${saving ? 'animate-spin' : ''}`} />
              {saving ? 'Importing...' : 'Import Failed PODs from Route'}
            </button>
            <div className="flex-1" />
            <button
              onClick={handleExportCsv}
              disabled={incidents.length === 0}
              className="px-3 py-2 bg-slate-700 hover:bg-slate-600 disabled:bg-slate-800 disabled:cursor-not-allowed text-white text-sm rounded-lg transition-colors flex items-center gap-1"
            >
              <Download className="w-4 h-4" />
              Download CSV
            </button>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <div className="flex gap-1 bg-slate-800 rounded-lg p-1">
              {['all', 'open', 'investigating', 'resolved'].map((st) => (
                <button
                  key={st}
                  onClick={() => setFilterStatus(st)}
                  className={`px-3 py-1.5 text-sm rounded-md transition-colors ${
                    filterStatus === st
                      ? 'bg-rose-600 text-white'
                      : 'text-slate-400 hover:text-white hover:bg-slate-700'
                  }`}
                >
                  {st === 'all' ? 'All' : STATUS_LABELS[st]}
                </button>
              ))}
            </div>
            <div className="relative flex-1 min-w-[200px]">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-500" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search stop, customer, driver, code..."
                className="w-full pl-10 pr-4 py-2 bg-slate-800 border border-slate-600 rounded-lg text-white placeholder-slate-500 focus:outline-none focus:ring-2 focus:ring-rose-500 focus:border-transparent"
              />
            </div>
            <button
              onClick={() => setShowAddForm(!showAddForm)}
              className="px-3 py-2 bg-slate-700 hover:bg-slate-600 text-white text-sm rounded-lg transition-colors flex items-center gap-1"
            >
              <Plus className="w-4 h-4" />
              Log Incident
            </button>
          </div>

          {showAddForm && (
            <form onSubmit={handleAddIncident} className="bg-slate-800/50 rounded-lg p-4 space-y-3 animate-slide-down border border-slate-700">
              <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
                <input
                  type="text"
                  name="stopLabel"
                  value={formData.stopLabel}
                  onChange={handleFormChange}
                  placeholder="Stop / Location *"
                  className="rounded border border-slate-600 bg-slate-900 px-2 py-1.5 text-white placeholder-slate-500 focus:border-rose-500 focus:outline-none"
                  required
                />
                <input
                  type="text"
                  name="customerName"
                  value={formData.customerName}
                  onChange={handleFormChange}
                  placeholder="Customer Name"
                  className="rounded border border-slate-600 bg-slate-900 px-2 py-1.5 text-white placeholder-slate-500 focus:border-rose-500 focus:outline-none"
                />
                <input
                  type="text"
                  name="driverName"
                  value={formData.driverName}
                  onChange={handleFormChange}
                  placeholder="Driver Name"
                  className="rounded border border-slate-600 bg-slate-900 px-2 py-1.5 text-white placeholder-slate-500 focus:border-rose-500 focus:outline-none"
                />
                <select
                  name="category"
                  value={formData.category}
                  onChange={handleFormChange}
                  className="rounded border border-slate-600 bg-slate-900 px-2 py-1.5 text-white focus:border-rose-500 focus:outline-none"
                >
                  {CATEGORIES.map((c) => (
                    <option key={c} value={c}>{c}</option>
                  ))}
                </select>
              </div>
              <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
                <select
                  name="severity"
                  value={formData.severity}
                  onChange={handleFormChange}
                  className="rounded border border-slate-600 bg-slate-900 px-2 py-1.5 text-white focus:border-rose-500 focus:outline-none"
                >
                  <option value="low">Low</option>
                  <option value="medium">Medium</option>
                  <option value="high">High</option>
                </select>
                <div className="md:col-span-3" />
              </div>
              <div className="md:col-span-4">
                <textarea
                  name="description"
                  value={formData.description}
                  onChange={handleFormChange}
                  placeholder="Description"
                  rows={2}
                  className="w-full rounded border border-slate-600 bg-slate-900 px-2 py-1.5 text-white placeholder-slate-500 focus:border-rose-500 focus:outline-none resize-none"
                />
              </div>
              <div className="flex gap-2 pt-2">
                <button
                  type="submit"
                  disabled={saving}
                  className="px-4 py-2 bg-rose-600 hover:bg-rose-500 disabled:bg-slate-700 text-white rounded-lg transition-colors flex items-center gap-1"
                >
                  <Plus className="w-4 h-4" />
                  Add
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setShowAddForm(false);
                    setFormData({
                      stopLabel: '',
                      customerName: '',
                      driverName: '',
                      category: 'Failed Delivery',
                      severity: 'medium',
                      description: '',
                    });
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
              <Loader2 className="w-8 h-8 animate-spin text-rose-400" />
            </div>
          ) : incidents.length === 0 ? (
            <div className="flex flex-col items-center justify-center h-64 text-slate-500 gap-3">
              <Database className="w-12 h-12 opacity-30" />
              <p>No incidents in database</p>
              <p className="text-sm">Import failed PODs or log incidents manually</p>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="bg-slate-950/50 border-b border-slate-700 text-left text-xs font-semibold text-slate-400 uppercase tracking-wider">
                    <th className="p-3">Code</th>
                    <th className="p-3">Stop / Location</th>
                    <th className="p-3">Customer</th>
                    <th className="p-3">Driver</th>
                    <th className="p-3">Category</th>
                    <th className="p-3">Severity</th>
                    <th className="p-3">Status</th>
                    <th className="p-3">Description</th>
                    <th className="p-3">Resolution Note</th>
                    <th className="p-3">Reported</th>
                    <th className="p-3 w-[60px]"></th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-800">
                  {incidents.map((i) => (
                    <tr key={i.id} className="hover:bg-slate-800/50 transition-colors">
                      <td className="p-3 text-slate-300 font-mono text-xs">{i.incidentCode}</td>
                      <td className="p-3 text-slate-200 font-medium">{i.stopLabel}</td>
                      <td className="p-3 text-slate-400">{i.customerName || '—'}</td>
                      <td className="p-3 text-slate-400">{i.driverName || '—'}</td>
                      <td className="p-3 text-slate-300 text-xs">{i.category}</td>
                      <td className="p-3">
                        <span className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-xs font-medium ${SEVERITY_COLORS[i.severity] || SEVERITY_COLORS.medium}`}>
                          {SEVERITY_LABELS[i.severity]}
                        </span>
                      </td>
                      <td className="p-3">
                        <select
                          value={i.status}
                          onChange={(e) => handleStatusChange(i.id, e.target.value, i.resolutionNote)}
                          className={`inline-flex items-center gap-1.5 px-2 py-0.5 rounded-full text-xs font-medium ${STATUS_COLORS[i.status] || STATUS_COLORS.open} bg-transparent border-none appearance-none cursor-pointer focus:outline-none focus:ring-1 focus:ring-rose-500`}
                        >
                          <option value="open">Open</option>
                          <option value="investigating">Investigating</option>
                          <option value="resolved">Resolved</option>
                        </select>
                      </td>
                      <td className="p-3 text-slate-400 text-xs max-w-[150px] truncate" title={i.description}>
                        {i.description || '—'}
                      </td>
                      <td className="p-3 text-slate-400 text-xs max-w-[150px] truncate" title={i.resolutionNote}>
                        {i.resolutionNote || '—'}
                      </td>
                      <td className="p-3 text-slate-500 whitespace-nowrap text-xs">
                        {i.reportedAt ? new Date(i.reportedAt).toLocaleDateString() : '—'}
                      </td>
                      <td className="p-3">
                        <button
                          onClick={() => handleDelete(i.id)}
                          className="p-1.5 rounded hover:bg-rose-500/20 text-slate-400 hover:text-rose-400 transition-colors"
                          title="Delete"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>

        {toast && (
          <div
            className={`fixed bottom-6 right-6 z-[1100] px-4 py-3 rounded-lg shadow-lg animate-slide-up flex items-center gap-3 ${
              toast.type === 'success' ? 'bg-emerald-600' : toast.type === 'error' ? 'bg-rose-600' : 'bg-rose-600'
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