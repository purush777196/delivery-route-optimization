import { useState, useRef, useEffect } from 'react';
import { Map, ChevronUp, ChevronDown, Check } from 'lucide-react';
import { MAP_TILE_LAYERS, getTileLayer, setTileLayer } from '../utils/mapTileLayers';

export default function MapLayerSwitcher({ tileLayerId, onChange }) {
  const [isOpen, setIsOpen] = useState(false);
  const [activeLayerId, setActiveLayerId] = useState(tileLayerId);
  const buttonRef = useRef(null);
  const dropdownRef = useRef(null);

  useEffect(() => {
    setActiveLayerId(tileLayerId);
  }, [tileLayerId]);

  useEffect(() => {
    function handleClickOutside(e) {
      if (dropdownRef.current && !dropdownRef.current.contains(e.target) && buttonRef.current && !buttonRef.current.contains(e.target)) {
        setIsOpen(false);
      }
    }
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const handleSelect = (layerId) => {
    setActiveLayerId(layerId);
    setTileLayer(layerId);
    onChange?.(layerId);
    setIsOpen(false);
  };

  const activeLayer = getTileLayer(activeLayerId);

  return (
    <div className="relative" ref={dropdownRef}>
      <button
        ref={buttonRef}
        type="button"
        onClick={() => setIsOpen((prev) => !prev)}
        className="inline-flex items-center gap-1.5 rounded-xl bg-slate-900/90 hover:bg-slate-800 text-slate-200 border border-slate-700/80 px-3 py-2 text-xs font-semibold shadow-lg backdrop-blur-md transition-all cursor-pointer"
        title="Switch map tile style"
      >
        <Map className="w-3.5 h-3.5 text-sky-400" />
        {activeLayer.name}
        {isOpen ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
      </button>

      {isOpen && (
        <div className="absolute top-full right-0 mt-1.5 z-[1000] min-w-[160px] rounded-xl border border-slate-700 bg-slate-900/95 shadow-xl backdrop-blur-md overflow-hidden animate-slide-down">
          <div className="px-2 py-1.5 border-b border-slate-800">
            <span className="text-[11px] font-semibold text-slate-400 uppercase tracking-wider">Map Style</span>
          </div>
          <div className="py-1">
            {MAP_TILE_LAYERS.map((layer) => (
              <button
                key={layer.id}
                type="button"
                onClick={() => handleSelect(layer.id)}
                className={`w-full flex items-center gap-2 px-3 py-2 text-xs font-medium text-slate-200 transition-colors cursor-pointer ${
                  activeLayerId === layer.id ? 'bg-slate-800' : 'hover:bg-slate-800/50'
                }`}
              >
                <span
                  className={`w-2.5 h-2.5 rounded-full ${
                    activeLayerId === layer.id ? 'bg-sky-400' : 'bg-slate-700'
                  }`}
                >
                  {activeLayerId === layer.id && <Check className="w-2.5 h-2.5 text-slate-950" />}
                </span>
                <span>{layer.name}</span>
              </button>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}