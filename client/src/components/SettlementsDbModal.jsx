import { useState, useEffect, useCallback, useMemo } from 'react';
import {
  X,
  Database,
  Download,
  Loader2,
  CheckCircle,
  AlertCircle,
  DollarSign,
  Truck,
  CreditCard,
  Smartphone,
  Zap,
  Search,
  Trash2,
  ArrowRightLeft,
  Calculator,
} from 'lucide-react';
import {
  fetchShiftSettlements,
  syncShiftSettlements,
  updateSettlementStatus,
  deleteShiftSettlement,
} from '../utils/settlementsApi';
import { buildCodReconciliation, loadCodLedgerSafe } from '../utils/codReconciliation';
import { calculateDriverPayouts } from '../utils/driverPayouts';

const STATUS_KEY = 'dro_delivery_status_v1';

function loadStatusMap() {
  try {
    const raw = localStorage.getItem(STATUS_KEY);
    return raw ? JSON.parse(raw) : {};
  } catch {
    return {};
  }
}

function formatCurrency(amount) {
  return `₹${amount.toLocaleString()}`;
}

function formatNumber(num) {
  return num.toLocaleString();
}

const STATUS_COLORS = {
  pending: 'bg-amber-500/20 text-amber-400',
  reconciled: 'bg-emerald-500/20 text-emerald-400',
  discrepancy: 'bg-rose-500/20 text-rose-400',
};

const STATUS_LABELS = {
  pending: 'Pending',
  reconciled: 'Reconciled',
  discrepancy: 'Discrepancy',
};

const PAYMENT_MODE_ICONS = {
  cash: DollarSign,
  upi: Smartphone,
  card: CreditCard,
  default: Zap,
};

