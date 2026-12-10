import { useState, useEffect, useCallback } from 'react';
import {
  XCircle,
  Copy,
  Printer,
  AlertTriangle,
  CheckCircle2,
  Info,
  AlertCircle,
  Truck,
  Flag,
  DollarSign,
  CreditCard,
  Zap,
  Smartphone,
  Target,
  BarChart2,
  Users,
  Clock,
  MapPin,
  TrendingUp,
} from 'lucide-react';
import { buildOperationsExecutiveSummary, formatExecutiveBriefingText } from '../utils/operationsCommandSummary';

const STATUS_KEY = 'dro_delivery_status_v1';
const COD_KEY = 'dro_cod_ledger_v1';

function loadStatusMap() {
  try {
    const raw = localStorage.getItem(STATUS_KEY);
    return raw ? JSON.parse(raw) : {};
  } catch {
    return {};
  }
}

function loadCodMap() {
  try {
    const raw = localStorage.getItem(COD_KEY);
    return raw ? JSON.parse(raw) : {};
  } catch {
    return {};
  }
}

function formatCurrency(amount) {
  return `₹${amount.toLocaleString()}`;
}

function HealthGradePill({ grade }) {
  const styles = {
    A: 'bg-emerald-500/20 text-emerald-300 border-emerald-500/40',
    B: 'bg-sky-500/20 text-sky-300 border-sky-500/40',
    C: 'bg-amber-500/20 text-amber-300 border-amber-500/40',
    Attention: 'bg-rose-500/20 text-rose-300 border-rose-500/40',
  };
  return (
    <span className={`inline-flex items-center justify-center rounded-full border px-3 py-1 text-xs font-bold ${styles[grade] || styles.Attention}`}>
      {grade}
    </span>
  );
}

function AlertItem({ alert, index }) {
  const icons = {
    critical: <AlertCircle className="w-4 h-4 text-rose-400" />,
    warning: <AlertTriangle className="w-4 h-4 text-amber-400" />,
    info: <Info className="w-4 h-4 text-sky-400" />,
    healthy: <CheckCircle2 className="w-4 h-4 text-emerald-400" />,
  };
  const borders = {
    critical: 'border-rose-500/40 bg-rose-500/10 text-rose-300',
    warning: 'border-amber-500/40 bg-amber-500/10 text-amber-300',
    info: 'border-sky-500/40 bg-sky-500/10 text-sky-300',
    healthy: 'border-emerald-500/40 bg-emerald-500/10 text-emerald-300',
  };
  const Icon = icons[alert.type] || Info;
  return (
    <div key={index} className={`rounded-lg border p-3 flex items-start gap-3 ${borders[alert.type]}`}>
      <Icon className="shrink-0 mt-0.5" />
      <span className="text-sm">{alert.message}</span>
    </div>
  );
}

