import { useState, useEffect, useCallback, useMemo } from 'react';
import {
  XCircle,
  DollarSign,
  Truck,
  AlertCircle,
  CheckCircle2,
  Clock,
  CreditCard,
  Smartphone,
  Download,
  RefreshCw,
  Zap,
} from 'lucide-react';
import {
  loadCodLedgerSafe,
  saveCodEntry,
  seedSampleCodAmounts,
  buildCodReconciliation,
  exportCodLedgerCsv,
} from '../utils/codReconciliation';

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

function getPaymentModeIcon(mode) {
  switch (mode) {
    case 'upi':
      return <Smartphone className="w-3.5 h-3.5" />;
    case 'card':
      return <CreditCard className="w-3.5 h-3.5" />;
    default:
      return <Zap className="w-3.5 h-3.5" />;
  }
}

export default function CodLedgerModal({ driverRoutes, drivers }) {
  const [isOpen, setIsOpen] = useState(false);
  const [report, setReport] = useState(null);
  const [codMap, setCodMap] = useState({});
  const [statusMap, setStatusMap] = useState({});

  const hasRoute = driverRoutes && driverRoutes.length > 0;

  const rebuildReport = useCallback(() => {
    const newStatusMap = loadStatusMap();
    const newCodMap = loadCodLedgerSafe();
    setStatusMap(newStatusMap);
    setCodMap(newCodMap);
    const newReport = buildCodReconciliation(driverRoutes, drivers, newStatusMap, newCodMap);
    setReport(newReport);
  }, [driverRoutes, drivers]);

  useEffect(() => {
    if (isOpen) {
      rebuildReport();
    }
  }, [isOpen, rebuildReport]);

  useEffect(() => {
    const handleStorage = (e) => {
      if ((e.key === STATUS_KEY || e.key === 'dro_cod_ledger_v1') && isOpen) {
        rebuildReport();
      }
    };
    window.addEventListener('storage', handleStorage);
    window.addEventListener('focus', rebuildReport);
    return () => {
      window.removeEventListener('storage', handleStorage);
      window.removeEventListener('focus', rebuildReport);
    };
  }, [isOpen, rebuildReport]);

  const handleSeedSample = () => {
    seedSampleCodAmounts(driverRoutes);
    rebuildReport();
  };

  const handleExportCsv = () => {
    if (!report) return;
    exportCodLedgerCsv(report);
  };

  const handleCodAmountChange = (stopId, value) => {
    const num = Math.max(0, Number(value) || 0);
    saveCodEntry(stopId, { codAmount: num });
    rebuildReport();
  };

  const handleCollectedToggle = (stopId, currentCollected) => {
    saveCodEntry(stopId, { collected: !currentCollected, collectedAt: !currentCollected ? new Date().toISOString() : null });
    rebuildReport();
  };

  const handlePaymentModeChange = (stopId, mode) => {
    saveCodEntry(stopId, { paymentMode: mode });
    rebuildReport();
  };

  const discrepancyCount = report?.stopLedgerRows?.filter((r) => r.isDiscrepancy).length ?? 0;

  if (!hasRoute) return null;

  return (
    <>
      <button
        type="button"
        onClick={() => setIsOpen(true)}
        className={`inline-flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-semibold transition-colors cursor-pointer ${
          discrepancyCount > 0
            ? 'border-rose-500/40 bg-rose-500/10 text-rose-300 hover:bg-rose-500/20'
            : 'border-amber-500/40 bg-amber-500/10 text-amber-300 hover:bg-amber-500/20'
        }`}
      >
        <DollarSign className="w-3.5 h-3.5" />
        COD Ledger
        {discrepancyCount > 0 && (
          <span className="inline-flex items-center justify-center rounded-full bg-rose-500 px-1.5 py-0.5 text-[10px] font-bold text-white">
            {discrepancyCount}
          </span>
        )}
      </button>

      {isOpen && (
        <div className="fixed inset-0 z-[1000] flex items-center justify-center p-4 bg-slate-950/80 backdrop-blur-sm animate-fade-in">
          <div
            className="w-full max-w-6xl max-h-[90vh] overflow-y-auto rounded-2xl border border-slate-700 bg-slate-900 animate-slide-down"
            style={{ minWidth: '900px' }}
          >
            {/* Header */}
            <div className="sticky top-0 z-10 flex items-center justify-between border-b border-slate-800 bg-slate-950/95 backdrop-blur px-5 py-4 rounded-t-2xl">
              <div className="flex items-center gap-2.5">
                <div className="w-8 h-8 rounded-lg bg-amber-500/20 flex items-center justify-center">
                  <DollarSign className="w-4 h-4 text-amber-400" />
                </div>
                <div>
                  <h2 className="text-sm font-bold text-slate-100">Cash-on-Delivery Collection &amp; Settlement Ledger</h2>
                  <p className="text-[11px] text-slate-400">Track COD amounts, collection status, and driver settlements</p>
                </div>
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={handleSeedSample}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-slate-700 bg-slate-900 hover:bg-slate-800 px-3 py-1.5 text-xs font-medium text-slate-200 transition-colors cursor-pointer"
                >
                  <RefreshCw className="w-3.5 h-3.5" />
                  Seed Sample CODs
                </button>
                <button
                  type="button"
                  onClick={handleExportCsv}
                  disabled={!report?.stopLedgerRows?.length}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-amber-500/40 bg-amber-500/10 px-3 py-1.5 text-xs font-semibold text-amber-300 hover:bg-amber-500/20 transition-colors cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
                >
                  <Download className="w-3.5 h-3.5" />
                  Export COD CSV
                </button>
                <button
                  type="button"
                  onClick={() => setIsOpen(false)}
                  className="rounded-lg p-1.5 text-slate-400 hover:text-slate-200 hover:bg-slate-800 transition-colors"
                >
                  <XCircle className="w-5 h-5" />
                </button>
              </div>
            </div>

            {/* KPI Cards */}
            <div className="p-5 grid grid-cols-2 gap-3 sm:grid-cols-4">
              <KpiCard
                icon={<DollarSign className="w-5 h-5 text-amber-400" />}
                label="Expected COD"
                value={formatCurrency(report?.fleetKpis?.totalExpectedCod ?? 0)}
                color="amber"
              />
              <KpiCard
                icon={<CheckCircle2 className="w-5 h-5 text-emerald-400" />}
                label="Collected COD"
                value={formatCurrency(report?.fleetKpis?.totalCollectedCod ?? 0)}
                color="emerald"
              />
              <KpiCard
                icon={<Clock className="w-5 h-5 text-sky-400" />}
                label="Pending In-Transit"
                value={formatCurrency(report?.fleetKpis?.pendingInTransitCod ?? 0)}
                color="sky"
              />
              <KpiCard
                icon={<AlertCircle className="w-5 h-5 text-rose-400" />}
                label="Uncollected Discrepancy"
                value={formatCurrency(report?.fleetKpis?.discrepancyCod ?? 0)}
                color="rose"
              />
            </div>

            {/* Payment Mode Breakdown */}
            <div className="px-5 pb-3 flex flex-wrap items-center gap-2">
              <span className="inline-flex items-center gap-1.5 rounded-full border border-slate-700 bg-slate-900/80 px-3 py-1.5 text-xs font-semibold text-slate-300">
                <Zap className="w-3.5 h-3.5 text-amber-400" />
                Cash: {formatCurrency(report?.fleetKpis?.cashCollected ?? 0)}
              </span>
              <span className="inline-flex items-center gap-1.5 rounded-full border border-slate-700 bg-slate-900/80 px-3 py-1.5 text-xs font-semibold text-slate-300">
                <Smartphone className="w-3.5 h-3.5 text-sky-400" />
                UPI: {formatCurrency(report?.fleetKpis?.digitalCollected ?? 0)}
              </span>
            </div>

            {/* Per-Driver Settlement Strip */}
            <div className="px-5 pb-3">
              <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-400 mb-3">Per-Driver Settlement</h3>
              <div className="flex flex-wrap gap-2">
                {report?.driverSettlements?.map((d) => (
                  <DriverSettlementPill key={d.driverIndex} settlement={d} />
                ))}
              </div>
            </div>

            {/* Stop-Level COD Ledger Table */}
            <div className="px-5 pb-5">
              <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-400 mb-3 flex items-center gap-2">
                <Truck className="w-4 h-4 text-amber-400" />
                COD Stop Ledger
                <span className="text-[10px] text-slate-500">({report?.stopLedgerRows?.length ?? 0})</span>
              </h3>
              {report?.stopLedgerRows?.length > 0 ? (
                <div className="rounded-xl border border-slate-800 bg-slate-950/50 overflow-hidden">
                  <table className="w-full text-sm">
                    <thead>
                      <tr className="bg-slate-900/80 border-b border-slate-800 text-left text-[11px] font-semibold text-slate-400 uppercase tracking-wider">
                        <th className="px-4 py-2.5">Stop</th>
                        <th className="px-4 py-2.5">Customer</th>
                        <th className="px-4 py-2.5 text-center">Driver</th>
                        <th className="px-4 py-2.5 text-center">POD Status</th>
                        <th className="px-4 py-2.5 text-center">COD Amount</th>
                        <th className="px-4 py-2.5 text-center">Collected</th>
                        <th className="px-4 py-2.5 text-center">Payment Mode</th>
                        <th className="px-4 py-2.5 text-center">Discrepancy</th>
                      </tr>
                    </thead>
                    <tbody>
                      {report.stopLedgerRows.map((row, i) => (
                        <tr key={i} className={`border-b border-slate-800/50 hover:bg-slate-900/50 ${row.isDiscrepancy ? 'bg-rose-500/5' : ''}`}>
                          <td className="px-4 py-3 font-medium text-slate-100">{row.stopLabel}</td>
                          <td className="px-4 py-3 text-slate-300 max-w-[150px] truncate" title={row.customerName}>
                            {row.customerName || '—'}
                          </td>
                          <td className="px-4 py-3 text-center text-slate-300">{row.driverName}</td>
                          <td className="px-4 py-3 text-center">
                            <PodStatusPill status={row.podStatus} />
                          </td>
                          <td className="px-4 py-3 text-center">
                            <input
                              type="number"
                              min="0"
                              step="1"
                              value={row.codAmount}
                              onChange={(e) => handleCodAmountChange(row.stopId, e.target.value)}
                              className="w-24 text-center rounded border border-slate-700 bg-slate-900 px-2 py-1 text-sm font-mono text-slate-100 focus:border-amber-500 focus:outline-none"
                            />
                          </td>
                          <td className="px-4 py-3 text-center">
                            <label className="inline-flex items-center justify-center cursor-pointer">
                              <input
                                type="checkbox"
                                checked={row.collected}
                                onChange={() => handleCollectedToggle(row.stopId, row.collected)}
                                className="w-4 h-4 rounded border-slate-600 text-amber-500 focus:ring-amber-500 bg-slate-900 border-slate-700"
                              />
                            </label>
                          </td>
                          <td className="px-4 py-3 text-center">
                            <select
                              value={row.paymentMode}
                              onChange={(e) => handlePaymentModeChange(row.stopId, e.target.value)}
                              disabled={!row.collected}
                              className="rounded border border-slate-700 bg-slate-900 px-2 py-1 text-sm text-slate-100 focus:border-amber-500 focus:outline-none disabled:opacity-50 disabled:cursor-not-allowed"
                            >
                              <option value="cash">Cash</option>
                              <option value="upi">UPI</option>
                              <option value="card">Card</option>
                            </select>
                          </td>
                          <td className="px-4 py-3 text-center">
                            {row.isDiscrepancy ? (
                              <span className="inline-flex items-center gap-1 rounded-full border border-rose-500/40 bg-rose-500/10 px-2 py-0.5 text-[10px] font-bold text-rose-300">
                                <AlertCircle className="w-3 h-3" />
                                Discrepancy
                              </span>
                            ) : (
                              <span className="text-[10px] text-slate-500">—</span>
                            )}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              ) : (
                <div className="rounded-xl border border-slate-800 bg-slate-950/50 p-8 text-center">
                  <DollarSign className="w-12 h-12 text-slate-700 mx-auto mb-3" />
                  <p className="text-slate-400">No COD amounts recorded for this route.</p>
                  <p className="text-[11px] text-slate-500 mt-1">Click <span className="font-semibold text-amber-300">Seed Sample CODs</span> to add test data.</p>
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </>
  );
}

function KpiCard({ icon, label, value, color }) {
  const colors = {
    amber: 'bg-amber-500/10 border-amber-500/30 text-amber-300',
    emerald: 'bg-emerald-500/10 border-emerald-500/30 text-emerald-300',
    sky: 'bg-sky-500/10 border-sky-500/30 text-sky-300',
    rose: 'bg-rose-500/10 border-rose-500/30 text-rose-300',
  };
  return (
    <div className={`rounded-xl border p-3 ${colors[color]}`}>
      <div className="flex items-center gap-2 mb-1">
        {icon}
        <span className="text-[10px] font-semibold uppercase tracking-wider">{label}</span>
      </div>
      <div className="text-xl font-bold">{value}</div>
    </div>
  );
}

function DriverSettlementPill({ settlement }) {
  const styles = {
    settled: 'bg-emerald-500/20 text-emerald-300 border-emerald-500/40',
    in_progress: 'bg-sky-500/20 text-sky-300 border-sky-500/40',
    discrepancy: 'bg-rose-500/20 text-rose-300 border-rose-500/40',
  };
  const labels = {
    settled: 'Settled',
    in_progress: 'In Progress',
    discrepancy: 'Discrepancy',
  };
  const icons = {
    settled: CheckCircle2,
    in_progress: Clock,
    discrepancy: AlertCircle,
  };
  const Icon = icons[settlement.settlementStatus] || CheckCircle2;
  return (
    <span className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-xs font-bold ${styles[settlement.settlementStatus]}`}>
      <Icon className="w-3.5 h-3.5" />
      {settlement.driverName}: {labels[settlement.settlementStatus]}
      <span className="ml-1">{formatCurrency(settlement.collectedCod)} / {formatCurrency(settlement.expectedCod)}</span>
    </span>
  );
}

function PodStatusPill({ status }) {
  const styles = {
    pending: 'bg-slate-500/20 text-slate-300 border-slate-500/40',
    in_transit: 'bg-sky-500/20 text-sky-300 border-sky-500/40',
    delivered: 'bg-emerald-500/20 text-emerald-300 border-emerald-500/40',
    failed: 'bg-rose-500/20 text-rose-300 border-rose-500/40',
  };
  const labels = {
    pending: 'Pending',
    in_transit: 'En Route',
    delivered: 'Delivered',
    failed: 'Failed',
  };
  return (
    <span className={`inline-flex items-center justify-center rounded-full border px-2 py-0.5 text-[10px] font-bold ${styles[status]}`}>
      {labels[status] || status}
    </span>
  );
}