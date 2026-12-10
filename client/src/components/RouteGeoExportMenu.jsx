import { useState, useRef, useEffect } from 'react';
import { Download, MapPin, FileText, Check } from 'lucide-react';
import {
  buildRouteGeoJson,
  buildRouteGpx,
  triggerFileDownload,
  buildRouteGeoJsonFilename,
  buildRouteGpxFilename,
} from '../utils/routeGeoExport';

export default function RouteGeoExportMenu({ driverRoutes, drivers, routeName }) {
  const [isOpen, setIsOpen] = useState(false);
  const [exported, setExported] = useState(false);
  const dropdownRef = useRef(null);

  useEffect(() => {
    function handleClickOutside(e) {
      if (dropdownRef.current && !dropdownRef.current.contains(e.target)) {
        setIsOpen(false);
      }
    }
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const hasRoutes = driverRoutes && driverRoutes.length > 0;

  const handleDownloadGeoJson = () => {
    const geojson = buildRouteGeoJson(driverRoutes, drivers);
    const filename = buildRouteGeoJsonFilename(routeName);
    triggerFileDownload(JSON.stringify(geojson, null, 2), filename, 'application/geo+json');
    setExported(true);
    setTimeout(() => setExported(false), 2000);
    setIsOpen(false);
  };

  const handleDownloadGpx = () => {
    const gpx = buildRouteGpx(driverRoutes, drivers);
    const filename = buildRouteGpxFilename(routeName);
    triggerFileDownload(gpx, filename, 'application/gpx+xml');
    setExported(true);
    setTimeout(() => setExported(false), 2000);
    setIsOpen(false);
  };

  if (!hasRoutes) return null;

  return (
    <div className="relative" ref={dropdownRef}>
      <button
        type="button"
        onClick={() => setIsOpen((prev) => !prev)}
        className={`inline-flex items-center gap-1.5 rounded-xl px-3 py-2 text-xs font-semibold shadow-lg backdrop-blur-md border transition-all cursor-pointer ${
          exported
            ? 'bg-emerald-500/20 text-emerald-300 border-emerald-500/40'
            : 'bg-slate-900/90 text-slate-100 border-slate-700/80 hover:bg-slate-800'
        }`}
        title="Export route as GeoJSON or GPX"
      >
        <MapPin className="w-3.5 h-3.5" />
        Export GPS
      </button>

      {exported && (
        <div className="absolute bottom-full left-0 mb-2 animate-fade-in">
          <span className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-500/20 border border-emerald-500/40 px-3 py-1.5 text-xs font-semibold text-emerald-300 shadow-lg backdrop-blur-md">
            <Check className="w-3.5 h-3.5" />
            Exported!
          </span>
        </div>
      )}

      {isOpen && (
        <div className="absolute right-0 top-full mt-1.5 z-[1000] animate-slide-down">
          <div className="rounded-xl bg-slate-900/95 border border-slate-700/80 shadow-xl backdrop-blur-md overflow-hidden min-w-[180px]">
            <button
              type="button"
              onClick={handleDownloadGeoJson}
              className="w-full flex items-center gap-2 px-3 py-2 text-xs text-slate-100 hover:bg-slate-800 transition-colors cursor-pointer"
            >
              <FileText className="w-3.5 h-3.5 text-emerald-400" />
              <span className="font-medium">Download GeoJSON</span>
              <span className="ml-auto text-[10px] text-slate-500">.geojson</span>
            </button>
            <div className="border-t border-slate-700/80" />
            <button
              type="button"
              onClick={handleDownloadGpx}
              className="w-full flex items-center gap-2 px-3 py-2 text-xs text-slate-100 hover:bg-slate-800 transition-colors cursor-pointer"
            >
              <Download className="w-3.5 h-3.5 text-sky-400" />
              <span className="font-medium">Download GPX</span>
              <span className="ml-auto text-[10px] text-slate-500">.gpx</span>
            </button>
          </div>
        </div>
      )}
    </div>
  );
}