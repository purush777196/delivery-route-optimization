import { useState, useMemo, useEffect } from 'react';
import { useMap } from 'react-leaflet';
import { Polyline } from 'react-leaflet';
import { Car, AlertTriangle, SlidersHorizontal, X, Minus, Plus } from 'lucide-react';
import { applyTrafficDelays, TRAFFIC_PROFILES, getTrafficProfile } from '../utils/trafficDelay';

function TrafficDelayLayer({ delayedRoutes, selectedProfileId }) {
  const profile = getTrafficProfile(selectedProfileId);

  return (
    <>
      {delayedRoutes.map((driver) => {
        const { trafficDelay } = driver;
        if (!trafficDelay || !trafficDelay.segments?.length) return null;

        return (
          <div key={driver.driverIndex}>
            {trafficDelay.segments.map((seg, idx) => {
              const isDelayed = seg.delayMin > 0.5;
              if (!isDelayed) return null;

              const intensity = Math.min(seg.delayFactor / 3, 1);
              const opacity = 0.4 + intensity * 0.5;
              const weight = 3 + intensity * 4;

              return (
                <Polyline
                  key={`${driver.driverIndex}-${seg.index}`}
                  positions={[seg.from, seg.to]}
                  pathOptions={{
                    color: profile.color,
                    weight,
                    opacity,
                    dashArray: '4, 6',
                    lineCap: 'round',
                    lineJoin: 'round',
                    interactive: false,
                  }}
                />
              );
            })}
          </div>
        );
      })}
    </>
  );
}