export default function SettlementsDbModal({ driverRoutes, drivers }) {
  const [isOpen, setIsOpen] = useState(false);
  const [settlements, setSettlements] = useState([]);
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [filterStatus, setFilterStatus] = useState('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [toast, setToast] = useState(null);

  const [localReport, setLocalReport] = useState(null);

  const hasRoute = driverRoutes && driverRoutes.length > 0;

  const showToast = useCallback((message, type = 'info') => {
    setToast({ message, type });
    setTimeout(() => setToast(null), 3000);
  }, []);

  const rebuildLocalReport = useCallback(() => {
    const newStatusMap = loadStatusMap();
    const newCodMap = loadCodLedgerSafe();
    const codReport = buildCodReconciliation(driverRoutes, drivers, newStatusMap, newCodMap);
    const payoutReport = calculateDriverPayouts(driverRoutes, drivers, newStatusMap);
    setLocalReport({ codReport, payoutReport });
  }, [driverRoutes, drivers]);

  useEffect(() => {
    if (isOpen) {
      rebuildLocalReport();
      loadSettlements();
    }
  }, [isOpen, rebuildLocalReport, filterStatus, searchQuery]);

  useEffect(() => {
    const handleStorage = (e) => {
      if ((e.key === STATUS_KEY || e.key === 'dro_cod_ledger_v1') && isOpen) {
        rebuildLocalReport();
      }
    };
    window.addEventListener('storage', handleStorage);
    window.addEventListener('focus', rebuildLocalReport);
    return () => {
      window.removeEventListener('storage', handleStorage);
      window.removeEventListener('focus', rebuildLocalReport);
    };
  }, [isOpen, rebuildLocalReport]);

  const loadSettlements = useCallback(async () => {
    setLoading(true);
    try {
      const data = await fetchShiftSettlements({
        status: filterStatus === 'all' ? undefined : filterStatus,
        q: searchQuery || undefined,
      });
      setSettlements(data.settlements || []);
    } catch (err) {
      showToast(err.message || 'Failed to load settlements', 'error');
    } finally {
      setLoading(false);
    }
  }, [filterStatus, searchQuery, showToast]);

  const buildSyncRecords = useCallback(() => {
    if (!localReport) return [];

    const { codReport, payoutReport } = localReport;
    const today = new Date().toISOString().split('T')[0];

    return payoutReport.driverPayouts.map((payout) => {
      const codSettlement = codReport.driverSettlements.find(
        (c) => c.driverIndex === payout.driverIndex
      );

      const collectedCod = codSettlement?.collectedCod || 0;
      const expectedCod = codSettlement?.expectedCod || 0;
      const discrepancyCod = codSettlement?.discrepancyCod || 0;

      let status = 'pending';
      if (discrepancyCod > 0) status = 'discrepancy';
      else if (collectedCod >= expectedCod && expectedCod > 0) status = 'reconciled';

      return {
        settlementDate: today,
        driverName: payout.driverName,
        deliveredStops: payout.deliveredStops,
        distanceKm: payout.distanceKm,
        expectedCod,
        collectedCod,
        driverPayout: payout.totalPayout,
        netRemittance: collectedCod - payout.totalPayout,
        status,
        notes: `Auto-recorded from shift on ${today}`,
      };
    });
  }, [localReport]);

  const handleRecordSettlements = useCallback(async () => {
    const records = buildSyncRecords();
    if (records.length === 0) {
      showToast('No driver data to record settlements', 'error');
      return;
    }
    setSaving(true);
    try {
      const { savedCount } = await syncShiftSettlements(records);
      showToast(`Recorded ${savedCount} shift settlement${savedCount !== 1 ? 's' : ''} to database`, 'success');
      loadSettlements();
    } catch (err) {
      showToast(err.message || 'Failed to record settlements', 'error');
    } finally {
      setSaving(false);
    }
  }, [buildSyncRecords, showToast, loadSettlements]);

  const handleStatusChange = useCallback(async (id, newStatus) => {
    try {
      await updateSettlementStatus(id, newStatus);
      showToast('Status updated', 'success');
      loadSettlements();
    } catch (err) {
      showToast(err.message || 'Failed to update status', 'error');
    }
  }, [showToast, loadSettlements]);

  const handleDelete = useCallback(async (id) => {
    if (!window.confirm('Delete this settlement record?')) return;
    try {
      await deleteShiftSettlement(id);
      showToast('Settlement record deleted', 'success');
      loadSettlements();
    } catch (err) {
      showToast(err.message || 'Failed to delete settlement record', 'error');
    }
  }, [showToast, loadSettlements]);

  const handleExportCsv = useCallback(() => {
    if (settlements.length === 0) {
      showToast('No settlements to export', 'error');
      return;
    }
    const header = 'Date,Driver,Delivered Stops,Distance (km),Expected COD,Collected COD,Driver Payout,Net Remittance,Status,Notes,Created At\n';
    const rows = settlements.map((s) => {
      const escapeCsv = (val) => `"${String(val ?? '').replace(/"/g, '""')}"`;
      return [
        escapeCsv(s.settlementDate),
        escapeCsv(s.driverName),
        s.deliveredStops,
        s.distanceKm,
        s.expectedCod,
        s.collectedCod,
        s.driverPayout,
        s.netRemittance,
        escapeCsv(s.status),
        escapeCsv(s.notes),
        escapeCsv(s.createdAt),
      ].join(',');
    }).join('\n');

    const blob = new Blob([header + rows], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    const dateStr = new Date().toISOString().split('T')[0];
    link.download = `shift-settlements-${dateStr}.csv`;
    link.click();
    URL.revokeObjectURL(url);
    showToast('CSV downloaded', 'success');
  }, [settlements, showToast]);

  const kpiCards = useMemo(() => {
    if (!localReport) return null;
    const { codReport, payoutReport } = localReport;
    return {
      totalCollectedCod: codReport.fleetKpis.totalCollectedCod,
      totalDriverPayouts: payoutReport.totals.totalFleetPayout,
      netRemittance: codReport.fleetKpis.totalCollectedCod - payoutReport.totals.totalFleetPayout,
    };
  }, [localReport]);

  if (!isOpen) {
    return (
      <button
        onClick={() => setIsOpen(true)}
        disabled={!hasRoute}
        className={`inline-flex items-center gap-2 px-3 py-1.5 rounded-lg text-xs font-medium transition-all ${
          hasRoute
            ? 'bg-indigo-600 hover:bg-indigo-500 text-white'
            : 'bg-slate-700 text-slate-500 cursor-not-allowed'
        }`}
        title={hasRoute ? 'Open Shift Settlements DB' : 'No active route or drivers'}
      >
        <Calculator className="w-3.5 h-3.5" />
        Shift Settlements DB
        {settlements.length > 0 && (
          <span className="px-1.5 py-0.5 text-[10px] font-bold bg-emerald-500/20 text-emerald-400 rounded-full">
            {settlements.length}
          </span>
        )}
      </button>
    );
  }

  return (
    <div className="fixed inset-0 z-[1000] flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm animate-fade-in">
      <div className="w-full max-w-6xl max-h-[85vh] bg-slate-900 rounded-2xl border border-slate-700 shadow-2xl flex flex-col overflow-hidden animate-slide-up">
        <div className="flex items-center justify-between p-4 border-b border-slate-700 bg-slate-950/50 sticky top-0 z-10">
          <h2 className="text-lg font-semibold text-white flex items-center gap-2">
            <Calculator className="w-5 h-5 text-indigo-400" />
            Shift Settlements DB
          </h2>
          <button onClick={() => setIsOpen(false)} className="p-2 rounded-lg hover:bg-slate-800 text-slate-400 hover:text-white transition-colors">
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-4 border-b border-slate-700 bg-slate-950/30 space-y-3">
          {/* KPI Cards */}
          {kpiCards && (
            <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
              <div className="bg-slate-800/50 rounded-lg p-4 border border-slate-700">
                <div className="flex items-center gap-2 text-slate-400 text-sm">
                  <DollarSign className="w-4 h-4 text-emerald-400" />
                  <span>Total Collected COD</span>
                </div>
                <div className="text-2xl font-bold text-emerald-400 mt-1">
                  {formatCurrency(kpiCards.totalCollectedCod)}
                </div>
              </div>
              <div className="bg-slate-800/50 rounded-lg p-4 border border-slate-700">
                <div className="flex items-center gap-2 text-slate-400 text-sm">
                  <Truck className="w-4 h-4 text-sky-400" />
                  <span>Total Driver Payouts</span>
                </div>
                <div className="text-2xl font-bold text-sky-400 mt-1">
                  {formatCurrency(kpiCards.totalDriverPayouts)}
                </div>
              </div>
              <div className="bg-slate-800/50 rounded-lg p-4 border border-slate-700">
                <div className="flex items-center gap-2 text-slate-400 text-sm">
                  <ArrowRightLeft className="w-4 h-4 text-amber-400" />
                  <span>Net Remittance (COD - Payout)</span>
                </div>
                <div className={`text-2xl font-bold mt-1 ${kpiCards.netRemittance >= 0 ? 'text-emerald-400' : 'text-rose-400'}`}>
                  {formatCurrency(kpiCards.netRemittance)}
                </div>
              </div>
            </div>
          )}

          <div className="flex flex-wrap items-center gap-3">
            <button
              onClick={handleRecordSettlements}
              disabled={saving || !hasRoute || !localReport}
              className="px-4 py-2 bg-indigo-600 hover:bg-indigo-500 disabled:bg-slate-700 disabled:cursor-not-allowed text-white font-medium rounded-lg transition-colors flex items-center gap-2"
            >
              <Database className={`w-4 h-4 ${saving ? 'animate-spin' : ''}`} />
              {saving ? 'Recording...' : 'Record Shift Settlements to DB'}
            </button>
            <div className="flex-1" />
            <button
              onClick={handleExportCsv}
              disabled={settlements.length === 0}
              className="px-3 py-2 bg-slate-700 hover:bg-slate-600 disabled:bg-slate-800 disabled:cursor-not-allowed text-white text-sm rounded-lg transition-colors flex items-center gap-1"
            >
              <Download className="w-4 h-4" />
              Download CSV
            </button>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <div className="flex gap-1 bg-slate-800 rounded-lg p-1">
              {['all', 'pending', 'reconciled', 'discrepancy'].map((st) => (
                <button
                  key={st}
                  onClick={() => setFilterStatus(st)}
                  className={`px-3 py-1.5 text-sm rounded-md transition-colors ${
                    filterStatus === st
                      ? 'bg-indigo-600 text-white'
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
                placeholder="Search driver, notes..."
                className="w-full pl-10 pr-4 py-2 bg-slate-800 border border-slate-600 rounded-lg text-white placeholder-slate-500 focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:border-transparent"
              />
            </div>
          </div>
        </div>

        <div className="flex-1 overflow-hidden">
          {loading ? (
            <div className="flex items-center justify-center h-64">
              <Loader2 className="w-8 h-8 animate-spin text-indigo-400" />
            </div>
          ) : settlements.length === 0 ? (
            <div className="flex flex-col items-center justify-center h-64 text-slate-500 gap-3">
              <Database className="w-12 h-12 opacity-30" />
              <p>No settlement records in database</p>
              <p className="text-sm">Record shift settlements from active routes</p>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="bg-slate-950/50 border-b border-slate-700 text-left text-xs font-semibold text-slate-400 uppercase tracking-wider">
                    <th className="p-3">Date</th>
                    <th className="p-3">Driver</th>
                    <th className="p-3">Delivered</th>
                    <th className="p-3">Distance (km)</th>
                    <th className="p-3">Expected COD</th>
                    <th className="p-3">Collected COD</th>
                    <th className="p-3">Driver Payout</th>
                    <th className="p-3">Net Remittance</th>
                    <th className="p-3">Status</th>
                    <th className="p-3">Notes</th>
                    <th className="p-3">Created</th>
                    <th className="p-3 w-[50px]"></th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-800">
                  {settlements.map((s) => (
                    <tr key={s.id} className="hover:bg-slate-800/50 transition-colors">
                      <td className="p-3 text-slate-300 whitespace-nowrap text-xs">
                        {s.settlementDate ? new Date(s.settlementDate).toLocaleDateString() : '—'}
                      </td>
                      <td className="p-3 text-slate-200 font-medium">{s.driverName}</td>
                      <td className="p-3 text-slate-300">{s.deliveredStops}</td>
                      <td className="p-3 text-slate-300">{s.distanceKm}</td>
                      <td className="p-3 text-slate-300">{formatCurrency(s.expectedCod)}</td>
                      <td className="p-3 text-emerald-400 font-medium">{formatCurrency(s.collectedCod)}</td>
                      <td className="p-3 text-sky-400 font-medium">{formatCurrency(s.driverPayout)}</td>
                      <td className={`p-3 font-medium ${s.netRemittance >= 0 ? 'text-emerald-400' : 'text-rose-400'}`}>
                        {formatCurrency(s.netRemittance)}
                      </td>
                      <td className="p-3">
                        <select
                          value={s.status}
                          onChange={(e) => handleStatusChange(s.id, e.target.value)}
                          className={`inline-flex items-center gap-1.5 px-2 py-0.5 rounded-full text-xs font-medium ${STATUS_COLORS[s.status] || STATUS_COLORS.pending} bg-transparent border-none appearance-none cursor-pointer focus:outline-none focus:ring-1 focus:ring-indigo-500`}
                        >
                          <option value="pending">Pending</option>
                          <option value="reconciled">Reconciled</option>
                          <option value="discrepancy">Discrepancy</option>
                        </select>
                      </td>
                      <td className="p-3 text-slate-400 text-xs max-w-[150px] truncate" title={s.notes}>
                        {s.notes || '—'}
                      </td>
                      <td className="p-3 text-slate-500 whitespace-nowrap text-xs">
                        {s.createdAt ? new Date(s.createdAt).toLocaleDateString() : '—'}
                      </td>
                      <td className="p-3">
                        <button
                          onClick={() => handleDelete(s.id)}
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