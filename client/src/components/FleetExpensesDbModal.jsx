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
  Fuel,
  Wrench,
  CreditCard,
  Zap,
  Calculator,
  RotateCcw,
} from 'lucide-react';
import {
  fetchFleetExpenses,
  createFleetExpense,
  seedRouteFuelExpenses,
  deleteFleetExpense,
  exportFleetExpensesCsv,
} from '../utils/fleetExpensesApi';

const CATEGORY_COLORS = {
  Fuel: 'bg-sky-500/20 text-sky-400',
  Maintenance: 'bg-amber-500/20 text-amber-400',
  'Toll / Parking': 'bg-violet-500/20 text-violet-400',
  Repair: 'bg-rose-500/20 text-rose-400',
};

const CATEGORY_ICONS = {
  Fuel: Fuel,
  Maintenance: Wrench,
  'Toll / Parking': CreditCard,
  Repair: Zap,
};

const DEFAULT_CATEGORIES = ['Fuel', 'Maintenance', 'Toll / Parking', 'Repair'];

function formatCurrency(amount) {
  return `₹${amount.toLocaleString()}`;
}

function formatNumber(num) {
  return num.toLocaleString();
}

export default function FleetExpensesDbModal({ driverRoutes, drivers }) {
  const [isOpen, setIsOpen] = useState(false);
  const [expenses, setExpenses] = useState([]);
  const [summary, setSummary] = useState({ totalSpend: 0, totalLiters: 0, entryCount: 0 });
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [filterCategory, setFilterCategory] = useState('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [showAddForm, setShowAddForm] = useState(false);
  const [toast, setToast] = useState(null);

  const hasRoute = driverRoutes && driverRoutes.length > 0;

  const showToast = useCallback((message, type = 'info') => {
    setToast({ message, type });
    setTimeout(() => setToast(null), 3000);
  }, []);

  const loadExpenses = useCallback(async () => {
    setLoading(true);
    try {
      const data = await fetchFleetExpenses({
        category: filterCategory === 'all' ? undefined : filterCategory,
        q: searchQuery || undefined,
      });
      setExpenses(data.expenses || []);
      setSummary(data.summary || { totalSpend: 0, totalLiters: 0, entryCount: 0 });
    } catch (err) {
      showToast(err.message || 'Failed to load fleet expenses', 'error');
    } finally {
      setLoading(false);
    }
  }, [filterCategory, searchQuery, showToast]);

  useEffect(() => {
    if (isOpen) loadExpenses();
  }, [isOpen, loadExpenses]);

  const buildRouteFuelEntries = useCallback(() => {
    if (!driverRoutes?.length) return [];

    const today = new Date().toISOString().split('T')[0];
    const entries = [];

    driverRoutes.forEach((route) => {
      if (!route?.stops?.length) return;

      const distanceKm = route.totalDistanceKm || 0;
      if (distanceKm <= 0) return;

      const driverName = route.name || `Driver ${(route.driverIndex ?? 0) + 1}`;
      const vehicleLabel = route.vehicleType || route.plateNumber || 'Van';

      const avgMileageKmpl = 12;
      const fuelPricePerLiter = 105;
      const liters = Math.round((distanceKm / avgMileageKmpl) * 10) / 10;
      const amount = Math.round(liters * fuelPricePerLiter);

      if (liters > 0 && amount > 0) {
        entries.push({
          expenseDate: today,
          driverName,
          vehicleLabel,
          category: 'Fuel',
          amount,
          liters,
          odometerKm: 0,
          notes: `Auto-logged fuel for ${driverName} (${distanceKm} km route)`,
        });
      }
    });

    return entries;
  }, [driverRoutes]);

  const handleSeedRouteFuel = useCallback(async () => {
    const entries = buildRouteFuelEntries();
    if (entries.length === 0) {
      showToast('No active routes with distance to log fuel for', 'error');
      return;
    }
    setSaving(true);
    try {
      const { insertedCount } = await seedRouteFuelExpenses(entries);
      showToast(`Logged ${insertedCount} fuel expense${insertedCount !== 1 ? 's' : ''} from active routes`, 'success');
      loadExpenses();
    } catch (err) {
      showToast(err.message || 'Failed to log route fuel expenses', 'error');
    } finally {
      setSaving(false);
    }
  }, [buildRouteFuelEntries, showToast, loadExpenses]);

  const [formData, setFormData] = useState({
    expenseDate: new Date().toISOString().split('T')[0],
    driverName: '',
    vehicleLabel: '',
    category: 'Fuel',
    amount: '',
    liters: '',
    odometerKm: '',
    notes: '',
  });

  const handleFormChange = (e) => {
    const { name, value } = e.target;
    setFormData({ ...formData, [name]: value });
  };

  const handleAddExpense = useCallback(async (e) => {
    e.preventDefault();
    const name = formData.driverName.trim();
    const amount = Number(formData.amount);
    if (!name) {
      showToast('Driver name is required', 'error');
      return;
    }
    if (!Number.isFinite(amount) || amount <= 0) {
      showToast('Amount must be a positive number', 'error');
      return;
    }
    setSaving(true);
    try {
      await createFleetExpense({
        expenseDate: formData.expenseDate,
        driverName: name,
        vehicleLabel: formData.vehicleLabel.trim(),
        category: formData.category,
        amount,
        liters: Number(formData.liters) || 0,
        odometerKm: Number(formData.odometerKm) || 0,
        notes: formData.notes.trim(),
      });
      showToast('Expense added', 'success');
      setFormData({
        expenseDate: new Date().toISOString().split('T')[0],
        driverName: '',
        vehicleLabel: '',
        category: 'Fuel',
        amount: '',
        liters: '',
        odometerKm: '',
        notes: '',
      });
      setShowAddForm(false);
      loadExpenses();
    } catch (err) {
      showToast(err.message || 'Failed to add expense', 'error');
    } finally {
      setSaving(false);
    }
  }, [formData, showToast, loadExpenses]);

  const handleDelete = useCallback(async (id) => {
    if (!window.confirm('Delete this expense entry?')) return;
    try {
      await deleteFleetExpense(id);
      showToast('Expense deleted', 'success');
      loadExpenses();
    } catch (err) {
      showToast(err.message || 'Failed to delete expense', 'error');
    }
  }, [showToast, loadExpenses]);

  const handleExportCsv = useCallback(() => {
    if (expenses.length === 0) {
      showToast('No expenses to export', 'error');
      return;
    }
    exportFleetExpensesCsv(expenses);
    showToast('CSV downloaded', 'success');
  }, [expenses, showToast]);

  if (!isOpen) {
    return (
      <button
        onClick={() => setIsOpen(true)}
        disabled={!hasRoute}
        className={`inline-flex items-center gap-2 px-3 py-1.5 rounded-lg text-xs font-medium transition-all ${
          hasRoute
            ? 'bg-amber-600 hover:bg-amber-500 text-white'
            : 'bg-slate-700 text-slate-500 cursor-not-allowed'
        }`}
        title={hasRoute ? 'Open Fleet Expenses DB' : 'No active route'}
      >
        <Calculator className="w-3.5 h-3.5" />
        Expenses DB
        {expenses.length > 0 && (
          <span className="px-1.5 py-0.5 text-[10px] font-bold bg-emerald-500/20 text-emerald-400 rounded-full">
            {expenses.length}
          </span>
        )}
      </button>
    );
  }

  return (
    <div className="fixed inset-0 z-[1000] flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm animate-fade-in">
      <div className="w-full max-w-4xl max-h-[85vh] bg-slate-900 rounded-2xl border border-slate-700 shadow-2xl flex flex-col overflow-hidden animate-slide-up">
        <div className="flex items-center justify-between p-4 border-b border-slate-700 bg-slate-950/50 sticky top-0 z-10">
          <h2 className="text-lg font-semibold text-white flex items-center gap-2">
            <Calculator className="w-5 h-5 text-amber-400" />
            Fleet Expenses DB
          </h2>
          <button onClick={() => setIsOpen(false)} className="p-2 rounded-lg hover:bg-slate-800 text-slate-400 hover:text-white transition-colors">
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-4 border-b border-slate-700 bg-slate-950/30 space-y-3">
          {/* KPI Cards */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
            <div className="bg-slate-800/50 rounded-lg p-4 border border-slate-700">
              <div className="flex items-center gap-2 text-slate-400 text-sm">
                <Zap className="w-4 h-4 text-amber-400" />
                <span>Total Logged Spend</span>
              </div>
              <div className="text-2xl font-bold text-amber-400 mt-1">
                {formatCurrency(summary.totalSpend)}
              </div>
            </div>
            <div className="bg-slate-800/50 rounded-lg p-4 border border-slate-700">
              <div className="flex items-center gap-2 text-slate-400 text-sm">
                <Fuel className="w-4 h-4 text-sky-400" />
                <span>Total Fuel Volume (L)</span>
              </div>
              <div className="text-2xl font-bold text-sky-400 mt-1">
                {formatNumber(summary.totalLiters)}
              </div>
            </div>
            <div className="bg-slate-800/50 rounded-lg p-4 border border-slate-700">
              <div className="flex items-center gap-2 text-slate-400 text-sm">
                <Database className="w-4 h-4 text-emerald-400" />
                <span>Logged Entries</span>
              </div>
              <div className="text-2xl font-bold text-emerald-400 mt-1">
                {summary.entryCount}
              </div>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <button
              onClick={handleSeedRouteFuel}
              disabled={saving || !hasRoute}
              className="px-4 py-2 bg-amber-600 hover:bg-amber-500 disabled:bg-slate-700 disabled:cursor-not-allowed text-white font-medium rounded-lg transition-colors flex items-center gap-2"
            >
              <RotateCcw className={`w-4 h-4 ${saving ? 'animate-spin' : ''}`} />
              {saving ? 'Logging...' : 'Log Active Route Fuel to DB'}
            </button>
            <div className="flex-1" />
            <button
              onClick={handleExportCsv}
              disabled={expenses.length === 0}
              className="px-3 py-2 bg-slate-700 hover:bg-slate-600 disabled:bg-slate-800 disabled:cursor-not-allowed text-white text-sm rounded-lg transition-colors flex items-center gap-1"
            >
              <Download className="w-4 h-4" />
              Download CSV
            </button>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <div className="flex gap-1 bg-slate-800 rounded-lg p-1">
              {['all', ...DEFAULT_CATEGORIES].map((cat) => (
                <button
                  key={cat}
                  onClick={() => setFilterCategory(cat)}
                  className={`px-3 py-1.5 text-sm rounded-md transition-colors ${
                    filterCategory === cat
                      ? 'bg-amber-600 text-white'
                      : 'text-slate-400 hover:text-white hover:bg-slate-700'
                  }`}
                >
                  {cat === 'all' ? 'All' : cat}
                </button>
              ))}
            </div>
            <div className="relative flex-1 min-w-[200px]">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-500" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search driver, vehicle, notes..."
                className="w-full pl-10 pr-4 py-2 bg-slate-800 border border-slate-600 rounded-lg text-white placeholder-slate-500 focus:outline-none focus:ring-2 focus:ring-amber-500 focus:border-transparent"
              />
            </div>
            <button
              onClick={() => setShowAddForm(!showAddForm)}
              className="px-3 py-2 bg-slate-700 hover:bg-slate-600 text-white text-sm rounded-lg transition-colors flex items-center gap-1"
            >
              <Plus className="w-4 h-4" />
              Add Expense
            </button>
          </div>

          {showAddForm && (
            <form onSubmit={handleAddExpense} className="bg-slate-800/50 rounded-lg p-4 space-y-3 animate-slide-down border border-slate-700">
              <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
                <input
                  type="date"
                  name="expenseDate"
                  value={formData.expenseDate}
                  onChange={handleFormChange}
                  className="rounded border border-slate-600 bg-slate-900 px-2 py-1.5 text-white focus:border-amber-500 focus:outline-none"
                  required
                />
                <input
                  type="text"
                  name="driverName"
                  value={formData.driverName}
                  onChange={handleFormChange}
                  placeholder="Driver Name *"
                  className="rounded border border-slate-600 bg-slate-900 px-2 py-1.5 text-white placeholder-slate-500 focus:border-amber-500 focus:outline-none"
                  required
                />
                <input
                  type="text"
                  name="vehicleLabel"
                  value={formData.vehicleLabel}
                  onChange={handleFormChange}
                  placeholder="Vehicle Label"
                  className="rounded border border-slate-600 bg-slate-900 px-2 py-1.5 text-white placeholder-slate-500 focus:border-amber-500 focus:outline-none"
                />
                <select
                  name="category"
                  value={formData.category}
                  onChange={handleFormChange}
                  className="rounded border border-slate-600 bg-slate-900 px-2 py-1.5 text-white focus:border-amber-500 focus:outline-none"
                >
                  {DEFAULT_CATEGORIES.map((c) => (
                    <option key={c} value={c}>{c}</option>
                  ))}
                </select>
              </div>
              <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
                <input
                  type="number"
                  name="amount"
                  step="0.01"
                  min="0.01"
                  value={formData.amount}
                  onChange={handleFormChange}
                  placeholder="Amount (₹) *"
                  className="rounded border border-slate-600 bg-slate-900 px-2 py-1.5 text-white placeholder-slate-500 focus:border-amber-500 focus:outline-none"
                  required
                />
                <input
                  type="number"
                  name="liters"
                  step="0.1"
                  min="0"
                  value={formData.liters}
                  onChange={handleFormChange}
                  placeholder="Liters"
                  className="rounded border border-slate-600 bg-slate-900 px-2 py-1.5 text-white placeholder-slate-500 focus:border-amber-500 focus:outline-none"
                />
                <input
                  type="number"
                  name="odometerKm"
                  step="1"
                  min="0"
                  value={formData.odometerKm}
                  onChange={handleFormChange}
                  placeholder="Odometer (km)"
                  className="rounded border border-slate-600 bg-slate-900 px-2 py-1.5 text-white placeholder-slate-500 focus:border-amber-500 focus:outline-none"
                />
                <input
                  type="text"
                  name="notes"
                  value={formData.notes}
                  onChange={handleFormChange}
                  placeholder="Notes"
                  className="rounded border border-slate-600 bg-slate-900 px-2 py-1.5 text-white placeholder-slate-500 focus:border-amber-500 focus:outline-none"
                />
              </div>
              <div className="flex gap-2 pt-2">
                <button
                  type="submit"
                  disabled={saving}
                  className="px-4 py-2 bg-amber-600 hover:bg-amber-500 disabled:bg-slate-700 text-white rounded-lg transition-colors flex items-center gap-1"
                >
                  <Plus className="w-4 h-4" />
                  Add
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setShowAddForm(false);
                    setFormData({
                      expenseDate: new Date().toISOString().split('T')[0],
                      driverName: '',
                      vehicleLabel: '',
                      category: 'Fuel',
                      amount: '',
                      liters: '',
                      odometerKm: '',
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
              <Loader2 className="w-8 h-8 animate-spin text-amber-400" />
            </div>
          ) : expenses.length === 0 ? (
            <div className="flex flex-col items-center justify-center h-64 text-slate-500 gap-3">
              <Database className="w-12 h-12 opacity-30" />
              <p>No expense entries in database</p>
              <p className="text-sm">Log route fuel or add expenses manually</p>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="bg-slate-950/50 border-b border-slate-700 text-left text-xs font-semibold text-slate-400 uppercase tracking-wider">
                    <th className="p-3">Date</th>
                    <th className="p-3">Driver</th>
                    <th className="p-3">Vehicle</th>
                    <th className="p-3">Category</th>
                    <th className="p-3">Amount</th>
                    <th className="p-3">Liters</th>
                    <th className="p-3">Odometer</th>
                    <th className="p-3">Notes</th>
                    <th className="p-3 w-[50px]"></th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-800">
                  {expenses.map((e) => {
                    const CategoryIcon = CATEGORY_ICONS[e.category] || Zap;
                    return (
                      <tr key={e.id} className="hover:bg-slate-800/50 transition-colors">
                        <td className="p-3 text-slate-300 whitespace-nowrap text-xs">
                          {e.expenseDate ? new Date(e.expenseDate).toLocaleDateString() : '—'}
                        </td>
                        <td className="p-3 text-slate-200 font-medium">{e.driverName}</td>
                        <td className="p-3 text-slate-400 font-mono text-xs">{e.vehicleLabel || '—'}</td>
                        <td className="p-3">
                          <span className={`inline-flex items-center gap-1.5 px-2 py-0.5 rounded-full text-xs font-medium ${CATEGORY_COLORS[e.category] || CATEGORY_COLORS.Fuel}`}>
                            <CategoryIcon className="w-3.5 h-3.5" />
                            {e.category}
                          </span>
                        </td>
                        <td className="p-3 text-amber-400 font-medium">{formatCurrency(e.amount)}</td>
                        <td className="p-3 text-slate-300">{e.liters ? `${e.liters} L` : '—'}</td>
                        <td className="p-3 text-slate-300">{e.odometerKm ? `${e.odometerKm} km` : '—'}</td>
                        <td className="p-3 text-slate-400 text-xs max-w-[150px] truncate" title={e.notes}>
                          {e.notes || '—'}
                        </td>
                        <td className="p-3">
                          <button
                            onClick={() => handleDelete(e.id)}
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
              toast.type === 'success' ? 'bg-emerald-600' : toast.type === 'error' ? 'bg-rose-600' : 'bg-amber-600'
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