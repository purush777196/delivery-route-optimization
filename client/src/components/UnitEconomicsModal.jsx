import { useState, useMemo, useCallback } from 'react';
import {
  DollarSign,
  MapPin,
  Clock,
  Scale,
  TrendingUp,
  TrendingDown,
  Minus,
  ChevronDown,
  ChevronUp,
  XCircle,
  Calculator,
} from 'lucide-react';
import { calculateUnitEconomics } from '../utils/unitEconomics';

export default function UnitEconomicsModal({ driverRoutes, drivers }) {
  const [isOpen, setIsOpen] = useState(false);
  const [costPerKm, setCostPerKm] = useState(12);
  const [fixedDriverCost, setFixedDriverCost] = useState(300);
  const [avgSpeedKmh, setAvgSpeedKmh] = useState(35);
  const [serviceMinutesPerStop, setServiceMinutesPerStop] = useState(5);

  const hasRoute = driverRoutes && driverRoutes.length > 0;

  const economics = useMemo(() => {
    if (!hasRoute) return null;
    return calculateUnitEconomics(driverRoutes, drivers, {
      costPerKm,
      fixedDriverCost,
      avgSpeedKmh,
      serviceMinutesPerStop,
    });
  }, [driverRoutes, drivers, costPerKm, fixedDriverCost, avgSpeedKmh, serviceMinutesPerStop]);

  const handleInputChange = (setter, min = 0) => (e) => {
    const val = Math.max(min, Number(e.target.value) || min);
    setter(val);
  };

  if (!hasRoute) return null;

  return (
    <>
      <button
        type="button"
        onClick={() => setIsOpen(true)}
        className="inline-flex items-center gap-1.5 rounded-lg border border-sky-500/40 bg-sky-500/10 px-3 py-1.5 text-xs font-semibold text-sky-300 hover:bg-sky-500/20 transition-colors cursor-pointer"
      >
        <Calculator className="w-3.5 h-3.5" />
        Unit Economics
      </button>

      {isOpen && (
        <div className="fixed inset-0 z-[1000] flex items-center justify-center p-4 bg-slate-950/80 backdrop-blur-sm animate-fade-in">
          <div
            className="w-full max-w-4xl max-h-[90vh] overflow-y-auto rounded-2xl border border-slate-700 bg-slate-900 animate-slide-down"
            style={{ minWidth: '720px' }}
          >
            {/* Header */}
            <div className="sticky top-0 z-10 flex items-center justify-between border-b border-slate-800 bg-slate-950/95 backdrop-blur px-5 py-4 rounded-t-2xl">
              <div className="flex items-center gap-2.5">
                <div className="w-8 h-8 rounded-lg bg-sky-500/20 flex items-center justify-center">
                  <Calculator className="w-4 h-4 text-sky-400" />
                </div>
                <div>
                  <h2 className="text-sm font-bold text-slate-100">Cost-Per-Stop &amp; Unit Economics</h2>
                  <p className="text-[11px] text-slate-400">Live KPI breakdown per driver and fleet aggregate</p>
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

            {/* Cost Assumptions Inputs */}
            <div className="px-5 py-4 border-b border-slate-800 bg-slate-950/50 grid grid-cols-2 sm:grid-cols-4 gap-3">
              <AssumptionInput
                label="Cost / km (₹)"
                value={costPerKm}
                onChange={handleInputChange(setCostPerKm, 1)}
                step={0.5}
                icon={<DollarSign className="w-3.5 h-3.5 text-emerald-400" />}
              />
              <AssumptionInput
                label="Fixed Shift Cost / Driver (₹)"
                value={fixedDriverCost}
                onChange={handleInputChange(setFixedDriverCost, 0)}
                step={50}
                icon={<DollarSign className="w-3.5 h-3.5 text-amber-400" />}
              />
              <AssumptionInput
                label="Avg Speed (km/h)"
                value={avgSpeedKmh}
                onChange={handleInputChange(setAvgSpeedKmh, 10)}
                step={5}
                icon={<TrendingUp className="w-3.5 h-3.5 text-sky-400" />}
              />
              <AssumptionInput
                label="Service Min / Stop"
                value={serviceMinutesPerStop}
                onChange={handleInputChange(setServiceMinutesPerStop, 0)}
                step={1}
                icon={<Clock className="w-3.5 h-3.5 text-rose-400" />}
              />
            </div>

            {/* Fleet KPI Cards */}
            <div className="p-5 grid grid-cols-2 gap-3 sm:grid-cols-4">
              <KpiCard
                icon={<DollarSign className="w-5 h-5 text-emerald-400" />}
                label="Cost / Stop"
                value={economics ? `₹${economics.costPerStop.toFixed(2)}` : '—'}
                color="emerald"
              />
              <KpiCard
                icon={<MapPin className="w-5 h-5 text-sky-400" />}
                label="Avg km / Stop"
                value={economics ? `${economics.avgKmPerStop.toFixed(2)} km` : '—'}
                color="sky"
              />
              <KpiCard
                icon={<Clock className="w-5 h-5 text-amber-400" />}
                label="Stops / Hour"
                value={economics ? economics.stopsPerHour.toFixed(2) : '—'}
                color="amber"
              />
              <KpiCard
                icon={<Scale className="w-5 h-5 text-rose-400" />}
                label="Cost / kg"
                value={economics && economics.costPerKg !== null ? `₹${economics.costPerKg.toFixed(2)}` : 'N/A'}
                color="rose"
              />
            </div>

            {/* Per-Driver Efficiency Table */}
            <div className="px-5 pb-5">
              <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-400 mb-3 flex items-center gap-2">
                <TrendingDown className="w-4 h-4 text-sky-400" />
                Per-Driver Efficiency Breakdown
                <span className="text-[10px] text-slate-500">({economics?.perDriver?.length ?? 0} drivers)</span>
              </h3>
              <div className="rounded-xl border border-slate-800 bg-slate-950/50 overflow-hidden">
                <table className="w-full text-sm">
                  <thead>
                    <tr className="bg-slate-900/80 border-b border-slate-800 text-left text-[11px] font-semibold text-slate-400 uppercase tracking-wider">
                      <th className="px-4 py-2.5">Driver</th>
                      <th className="px-4 py-2.5 text-center">Stops</th>
                      <th className="px-4 py-2.5 text-center">Distance</th>
                      <th className="px-4 py-2.5 text-center">Weight</th>
                      <th className="px-4 py-2.5 text-center">Est. Cost</th>
                      <th className="px-4 py-2.5 text-center">Cost / Stop</th>
                      <th className="px-4 py-2.5 text-center">km / Stop</th>
                      <th className="px-4 py-2.5 text-center">Stops / Hr</th>
                      <th className="px-4 py-2.5 text-center">Tier</th>
                      <th className="px-4 py-2.5 text-center">Efficiency</th>
                    </tr>
                  </thead>
                  <tbody>
                    {economics?.perDriver?.map((d) => (
                      <tr key={d.driverIndex} className="border-b border-slate-800/50 hover:bg-slate-900/50">
                        <td className="px-4 py-3 font-medium text-slate-100">{d.driverName}</td>
                        <td className="px-4 py-3 text-center text-slate-300">{d.stopCount}</td>
                        <td className="px-4 py-3 text-center text-slate-300">{d.distanceKm.toFixed(1)} km</td>
                        <td className="px-4 py-3 text-center text-slate-300">{d.weightKg} kg</td>
                        <td className="px-4 py-3 text-center text-slate-300">₹{d.estimatedCost.toLocaleString()}</td>
                        <td className="px-4 py-3 text-center text-slate-100 font-semibold">₹{d.costPerStop.toFixed(2)}</td>
                        <td className="px-4 py-3 text-center text-slate-300">{d.kmPerStop.toFixed(2)}</td>
                        <td className="px-4 py-3 text-center text-slate-300">{d.stopsPerHour.toFixed(2)}</td>
                        <td className="px-4 py-3 text-center">
                          <EfficiencyTierPill tier={d.efficiencyTier} />
                        </td>
                        <td className="px-4 py-3 text-center">
                          <EfficiencyBar
                            value={d.costPerStop}
                            min={economics.perDriver[0]?.costPerStop || 0}
                            max={economics.perDriver[economics.perDriver.length - 1]?.costPerStop || 1}
                            inverted
                          />
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              <div className="mt-3 text-[11px] text-slate-500 flex items-center justify-center gap-4">
                <span className="inline-flex items-center gap-1.5">
                  <span className="w-3 h-3 rounded-full bg-emerald-500" />
                  High Efficiency (≤90% avg)
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <span className="w-3 h-3 rounded-full bg-slate-500" />
                  Average
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <span className="w-3 h-3 rounded-full bg-rose-500" />
                  Review Needed (≥120% avg)
                </span>
              </div>
            </div>
          </div>
        </div>
      )}
    </>
  );
}

function AssumptionInput({ label, value, onChange, step, icon }) {
  return (
    <div className="flex flex-col gap-1">
      <label className="flex items-center gap-1.5 text-[10px] font-semibold uppercase tracking-wider text-slate-400">
        {icon}
        {label}
      </label>
      <input
        type="number"
        min="0"
        step={step}
        value={value}
        onChange={onChange}
        className="rounded-lg border border-slate-700 bg-slate-900/80 px-2.5 py-1.5 text-xs text-slate-100 focus:border-sky-500 focus:outline-none"
      />
    </div>
  );
}

function KpiCard({ icon, label, value, color }) {
  const colors = {
    emerald: 'bg-emerald-500/10 border-emerald-500/30 text-emerald-300',
    sky: 'bg-sky-500/10 border-sky-500/30 text-sky-300',
    amber: 'bg-amber-500/10 border-amber-500/30 text-amber-300',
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

function EfficiencyTierPill({ tier }) {
  const styles = {
    high: 'bg-emerald-500/20 text-emerald-300 border-emerald-500/40',
    average: 'bg-slate-700 text-slate-300 border-slate-600',
    review: 'bg-rose-500/20 text-rose-300 border-rose-500/40',
  };
  const labels = {
    high: 'High Efficiency',
    average: 'Average',
    review: 'High Cost',
  };
  return (
    <span className={`inline-flex items-center justify-center rounded-full border px-2 py-0.5 text-[10px] font-bold ${styles[tier]}`}>
      {labels[tier]}
    </span>
  );
}

function EfficiencyBar({ value, min, max, inverted }) {
  if (max <= min) return <div className="w-24 h-1.5 mx-auto rounded-full bg-slate-800" />;
  const pct = Math.max(0, Math.min(100, ((value - min) / (max - min)) * 100));
  const displayPct = inverted ? 100 - pct : pct;
  let color = 'bg-emerald-500';
  if (displayPct < 40) color = 'bg-rose-500';
  else if (displayPct < 70) color = 'bg-amber-500';

  return (
    <div className="w-24 h-1.5 mx-auto rounded-full bg-slate-800 overflow-hidden">
      <div className={`h-full rounded-full transition-all ${color}`} style={{ width: `${displayPct}%` }} />
    </div>
  );
}