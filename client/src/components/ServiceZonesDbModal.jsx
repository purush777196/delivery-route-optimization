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
  MapPin,
  ToggleLeft,
  ToggleRight,
  RefreshCw,
  FileText,
} from 'lucide-react';
import {
  fetchServiceZones,
  createServiceZone,
  extractRouteTerritories,
  toggleServiceZone,
  deleteServiceZone,
  exportServiceZonesGeoJson,
} from '../utils/serviceZonesApi';

const TIER_COLORS = {
  Standard: 'bg-slate-500/20 text-slate-400',
  Express: 'bg-sky-500/20 text-sky-400',
  Restricted: 'bg-rose-500/20 text-rose-400',
};

const TIER_LABELS = {
  Standard: 'Standard',
  Express: 'Express',
  Restricted: 'Restricted',
};

export default function ServiceZonesDbModal({ driverRoutes = [], drivers = [] }) {
  const [isOpen, setIsOpen] = useState(false);
  const [zones, setZones] = useState([]);
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [filterTier, setFilterTier] = useState('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [showAddForm, setShowAddForm] = useState(false);
  const [toast, setToast] = useState(null);

  const [formData, setFormData] = useState({
    zoneName: '',
    zoneCode: '',
    centerLat: '',
    centerLng: '',
    radiusKm: 5,
    assignedDriver: '',
    serviceTier: 'Standard',
    notes: '',
  });

  const showToast = useCallback((message, type = 'info') => {
    setToast({ message, type });
    setTimeout(() => setToast(null), 3000);
  }, []);

  const loadZones = useCallback(async () => {
    setLoading(true);
    try {
      const data = await fetchServiceZones({
        serviceTier: filterTier === 'all' ? undefined : filterTier,
        q: searchQuery || undefined,
      });
      setZones(data);
    } catch (err) {
      showToast(err.message || 'Failed to load service zones', 'error');
    } finally {
      setLoading(false);
    }
  }, [filterTier, searchQuery, showToast]);

  useEffect(() => {
    if (isOpen) loadZones();
  }, [isOpen, loadZones]);

  const buildTerritoriesFromRoutes = useCallback(() => {
    const territories = [];

    driverRoutes.forEach((route, idx) => {
      const stops = route?.stops?.filter((s) => !s.isDepot) || [];
      if (stops.length === 0) return;

      const lats = stops.map((s) => s.lat);
      const lngs = stops.map((s) => s.lng);
      const centerLat = lats.reduce((a, b) => a + b, 0) / lats.length;
      const centerLng = lngs.reduce((a, b) => a + b, 0) / lngs.length;

      let maxDist = 0;
      stops.forEach((s) => {
        const dLat = (s.lat - centerLat) * 111.32;
        const dLng = (s.lng - centerLng) * 111.32 * Math.cos(centerLat * Math.PI / 180);
        const dist = Math.sqrt(dLat * dLat + dLng * dLng);
        maxDist = Math.max(maxDist, dist);
      });
      const radiusKm = Math.max(1, Math.ceil(maxDist * 1.2));

      const driverName = route?.name || `Driver ${idx + 1}`;
      const assignedDriver = drivers.find((d) => d?.name === driverName)?.name || driverName;

      territories.push({
        zoneName: `${driverName} Territory`,
        centerLat: Number(centerLat.toFixed(6)),
        centerLng: Number(centerLng.toFixed(6)),
        radiusKm,
        assignedDriver,
        notes: `Auto-extracted from ${driverName} route (${stops.length} stops)`,
        serviceTier: 'Standard',
      });
    });

    return territories;
  }, [driverRoutes, drivers]);

  const handleExtractTerritories = useCallback(async () => {
    const territories = buildTerritoriesFromRoutes();
    if (territories.length === 0) {
      showToast('No active driver routes with stops to extract', 'error');
      return;
    }
    setSaving(true);
    try {
      const { createdCount } = await extractRouteTerritories(territories);
      showToast(`Created ${createdCount} territory zone${createdCount !== 1 ? 's' : ''}`, 'success');
      loadZones();
    } catch (err) {
      showToast(err.message || 'Failed to extract territories', 'error');
    } finally {
      setSaving(false);
    }
  }, [buildTerritoriesFromRoutes, showToast, loadZones]);

  const handleAddZone = useCallback(async (e) => {
    e.preventDefault();
    const name = formData.zoneName.trim();
    if (!name) {
      showToast('Zone name is required', 'error');
      return;
    }
    const centerLat = Number(formData.centerLat);
    const centerLng = Number(formData.centerLng);
    if (!Number.isFinite(centerLat) || centerLat < -90 || centerLat > 90) {
      showToast('Valid latitude is required', 'error');
      return;
    }
    if (!Number.isFinite(centerLng) || centerLng < -180 || centerLng > 180) {
      showToast('Valid longitude is required', 'error');
      return;
    }
    const radiusKm = Number(formData.radiusKm);
    if (!Number.isFinite(radiusKm) || radiusKm <= 0) {
      showToast('Valid radius (km) is required', 'error');
      return;
    }
    setSaving(true);
    try {
      await createServiceZone({
        zoneName: name,
        zoneCode: formData.zoneCode.trim() || undefined,
        centerLat,
        centerLng,
        radiusKm,
        assignedDriver: formData.assignedDriver.trim(),
        serviceTier: formData.serviceTier,
        notes: formData.notes.trim(),
      });
      showToast('Service zone created', 'success');
      setFormData({
        zoneName: '',
        zoneCode: '',
        centerLat: '',
        centerLng: '',
        radiusKm: 5,
        assignedDriver: '',
        serviceTier: 'Standard',
        notes: '',
      });
      setShowAddForm(false);
      loadZones();
    } catch (err) {
      showToast(err.message || 'Failed to create service zone', 'error');
    } finally {
      setSaving(false);
    }
  }, [formData, showToast, loadZones]);

  const handleToggleActive = useCallback(async (id, currentActive) => {
    try {
      await toggleServiceZone(id);
      showToast(currentActive ? 'Zone deactivated' : 'Zone activated', 'success');
      loadZones();
    } catch (err) {
      showToast(err.message || 'Failed to toggle zone status', 'error');
    }
  }, [showToast, loadZones]);

  const handleDelete = useCallback(async (id) => {
    if (!window.confirm('Delete this service zone?')) return;
    try {
      await deleteServiceZone(id);
      showToast('Service zone deleted', 'success');
      loadZones();
    } catch (err) {
      showToast(err.message || 'Failed to delete service zone', 'error');
    }
  }, [showToast, loadZones]);

  const handleExportGeoJson = useCallback(() => {
    if (zones.length === 0) {
      showToast('No service zones to export', 'error');
      return;
    }
    try {
      exportServiceZonesGeoJson(zones);
      showToast('GeoJSON downloaded', 'success');
    } catch (err) {
      showToast(err.message || 'Failed to export GeoJSON', 'error');
    }
  }, [zones, showToast]);

  const filteredZones = useMemo(() => zones, [zones]);

  const activeZones = zones.filter((z) => z.isActive).length;
  const avgRadius = zones.length > 0
    ? Math.round((zones.reduce((sum, z) => sum + (z.radiusKm || 0), 0) / zones.length) * 10) / 10
    : 0;

  const hasActiveRoute = driverRoutes.length > 0;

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
        title={hasActiveRoute ? 'Open Service Zones DB' : 'No active route'}
      >
        <Database className="w-3.5 h-3.5" />
        Zones DB
        {zones.length > 0 && (
          <span className="px-1.5 py-0.5 text-[10px] font-bold bg-emerald-500/20 text-emerald-400 rounded-full">
            {zones.length}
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
            Service Zones &amp; Territory Rules
          </h2>
          <button onClick={() => setIsOpen(false)} className="p-2 rounded-lg hover:bg-slate-800 text-slate-400 hover:text-white transition-colors">
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-4 border-b border-slate-700 bg-slate-950/30 space-y-3">
          <div className="grid grid-cols-3 gap-3 text-center">
            <div className="rounded-lg bg-slate-800/50 border border-slate-700 p-3">
              <div className="text-[11px] font-medium text-slate-400 uppercase tracking-wider">Saved Zones</div>
              <div className="mt-1 text-2xl font-bold text-white">{zones.length}</div>
            </div>
            <div className="rounded-lg bg-slate-800/50 border border-slate-700 p-3">
              <div className="text-[11px] font-medium text-slate-400 uppercase tracking-wider">Active Zones</div>
              <div className="mt-1 text-2xl font-bold text-emerald-400">{activeZones}</div>
            </div>
            <div className="rounded-lg bg-slate-800/50 border border-slate-700 p-3">
              <div className="text-[11px] font-medium text-slate-400 uppercase tracking-wider">Avg Coverage Radius</div>
              <div className="mt-1 text-2xl font-bold text-sky-400">{avgRadius} km</div>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <button
              onClick={handleExtractTerritories}
              disabled={saving || driverRoutes.length === 0}
              className="px-4 py-2 bg-indigo-600 hover:bg-indigo-500 disabled:bg-slate-700 disabled:cursor-not-allowed text-white font-medium rounded-lg transition-colors flex items-center gap-2"
            >
              <RefreshCw className={`w-4 h-4 ${saving ? 'animate-spin' : ''}`} />
              {saving ? 'Extracting...' : 'Save Active Driver Territories'}
            </button>
            <div className="flex-1" />
            <button
              onClick={handleExportGeoJson}
              disabled={zones.length === 0}
              className="px-3 py-2 bg-slate-700 hover:bg-slate-600 disabled:bg-slate-800 disabled:cursor-not-allowed text-white text-sm rounded-lg transition-colors flex items-center gap-1"
            >
              <Download className="w-4 h-4" />
              Download GeoJSON
            </button>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <div className="flex gap-1 bg-slate-800 rounded-lg p-1">
              {['all', 'Standard', 'Express', 'Restricted'].map((tier) => (
                <button
                  key={tier}
                  onClick={() => setFilterTier(tier)}
                  className={`px-3 py-1.5 text-sm rounded-md transition-colors ${
                    filterTier === tier
                      ? 'bg-indigo-600 text-white'
                      : 'text-slate-400 hover:text-white hover:bg-slate-700'
                  }`}
                >
                  {tier === 'all' ? 'All Tiers' : TIER_LABELS[tier]}
                </button>
              ))}
            </div>
            <div className="relative flex-1 min-w-[200px]">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-500" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search zone name, code, driver, notes..."
                className="w-full pl-10 pr-4 py-2 bg-slate-800 border border-slate-600 rounded-lg text-white placeholder-slate-500 focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:border-transparent"
              />
            </div>
            <button
              onClick={() => setShowAddForm(!showAddForm)}
              className="px-3 py-2 bg-slate-700 hover:bg-slate-600 text-white text-sm rounded-lg transition-colors flex items-center gap-1"
            >
              <Plus className="w-4 h-4" />
              Add Geofence Zone
            </button>
          </div>

          {showAddForm && (
            <form onSubmit={handleAddZone} className="bg-slate-800/50 rounded-lg p-4 space-y-3 animate-slide-down border border-slate-700">
              <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
                <input
                  type="text"
                  value={formData.zoneName}
                  onChange={(e) => setFormData({ ...formData, zoneName: e.target.value })}
                  placeholder="Zone Name *"
                  className="rounded border border-slate-600 bg-slate-900 px-2 py-1.5 text-white placeholder-slate-500 focus:border-indigo-500 focus:outline-none"
                  required
                />
                <input
                  type="text"
                  value={formData.zoneCode}
                  onChange={(e) => setFormData({ ...formData, zoneCode: e.target.value })}
                  placeholder="Zone Code (optional, auto-generated)"
                  className="rounded border border-slate-600 bg-slate-900 px-2 py-1.5 text-white placeholder-slate-500 focus:border-indigo-500 focus:outline-none"
                />
                <select
                  value={formData.serviceTier}
                  onChange={(e) => setFormData({ ...formData, serviceTier: e.target.value })}
                  className="rounded border border-slate-600 bg-slate-900 px-2 py-1.5 text-white focus:border-indigo-500 focus:outline-none"
                >
                  <option value="Standard">Standard</option>
                  <option value="Express">Express</option>
                  <option value="Restricted">Restricted</option>
                </select>
                <input
                  type="text"
                  value={formData.assignedDriver}
                  onChange={(e) => setFormData({ ...formData, assignedDriver: e.target.value })}
                  placeholder="Assigned Driver"
                  className="rounded border border-slate-600 bg-slate-900 px-2 py-1.5 text-white placeholder-slate-500 focus:border-indigo-500 focus:outline-none"
                />
              </div>
              <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
                <input
                  type="number"
                  step="0.000001"
                  min="-90"
                  max="90"
                  value={formData.centerLat}
                  onChange={(e) => setFormData({ ...formData, centerLat: e.target.value })}
                  placeholder="Center Lat *"
                  className="rounded border border-slate-600 bg-slate-900 px-2 py-1.5 text-white placeholder-slate-500 focus:border-indigo-500 focus:outline-none"
                  required
                />
                <input
                  type="number"
                  step="0.000001"
                  min="-180"
                  max="180"
                  value={formData.centerLng}
                  onChange={(e) => setFormData({ ...formData, centerLng: e.target.value })}
                  placeholder="Center Lng *"
                  className="rounded border border-slate-600 bg-slate-900 px-2 py-1.5 text-white placeholder-slate-500 focus:border-indigo-500 focus:outline-none"
                  required
                />
                <input
                  type="number"
                  step="0.1"
                  min="0.1"
                  value={formData.radiusKm}
                  onChange={(e) => setFormData({ ...formData, radiusKm: Number(e.target.value) || 5 })}
                  placeholder="Radius (km)"
                  className="rounded border border-slate-600 bg-slate-900 px-2 py-1.5 text-white placeholder-slate-500 focus:border-indigo-500 focus:outline-none"
                />
                <input
                  type="text"
                  value={formData.notes}
                  onChange={(e) => setFormData({ ...formData, notes: e.target.value })}
                  placeholder="Notes"
                  className="rounded border border-slate-600 bg-slate-900 px-2 py-1.5 text-white placeholder-slate-500 focus:border-indigo-500 focus:outline-none"
                />
              </div>
              <div className="flex gap-2 pt-2">
                <button
                  type="submit"
                  disabled={saving}
                  className="px-4 py-2 bg-indigo-600 hover:bg-indigo-500 disabled:bg-slate-700 text-white rounded-lg transition-colors flex items-center gap-1"
                >
                  <Plus className="w-4 h-4" />
                  Add
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setShowAddForm(false);
                    setFormData({
                      zoneName: '',
                      zoneCode: '',
                      centerLat: '',
                      centerLng: '',
                      radiusKm: 5,
                      assignedDriver: '',
                      serviceTier: 'Standard',
                      notes: '',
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
              <Loader2 className="w-8 h-8 animate-spin text-indigo-400" />
            </div>
          ) : filteredZones.length === 0 ? (
            <div className="flex flex-col items-center justify-center h-64 text-slate-500 gap-3">
              <Database className="w-12 h-12 opacity-30" />
              <p>No service zones in database</p>
              <p className="text-sm">Extract from active routes or add zones manually</p>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="bg-slate-950/50 border-b border-slate-700 text-left text-xs font-semibold text-slate-400 uppercase tracking-wider">
                    <th className="p-3">Zone</th>
                    <th className="p-3">Code</th>
                    <th className="p-3">Center</th>
                    <th className="p-3">Radius</th>
                    <th className="p-3">Driver</th>
                    <th className="p-3">Tier</th>
                    <th className="p-3">Status</th>
                    <th className="p-3">Created</th>
                    <th className="p-3 w-[50px]"></th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-800">
                  {filteredZones.map((zone) => (
                    <tr key={zone.id} className="hover:bg-slate-800/50 transition-colors">
                      <td className="p-3 text-slate-200 font-medium truncate max-w-[180px]" title={zone.zoneName}>{zone.zoneName}</td>
                      <td className="p-3 text-slate-300 font-mono text-xs">{zone.zoneCode}</td>
                      <td className="p-3 text-slate-400 text-xs flex items-center gap-1">
                        <MapPin className="w-3 h-3" />
                        {zone.centerLat.toFixed(4)}, {zone.centerLng.toFixed(4)}
                      </td>
                      <td className="p-3 text-slate-300">{zone.radiusKm} km</td>
                      <td className="p-3 text-slate-400">{zone.assignedDriver || '—'}</td>
                      <td className="p-3">
                        <span className={`inline-flex items-center gap-1.5 px-2 py-0.5 rounded-full text-xs font-medium ${TIER_COLORS[zone.serviceTier] || TIER_COLORS.Standard}`}>
                          {TIER_LABELS[zone.serviceTier] || zone.serviceTier}
                        </span>
                      </td>
                      <td className="p-3">
                        <button
                          onClick={() => handleToggleActive(zone.id, zone.isActive)}
                          className={`inline-flex items-center gap-1.5 px-2 py-0.5 rounded-full text-xs font-medium transition-colors ${
                            zone.isActive
                              ? 'bg-emerald-500/20 text-emerald-400'
                              : 'bg-slate-700 text-slate-400'
                          }`}
                          title={zone.isActive ? 'Deactivate' : 'Activate'}
                        >
                          {zone.isActive ? (
                            <ToggleRight className="w-4 h-4" />
                          ) : (
                            <ToggleLeft className="w-4 h-4" />
                          )}
                          {zone.isActive ? 'Active' : 'Inactive'}
                        </button>
                      </td>
                      <td className="p-3 text-slate-500 whitespace-nowrap text-xs">
                        {zone.createdAt ? new Date(zone.createdAt).toLocaleDateString() : '—'}
                      </td>
                      <td className="p-3">
                        <button
                          onClick={() => handleDelete(zone.id)}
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