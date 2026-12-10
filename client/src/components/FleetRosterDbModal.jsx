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
  User,
  Truck,
  Smartphone,
  Shield,
  RotateCcw,
} from 'lucide-react';
import {
  fetchFleetRoster,
  createFleetMember,
  syncFleetRoster,
  updateFleetMemberStatus,
  deleteFleetMember,
} from '../utils/fleetRosterApi';

const STATUS_COLORS = {
  available: 'bg-emerald-500/20 text-emerald-400',
  on_route: 'bg-sky-500/20 text-sky-400',
  maintenance: 'bg-amber-500/20 text-amber-400',
};

const STATUS_LABELS = {
  available: 'Available',
  on_route: 'On Route',
  maintenance: 'Maintenance',
};

const STATUS_ICONS = {
  available: CheckCircle,
  on_route: RotateCcw,
  maintenance: Shield,
};

const VEHICLE_ICONS = {
  Van: Truck,
  Scooter: Smartphone,
  'EV Van': Truck,
  Truck: Truck,
};

export default function FleetRosterDbModal({ driverRoutes = [], drivers = [] }) {
  const [isOpen, setIsOpen] = useState(false);
  const [fleet, setFleet] = useState([]);
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [filterStatus, setFilterStatus] = useState('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [showAddForm, setShowAddForm] = useState(false);
  const [toast, setToast] = useState(null);

  const [formData, setFormData] = useState({
    driverName: '',
    vehicleType: 'Van',
    plateNumber: '',
    maxCapacityKg: 500,
    maxStops: 25,
    costPerKm: 12,
    phone: '',
    status: 'available',
  });

  const showToast = useCallback((message, type = 'info') => {
    setToast({ message, type });
    setTimeout(() => setToast(null), 3000);
  }, []);

  const loadFleet = useCallback(async () => {
    setLoading(true);
    try {
      const data = await fetchFleetRoster({
        status: filterStatus === 'all' ? undefined : filterStatus,
        q: searchQuery || undefined,
      });
      setFleet(data.fleet || []);
    } catch (err) {
      showToast(err.message || 'Failed to load fleet roster', 'error');
    } finally {
      setLoading(false);
    }
  }, [filterStatus, searchQuery, showToast]);

  useEffect(() => {
    if (isOpen) loadFleet();
  }, [isOpen, loadFleet]);

  const buildSyncEntries = useCallback(() => {
    const entries = [];

    drivers.forEach((driver) => {
      if (!driver?.name) return;
      entries.push({
        driverName: driver.name,
        vehicleType: driver.vehicleType || 'Van',
        plateNumber: driver.plateNumber || '',
        maxCapacityKg: driver.maxCapacityKg || driver.maxCapacity || 500,
        maxStops: driver.maxStops || 25,
        costPerKm: driver.costPerKm || driver.costPerKm || 12,
        phone: driver.phone || '',
        status: driver.status || 'available',
      });
    });

    const seenNames = new Set();
    driverRoutes.forEach((route) => {
      const driverName = route?.name || `Driver ${(route?.driverIndex ?? 0) + 1}`;
      if (seenNames.has(driverName.toLowerCase())) return;
      seenNames.add(driverName.toLowerCase());

      const existing = drivers.find(
        (d) => d?.name?.toLowerCase() === driverName.toLowerCase()
      );
      if (existing) return;

      entries.push({
        driverName,
        vehicleType: route?.vehicleType || 'Van',
        plateNumber: route?.plateNumber || '',
        maxCapacityKg: route?.maxCapacityKg || route?.maxCapacity || 500,
        maxStops: route?.maxStops || 25,
        costPerKm: route?.costPerKm || 12,
        phone: route?.phone || '',
        status: 'available',
      });
    });

    return entries;
  }, [driverRoutes, drivers]);

  const handleSync = useCallback(async () => {
    const entries = buildSyncEntries();
    if (entries.length === 0) {
      showToast('No drivers to sync from active routes', 'error');
      return;
    }
    setSaving(true);
    try {
      const { syncedCount } = await syncFleetRoster(entries);
      showToast(`Synced ${syncedCount} driver${syncedCount !== 1 ? 's' : ''} to database`, 'success');
      loadFleet();
    } catch (err) {
      showToast(err.message || 'Failed to sync fleet roster', 'error');
    } finally {
      setSaving(false);
    }
  }, [buildSyncEntries, showToast, loadFleet]);

  const handleAddMember = useCallback(async (e) => {
    e.preventDefault();
    const name = formData.driverName.trim();
    if (!name) {
      showToast('Driver name is required', 'error');
      return;
    }
    setSaving(true);
    try {
      await createFleetMember({
        driverName: name,
        vehicleType: formData.vehicleType,
        plateNumber: formData.plateNumber.trim(),
        maxCapacityKg: Number(formData.maxCapacityKg) || 500,
        maxStops: Number(formData.maxStops) || 25,
        costPerKm: Number(formData.costPerKm) || 12,
        phone: formData.phone.trim(),
        status: formData.status,
      });
      showToast('Fleet member added', 'success');
      setFormData({
        driverName: '',
        vehicleType: 'Van',
        plateNumber: '',
        maxCapacityKg: 500,
        maxStops: 25,
        costPerKm: 12,
        phone: '',
        status: 'available',
      });
      setShowAddForm(false);
      loadFleet();
    } catch (err) {
      showToast(err.message || 'Failed to add fleet member', 'error');
    } finally {
      setSaving(false);
    }
  }, [formData, showToast, loadFleet]);

  const handleStatusChange = useCallback(async (id, newStatus) => {
    try {
      await updateFleetMemberStatus(id, newStatus);
      showToast('Status updated', 'success');
      loadFleet();
    } catch (err) {
      showToast(err.message || 'Failed to update status', 'error');
    }
  }, [showToast, loadFleet]);

  const handleDelete = useCallback(async (id) => {
    if (!window.confirm('Delete this fleet member?')) return;
    try {
      await deleteFleetMember(id);
      showToast('Fleet member deleted', 'success');
      loadFleet();
    } catch (err) {
      showToast(err.message || 'Failed to delete fleet member', 'error');
    }
  }, [showToast, loadFleet]);

  const handleExportCsv = useCallback(() => {
    if (fleet.length === 0) {
      showToast('No fleet members to export', 'error');
      return;
    }
    const header = 'Driver Name,Vehicle Type,Plate Number,Max Capacity (kg),Max Stops,Cost per Km,Phone,Status,Created At\n';
    const rows = fleet.map((m) => {
      const escapeCsv = (val) => `"${String(val ?? '').replace(/"/g, '""')}"`;
      return [
        escapeCsv(m.driverName),
        escapeCsv(m.vehicleType),
        escapeCsv(m.plateNumber),
        m.maxCapacityKg,
        m.maxStops,
        m.costPerKm,
        escapeCsv(m.phone),
        escapeCsv(m.status),
        escapeCsv(m.createdAt),
      ].join(',');
    }).join('\n');

    const blob = new Blob([header + rows], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    const dateStr = new Date().toISOString().split('T')[0];
    link.download = `fleet-roster-${dateStr}.csv`;
    link.click();
    URL.revokeObjectURL(url);
    showToast('CSV downloaded', 'success');
  }, [fleet, showToast]);

  const filteredFleet = useMemo(() => fleet, [fleet]);

  if (!isOpen) {
    const hasActiveRoute = driverRoutes.length > 0 || drivers.length > 0;
    return (
      <button
        onClick={() => setIsOpen(true)}
        disabled={!hasActiveRoute}
        className={`inline-flex items-center gap-2 px-3 py-1.5 rounded-lg text-xs font-medium transition-all ${
          hasActiveRoute
            ? 'bg-teal-600 hover:bg-teal-500 text-white'
            : 'bg-slate-700 text-slate-500 cursor-not-allowed'
        }`}
        title={hasActiveRoute ? 'Open Fleet Roster DB' : 'No active route or drivers'}
      >
        <Database className="w-3.5 h-3.5" />
        Fleet Roster DB
        {fleet.length > 0 && (
          <span className="px-1.5 py-0.5 text-[10px] font-bold bg-emerald-500/20 text-emerald-400 rounded-full">
            {fleet.length}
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
            <Database className="w-5 h-5 text-teal-400" />
            Fleet Roster DB Sync
          </h2>
          <button onClick={() => setIsOpen(false)} className="p-2 rounded-lg hover:bg-slate-800 text-slate-400 hover:text-white transition-colors">
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-4 border-b border-slate-700 bg-slate-950/30 space-y-3">
          <div className="flex flex-wrap items-center gap-3">
            <button
              onClick={handleSync}
              disabled={saving || (driverRoutes.length === 0 && drivers.length === 0)}
              className="px-4 py-2 bg-teal-600 hover:bg-teal-500 disabled:bg-slate-700 disabled:cursor-not-allowed text-white font-medium rounded-lg transition-colors flex items-center gap-2"
            >
              <RotateCcw className={`w-4 h-4 ${saving ? 'animate-spin' : ''}`} />
              {saving ? 'Syncing...' : 'Sync Active Drivers to DB'}
            </button>
            <div className="flex-1" />
            <button
              onClick={handleExportCsv}
              disabled={fleet.length === 0}
              className="px-3 py-2 bg-slate-700 hover:bg-slate-600 disabled:bg-slate-800 disabled:cursor-not-allowed text-white text-sm rounded-lg transition-colors flex items-center gap-1"
            >
              <Download className="w-4 h-4" />
              Download CSV
            </button>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <div className="flex gap-1 bg-slate-800 rounded-lg p-1">
              {['all', 'available', 'on_route', 'maintenance'].map((st) => (
                <button
                  key={st}
                  onClick={() => setFilterStatus(st)}
                  className={`px-3 py-1.5 text-sm rounded-md transition-colors ${
                    filterStatus === st
                      ? 'bg-teal-600 text-white'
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
                placeholder="Search driver, vehicle, plate..."
                className="w-full pl-10 pr-4 py-2 bg-slate-800 border border-slate-600 rounded-lg text-white placeholder-slate-500 focus:outline-none focus:ring-2 focus:ring-teal-500 focus:border-transparent"
              />
            </div>
            <button
              onClick={() => setShowAddForm(!showAddForm)}
              className="px-3 py-2 bg-slate-700 hover:bg-slate-600 text-white text-sm rounded-lg transition-colors flex items-center gap-1"
            >
              <Plus className="w-4 h-4" />
              Add Member
            </button>
          </div>

          {showAddForm && (
            <form onSubmit={handleAddMember} className="bg-slate-800/50 rounded-lg p-4 space-y-3 animate-slide-down border border-slate-700">
              <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
                <input
                  type="text"
                  value={formData.driverName}
                  onChange={(e) => setFormData({ ...formData, driverName: e.target.value })}
                  placeholder="Driver Name *"
                  className="rounded border border-slate-600 bg-slate-900 px-2 py-1.5 text-white placeholder-slate-500 focus:border-teal-500 focus:outline-none"
                  required
                />
                <select
                  value={formData.vehicleType}
                  onChange={(e) => setFormData({ ...formData, vehicleType: e.target.value })}
                  className="rounded border border-slate-600 bg-slate-900 px-2 py-1.5 text-white focus:border-teal-500 focus:outline-none"
                >
                  <option value="Van">Van</option>
                  <option value="Scooter">Scooter</option>
                  <option value="EV Van">EV Van</option>
                  <option value="Truck">Truck</option>
                </select>
                <input
                  type="text"
                  value={formData.plateNumber}
                  onChange={(e) => setFormData({ ...formData, plateNumber: e.target.value })}
                  placeholder="Plate Number"
                  className="rounded border border-slate-600 bg-slate-900 px-2 py-1.5 text-white placeholder-slate-500 focus:border-teal-500 focus:outline-none"
                />
                <select
                  value={formData.status}
                  onChange={(e) => setFormData({ ...formData, status: e.target.value })}
                  className="rounded border border-slate-600 bg-slate-900 px-2 py-1.5 text-white focus:border-teal-500 focus:outline-none"
                >
                  <option value="available">Available</option>
                  <option value="on_route">On Route</option>
                  <option value="maintenance">Maintenance</option>
                </select>
              </div>
              <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
                <input
                  type="number"
                  step="1"
                  min="1"
                  value={formData.maxCapacityKg}
                  onChange={(e) => setFormData({ ...formData, maxCapacityKg: Number(e.target.value) || 500 })}
                  placeholder="Max Capacity (kg)"
                  className="rounded border border-slate-600 bg-slate-900 px-2 py-1.5 text-white placeholder-slate-500 focus:border-teal-500 focus:outline-none"
                />
                <input
                  type="number"
                  step="1"
                  min="1"
                  value={formData.maxStops}
                  onChange={(e) => setFormData({ ...formData, maxStops: Number(e.target.value) || 25 })}
                  placeholder="Max Stops"
                  className="rounded border border-slate-600 bg-slate-900 px-2 py-1.5 text-white placeholder-slate-500 focus:border-teal-500 focus:outline-none"
                />
                <input
                  type="number"
                  step="0.1"
                  min="0"
                  value={formData.costPerKm}
                  onChange={(e) => setFormData({ ...formData, costPerKm: Number(e.target.value) || 12 })}
                  placeholder="Cost per Km"
                  className="rounded border border-slate-600 bg-slate-900 px-2 py-1.5 text-white placeholder-slate-500 focus:border-teal-500 focus:outline-none"
                />
                <input
                  type="text"
                  value={formData.phone}
                  onChange={(e) => setFormData({ ...formData, phone: e.target.value })}
                  placeholder="Phone"
                  className="rounded border border-slate-600 bg-slate-900 px-2 py-1.5 text-white placeholder-slate-500 focus:border-teal-500 focus:outline-none"
                />
              </div>
              <div className="flex gap-2 pt-2">
                <button
                  type="submit"
                  disabled={saving}
                  className="px-4 py-2 bg-teal-600 hover:bg-teal-500 disabled:bg-slate-700 text-white rounded-lg transition-colors flex items-center gap-1"
                >
                  <Plus className="w-4 h-4" />
                  Add
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setShowAddForm(false);
                    setFormData({
                      driverName: '',
                      vehicleType: 'Van',
                      plateNumber: '',
                      maxCapacityKg: 500,
                      maxStops: 25,
                      costPerKm: 12,
                      phone: '',
                      status: 'available',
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
              <Loader2 className="w-8 h-8 animate-spin text-teal-400" />
            </div>
          ) : filteredFleet.length === 0 ? (
            <div className="flex flex-col items-center justify-center h-64 text-slate-500 gap-3">
              <Database className="w-12 h-12 opacity-30" />
              <p>No fleet members in database</p>
              <p className="text-sm">Sync active drivers or add members manually</p>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="bg-slate-950/50 border-b border-slate-700 text-left text-xs font-semibold text-slate-400 uppercase tracking-wider">
                    <th className="p-3">Driver</th>
                    <th className="p-3">Vehicle</th>
                    <th className="p-3">Plate</th>
                    <th className="p-3">Capacity (kg)</th>
                    <th className="p-3">Max Stops</th>
                    <th className="p-3">Cost/Km</th>
                    <th className="p-3">Phone</th>
                    <th className="p-3">Status</th>
                    <th className="p-3">Created</th>
                    <th className="p-3 w-[50px]"></th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-800">
                  {filteredFleet.map((member) => {
                    const VehicleIcon = VEHICLE_ICONS[member.vehicleType] || Truck;
                    const StatusIcon = STATUS_ICONS[member.status] || User;
                    return (
                      <tr key={member.id} className="hover:bg-slate-800/50 transition-colors">
                        <td className="p-3 text-slate-200 font-medium">{member.driverName}</td>
                        <td className="p-3 text-slate-300 flex items-center gap-1.5">
                          <VehicleIcon className="w-4 h-4 text-slate-500" />
                          {member.vehicleType}
                        </td>
                        <td className="p-3 text-slate-400 font-mono text-xs">{member.plateNumber || '—'}</td>
                        <td className="p-3 text-slate-300">{member.maxCapacityKg}</td>
                        <td className="p-3 text-slate-300">{member.maxStops}</td>
                        <td className="p-3 text-slate-300">{member.costPerKm}</td>
                        <td className="p-3 text-slate-400">{member.phone || '—'}</td>
                        <td className="p-3">
                          <select
                            value={member.status}
                            onChange={(e) => handleStatusChange(member.id, e.target.value)}
                            className={`inline-flex items-center gap-1.5 px-2 py-0.5 rounded-full text-xs font-medium ${STATUS_COLORS[member.status] || STATUS_COLORS.available} bg-transparent border-none appearance-none cursor-pointer focus:outline-none focus:ring-1 focus:ring-teal-500`}
                          >
                            <option value="available">Available</option>
                            <option value="on_route">On Route</option>
                            <option value="maintenance">Maintenance</option>
                          </select>
                        </td>
                        <td className="p-3 text-slate-500 whitespace-nowrap text-xs">
                          {member.createdAt ? new Date(member.createdAt).toLocaleDateString() : '—'}
                        </td>
                        <td className="p-3">
                          <button
                            onClick={() => handleDelete(member.id)}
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
              toast.type === 'success' ? 'bg-emerald-600' : toast.type === 'error' ? 'bg-rose-600' : 'bg-teal-600'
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