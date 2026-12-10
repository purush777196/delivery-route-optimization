import { useState, useRef, useEffect, useCallback, useMemo } from 'react';
import { useMap } from 'react-leaflet';
import { CircleMarker, Tooltip } from 'react-leaflet';
import { Play, Pause, RotateCcw, FastForward, Minus, Plus, X } from 'lucide-react';
import { extractPlaybackCoords, interpolateRoutePosition } from '../utils/routePlayback';

const SPEEDS = [
  { label: '1x', multiplier: 1 },
  { label: '2x', multiplier: 2 },
  { label: '5x', multiplier: 5 },
];

const BASE_SPEED = 1 / 30;

export default function RoutePlaybackControl({ driverRoutes, hiddenDriverIds = new Set() }) {
  const map = useMap();
  const [isActive, setIsActive] = useState(false);
  const [isPlaying, setIsPlaying] = useState(false);
  const [progress, setProgress] = useState(0);
  const [speedIndex, setSpeedIndex] = useState(0);

  const animationRef = useRef(null);
  const lastTimeRef = useRef(null);

  const visibleDrivers = useMemo(() => {
    if (!driverRoutes?.length) return [];
    return driverRoutes.filter((d) => !hiddenDriverIds.has(d.driverIndex));
  }, [driverRoutes, hiddenDriverIds]);

  const driverCoords = useMemo(() => {
    return visibleDrivers.map((driver) => ({
      driverIndex: driver.driverIndex,
      driverName: driver.name || `Driver ${driver.driverIndex + 1}`,
      color: driver.color,
      coords: extractPlaybackCoords(driver),
    })).filter((d) => d.coords.length >= 2);
  }, [visibleDrivers]);

  const hasRoutes = driverCoords.length > 0;

  useEffect(() => {
    if (!isActive) {
      setIsPlaying(false);
      setProgress(0);
      if (animationRef.current) {
        cancelAnimationFrame(animationRef.current);
        animationRef.current = null;
      }
      lastTimeRef.current = null;
    }
  }, [isActive]);

  useEffect(() => {
    if (!isPlaying || !hasRoutes) return;

    const animate = (timestamp) => {
      if (lastTimeRef.current === null) {
        lastTimeRef.current = timestamp;
        animationRef.current = requestAnimationFrame(animate);
        return;
      }

      const deltaMs = timestamp - lastTimeRef.current;
      lastTimeRef.current = timestamp;

      const deltaProgress = (deltaMs / 1000) * BASE_SPEED * SPEEDS[speedIndex].multiplier;
      setProgress((prev) => {
        const next = prev + deltaProgress;
        if (next >= 1) {
          setIsPlaying(false);
          setProgress(0);
          return 0;
        }
        return next;
      });

      animationRef.current = requestAnimationFrame(animate);
    };

    animationRef.current = requestAnimationFrame(animate);
    return () => {
      if (animationRef.current) {
        cancelAnimationFrame(animationRef.current);
        animationRef.current = null;
      }
      lastTimeRef.current = null;
    };
  }, [isPlaying, hasRoutes, speedIndex]);

  const togglePlay = () => {
    if (progress >= 1) {
      setProgress(0);
    }
    setIsPlaying((prev) => !prev);
  };

  const reset = () => {
    setIsPlaying(false);
    setProgress(0);
    lastTimeRef.current = null;
  };

  const handleSpeedChange = (delta) => {
    setSpeedIndex((prev) => Math.max(0, Math.min(SPEEDS.length - 1, prev + delta)));
  };

  const handleScrub = (e) => {
    const value = Number(e.target.value) / 100;
    setProgress(value);
  };

  useEffect(() => {
    if (!isActive || !hasRoutes) return;
    if (progress >= 1) {
      setProgress(0);
      setIsPlaying(false);
    }
  }, [driverRoutes, hiddenDriverIds, isActive, hasRoutes]);

  const positions = useMemo(() => {
    return driverCoords.map((driver) => {
      const pos = interpolateRoutePosition(driver.coords, progress);
      return pos ? { ...pos, driver } : null;
    }).filter(Boolean);
  }, [driverCoords, progress]);

  return (
    <>
      {positions.map((p) => (
        <CircleMarker
          key={p.driver.driverIndex}
          center={[p.lat, p.lng]}
          radius={10}
          pathOptions={{
            color: '#ffffff',
            weight: 2.5,
            fillColor: p.driver.color,
            fillOpacity: 1,
            interactive: false,
          }}
        >
          <Tooltip
            content={`${p.driver.driverName} (${Math.round(progress * 100)}%)`}
            direction="top"
            permanent={true}
            opacity={0.95}
            className="text-[10px] font-medium"
          />
        </CircleMarker>
      ))}

      <button
        type="button"
        onClick={() => setIsActive((prev) => !prev)}
        disabled={!hasRoutes}
        className={`absolute top-4 left-4 z-[1000] inline-flex items-center gap-1.5 rounded-xl px-3 py-2 text-xs font-semibold shadow-lg backdrop-blur-md border transition-all cursor-pointer ${
          !hasRoutes
            ? 'bg-slate-800/50 text-slate-500 border-slate-700/50 cursor-not-allowed'
            : isActive
            ? 'bg-sky-500/20 text-sky-300 border-sky-500/40'
            : 'bg-slate-900/90 text-slate-100 border-slate-700/80 hover:bg-slate-800'
        }`}
        title="Toggle route playback simulator"
      >
        <FastForward className="w-3.5 h-3.5" />
        Simulate
      </button>

      {isActive && (
        <div className="absolute top-14 left-4 z-[1000] animate-slide-down">
          <div className="rounded-xl bg-slate-900/95 border border-slate-700/80 shadow-xl backdrop-blur-md p-2.5 flex items-center gap-2 min-w-[280px]">
            <div className="inline-flex items-center gap-1.5">
              <button
                type="button"
                onClick={togglePlay}
                className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-slate-800 text-slate-100 hover:bg-slate-700 transition-colors cursor-pointer"
                title={isPlaying ? 'Pause' : 'Play'}
              >
                {isPlaying ? <Pause className="w-4 h-4" /> : <Play className="w-4 h-4" />}
              </button>
              <button
                type="button"
                onClick={reset}
                className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-slate-800 text-slate-300 hover:text-slate-100 hover:bg-slate-700 transition-colors cursor-pointer"
                title="Reset"
              >
                <RotateCcw className="w-4 h-4" />
              </button>
            </div>

            <div className="w-px h-6 bg-slate-700/60" />

            <div className="inline-flex items-center gap-1.5 text-[11px]">
              <span className="text-slate-400">Speed</span>
              <button
                type="button"
                onClick={() => handleSpeedChange(-1)}
                disabled={speedIndex === 0}
                className="inline-flex items-center gap-1 px-2 py-1 rounded-lg bg-slate-800 text-slate-300 hover:text-slate-100 hover:bg-slate-700 transition-colors cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
                title="Slower"
              >
                <Minus className="w-3.5 h-3.5" />
              </button>
              <span className="font-mono text-slate-100 w-14 text-center">
                {SPEEDS[speedIndex].label}
              </span>
              <button
                type="button"
                onClick={() => handleSpeedChange(1)}
                disabled={speedIndex === SPEEDS.length - 1}
                className="inline-flex items-center gap-1 px-2 py-1 rounded-lg bg-slate-800 text-slate-300 hover:text-slate-100 hover:bg-slate-700 transition-colors cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
                title="Faster"
              >
                <Plus className="w-3.5 h-3.5" />
              </button>
            </div>

            <div className="w-px h-6 bg-slate-700/60" />

            <div className="flex-1 inline-flex items-center gap-2 text-[11px]">
              <input
                type="range"
                min="0"
                max="100"
                value={Math.round(progress * 100)}
                onChange={handleScrub}
                className="flex-1 accent-sky-500 cursor-pointer"
                title="Scrub progress"
              />
              <span className="font-mono text-slate-300 w-12 text-right">
                {Math.round(progress * 100)}%
              </span>
            </div>

            <button
              type="button"
              onClick={() => setIsActive(false)}
              className="inline-flex items-center gap-1 px-2 py-1 rounded-lg text-[10px] text-slate-300 hover:text-slate-100 hover:bg-slate-800 transition-colors cursor-pointer"
              title="Exit simulator"
            >
              <X className="w-3 h-3" />
            </button>
          </div>
        </div>
      )}
    </>
  );
}