export default function OperationsCommandModal({ depot, driverRoutes, drivers }) {
  const [isOpen, setIsOpen] = useState(false);
  const [summary, setSummary] = useState(null);
  const [copied, setCopied] = useState(false);

  const hasRoute = driverRoutes && driverRoutes.length > 0;

  const rebuildSummary = useCallback(() => {
    const statusMap = loadStatusMap();
    const codMap = loadCodMap();
    const newSummary = buildOperationsExecutiveSummary(depot, driverRoutes, drivers, statusMap, codMap);
    setSummary(newSummary);
  }, [depot, driverRoutes, drivers]);

  useEffect(() => {
    if (isOpen) {
      rebuildSummary();
    }
  }, [isOpen, rebuildSummary]);

  useEffect(() => {
    const handleStorage = (e) => {
      if ((e.key === STATUS_KEY || e.key === COD_KEY) && isOpen) {
        rebuildSummary();
      }
    };
    window.addEventListener('storage', handleStorage);
    window.addEventListener('focus', rebuildSummary);
    return () => {
      window.removeEventListener('storage', handleStorage);
      window.removeEventListener('focus', rebuildSummary);
    };
  }, [isOpen, rebuildSummary]);

  const handleCopyBrief = () => {
    if (!summary) return;
    const text = formatExecutiveBriefingText(summary);
    navigator.clipboard.writeText(text);
    setCopied(true);
    setTimeout(() => setCopied(false), 1500);
  };

  const handlePrint = () => {
    window.print();
  };

  const healthIndex = summary?.healthIndex ?? 100;
  const healthGrade = summary?.healthGrade ?? 'A';

  const getHealthColor = (index) => {
    if (index >= 90) return 'text-emerald-400';
    if (index >= 75) return 'text-sky-400';
    if (index >= 60) return 'text-amber-400';
    return 'text-rose-400';
  };

  if (!hasRoute) return null;

  return (
    <>
      <button
        type="button"
        onClick={() => setIsOpen(true)}
        className={`inline-flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-semibold transition-colors cursor-pointer ${
          healthIndex >= 90
            ? 'border-emerald-500/40 bg-emerald-500/10 text-emerald-300 hover:bg-emerald-500/20'
            : healthIndex >= 75
            ? 'border-sky-500/40 bg-sky-500/10 text-sky-300 hover:bg-sky-500/20'
            : healthIndex >= 60
            ? 'border-amber-500/40 bg-amber-500/10 text-amber-300 hover:bg-amber-500/20'
            : 'border-rose-500/40 bg-rose-500/10 text-rose-300 hover:bg-rose-500/20'
        }`}
      >
        <Target className="w-3.5 h-3.5" />
        Command Center
        <HealthGradePill grade={healthGrade} />
      </button>

      {isOpen && (
        <div className="fixed inset-0 z-[1000] flex items-center justify-center p-4 bg-slate-950/80 backdrop-blur-sm animate-fade-in">
          <div
            className="w-full max-w-6xl max-h-[90vh] overflow-y-auto rounded-2xl border border-slate-700 bg-slate-900 animate-slide-down"
            style={{ minWidth: '960px' }}
          >
            {/* Header */}
            <div className="sticky top-0 z-10 flex items-center justify-between border-b border-slate-800 bg-slate-950/95 backdrop-blur px-5 py-4 rounded-t-2xl">
              <div className="flex items-center gap-2.5">
                <div className="w-8 h-8 rounded-lg bg-violet-500/20 flex items-center justify-center">
                  <Target className="w-4 h-4 text-violet-400" />
                </div>
                <div>
                  <h2 className="text-sm font-bold text-slate-100">Operations Command Center &amp; Executive Dispatch Scorecard</h2>
                  <p className="text-[11px] text-slate-400">Real-time operational health across fulfillment, priority SLA, unit economics &amp; COD reconciliation</p>
                </div>
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={handlePrint}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-slate-700 bg-slate-900 hover:bg-slate-800 px-3 py-1.5 text-xs font-medium text-slate-200 transition-colors cursor-pointer"
                >
                  <Printer className="w-3.5 h-3.5" />
                  Print Briefing
                </button>
                <button
                  type="button"
                  onClick={handleCopyBrief}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-violet-500/40 bg-violet-500/10 px-3 py-1.5 text-xs font-semibold text-violet-300 hover:bg-violet-500/20 transition-colors cursor-pointer"
                >
                  <Copy className="w-3.5 h-3.5" />
                  {copied ? 'Copied!' : 'Copy Executive Brief'}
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

            {/* Health Banner */}
            <div className="p-5 bg-gradient-to-r from-slate-950 to-slate-900 border-b border-slate-800">
              <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
                <div className="flex items-center gap-4">
                  <div className={`w-20 h-20 rounded-2xl flex items-center justify-center bg-slate-950/80 border ${getHealthColor(healthIndex)}/30`}>
                    <span className={`text-3xl font-bold ${getHealthColor(healthIndex)}`}>
                      {healthIndex}
                    </span>
                  </div>
                  <div>
                    <h3 className="text-lg font-bold text-slate-100">Dispatch Health Index</h3>
                    <p className="text-[11px] text-slate-400">Weighted score across completion, failure rate, priority SLA &amp; COD reconciliation</p>
                    <div className="flex items-center gap-3 mt-2">
                      <HealthGradePill grade={healthGrade} />
                      <span className="text-xs text-slate-500">Grade threshold: A ≥90 · B ≥75 · C ≥60 · Attention &lt;60</span>
                    </div>
                  </div>
                </div>
                <div className="w-full sm:w-auto rounded-xl bg-slate-950/80 border border-slate-800 p-4 text-right">
                  <div className="text-[10px] font-semibold uppercase tracking-wider text-slate-400 mb-1">Last Updated</div>
                  <div className="font-mono text-sm text-slate-200">{new Date().toLocaleTimeString()}</div>
                </div>
              </div>
            </div>

            {/* Four Pillar KPI Cards */}
            <div className="p-5 grid grid-cols-2 gap-3 sm:grid-cols-4">
              <PillarCard
                icon={<CheckCircle2 className="w-5 h-5 text-emerald-400" />}
                label="Fulfillment Progress"
                color="emerald"
                items={[
                  { label: 'Total Stops', value: summary?.fulfillment?.totalStops ?? 0 },
                  { label: 'Delivered', value: summary?.fulfillment?.deliveredCount ?? 0, highlight: 'emerald' },
                  { label: 'In Transit', value: summary?.fulfillment?.inTransitCount ?? 0, highlight: 'sky' },
                  { label: 'Failed', value: summary?.fulfillment?.failedCount ?? 0, highlight: 'rose' },
                  { label: 'Pending', value: summary?.fulfillment?.pendingCount ?? 0, highlight: 'amber' },
                  { label: 'Completion', value: `${summary?.fulfillment?.completionPct ?? 100}%`, highlight: 'emerald' },
                ]}
              />
              <PillarCard
                icon={<Flag className="w-5 h-5 text-violet-400" />}
                label="Priority SLA Posture"
                color="violet"
                items={[
                  { label: 'Priority Stops', value: summary?.prioritySla?.priorityTotal ?? 0 },
                  { label: 'Delivered', value: summary?.prioritySla?.priorityDelivered ?? 0, highlight: 'emerald' },
                  { label: 'Open Alerts', value: summary?.prioritySla?.priorityOpenAlerts ?? 0, highlight: summary?.prioritySla?.priorityOpenAlerts > 0 ? 'rose' : 'emerald' },
                ]}
              />
              <PillarCard
                icon={<DollarSign className="w-5 h-5 text-amber-400" />}
                label="Fleet Unit Economics"
                color="amber"
                items={[
                  { label: 'Total Distance', value: `${summary?.unitEconomics?.totalDistanceKm?.toFixed(1) ?? 0} km` },
                  { label: 'Est. Fleet Cost', value: formatCurrency(summary?.unitEconomics?.estimatedFleetCost ?? 0) },
                  { label: 'Cost per Stop', value: formatCurrency(summary?.unitEconomics?.costPerStop ?? 0) },
                  { label: 'Avg Stops/Driver', value: summary?.unitEconomics?.avgStopsPerDriver?.toFixed(1) ?? 0 },
                ]}
              />
              <PillarCard
                icon={<CreditCard className="w-5 h-5 text-sky-400" />}
                label="COD Reconciliation"
                color="sky"
                items={[
                  { label: 'Expected COD', value: formatCurrency(summary?.codSettlement?.expectedCod ?? 0) },
                  { label: 'Collected COD', value: formatCurrency(summary?.codSettlement?.collectedCod ?? 0), highlight: 'emerald' },
                  { label: 'Discrepancy', value: formatCurrency(summary?.codSettlement?.discrepancyCod ?? 0), highlight: summary?.codSettlement?.discrepancyCod > 0 ? 'rose' : 'emerald' },
                ]}
              />
            </div>

            {/* Live Action Items & Alerts */}
            <div className="px-5 pb-3">
              <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-400 mb-3 flex items-center gap-2">
                <AlertTriangle className="w-4 h-4 text-amber-400" />
                Live Action Items &amp; Alerts
              </h3>
              <div className="space-y-2">
                {summary?.alerts?.map((alert, i) => (
                  <AlertItem key={i} alert={alert} index={i} />
                ))}
              </div>
            </div>

            {/* Driver Operations Matrix */}
            <div className="px-5 pb-5">
              <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-400 mb-3 flex items-center gap-2">
                <Users className="w-4 h-4 text-violet-400" />
                Driver Operations Matrix
              </h3>
              <div className="rounded-xl border border-slate-800 bg-slate-950/50 overflow-hidden">
                <table className="w-full text-sm">
                  <thead>
                    <tr className="bg-slate-900/80 border-b border-slate-800 text-left text-[11px] font-semibold text-slate-400 uppercase tracking-wider">
                      <th className="px-4 py-2.5">Driver</th>
                      <th className="px-4 py-2.5 text-center">Assigned</th>
                      <th className="px-4 py-2.5 text-center">Delivered</th>
                      <th className="px-4 py-2.5 text-center">Failed</th>
                      <th className="px-4 py-2.5 text-center">Distance</th>
                      <th className="px-4 py-2.5 text-right pr-4">Est. Cost</th>
                      <th className="px-4 py-2.5 text-right pr-4">COD Collected</th>
                      <th className="px-4 py-2.5 text-right pr-4">Discrepancy</th>
                    </tr>
                  </thead>
                  <tbody>
                    {summary?.driverMatrix?.map((d) => (
                      <tr key={d.driverIndex} className="border-b border-slate-800/50 hover:bg-slate-900/50">
                        <td className="px-4 py-3 font-medium text-slate-100">{d.driverName}</td>
                        <td className="px-4 py-3 text-center text-slate-300">{d.assignedStops}</td>
                        <td className="px-4 py-3 text-center text-emerald-400 font-semibold">{d.deliveredCount}</td>
                        <td className="px-4 py-3 text-center text-rose-400 font-semibold">{d.failedCount}</td>
                        <td className="px-4 py-3 text-center font-mono text-slate-300">{d.distanceKm.toFixed(1)} km</td>
                        <td className="px-4 py-3 text-right pr-4 font-medium text-slate-300">{formatCurrency(d.estimatedCost)}</td>
                        <td className="px-4 py-3 text-right pr-4 font-medium text-emerald-300">{formatCurrency(d.collectedCod)}</td>
                        <td className="px-4 py-3 text-right pr-4 font-medium">
                          {d.discrepancyCod > 0
                            ? <span className="text-rose-400">{formatCurrency(d.discrepancyCod)}</span>
                            : <span className="text-slate-500">—</span>
                          }
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
                {(!summary?.driverMatrix?.length) && (
                  <div className="p-8 text-center">
                    <Truck className="w-12 h-12 text-slate-700 mx-auto mb-3" />
                    <p className="text-slate-400">No active drivers in this route.</p>
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>
      )}
    </>
  );
}

function PillarCard({ icon, label, color, items }) {
  const colors = {
    emerald: 'bg-emerald-500/10 border-emerald-500/30 text-emerald-300',
    violet: 'bg-violet-500/10 border-violet-500/30 text-violet-300',
    amber: 'bg-amber-500/10 border-amber-500/30 text-amber-300',
    sky: 'bg-sky-500/10 border-sky-500/30 text-sky-300',
  };
  const highlightColors = {
    emerald: 'text-emerald-300',
    sky: 'text-sky-300',
    amber: 'text-amber-300',
    rose: 'text-rose-300',
    violet: 'text-violet-300',
  };
  return (
    <div className={`rounded-xl border p-3 ${colors[color]}`}>
      <div className="flex items-center gap-2 mb-3">
        {icon}
        <span className="text-[10px] font-semibold uppercase tracking-wider">{label}</span>
      </div>
      <div className="space-y-1.5">
        {items.map((item, i) => (
          <div key={i} className="flex justify-between gap-2 text-xs">
            <span className="text-slate-400 truncate">{item.label}</span>
            <span className={`font-mono font-semibold shrink-0 ${item.highlight ? highlightColors[item.highlight] : 'text-slate-200'}`}>
              {item.value}
            </span>
          </div>
        ))}
      </div>
    </div>
  );
}