export default function TrafficDelaySimulator({ driverRoutes, hiddenDriverIds = new Set() }) {
  const [isActive, setIsActive] = useState(false);
  const [selectedProfileId, setSelectedProfileId] = useState('moderate');
  const [globalFactor, setGlobalFactor] = useState(1.5);
  const map = useMap();

  const visibleDrivers = useMemo(() => {
    if (!driverRoutes?.length) return [];
    return driverRoutes.filter((d) => !hiddenDriverIds.has(d.driverIndex));
  }, [driverRoutes, hiddenDriverIds]);

  const hasRoutes = visibleDrivers.length > 0;

  const delayProfile = useMemo(() => ({
    factor: globalFactor,
    baseSpeedKmh: 35,
    name: getTrafficProfile(selectedProfileId).name,
  }), [selectedProfileId, globalFactor]);

  const delayedRoutes = useMemo(() => {
    if (!isActive) return [];
    return applyTrafficDelays(visibleDrivers, delayProfile);
  }, [visibleDrivers, delayProfile, isActive]);

  const totalDelayMin = useMemo(() => {
    return delayedRoutes.reduce((sum, d) => sum + (d.trafficDelay?.totalDelayMin || 0), 0);
  }, [delayedRoutes]);

  const totalBaseMin = useMemo(() => {
    return delayedRoutes.reduce((sum, d) => sum + (d.trafficDelay?.totalBaseMin || 0), 0);
  }, [delayedRoutes]);

  useEffect(() => {
    if (!isActive) return;
  }, [isActive]);

  const handleProfileChange = (id) => {
    const profile = getTrafficProfile(id);
    setSelectedProfileId(id);
    setGlobalFactor(profile.factor);
  };

  const handleFactorChange = (delta) => {
    setGlobalFactor(prev => Math.max(1.0, Math.min(5.0, Number((prev + delta).toFixed(2)))));
    setSelectedProfileId('custom');
  };

  return (
    <>
      {isActive && <TrafficDelayLayer delayedRoutes={delayedRoutes} selectedProfileId={selectedProfileId} />}

      <button
        type="button"
        onClick={() => setIsActive(prev => !prev)}
        disabled={!hasRoutes}
        className={`absolute top-4 left-4 z-[1000] inline-flex items-center gap-1.5 rounded-xl px-3 py-2 text-xs font-semibold shadow-lg backdrop-blur-md border transition-all cursor-pointer ${
          !hasRoutes
            ? 'bg-slate-800/50 text-slate-500 border-slate-700/50 cursor-not-allowed'
            : isActive
            ? 'bg-amber-500/20 text-amber-300 border-amber-500/40'
            : 'bg-slate-900/90 text-slate-100 border-slate-700/80 hover:bg-slate-800'
        }`}
        title="Toggle traffic delay simulator"
      >
        <Car className="w-3.5 h-3.5" />
        Traffic
      </button>

      {isActive && (
        <div className="absolute top-14 left-4 z-[1000] animate-slide-down">
          <div className="rounded-xl bg-slate-900/95 border border-slate-700/80 shadow-xl backdrop-blur-md p-2.5 flex flex-col gap-2 min-w-[280px]">
            <div className="flex items-center justify-between">
              <div className="inline-flex items-center gap-1.5 text-xs">
                <AlertTriangle className="w-3.5 h-3.5 text-amber-400" />
                <span className="font-semibold text-slate-100">Traffic Delay Simulator</span>
              </div>
              <button
                type="button"
                onClick={() => setIsActive(false)}
                className="inline-flex items-center gap-1 px-2 py-1 rounded-lg text-[10px] text-slate-300 hover:text-slate-100 hover:bg-slate-800 transition-colors cursor-pointer"
                title="Exit"
              >
                <X className="w-3 h-3" />
              </button>
            </div>

            <div className="space-y-2">
              <div>
                <div className="flex items-center justify-between text-[11px] text-slate-400 mb-1">
                  <span>Traffic Profile</span>
                  <span className="font-mono text-slate-200">{getTrafficProfile(selectedProfileId).name}</span>
                </div>
                <div className="flex flex-wrap gap-1">
                  {TRAFFIC_PROFILES.map(p => (
                    <button
                      key={p.id}
                      type="button"
                      onClick={() => handleProfileChange(p.id)}
                      className={`px-2 py-1 rounded-lg text-[10px] font-medium transition-all cursor-pointer ${
                        selectedProfileId === p.id
                          ? `text-white border border-${p.color.replace('#', '')}`
                          : 'text-slate-300 bg-slate-800 hover:bg-slate-700'
                      }`}
                      style={{ backgroundColor: selectedProfileId === p.id ? p.color : undefined }}
                      title={p.description}
                    >
                      {p.name}
                    </button>
                  ))}
                </div>
              </div>

              <div className="border-t border-slate-700/60 pt-2">
                <div className="flex items-center justify-between text-[11px] text-slate-400 mb-1">
                  <span>Custom Delay Factor</span>
                  <span className="font-mono text-slate-200">{globalFactor.toFixed(2)}x</span>
                </div>
                <div className="flex items-center gap-2">
                  <input
                    type="range"
                    min="1.0"
                    max="5.0"
                    step="0.05"
                    value={globalFactor}
                    onChange={(e) => {
                      setGlobalFactor(Number(e.target.value));
                      setSelectedProfileId('custom');
                    }}
                    className="flex-1 accent-amber-500 cursor-pointer"
                  />
                  <div className="inline-flex items-center gap-1">
                    <button
                      type="button"
                      onClick={() => handleFactorChange(-0.1)}
                      disabled={globalFactor <= 1.0}
                      className="px-2 py-1 rounded-lg bg-slate-800 text-slate-300 hover:text-slate-100 hover:bg-slate-700 transition-colors cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
                    >
                      <Minus className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => handleFactorChange(0.1)}
                      disabled={globalFactor >= 5.0}
                      className="px-2 py-1 rounded-lg bg-slate-800 text-slate-300 hover:text-slate-100 hover:bg-slate-700 transition-colors cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
                    >
                      <Plus className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              </div>

              {totalDelayMin > 0 && (
                <div className="border-t border-slate-700/60 pt-2 space-y-1">
                  <div className="flex items-center justify-between text-[11px]">
                    <span className="text-slate-400">Base Drive Time</span>
                    <span className="font-mono text-slate-200">{Math.round(totalBaseMin)} min</span>
                  </div>
                  <div className="flex items-center justify-between text-[11px]">
                    <span className="text-amber-300">Delayed Drive Time</span>
                    <span className="font-mono text-amber-300">{Math.round(totalBaseMin + totalDelayMin)} min</span>
                  </div>
                  <div className="flex items-center justify-between text-[11px]">
                    <span className="text-rose-300">Total Delay</span>
                    <span className="font-mono text-rose-300">+{Math.round(totalDelayMin)} min</span>
                  </div>
                  <div className="flex items-center justify-between text-[11px]">
                    <span className="text-slate-400">Avg Delay Factor</span>
                    <span className="font-mono text-slate-200">{(totalDelayMin / totalBaseMin + 1).toFixed(2)}x</span>
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </>
  );
}