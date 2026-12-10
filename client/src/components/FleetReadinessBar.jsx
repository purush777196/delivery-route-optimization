import { useState, useRef, useEffect } from 'react';
import { ChevronDown, Users, AlertTriangle, CheckCircle2, Coffee, Moon, Wrench } from 'lucide-react';

const STATUS_ICONS = {
  available: CheckCircle2,
  on_break: Coffee,
  off_duty: Moon,
  vehicle_issue: Wrench,
};

export default function FleetReadinessBar({
  drivers,
  numDrivers,
  getStatus,
  setStatus,
  cycleStatus,
  getStatusConfig,
  STATUS_ORDER,
  isExpanded = false,
  onToggleExpand,
}) {
  const [localExpanded, setLocalExpanded] = useState(isExpanded);
  const [openDropdown, setOpenDropdown] = useState(null);
  const dropdownRef = useRef(null);

  useEffect(() => {
    function handleClickOutside(e) {
      if (dropdownRef.current && !dropdownRef.current.contains(e.target)) {
        setOpenDropdown(null);
      }
    }
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  if (!drivers || !drivers.length) return null;

  const availableCount = drivers.filter((d) => getStatus(d.driverIndex) === 'available').length;
  const totalCount = drivers.length;
  const hasWarning = numDrivers > availableCount;

  const expanded = isExpanded !== undefined ? isExpanded : localExpanded;

  const handleExpandClick = () => {
    if (onToggleExpand) {
      onToggleExpand(!expanded);
    } else {
      setLocalExpanded(!expanded);
    }
    setOpenDropdown(null);
  };

  const handleStatusClick = (driver, e) => {
    e.stopPropagation();
    if (openDropdown === driver.driverIndex) {
      setOpenDropdown(null);
    } else {
      setOpenDropdown(driver.driverIndex);
    }
  };

  const handleStatusSelect = (driver, statusId) => {
    setStatus(driver.driverIndex, statusId);
    setOpenDropdown(null);
  };

  const renderStatusPill = (driver, showLabel = true) => {
    const statusId = getStatus(driver.driverIndex);
    const config = getStatusConfig(statusId);
    const Icon = STATUS_ICONS[statusId];

    return (
      <button
        type="button"
        onClick={(e) => handleStatusClick(driver, e)}
        className={`inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-xs font-semibold border transition-all cursor-pointer ${
          config.bg
        } ${config.border} ${config.text}`}
      >
        <Icon className="w-3.5 h-3.5" />
        {showLabel && <span>{config.label}</span>}
        <ChevronDown className={`w-3.5 h-3.5 transition-transform ${openDropdown === driver.driverIndex ? 'rotate-180' : ''}`} />
      </button>
    );
  };

  const renderDropdown = (driver) => {
    if (openDropdown !== driver.driverIndex) return null;

    return (
      <div
        ref={dropdownRef}
        className="absolute top-full left-0 mt-1 z-20 rounded-xl border border-slate-700 bg-slate-900/95 py-1 shadow-lg min-w-[140px] animate-slide-down"
      >
        {STATUS_ORDER.map((statusId) => {
          const config = getStatusConfig(statusId);
          const Icon = STATUS_ICONS[statusId];
          const isActive = getStatus(driver.driverIndex) === statusId;

          return (
            <button
              key={statusId}
              type="button"
              onClick={() => handleStatusSelect(driver, statusId)}
              className={`w-full flex items-center gap-2 px-3 py-2 text-xs font-medium text-left transition-colors ${
                isActive ? 'bg-slate-800' : 'hover:bg-slate-800'
              } ${config.text}`}
            >
              <Icon className="w-4 h-4" />
              <span>{config.label}</span>
              {isActive && <CheckCircle2 className="w-3.5 h-3.5 ml-auto" />}
            </button>
          );
        })}
      </div>
    );
  };

  return (
    <div className="rounded-2xl border border-slate-800 bg-slate-900/80 overflow-hidden animate-slide-down">
      {/* Compact Header */}
      <button
        type="button"
        onClick={handleExpandClick}
        className="w-full flex items-center justify-between p-3 hover:bg-slate-800/50 transition-colors cursor-pointer text-left"
      >
        <div className="flex items-center gap-2">
          <div className="w-8 h-8 rounded-lg bg-violet-500/20 flex items-center justify-center">
            <Users className="w-4 h-4 text-violet-400" />
          </div>
          <div>
            <h3 className="text-sm font-bold text-slate-100">Fleet Readiness</h3>
            <p className="text-[11px] text-slate-400">
              {availableCount} / {totalCount} Drivers Available
              {hasWarning && ` — Need ${numDrivers} for route`}
            </p>
          </div>
        </div>
        <div className="flex items-center gap-2">
          {hasWarning && (
            <span className="inline-flex items-center gap-1 rounded bg-amber-500/20 px-2 py-0.5 text-[10px] font-bold text-amber-300 border border-amber-500/40">
              <AlertTriangle className="w-3 h-3" />
              {numDrivers - availableCount} short
            </span>
          )}
          <ChevronDown className={`w-4 h-4 text-slate-400 transition-transform ${expanded ? 'rotate-180' : ''}`} />
        </div>
      </button>

      {/* Expanded Detail */}
      {expanded && (
        <div className="border-t border-slate-800 p-3 space-y-2 animate-slide-down">
          {hasWarning && (
            <div className="rounded-lg border border-amber-500/30 bg-amber-500/10 p-2.5 text-xs text-amber-300 flex items-start gap-2">
              <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
              <span>
                Route requires <strong>{numDrivers}</strong> driver{numDrivers > 1 ? 's' : ''}, but only <strong>{availableCount}</strong> available.
                Mark more drivers as Available or reduce driver count.
              </span>
            </div>
          )}

          <div className="space-y-2">
            {drivers.map((driver) => (
              <div key={driver.driverIndex} className="relative">
                <div className="flex items-center gap-2">
                  <span
                    className="w-2.5 h-2.5 rounded-full"
                    style={{ backgroundColor: driver.color || '#10b981' }}
                  />
                  <span className="text-sm font-medium text-slate-100 w-24 truncate">{driver.name}</span>
                  {renderStatusPill(driver, true)}
                </div>
                {renderDropdown(driver)}
              </div>
            ))}
          </div>

          <div className="pt-2 border-t border-slate-800 flex items-center gap-2">
            <button
              type="button"
              onClick={() => {
                drivers.forEach((d) => setStatus(d.driverIndex, 'available'));
              }}
              className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-500/20 hover:bg-emerald-500/30 text-emerald-300 font-semibold text-xs py-2 px-3 border border-emerald-500/40 transition-colors cursor-pointer"
            >
              <CheckCircle2 className="w-3.5 h-3.5" />
              Set All Available
            </button>
          </div>
        </div>
      )}
    </div>
  );
}