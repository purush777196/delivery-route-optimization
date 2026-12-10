import { useState, useRef, useEffect, useMemo } from 'react';
import { ChevronDown, Clock, MapPin, AlertTriangle } from 'lucide-react';
import { buildRouteLegs } from '../utils/routeLegs';

export default function RouteLegsModal({ optimizedRoute }) {
  const [isOpen, setIsOpen] = useState(false);
  const [activeDriverIndex, setActiveDriverIndex] = useState(0);
  const [startTime, setStartTime] = useState('09:00');
  const modalRef = useRef(null);
  const buttonRef = useRef(null);

  const drivers = optimizedRoute?.drivers || [];

  useEffect(() => {
    function handleClickOutside(e) {
      if (modalRef.current && !modalRef.current.contains(e.target) && buttonRef.current && !buttonRef.current.contains(e.target)) {
        setIsOpen(false);
      }
    }
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const driverData = useMemo(() => {
    return drivers.map((driver) => {
      const { legs, totalDistanceKm, totalDriveMin, longestLegKm } = buildRouteLegs(driver, {
        startTime,
        avgSpeedKmh: 35,
        serviceMinutesPerStop: 5,
      });
      return { ...driver, legs, totalDistanceKm, totalDriveMin, longestLegKm };
    });
  }, [drivers, startTime]);

  const activeDriver = driverData[activeDriverIndex];

  if (!drivers.length) return null;

  return (
    <>
      <button
        ref={buttonRef}
        type="button"
        onClick={() => setIsOpen(true)}
        disabled={!drivers.length}
        className="inline-flex items-center gap-1.5 rounded-lg border border-slate-700 bg-slate-900 hover:bg-slate-800 px-3 py-1.5 text-xs font-semibold text-slate-200 transition-colors cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
      >
        <MapPin className="w-3.5 h-3.5" />
        Leg Breakdown
      </button>

      {isOpen && (
        <div
          ref={modalRef}
          className="fixed inset-0 z-50 flex items-center justify-center px-4 py-8 animate-fade-in"
          onClick={() => setIsOpen(false)}
        >
          <div className="absolute inset-0 bg-slate-950/80 backdrop-blur-sm" />
          <div
            className="relative w-full max-w-2xl max-h-[85vh] overflow-hidden rounded-2xl border border-slate-700 bg-slate-900/95 flex flex-col animate-slide-down"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between border-b border-slate-800 p-4">
              <h2 className="text-lg font-bold text-slate-100 flex items-center gap-2">
                <MapPin className="w-5 h-5 text-sky-400" />
                Leg-by-Leg Route Breakdown
              </h2>
              <button
                type="button"
                onClick={() => setIsOpen(false)}
                className="rounded-lg p-1.5 text-slate-400 hover:text-slate-200 hover:bg-slate-800 transition-colors cursor-pointer"
              >
                <ChevronDown className="w-5 h-5" />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto p-4 space-y-4">
              {/* Driver Tabs */}
              {drivers.length > 1 && (
                <div className="flex gap-1 overflow-x-auto pb-2">
                  {driverData.map((driver, idx) => (
                    <button
                      key={driver.driverIndex}
                      type="button"
                      onClick={() => setActiveDriverIndex(idx)}
                      className={`whitespace-nowrap inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors cursor-pointer ${
                        idx === activeDriverIndex
                          ? 'bg-sky-500/20 text-sky-300 border border-sky-500/40'
                          : 'text-slate-400 hover:text-slate-200 hover:bg-slate-800'
                      }`}
                    >
                      <span
                        className="w-2 h-2 rounded-full"
                        style={{ backgroundColor: driver.color || '#10b981' }}
                      />
                      {driver.name || `Driver ${driver.driverIndex + 1}`}
                    </button>
                  ))}
                </div>
              )}

              {/* Start Time Control */}
              <div className="flex items-center gap-2 rounded-lg border border-slate-700 bg-slate-950/60 px-3 py-2">
                <Clock className="w-4 h-4 text-slate-400" />
                <span className="text-xs font-medium text-slate-300">Start Time</span>
                <input
                  type="time"
                  value={startTime}
                  onChange={(e) => setStartTime(e.target.value)}
                  className="rounded border border-slate-700 bg-slate-900 px-2 py-1 text-xs text-slate-100 focus:border-sky-500 focus:outline-none w-24"
                />
                <span className="text-[10px] text-slate-500">(HH:MM, 24hr)</span>
              </div>

              {/* Legs Table */}
              {activeDriver && (
                <div className="rounded-xl border border-slate-800 bg-slate-950/50 overflow-hidden">
                  <div className="px-4 py-3 border-b border-slate-800 flex items-center justify-between">
                    <h3 className="text-sm font-semibold text-slate-200">
                      {activeDriver.name || `Driver ${activeDriver.driverIndex + 1}`}
                      <span className="ml-2 text-xs font-normal text-slate-400">
                        — {activeDriver.legs.length} legs · {activeDriver.totalDistanceKm} km · ~{activeDriver.totalDriveMin} min drive
                      </span>
                    </h3>
                  </div>

                  <div className="overflow-x-auto">
                    <table className="w-full text-xs">
                      <thead>
                        <tr className="border-b border-slate-800 bg-slate-900/50">
                          <th className="px-3 py-2 text-left font-medium text-slate-400 w-8">#</th>
                          <th className="px-3 py-2 text-left font-medium text-slate-400">From → To</th>
                          <th className="px-3 py-2 text-right font-medium text-slate-400 w-24">Distance</th>
                          <th className="px-3 py-2 text-right font-medium text-slate-400 w-24">Drive Time</th>
                          <th className="px-3 py-2 text-right font-medium text-slate-400 w-24">Cumulative</th>
                          <th className="px-3 py-2 text-right font-medium text-slate-400 w-24">ETA</th>
                        </tr>
                      </thead>
                      <tbody>
                        {activeDriver.legs.map((leg) => (
                          <tr
                            key={leg.legIndex}
                            className={`border-b border-slate-800/50 hover:bg-slate-900/50 ${
                              leg.isLongestLeg ? 'bg-amber-500/5' : ''
                            }`}
                          >
                            <td className="px-3 py-2 text-slate-400 font-medium">{leg.legIndex}</td>
                            <td className="px-3 py-2">
                              <div className="flex items-center gap-1.5 text-slate-300">
                                <MapPin className="w-3 h-3 text-sky-400" />
                                <span className="font-medium">{leg.fromLabel}</span>
                                <span className="text-slate-500">→</span>
                                <span className="font-medium">{leg.toLabel}</span>
                                {leg.isLongestLeg && (
                                  <span className="ml-1.5 inline-flex items-center gap-1 rounded px-1.5 py-0.5 text-[9px] font-bold bg-amber-500/20 text-amber-300 border border-amber-500/40">
                                    <AlertTriangle className="w-2.5 h-2.5" />
                                    Longest Leg
                                  </span>
                                )}
                              </div>
                            </td>
                            <td className="px-3 py-2 text-right text-slate-300 font-mono">{leg.distanceKm} km</td>
                            <td className="px-3 py-2 text-right text-slate-300 font-mono">{leg.driveMin} min</td>
                            <td className="px-3 py-2 text-right text-slate-400 font-mono">{leg.cumulativeKm} km</td>
                            <td className="px-3 py-2 text-right text-sky-300 font-mono">{leg.eta}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>

                  {activeDriver.legs.length === 0 && (
                    <div className="p-6 text-center text-slate-500">
                      <MapPin className="w-12 h-12 mx-auto text-slate-600 mb-2" />
                      <p>No legs for this driver</p>
                    </div>
                  )}
                </div>
              )}

              {/* Summary Footer */}
              <div className="grid grid-cols-3 gap-2 text-center rounded-lg border border-slate-700 bg-slate-950/60 p-3">
                <div>
                  <div className="text-[10px] text-slate-400">Total Distance</div>
                  <div className="text-lg font-bold text-slate-100">{activeDriver?.totalDistanceKm || 0} km</div>
                </div>
                <div>
                  <div className="text-[10px] text-slate-400">Total Drive Time</div>
                  <div className="text-lg font-bold text-slate-100">{activeDriver?.totalDriveMin || 0} min</div>
                </div>
                <div>
                  <div className="text-[10px] text-slate-400">Longest Leg</div>
                  <div className="text-lg font-bold text-amber-300">{activeDriver?.longestLegKm || 0} km</div>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}
    </>
  );
}