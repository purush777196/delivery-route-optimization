import { Eye, EyeOff, Users } from 'lucide-react';

export default function MapDriverFilter({ driverRoutes, hiddenDriverIds, onToggleDriver, onShowAll }) {
  if (!driverRoutes || driverRoutes.length <= 1) return null;

  const allHidden = driverRoutes.every((d) => hiddenDriverIds.has(d.driverIndex));
  const visibleCount = driverRoutes.filter((d) => !hiddenDriverIds.has(d.driverIndex)).length;

  return (
    <div className="absolute top-4 left-4 z-[1000] flex flex-col gap-1.5">
      <div className="inline-flex items-center gap-1 rounded-xl bg-slate-900/90 border border-slate-700/80 p-1.5 shadow-lg backdrop-blur-md">
        <button
          type="button"
          onClick={onShowAll}
          className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-2 text-xs font-semibold transition-colors cursor-pointer ${
            visibleCount === driverRoutes.length
              ? 'bg-sky-500/20 text-sky-300 border border-sky-500/40'
              : 'text-slate-100 hover:bg-slate-800'
          }`}
          title="Show all drivers"
        >
          <Users className="w-3.5 h-3.5" />
          All ({driverRoutes.length})
        </button>

        {driverRoutes.map((driver) => {
          const isHidden = hiddenDriverIds.has(driver.driverIndex);
          const color = driver.color || '#10b981';
          const stopCount = driver.stops ? driver.stops.length - 1 : 0; // exclude depot

          return (
            <button
              key={driver.driverIndex}
              type="button"
              onClick={() => onToggleDriver(driver.driverIndex)}
              className={`inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-xs font-semibold transition-colors cursor-pointer ${
                isHidden
                  ? 'opacity-40 text-slate-500 hover:text-slate-300 hover:bg-slate-800'
                  : 'text-slate-100 hover:bg-slate-800'
              }`}
              title={`Toggle ${driver.name || `Driver ${driver.driverIndex + 1}`}`}
              style={{ borderLeft: `3px solid ${color}` }}
            >
              <span
                className="w-2.5 h-2.5 rounded-full inline-block"
                style={{ backgroundColor: color }}
              />
              {driver.name || `D${driver.driverIndex + 1}`}
              {stopCount > 0 && <span className="text-[10px] text-slate-400">({stopCount})</span>}
              <span className={`w-3.5 h-3.5 ${isHidden ? 'text-slate-500' : 'text-slate-300'}`}>
                {isHidden ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
              </span>
            </button>
          );
        })}
      </div>

      {allHidden && (
        <div className="inline-flex items-center gap-1.5 rounded-xl bg-rose-500/15 border border-rose-500/30 px-2.5 py-1.5 text-xs text-rose-300 shadow-lg backdrop-blur-md animate-pulse">
          <EyeOff className="w-3.5 h-3.5" />
          All routes hidden — click <strong>All</strong> to show
        </div>
      )}
    </div>
  );
}