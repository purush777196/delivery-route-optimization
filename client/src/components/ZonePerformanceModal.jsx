import { useState, useEffect, useCallback } from 'react';
import {
  XCircle,
  MapPin,
  Compass,
  AlertTriangle,
  Target,
  BarChart2,
} from 'lucide-react';
import { analyzeZonePerformance } from '../utils/zoneAnalytics';

const STORAGE_KEY = 'dro_delivery_status_v1';

function loadStatusMap() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    return raw ? JSON.parse(raw) : {};
  } catch {
    return {};
  }
}

export default function ZonePerformanceModal({ depot, driverRoutes }) {
  const [isOpen, setIsOpen] = useState(false);
  const [analysis, setAnalysis] = useState(null);
  const [tab, setTab] = useState('rings');

  const hasRoute = driverRoutes && driverRoutes.length > 0 && depot;

  const rebuildAnalysis = useCallback(() => {
    const statusMap = loadStatusMap();
    const newAnalysis = analyzeZonePerformance(depot, driverRoutes, statusMap);
    setAnalysis(newAnalysis);
  }, [depot, driverRoutes]);

  useEffect(() => {
    if (isOpen) {
      rebuildAnalysis();
    }
  }, [isOpen, rebuildAnalysis]);

  useEffect(() => {
    const handleStorage = (e) => {
      if (e.key === STORAGE_KEY && isOpen) {
        rebuildAnalysis();
      }
    };
    window.addEventListener('storage', handleStorage);
    window.addEventListener('focus', rebuildAnalysis);
    return () => {
      window.removeEventListener('storage', handleStorage);
      window.removeEventListener('focus', rebuildAnalysis);
    };
  }, [isOpen, rebuildAnalysis]);

  if (!hasRoute) return null;

  const zones = tab === 'rings' ? analysis?.rings : analysis?.quadrants;

  return (
    <>
      <button
        type="button"
        onClick={() => setIsOpen(true)}
        disabled={!hasRoute}
        className="inline-flex items-center gap-1.5 rounded-lg border border-violet-500/40 bg-violet-500/10 px-3 py-1.5 text-xs font-semibold text-violet-300 hover:bg-violet-500/20 transition-colors cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
      >
        <MapPin className="w-3.5 h-3.5" />
        Zone Analytics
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
                <div className="w-8 h-8 rounded-lg bg-violet-500/20 flex items-center justify-center">
                  <MapPin className="w-4 h-4 text-violet-400" />
                </div>
                <div>
                  <h2 className="text-sm font-bold text-slate-100">Zone &amp; Sector Performance Analytics</h2>
                  <p className="text-[11px] text-slate-400">Delivery distribution by distance rings &amp; compass quadrants</p>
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

            {/* Insight Cards */}
            <div className="p-5 grid grid-cols-1 gap-3 sm:grid-cols-3">
              <InsightCard
                icon={<Target className="w-5 h-5 text-sky-400" />}
                label="Primary Delivery Ring"
                value={analysis?.busiestRing?.label ?? '—'}
                subtext={analysis?.busiestRing ? `${analysis.busiestRing.stopCount} stops (${analysis.busiestRing.sharePct}%)` : 'No stops'}
                color="sky"
              />
              <InsightCard
                icon={<Compass className="w-5 h-5 text-amber-400" />}
                label="Busiest Quadrant"
                value={analysis?.busiestQuadrant?.label ?? '—'}
                subtext={analysis?.busiestQuadrant ? `${analysis.busiestQuadrant.stopCount} stops (${analysis.busiestQuadrant.sharePct}%)` : 'No stops'}
                color="amber"
              />
              <InsightCard
                icon={<AlertTriangle className="w-5 h-5 text-rose-400" />}
                label="Attention Zone"
                value={analysis?.highestFailureZone ? (analysis.highestFailureZone.type === 'ring' ? 'Ring' : 'Quadrant') + ': ' + analysis.highestFailureZone.label : 'Clean'}
                subtext={analysis?.highestFailureZone ? `${analysis.highestFailureZone.failedCount} failed stops` : 'No failures recorded'}
                color="rose"
              />
            </div>

            {/* Tab Switcher */}
            <div className="px-5 py-2 border-b border-slate-800 bg-slate-950/50 flex items-center gap-2">
              <span className="text-[10px] font-semibold uppercase tracking-wider text-slate-400 shrink-0">View:</span>
              <button
                type="button"
                onClick={() => setTab('rings')}
                className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1.5 text-[10px] font-bold transition-all ${
                  tab === 'rings'
                    ? 'bg-violet-500 text-slate-950'
                    : 'bg-slate-900/80 text-slate-400 hover:text-slate-200'
                }`}
              >
                <Target className="w-3.5 h-3.5" />
                By Distance Ring
              </button>
              <button
                type="button"
                onClick={() => setTab('quadrants')}
                className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1.5 text-[10px] font-bold transition-all ${
                  tab === 'quadrants'
                    ? 'bg-violet-500 text-slate-950'
                    : 'bg-slate-900/80 text-slate-400 hover:text-slate-200'
                }`}
              >
                <Compass className="w-3.5 h-3.5" />
                By Compass Quadrant
              </button>
            </div>

            {/* Breakdown Table */}
            <div className="p-5">
              <div className="rounded-xl border border-slate-800 bg-slate-950/50 overflow-hidden">
                <table className="w-full text-sm">
                  <thead>
                    <tr className="bg-slate-900/80 border-b border-slate-800 text-left text-[11px] font-semibold text-slate-400 uppercase tracking-wider">
                      <th className="px-4 py-2.5 w-40">Zone</th>
                      <th className="px-4 py-2.5 text-center w-24">Stops</th>
                      <th className="px-4 py-2.5 text-center w-24">Share</th>
                      <th className="px-4 py-2.5 text-center w-28">Weight</th>
                      <th className="px-4 py-2.5 text-center w-28">Avg Dist</th>
                      <th className="px-4 py-2.5 text-center w-32">Completion</th>
                    </tr>
                  </thead>
                  <tbody>
                    {zones?.map((zone, i) => (
                      <tr key={i} className="border-b border-slate-800/50 hover:bg-slate-900/50">
                        <td className="px-4 py-3 font-medium text-slate-100">{zone.label}</td>
                        <td className="px-4 py-3 text-center text-slate-300">{zone.stopCount}</td>
                        <td className="px-4 py-3 text-center">
                          <div className="h-2 w-full bg-slate-800 rounded-full overflow-hidden">
                            <div
                              className="h-full bg-violet-500"
                              style={{ width: `${zone.sharePct}%` }}
                            />
                          </div>
                          <span className="text-[10px] text-slate-400 mt-0.5 block">{zone.sharePct}%</span>
                        </td>
                        <td className="px-4 py-3 text-center text-slate-300 font-mono">{zone.totalWeightKg} kg</td>
                        <td className="px-4 py-3 text-center text-slate-300 font-mono">{zone.avgDistanceKm} km</td>
                        <td className="px-4 py-3 text-center">
                          <CompletionPill pct={zone.completionPct} />
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>

            {/* Legend */}
            <div className="border-t border-slate-800 px-5 py-3 bg-slate-950/50 flex flex-wrap items-center justify-center gap-4 text-[10px]">
              <span className="inline-flex items-center gap-1.5">
                <span className="w-3 h-3 rounded-full bg-emerald-500" />
                ≥ 90% completion
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="w-3 h-3 rounded-full bg-amber-500" />
                70–89%
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="w-3 h-3 rounded-full bg-rose-500" />
                &lt; 70%
              </span>
            </div>
          </div>
        </div>
      )}
    </>
  );
}

function InsightCard({ icon, label, value, subtext, color }) {
  const colors = {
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
      <div className="text-lg font-bold text-slate-100">{value}</div>
      <div className="text-[11px] text-slate-400 mt-0.5">{subtext}</div>
    </div>
  );
}

function CompletionPill({ pct }) {
  let bg, text, border;
  if (pct >= 90) {
    bg = 'bg-emerald-500/20';
    text = 'text-emerald-300';
    border = 'border-emerald-500/40';
  } else if (pct >= 70) {
    bg = 'bg-amber-500/20';
    text = 'text-amber-300';
    border = 'border-amber-500/40';
  } else {
    bg = 'bg-rose-500/20';
    text = 'text-rose-300';
    border = 'border-rose-500/40';
  }
  return (
    <span className={`inline-flex items-center justify-center rounded-full border px-2 py-0.5 text-[10px] font-bold ${bg} ${text} ${border}`}>
      {pct}%
    </span>
  );
}