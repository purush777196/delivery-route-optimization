import { useState } from 'react';
import { Battery, BatteryLow, ChevronDown, Zap, AlertTriangle, CheckCircle2, Loader2 } from 'lucide-react';

export default function EvRangeCard({ evRange, fullRangeKm, reserveBufferPct, onChangeFullRange, onChangeReserveBuffer }) {
  const [isExpanded, setIsExpanded] = useState(true);

  if (!evRange || !evRange.hasEvs) {
    return (
      <div className="rounded-2xl border border-slate-800 bg-slate-900/80 p-3.5 space-y-2.5 animate-slide-down">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <div className="w-8 h-8 rounded-lg bg-violet-500/20 flex items-center justify-center">
              <Zap className="w-4 h-4 text-violet-400" />
            </div>
            <div>
              <h3 className="text-sm font-bold text-slate-100">EV Range Monitor</h3>
              <p className="text-[11px] text-slate-400">No EVs assigned in active route</p>
            </div>
          </div>
        </div>
      </div>
    );
  }

  const { evDrivers } = evRange;

  const getStatusConfig = (status) => {
    switch (status) {
      case 'ok':
        return { label: 'OK', color: 'text-emerald-400', bg: 'bg-emerald-500/20', border: 'border-emerald-500/40', icon: CheckCircle2, barColor: 'bg-gradient-to-r from-emerald-500 to-teal-400' };
      case 'low_reserve':
        return { label: 'Low Reserve', color: 'text-amber-400', bg: 'bg-amber-500/20', border: 'border-amber-500/40', icon: BatteryLow, barColor: 'bg-gradient-to-r from-amber-500 to-orange-400' };
      case 'charge_required':
        return { label: 'Charge Required', color: 'text-rose-400', bg: 'bg-rose-500/20', border: 'border-rose-500/40', icon: AlertTriangle, barColor: 'bg-rose-500' };
      default:
        return { label: 'OK', color: 'text-emerald-400', bg: 'bg-emerald-500/20', border: 'border-emerald-500/40', icon: CheckCircle2, barColor: 'bg-gradient-to-r from-emerald-500 to-teal-400' };
    }
  };

  const getBatteryIcon = (pct, status) => {
    if (status === 'charge_required') return <Battery className="w-4 h-4 text-rose-400" />;
    if (pct > 60) return <Battery className="w-4 h-4 text-emerald-400" />;
    if (pct > 20) return <BatteryLow className="w-4 h-4 text-amber-400" />;
    return <Battery className="w-4 h-4 text-rose-400" />;
  };

  const renderDriverRow = (ev) => {
    const cfg = getStatusConfig(ev.status);

    return (
      <div key={ev.driverIndex} className="rounded-xl border border-slate-700/50 bg-slate-950/50 p-3 space-y-2.5 animate-slide-down">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <div className="w-7 h-7 rounded-lg bg-violet-500/20 flex items-center justify-center">
              {getBatteryIcon(ev.remainingBatteryPct, ev.status)}
            </div>
            <div>
              <h4 className="text-sm font-semibold text-slate-100">{ev.driverName}</h4>
              <p className="text-[11px] text-slate-400">{ev.vehicleName} · {ev.totalWeightKg}/{ev.maxCapacityKg} kg</p>
            </div>
          </div>
          <span className={`inline-flex items-center gap-1 rounded px-2 py-0.5 text-[10px] font-bold ${cfg.bg} ${cfg.border} ${cfg.color}`}>
            <cfg.icon className="w-3 h-3" />
            {cfg.label}
          </span>
        </div>

        <div className="grid grid-cols-4 gap-2 text-xs">
          <div className="text-center">
            <p className="text-slate-500">Full Range</p>
            <p className="font-bold text-slate-100">{ev.effectiveRangeKm} km</p>
          </div>
          <div className="text-center">
            <p className="text-slate-500">Usable Range</p>
            <p className="font-bold text-sky-400">{ev.usableRangeKm} km</p>
          </div>
          <div className="text-center">
            <p className="text-slate-500">Distance</p>
            <p className="font-bold text-slate-100">{ev.totalDistanceKm} km</p>
          </div>
          <div className="text-center">
            <p className="text-slate-500">Load Impact</p>
            <p className="font-bold text-amber-400">-{ev.payloadReductionPct}%</p>
          </div>
        </div>

        <div className="h-3 w-full rounded-full bg-slate-950 border border-slate-800 overflow-hidden">
          <div
            className={`h-full rounded-full transition-all duration-300 ${cfg.barColor}`}
            style={{ width: `${Math.max(0, ev.remainingBatteryPct)}%` }}
          />
        </div>

        <div className="flex items-center justify-between text-xs">
          <span className="text-slate-400">Battery Remaining</span>
          <span className={`font-bold ${ev.status === 'charge_required' ? 'text-rose-400' : ev.status === 'low_reserve' ? 'text-amber-400' : 'text-emerald-400'}`}>
            {ev.remainingBatteryPct}%
          </span>
        </div>

        {ev.needsCharge && ev.suggestedChargeAfterStop && (
          <div className="flex items-center gap-2 rounded-lg bg-rose-500/15 border border-rose-500/30 p-2.5 text-xs text-rose-300 animate-slide-down">
            <Battery className="w-3.5 h-3.5 shrink-0" />
            <span>
              Charge after Stop <strong>#{ev.suggestedChargeAfterStop}</strong> to maintain {reserveBufferPct}% reserve buffer
            </span>
          </div>
        )}

        {!ev.needsCharge && ev.suggestedChargeAfterStop && (
          <div className="flex items-center gap-2 rounded-lg bg-amber-500/15 border border-amber-500/30 p-2.5 text-xs text-amber-300 animate-slide-down">
            <BatteryLow className="w-3.5 h-3.5 shrink-0" />
            <span>
              Plan charge after Stop <strong>#{ev.suggestedChargeAfterStop}</strong> (approaching reserve buffer)
            </span>
          </div>
        )}
      </div>
    );
  };

  return (
    <div className="rounded-2xl border border-slate-800 bg-slate-900/80 p-3.5 space-y-2.5 animate-slide-down">
      <button
        type="button"
        onClick={() => setIsExpanded(!isExpanded)}
        className="w-full flex items-center justify-between gap-2 rounded-xl p-2 hover:bg-slate-800/50 transition-colors cursor-pointer text-left"
      >
        <div className="flex items-center gap-2">
          <div className="w-8 h-8 rounded-lg bg-violet-500/20 flex items-center justify-center">
            <Zap className="w-4 h-4 text-violet-400" />
          </div>
          <div>
            <h3 className="text-sm font-bold text-slate-100">EV Battery Range & Charging</h3>
            <p className="text-[11px] text-slate-400">{evDrivers.length} EV driver(s) in active route</p>
          </div>
        </div>
        <ChevronDown className={`w-4 h-4 text-slate-400 transition-transform ${isExpanded ? 'rotate-180' : ''}`} />
      </button>

      {isExpanded && (
        <div className="space-y-3 pt-1 border-t border-slate-800 animate-slide-down">
          <div className="grid grid-cols-2 gap-2">
            <div>
              <label className="block text-[11px] text-slate-500 mb-1">Full Range (km)</label>
              <input
                type="number"
                min="50"
                max="500"
                step="10"
                value={fullRangeKm}
                onChange={(e) => onChangeFullRange(parseInt(e.target.value) || 220)}
                className="w-full rounded-lg border border-slate-700 bg-slate-900 px-2.5 py-1.5 text-sm text-slate-100 focus:border-violet-400 focus:outline-none"
              />
            </div>
            <div>
              <label className="block text-[11px] text-slate-500 mb-1">Reserve Buffer (%)</label>
              <input
                type="number"
                min="5"
                max="50"
                step="5"
                value={reserveBufferPct}
                onChange={(e) => onChangeReserveBuffer(parseInt(e.target.value) || 20)}
                className="w-full rounded-lg border border-slate-700 bg-slate-900 px-2.5 py-1.5 text-sm text-slate-100 focus:border-violet-400 focus:outline-none"
              />
            </div>
          </div>

          <div className="space-y-3">
            {evDrivers.map(renderDriverRow)}
          </div>
        </div>
      )}
    </div>
  );
}