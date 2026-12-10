import { useState, useEffect, useCallback, useMemo } from 'react';
import {
  Trophy,
  TrendingUp,
  Target,
  Hash,
  ChevronDown,
  ChevronUp,
  XCircle,
  Award,
  Users,
  Star,
  BarChart2,
} from 'lucide-react';
import { buildDriverLeaderboard } from '../utils/driverScorecard';

const STORAGE_KEY = 'dro_delivery_status_v1';

function loadStatusMap() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    return raw ? JSON.parse(raw) : {};
  } catch {
    return {};
  }
}

export default function DriverLeaderboardModal({ driverRoutes, drivers }) {
  const [isOpen, setIsOpen] = useState(false);
  const [sortBy, setSortBy] = useState('score');
  const [leaderboard, setLeaderboard] = useState(null);

  const hasRoute = driverRoutes && driverRoutes.length > 0;

  const rebuildLeaderboard = useCallback(() => {
    const statusMap = loadStatusMap();
    const newLeaderboard = buildDriverLeaderboard(driverRoutes, drivers, statusMap, { sortBy });
    setLeaderboard(newLeaderboard);
  }, [driverRoutes, drivers, sortBy]);

  useEffect(() => {
    if (isOpen) {
      rebuildLeaderboard();
    }
  }, [isOpen, rebuildLeaderboard]);

  useEffect(() => {
    const handleStorage = (e) => {
      if (e.key === STORAGE_KEY && isOpen) {
        rebuildLeaderboard();
      }
    };
    window.addEventListener('storage', handleStorage);
    window.addEventListener('focus', rebuildLeaderboard);
    return () => {
      window.removeEventListener('storage', handleStorage);
      window.removeEventListener('focus', rebuildLeaderboard);
    };
  }, [isOpen, rebuildLeaderboard]);

  const sortOptions = [
    { key: 'score', label: 'Overall Score', icon: <Star className="w-3.5 h-3.5" /> },
    { key: 'completion', label: 'Completion %', icon: <Target className="w-3.5 h-3.5" /> },
    { key: 'density', label: 'Route Density', icon: <BarChart2 className="w-3.5 h-3.5" /> },
  ];

  if (!hasRoute) return null;

  return (
    <>
      <button
        type="button"
        onClick={() => setIsOpen(true)}
        className="inline-flex items-center gap-1.5 rounded-lg border border-amber-500/40 bg-amber-500/10 px-3 py-1.5 text-xs font-semibold text-amber-300 hover:bg-amber-500/20 transition-colors cursor-pointer"
      >
        <Trophy className="w-3.5 h-3.5" />
        Leaderboard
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
                <div className="w-8 h-8 rounded-lg bg-amber-500/20 flex items-center justify-center">
                  <Trophy className="w-4 h-4 text-amber-400" />
                </div>
                <div>
                  <h2 className="text-sm font-bold text-slate-100">Driver Performance Leaderboard</h2>
                  <p className="text-[11px] text-slate-400">Efficiency scores based on completion, density &amp; exceptions</p>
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

            {/* Summary Strip */}
            {leaderboard && (
              <div className="px-5 py-3 border-b border-slate-800 bg-gradient-to-r from-amber-950/40 via-slate-950 to-slate-950">
                <div className="grid grid-cols-3 gap-4 text-center">
                  <div>
                    <div className="flex items-center justify-center gap-1.5 mb-1">
                      <Award className="w-4 h-4 text-amber-400" />
                      <span className="text-[10px] font-semibold uppercase tracking-wider text-slate-400">Top Performer</span>
                    </div>
                    <div className="text-lg font-bold text-amber-300">{leaderboard.topDriverName}</div>
                  </div>
                  <div className="border-l border-r border-slate-800">
                    <div className="flex items-center justify-center gap-1.5 mb-1">
                      <TrendingUp className="w-4 h-4 text-sky-400" />
                      <span className="text-[10px] font-semibold uppercase tracking-wider text-slate-400">Fleet Avg Score</span>
                    </div>
                    <div className="text-lg font-bold text-sky-300">{leaderboard.avgScore}</div>
                  </div>
                  <div>
                    <div className="flex items-center justify-center gap-1.5 mb-1">
                      <Target className="w-4 h-4 text-emerald-400" />
                      <span className="text-[10px] font-semibold uppercase tracking-wider text-slate-400">Avg Completion</span>
                    </div>
                    <div className="text-lg font-bold text-emerald-300">{leaderboard.avgCompletionPct}%</div>
                  </div>
                </div>
              </div>
            )}

            {/* Sort Pills */}
            <div className="px-5 py-3 border-b border-slate-800 bg-slate-950/50 flex flex-wrap items-center gap-2">
              <span className="text-[10px] font-semibold uppercase tracking-wider text-slate-400 shrink-0">Sort by:</span>
              {sortOptions.map((opt) => (
                <button
                  key={opt.key}
                  type="button"
                  onClick={() => setSortBy(opt.key)}
                  className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1.5 text-[10px] font-bold transition-all ${
                    sortBy === opt.key
                      ? 'bg-amber-500 text-slate-950'
                      : 'bg-slate-900/80 text-slate-400 hover:text-slate-200'
                  }`}
                >
                  {opt.icon}
                  {opt.label}
                </button>
              ))}
            </div>

            {/* Driver Rows */}
            <div className="p-4 space-y-2">
              {leaderboard?.drivers?.length > 0 ? (
                leaderboard.drivers.map((d) => (
                  <DriverRow key={d.driverIndex} driver={d} />
                ))
              ) : (
                <div className="text-center py-8 text-slate-500">
                  <Users className="w-10 h-10 mx-auto mb-2 text-slate-700" />
                  <p>No active drivers with delivery stops to rank.</p>
                </div>
              )}
            </div>

            {/* Tier Legend */}
            <div className="border-t border-slate-800 px-5 py-3 bg-slate-950/50 flex flex-wrap items-center justify-center gap-4 text-[10px]">
              <span className="inline-flex items-center gap-1.5">
                <span className="w-3 h-3 rounded-full bg-emerald-500" />
                Top (≥80)
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="w-3 h-3 rounded-full bg-sky-500" />
                Steady (60–79)
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="w-3 h-3 rounded-full bg-rose-500" />
                Review (&lt;60)
              </span>
            </div>
          </div>
        </div>
      )}
    </>
  );
}

function DriverRow({ driver }) {
  const tierStyles = {
    top: 'bg-emerald-500/20 text-emerald-300 border-emerald-500/40',
    steady: 'bg-sky-500/20 text-sky-300 border-sky-500/40',
    review: 'bg-rose-500/20 text-rose-300 border-rose-500/40',
  };
  const tierLabels = {
    top: 'Top',
    steady: 'Steady',
    review: 'Review',
  };

  const rankColors = {
    1: 'bg-amber-500 text-slate-950',
    2: 'bg-slate-500 text-slate-100',
    3: 'bg-amber-700 text-slate-100',
  };

  return (
    <div className="rounded-xl border border-slate-800 bg-slate-950/50 p-3 hover:bg-slate-900/50 transition-colors">
      <div className="flex items-center gap-3">
        {/* Rank Badge */}
        <div className={`shrink-0 w-8 h-8 rounded-lg flex items-center justify-center text-xs font-bold ${
          rankColors[driver.rank] || 'bg-slate-700 text-slate-300'
        }`}>
          #{driver.rank}
        </div>

        {/* Driver Name & Tier */}
        <div className="flex-1 min-w-0">
          <div className="flex items-center gap-2 flex-wrap">
            <span className="text-sm font-bold text-slate-100 truncate">{driver.driverName}</span>
            <span className={`inline-flex items-center justify-center rounded-full border px-2 py-0.5 text-[10px] font-bold ${tierStyles[driver.tier]}`}>
              {tierLabels[driver.tier]}
            </span>
          </div>
          <div className="text-[11px] text-slate-400 mt-0.5">
            {driver.deliveredCount} / {driver.stopCount} delivered · {driver.failedCount} failed · {driver.distanceKm} km
          </div>
        </div>

        {/* Score Bar */}
        <div className="w-32 shrink-0 flex items-center gap-3">
          <div className="flex-1 h-2 rounded-full bg-slate-800 overflow-hidden">
            <div
              className="h-full rounded-full bg-gradient-to-r from-emerald-500 to-sky-400"
              style={{ width: `${driver.score}%` }}
            />
          </div>
          <span className="shrink-0 w-10 text-right text-xs font-bold text-slate-100 font-mono">
            {driver.score}
          </span>
        </div>

        {/* Density */}
        <div className="shrink-0 w-20 text-right text-[11px] text-slate-400 font-mono">
          {driver.stopsPerKm.toFixed(2)} stops/km
        </div>
      </div>
    </div>
  );
}