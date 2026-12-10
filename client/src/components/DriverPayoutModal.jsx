import { useState, useEffect, useCallback, useMemo } from 'react';
import {
  XCircle,
  DollarSign,
  Truck,
  Clock,
  AlertTriangle,
  Download,
  Copy,
  Calculator,
} from 'lucide-react';
import { calculateDriverPayouts, exportDriverPayoutsCsv, DEFAULT_PAYOUT_RATES } from '../utils/driverPayouts';

const STORAGE_KEY = 'dro_delivery_status_v1';

function loadStatusMap() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    return raw ? JSON.parse(raw) : {};
  } catch {
    return {};
  }
}

function formatCurrency(amount) {
  return `₹${amount.toLocaleString()}`;
}

function formatMinutes(min) {
  const h = Math.floor(min / 60);
  const m = min % 60;
  return h > 0 ? `${h}h ${m}m` : `${m}m`;
}

export default function DriverPayoutModal({ driverRoutes, drivers }) {
  const [isOpen, setIsOpen] = useState(false);
  const [report, setReport] = useState(null);
  const [copied, setCopied] = useState(false);
  const [rates, setRates] = useState({ ...DEFAULT_PAYOUT_RATES });

  const hasRoute = driverRoutes && driverRoutes.length > 0;

  const rebuildReport = useCallback(() => {
    const statusMap = loadStatusMap();
    const newReport = calculateDriverPayouts(driverRoutes, drivers, statusMap, rates);
    setReport(newReport);
  }, [driverRoutes, drivers, rates]);

  useEffect(() => {
    if (isOpen) {
      rebuildReport();
    }
  }, [isOpen, rebuildReport]);

  useEffect(() => {
    const handleStorage = (e) => {
      if (e.key === STORAGE_KEY && isOpen) {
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

  const handleRateChange = (field, value) => {
    const num = Math.max(0, Number(value) || 0);
    setRates((prev) => ({ ...prev, [field]: num }));
  };

  const handleCopySummary = () => {
    if (!report) return;
    const lines = [
      'Driver Payout Summary',
      `Date: ${new Date().toLocaleDateString()}`,
      '',
      `Total Fleet Payout: ${formatCurrency(report.totals.totalFleetPayout)}`,
      `Total Base Pay: ${formatCurrency(report.totals.totalBasePay)}`,
      `Total Delivery Bonuses: ${formatCurrency(report.totals.totalDeliveryBonuses)}`,
      `Total Distance Allowance: ${formatCurrency(report.totals.totalDistanceAllowance)}`,
      `Total Overtime Pay: ${formatCurrency(report.totals.totalOvertimePay)}`,
      `Avg Payout/Driver: ${formatCurrency(report.totals.avgPayoutPerDriver)}`,
      '',
      'Per Driver:',
    ];
    report.driverPayouts.forEach((d) => {
      lines.push(
        `${d.driverName}: ${formatCurrency(d.totalPayout)} (Base: ${formatCurrency(d.basePay)}, Bonus: ${formatCurrency(d.deliveryBonus)}, Distance: ${formatCurrency(d.distanceAllowance)}, OT: ${formatCurrency(d.overtimePay)})`
      );
    });
    navigator.clipboard.writeText(lines.join('\n'));
    setCopied(true);
    setTimeout(() => setCopied(false), 1500);
  };

  const handleDownloadCsv = () => {
    if (!report) return;
    exportDriverPayoutsCsv(report);
  };

  if (!hasRoute) return null;

  const totalOvertimeDrivers = report?.driverPayouts?.filter((d) => d.overtimeMin > 0).length ?? 0;
  const totalDelivered = report?.driverPayouts?.reduce((sum, d) => sum + d.deliveredStops, 0) ?? 0;
  const totalAssigned = report?.driverPayouts?.reduce((sum, d) => sum + d.assignedStops, 0) ?? 0;

  return (
    <>
      <button
        type="button"
        onClick={() => setIsOpen(true)}
        className="inline-flex items-center gap-1.5 rounded-lg border border-violet-500/40 bg-violet-500/10 px-3 py-1.5 text-xs font-semibold text-violet-300 hover:bg-violet-500/20 transition-colors cursor-pointer"
      >
        <Calculator className="w-3.5 h-3.5" />
        Driver Payout
      </button>

      {isOpen && (
        <div className="fixed inset-0 z-[1000] flex items-center justify-center p-4 bg-slate-950/80 backdrop-blur-sm animate-fade-in">
          <div
            className="w-full max-w-5xl max-h-[90vh] overflow-y-auto rounded-2xl border border-slate-700 bg-slate-900 animate-slide-down"
            style={{ minWidth: '840px' }}
          >
            {/* Header */}
            <div className="sticky top-0 z-10 flex items-center justify-between border-b border-slate-800 bg-slate-950/95 backdrop-blur px-5 py-4 rounded-t-2xl">
              <div className="flex items-center gap-2.5">
                <div className="w-8 h-8 rounded-lg bg-violet-500/20 flex items-center justify-center">
                  <Calculator className="w-4 h-4 text-violet-400" />
                </div>
                <div>
                  <h2 className="text-sm font-bold text-slate-100">Driver Shift Payout, Overtime &amp; Delivery Incentive Calculator</h2>
                  <p className="text-[11px] text-slate-400">Base pay + per-delivery bonus + km allowance + overtime</p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setIsOpen(false)}
                className="rounded-lg p-1.5 text-slate-400 hover:text-slate-200 hover:bg-slate-800 transition-colors"
              >
                <XCircle className="w-5 h-5" />
              </button>
            </div>

            {/* Rate Inputs */}
            <div className="px-5 py-3 border-b border-slate-800 bg-slate-950/50">
              <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-400 mb-3">Payout Rate Settings</h3>
              <div className="grid grid-cols-2 gap-3 sm:grid-cols-5">
                <RateInput
                  label="Base Shift Pay"
                  value={rates.baseShiftPay}
                  onChange={(v) => handleRateChange('baseShiftPay', v)}
                  icon={<DollarSign className="w-4 h-4" />}
                />
                <RateInput
                  label="Per Delivery Bonus"
                  value={rates.perDeliveredBonus}
                  onChange={(v) => handleRateChange('perDeliveredBonus', v)}
                  icon={<Truck className="w-4 h-4" />}
                />
                <RateInput
                  label="Per Km Allowance"
                  value={rates.perKmAllowance}
                  onChange={(v) => handleRateChange('perKmAllowance', v)}
                  icon={<Clock className="w-4 h-4" />}
                />
                <RateInput
                  label="OT Hourly Rate"
                  value={rates.overtimeHourlyRate}
                  onChange={(v) => handleRateChange('overtimeHourlyRate', v)}
                  icon={<AlertTriangle className="w-4 h-4" />}
                />
                <RateInput
                  label="Std Shift Hours"
                  value={rates.standardShiftHours}
                  onChange={(v) => handleRateChange('standardShiftHours', v)}
                  icon={<Clock className="w-4 h-4" />}
                />
              </div>
            </div>

            {/* KPI Cards */}
            <div className="p-5 grid grid-cols-2 gap-3 sm:grid-cols-6">
              <KpiCard
                icon={<DollarSign className="w-5 h-5 text-violet-400" />}
                label="Total Fleet Payout"
                value={formatCurrency(report?.totals?.totalFleetPayout ?? 0)}
                color="violet"
              />
              <KpiCard
                icon={<DollarSign className="w-5 h-5 text-emerald-400" />}
                label="Total Base Pay"
                value={formatCurrency(report?.totals?.totalBasePay ?? 0)}
                color="emerald"
              />
              <KpiCard
                icon={<Truck className="w-5 h-5 text-sky-400" />}
                label="Delivery Bonuses"
                value={formatCurrency(report?.totals?.totalDeliveryBonuses ?? 0)}
                color="sky"
              />
              <KpiCard
                icon={<Clock className="w-5 h-5 text-amber-400" />}
                label="Distance Allowance"
                value={formatCurrency(report?.totals?.totalDistanceAllowance ?? 0)}
                color="amber"
              />
              <KpiCard
                icon={<AlertTriangle className="w-5 h-5 text-rose-400" />}
                label="Overtime Pay"
                value={formatCurrency(report?.totals?.totalOvertimePay ?? 0)}
                color="rose"
              />
              <KpiCard
                icon={<Calculator className="w-5 h-5 text-indigo-400" />}
                label="Avg / Driver"
                value={formatCurrency(report?.totals?.avgPayoutPerDriver ?? 0)}
                color="indigo"
              />
            </div>

            {/* Summary Pills */}
            <div className="px-5 pb-3 flex flex-wrap items-center gap-2">
              <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-500/40 bg-emerald-500/10 px-3 py-1.5 text-xs font-bold text-emerald-300">
                <Truck className="w-3.5 h-3.5" />
                {totalDelivered}/{totalAssigned} Delivered
              </span>
              {totalOvertimeDrivers > 0 && (
                <span className="inline-flex items-center gap-1.5 rounded-full border border-rose-500/40 bg-rose-500/10 px-3 py-1.5 text-xs font-bold text-rose-300">
                  <AlertTriangle className="w-3.5 h-3.5" />
                  {totalOvertimeDrivers} Driver(s) with Overtime
                </span>
              )}
            </div>

            {/* Per-Driver Breakdown */}
            <div className="px-5 pb-5">
              <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-400 mb-3">Per-Driver Payout Breakdown</h3>
              <div className="rounded-xl border border-slate-800 bg-slate-950/50 overflow-hidden">
                <table className="w-full text-sm">
                  <thead>
                    <tr className="bg-slate-900/80 border-b border-slate-800 text-left text-[11px] font-semibold text-slate-400 uppercase tracking-wider">
                      <th className="px-4 py-2.5">Driver</th>
                      <th className="px-4 py-2.5 text-center">Assigned</th>
                      <th className="px-4 py-2.5 text-center">Delivered</th>
                      <th className="px-4 py-2.5 text-center">Distance</th>
                      <th className="px-4 py-2.5 text-center">Est. Shift</th>
                      <th className="px-4 py-2.5 text-center">Overtime</th>
                      <th className="px-4 py-2.5 text-right pr-4">Base Pay</th>
                      <th className="px-4 py-2.5 text-right pr-4">Bonus</th>
                      <th className="px-4 py-2.5 text-right pr-4">Distance</th>
                      <th className="px-4 py-2.5 text-right pr-4">OT Pay</th>
                      <th className="px-4 py-2.5 text-right pr-4 font-bold">Total</th>
                    </tr>
                  </thead>
                  <tbody>
                    {report?.driverPayouts?.map((d) => (
                      <tr key={d.driverIndex} className="border-b border-slate-800/50 hover:bg-slate-900/50">
                        <td className="px-4 py-3 font-medium text-slate-100">{d.driverName}</td>
                        <td className="px-4 py-3 text-center text-slate-300">{d.assignedStops}</td>
                        <td className="px-4 py-3 text-center text-emerald-400 font-semibold">{d.deliveredStops}</td>
                        <td className="px-4 py-3 text-center text-slate-300">{d.distanceKm.toFixed(1)} km</td>
                        <td className="px-4 py-3 text-center font-mono text-slate-300">{formatMinutes(d.estShiftMin)}</td>
                        <td className="px-4 py-3 text-center font-mono text-slate-300">
                          {d.overtimeMin > 0
                            ? <span className="text-rose-400 font-semibold">{formatMinutes(d.overtimeMin)}</span>
                            : <span className="text-slate-500">—</span>
                          }
                        </td>
                        <td className="px-4 py-3 text-right pr-4 text-slate-300 font-medium">{formatCurrency(d.basePay)}</td>
                        <td className="px-4 py-3 text-right pr-4 text-emerald-300 font-medium">{formatCurrency(d.deliveryBonus)}</td>
                        <td className="px-4 py-3 text-right pr-4 text-sky-300 font-medium">{formatCurrency(d.distanceAllowance)}</td>
                        <td className="px-4 py-3 text-right pr-4 text-rose-300 font-medium">{formatCurrency(d.overtimePay)}</td>
                        <td className="px-4 py-3 text-right pr-4 font-bold text-violet-200">{formatCurrency(d.totalPayout)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>

            {/* Actions */}
            <div className="sticky bottom-0 z-10 border-t border-slate-800 bg-slate-950/95 backdrop-blur px-5 py-4 rounded-b-2xl flex flex-wrap items-center justify-end gap-2">
              <button
                type="button"
                onClick={handleCopySummary}
                className="inline-flex items-center gap-1.5 rounded-lg border border-sky-500/40 bg-sky-500/10 px-3 py-1.5 text-xs font-semibold text-sky-300 hover:bg-sky-500/20 transition-colors cursor-pointer"
              >
                <Copy className="w-3.5 h-3.5" />
                {copied ? 'Copied!' : 'Copy Summary'}
              </button>
              <button
                type="button"
                onClick={handleDownloadCsv}
                className="inline-flex items-center gap-1.5 rounded-lg border border-violet-500/40 bg-violet-500/10 px-3 py-1.5 text-xs font-semibold text-violet-300 hover:bg-violet-500/20 transition-colors cursor-pointer"
              >
                <Download className="w-3.5 h-3.5" />
                Download CSV
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}

function RateInput({ label, value, onChange, icon }) {
  return (
    <div className="flex flex-col gap-1.5">
      <label className="flex items-center gap-1.5 text-[10px] font-semibold uppercase tracking-wider text-slate-400">
        {icon}
        {label}
      </label>
      <input
        type="number"
        min="0"
        step="1"
        value={value}
        onChange={(e) => onChange(e.target.value)}
        className="w-full rounded-lg border border-slate-700 bg-slate-900 px-3 py-2 text-sm font-mono text-slate-100 placeholder-slate-500 focus:border-violet-500 focus:outline-none focus:ring-1 focus:ring-violet-500"
      />
    </div>
  );
}

function KpiCard({ icon, label, value, color }) {
  const colors = {
    violet: 'bg-violet-500/10 border-violet-500/30 text-violet-300',
    emerald: 'bg-emerald-500/10 border-emerald-500/30 text-emerald-300',
    sky: 'bg-sky-500/10 border-sky-500/30 text-sky-300',
    amber: 'bg-amber-500/10 border-amber-500/30 text-amber-300',
    rose: 'bg-rose-500/10 border-rose-500/30 text-rose-300',
    indigo: 'bg-indigo-500/10 border-indigo-500/30 text-indigo-300',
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