import { useState, useEffect, useCallback, useMemo } from 'react';
import {
  X,
  Database,
  Save,
  Search,
  Trash2,
  Download,
  Plus,
  MapPin,
  Building2,
  Loader2,
  ChevronDown,
  ChevronUp,
  CheckCircle,
  AlertCircle,
} from 'lucide-react';
import {
  fetchSavedLocations,
  createSavedLocation,
  bulkImportSavedLocations,
  deleteSavedLocation,
} from '../utils/addressBookApi';

const CATEGORY_COLORS = {
  depot: 'bg-purple-500/20 text-purple-400',
  stop: 'bg-emerald-500/20 text-emerald-400',
};

const CATEGORY_LABELS = {
  depot: 'Depot',
  stop: 'Stop',
};

const CATEGORY_ICONS = {
  depot: Building2,
  stop: MapPin,
};

export default function AddressBookSyncModal({ depot = null, driverRoutes = [] }) {
  const [isOpen, setIsOpen] = useState(false);
  const [locations, setLocations] = useState([]);
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [filterCategory, setFilterCategory] = useState('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [showAddForm, setShowAddForm] = useState(false);
  const [toast, setToast] = useState(null);

  const [formData, setFormData] = useState({
    name: '',
    category: 'stop',
    lat: '',
    lng: '',
    address: '',
    defaultWeightKg: '',
    contactName: '',
    contactPhone: '',
    notes: '',
  });

  const showToast = useCallback((message, type = 'info') => {
    setToast({ message, type });
    setTimeout(() => setToast(null), 3000);
  }, []);

  const loadLocations = useCallback(async () => {
    setLoading(true);
    try {
      const data = await fetchSavedLocations({
        category: filterCategory === 'all' ? undefined : filterCategory,
        q: searchQuery || undefined,
      });
      setLocations(data);
    } catch (err) {
      showToast(err.message || 'Failed to load locations', 'error');
    } finally {
      setLoading(false);
    }
  }, [filterCategory, searchQuery, showToast]);

  useEffect(() => {
    if (isOpen) loadLocations();
  }, [isOpen, loadLocations]);

  const buildSaveEntries = useCallback(() => {
    const entries = [];
    if (depot) {
      entries.push({
        name: depot.label || 'Depot',
        address: depot.address || '',
        lat: depot.lat,
        lng: depot.lng,
        category: 'depot',
        defaultWeightKg: 0,
        contactName: '',
        contactPhone: '',
        notes: 'Depot location',
      });
    }
    driverRoutes.forEach((route) => {
      route?.stops?.forEach((stop) => {
        if (stop.isDepot) return;
        entries.push({
          name: stop.label || `Stop ${stop.stopOrder}`,
          address: stop.address || '',
          lat: stop.lat,
          lng: stop.lng,
          category: 'stop',
          defaultWeightKg: stop.weightKg || 0,
          contactName: '',
          contactPhone: '',
          notes: '',
        });
      });
    });
    return entries;
  }, [depot, driverRoutes]);

  const handleSaveActive = useCallback(async () => {
    const entries = buildSaveEntries();
    if (entries.length === 0) {
      showToast('No depot or stops to save', 'error');
      return;
    }
    setSaving(true);
    try {
      const { importedCount } = await bulkImportSavedLocations(entries);
      showToast(`Saved ${importedCount} new location${importedCount !== 1 ? 's' : ''} to database`, 'success');
      loadLocations();
    } catch (err) {
      showToast(err.message || 'Failed to save locations', 'error');
    } finally {
      setSaving(false);
    }
  }, [buildSaveEntries, showToast, loadLocations]);

  const handleAddLocation = useCallback(async (e) => {
    e.preventDefault();
    const name = formData.name.trim();
    const lat = Number(formData.lat);
    const lng = Number(formData.lng);
    if (!name || !Number.isFinite(lat) || !Number.isFinite(lng)) {
      showToast('Name, latitude, and longitude are required', 'error');
      return;
    }
    setSaving(true);
    try {
      await createSavedLocation({
        name,
        address: formData.address.trim(),
        lat,
        lng,
        category: formData.category,
        defaultWeightKg: Number(formData.defaultWeightKg || 0),
        contactName: formData.contactName.trim(),
        contactPhone: formData.contactPhone.trim(),
        notes: formData.notes.trim(),
      });
      showToast('Location added', 'success');
      setFormData({ name: '', category: 'stop', lat: '', lng: '', address: '', defaultWeightKg: '', contactName: '', contactPhone: '', notes: '' });
      setShowAddForm(false);
      loadLocations();
    } catch (err) {
      showToast(err.message || 'Failed to add location', 'error');
    } finally {
      setSaving(false);
    }
  }, [formData, showToast, loadLocations]);

  const handleDelete = useCallback(async (id) => {
    if (!window.confirm('Delete this saved location?')) return;
    try {
      await deleteSavedLocation(id);
      showToast('Location deleted', 'success');
      loadLocations();
    } catch (err) {
      showToast(err.message || 'Failed to delete location', 'error');
    }
  }, [showToast, loadLocations]);

  const handleExportCsv = useCallback(() => {
    if (locations.length === 0) {
      showToast('No locations to export', 'error');
      return;
    }
    const header = 'Name,Category,Address,Latitude,Longitude,Default Weight (kg),Contact Name,Contact Phone,Notes\n';
    const rows = locations.map((loc) => {
      const escapeCsv = (val) => `"${String(val ?? '').replace(/"/g, '""')}"`;
      return [
        escapeCsv(loc.name),
        escapeCsv(loc.category),
        escapeCsv(loc.address),
        loc.lat,
        loc.lng,
        loc.defaultWeightKg || 0,
        escapeCsv(loc.contactName),
        escapeCsv(loc.contactPhone),
        escapeCsv(loc.notes),
      ].join(',');
    }).join('\n');

    const blob = new Blob([header + rows], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    const dateStr = new Date().toISOString().split('T')[0];
    link.download = `saved-address-book-${dateStr}.csv`;
    link.click();
    URL.revokeObjectURL(url);
    showToast('CSV downloaded', 'success');
  }, [locations, showToast]);

  const filteredLocations = useMemo(() => locations, [locations]);

  if (!isOpen) {
    const hasActiveRoute = depot || driverRoutes.length > 0;
    return (
      <button
        onClick={() => setIsOpen(true)}
        disabled={!hasActiveRoute}
        className={`inline-flex items-center gap-2 px-3 py-1.5 rounded-lg text-xs font-medium transition-all ${
          hasActiveRoute
            ? 'bg-purple-600 hover:bg-purple-500 text-white'
            : 'bg-slate-700 text-slate-500 cursor-not-allowed'
        }`}
        title={hasActiveRoute ? 'Open Address Book DB' : 'No active route'}
      >
        <Database className="w-3.5 h-3.5" />
        Address Book DB
      </button>
    );
  }

  return (
    <div className="fixed inset-0 z-[1000] flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm animate-fade-in">
      <div className="w-full max-w-5xl max-h-[85vh] bg-slate-900 rounded-2xl border border-slate-700 shadow-2xl flex flex-col overflow-hidden animate-slide-up">
        <div className="flex items-center justify-between p-4 border-b border-slate-700 bg-slate-950/50 sticky top-0 z-10">
          <h2 className="text-lg font-semibold text-white flex items-center gap-2">
            <Database className="w-5 h-5 text-purple-400" />
            Address Book DB Sync
          </h2>
          <button onClick={() => setIsOpen(false)} className="p-2 rounded-lg hover:bg-slate-800 text-slate-400 hover:text-white transition-colors">
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-4 border-b border-slate-700 bg-slate-950/30 space-y-3">
          <div className="flex flex-wrap items-center gap-3">
            <button
              onClick={handleSaveActive}
              disabled={saving || (!depot && driverRoutes.length === 0)}
              className="px-4 py-2 bg-purple-600 hover:bg-purple-500 disabled:bg-slate-700 disabled:cursor-not-allowed text-white font-medium rounded-lg transition-colors flex items-center gap-2"
            >
              <Save className={`w-4 h-4 ${saving ? 'animate-spin' : ''}`} />
              {saving ? 'Saving...' : 'Save Active Depot & Stops to DB'}
            </button>
            <div className="flex-1" />
            <button
              onClick={handleExportCsv}
              disabled={locations.length === 0}
              className="px-3 py-2 bg-slate-700 hover:bg-slate-600 disabled:bg-slate-800 disabled:cursor-not-allowed text-white text-sm rounded-lg transition-colors flex items-center gap-1"
            >
              <Download className="w-4 h-4" />
              Download CSV
            </button>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <div className="flex gap-1 bg-slate-800 rounded-lg p-1">
              {['all', 'depot', 'stop'].map((cat) => (
                <button
                  key={cat}
                  onClick={() => setFilterCategory(cat)}
                  className={`px-3 py-1.5 text-sm rounded-md transition-colors ${
                    filterCategory === cat
                      ? 'bg-purple-600 text-white'
                      : 'text-slate-400 hover:text-white hover:bg-slate-700'
                  }`}
                >
                  {cat === 'all' ? 'All' : CATEGORY_LABELS[cat]}
                </button>
              ))}
            </div>
            <div className="relative flex-1 min-w-[200px]">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-500" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search name, address, contact..."
                className="w-full pl-10 pr-4 py-2 bg-slate-800 border border-slate-600 rounded-lg text-white placeholder-slate-500 focus:outline-none focus:ring-2 focus:ring-purple-500 focus:border-transparent"
              />
            </div>
            <button
              onClick={() => setShowAddForm(!showAddForm)}
              className="px-3 py-2 bg-slate-700 hover:bg-slate-600 text-white text-sm rounded-lg transition-colors flex items-center gap-1"
            >
              <Plus className="w-4 h-4" />
              Add Location
            </button>
          </div>

          {showAddForm && (
            <form onSubmit={handleAddLocation} className="bg-slate-800/50 rounded-lg p-4 space-y-3 animate-slide-down border border-slate-700">
              <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
                <input
                  type="text"
                  value={formData.name}
                  onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                  placeholder="Name *"
                  className="rounded border border-slate-600 bg-slate-900 px-2 py-1.5 text-white placeholder-slate-500 focus:border-purple-500 focus:outline-none"
                  required
                />
                <select
                  value={formData.category}
                  onChange={(e) => setFormData({ ...formData, category: e.target.value })}
                  className="rounded border border-slate-600 bg-slate-900 px-2 py-1.5 text-white focus:border-purple-500 focus:outline-none"
                >
                  <option value="stop">Stop</option>
                  <option value="depot">Depot</option>
                </select>
                <input
                  type="number"
                  step="0.000001"
                  value={formData.lat}
                  onChange={(e) => setFormData({ ...formData, lat: e.target.value })}
                  placeholder="Latitude *"
                  className="rounded border border-slate-600 bg-slate-900 px-2 py-1.5 text-white placeholder-slate-500 focus:border-purple-500 focus:outline-none"
                  required
                />
                <input
                  type="number"
                  step="0.000001"
                  value={formData.lng}
                  onChange={(e) => setFormData({ ...formData, lng: e.target.value })}
                  placeholder="Longitude *"
                  className="rounded border border-slate-600 bg-slate-900 px-2 py-1.5 text-white placeholder-slate-500 focus:border-purple-500 focus:outline-none"
                  required
                />
              </div>
              <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
                <input
                  type="text"
                  value={formData.address}
                  onChange={(e) => setFormData({ ...formData, address: e.target.value })}
                  placeholder="Address"
                  className="md:col-span-2 rounded border border-slate-600 bg-slate-900 px-2 py-1.5 text-white placeholder-slate-500 focus:border-purple-500 focus:outline-none"
                />
                <input
                  type="number"
                  step="0.1"
                  value={formData.defaultWeightKg}
                  onChange={(e) => setFormData({ ...formData, defaultWeightKg: e.target.value })}
                  placeholder="Default Weight (kg)"
                  className="rounded border border-slate-600 bg-slate-900 px-2 py-1.5 text-white placeholder-slate-500 focus:border-purple-500 focus:outline-none"
                />
                <input
                  type="text"
                  value={formData.contactName}
                  onChange={(e) => setFormData({ ...formData, contactName: e.target.value })}
                  placeholder="Contact Name"
                  className="rounded border border-slate-600 bg-slate-900 px-2 py-1.5 text-white placeholder-slate-500 focus:border-purple-500 focus:outline-none"
                />
              </div>
              <div className="grid grid-cols-2 md:grid-cols-3 gap-3">
                <input
                  type="text"
                  value={formData.contactPhone}
                  onChange={(e) => setFormData({ ...formData, contactPhone: e.target.value })}
                  placeholder="Contact Phone"
                  className="rounded border border-slate-600 bg-slate-900 px-2 py-1.5 text-white placeholder-slate-500 focus:border-purple-500 focus:outline-none"
                />
                <input
                  type="text"
                  value={formData.notes}
                  onChange={(e) => setFormData({ ...formData, notes: e.target.value })}
                  placeholder="Notes"
                  className="md:col-span-2 rounded border border-slate-600 bg-slate-900 px-2 py-1.5 text-white placeholder-slate-500 focus:border-purple-500 focus:outline-none"
                />
              </div>
              <div className="flex gap-2 pt-2">
                <button
                  type="submit"
                  disabled={saving}
                  className="px-4 py-2 bg-purple-600 hover:bg-purple-500 disabled:bg-slate-700 text-white rounded-lg transition-colors flex items-center gap-1"
                >
                  <Plus className="w-4 h-4" />
                  Add
                </button>
                <button
                  type="button"
                  onClick={() => { setShowAddForm(false); setFormData({ name: '', category: 'stop', lat: '', lng: '', address: '', defaultWeightKg: '', contactName: '', contactPhone: '', notes: '' }); }}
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
              <Loader2 className="w-8 h-8 animate-spin text-purple-400" />
            </div>
          ) : filteredLocations.length === 0 ? (
            <div className="flex flex-col items-center justify-center h-64 text-slate-500 gap-3">
              <Database className="w-12 h-12 opacity-30" />
              <p>No saved locations</p>
              <p className="text-sm">Save active route or add locations manually</p>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="bg-slate-950/50 border-b border-slate-700 text-left text-xs font-semibold text-slate-400 uppercase tracking-wider">
                    <th className="p-3">Name</th>
                    <th className="p-3">Category</th>
                    <th className="p-3">Address</th>
                    <th className="p-3">Coordinates</th>
                    <th className="p-3">Weight (kg)</th>
                    <th className="p-3">Contact</th>
                    <th className="p-3">Notes</th>
                    <th className="p-3 w-[40px]"></th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-800">
                  {filteredLocations.map((loc) => {
                    const Icon = CATEGORY_ICONS[loc.category] || MapPin;
                    return (
                      <tr key={loc.id} className="hover:bg-slate-800/50 transition-colors">
                        <td className="p-3 text-slate-200 font-medium flex items-center gap-2">
                          <Icon className="w-4 h-4 text-slate-500" />
                          {loc.name}
                        </td>
                        <td className="p-3">
                          <span className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-xs font-medium ${CATEGORY_COLORS[loc.category] || CATEGORY_COLORS.stop}`}>
                            <Icon className="w-3 h-3" />
                            {CATEGORY_LABELS[loc.category] || loc.category}
                          </span>
                        </td>
                        <td className="p-3 text-slate-400 truncate max-w-[200px]">{loc.address || '—'}</td>
                        <td className="p-3 text-slate-400 font-mono text-xs">
                          {loc.lat.toFixed(6)}, {loc.lng.toFixed(6)}
                        </td>
                        <td className="p-3 text-slate-300">{loc.defaultWeightKg || 0}</td>
                        <td className="p-3 text-slate-400">
                          {loc.contactName && <div>{loc.contactName}</div>}
                          {loc.contactPhone && <div className="text-xs">{loc.contactPhone}</div>}
                          {!loc.contactName && !loc.contactPhone && <span className="text-slate-500">—</span>}
                        </td>
                        <td className="p-3 text-slate-500 truncate max-w-[150px]">{loc.notes || '—'}</td>
                        <td className="p-3">
                          <button
                            onClick={() => handleDelete(loc.id)}
                            className="p-1.5 rounded hover:bg-rose-500/20 text-slate-400 hover:text-rose-400 transition-colors"
                            title="Delete"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </div>

        {toast && (
          <div
            className={`fixed bottom-6 right-6 z-[1100] px-4 py-3 rounded-lg shadow-lg animate-slide-up flex items-center gap-3 ${
              toast.type === 'success' ? 'bg-emerald-600' : toast.type === 'error' ? 'bg-rose-600' : 'bg-purple-600'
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