import { useState, useRef, useEffect } from 'react';
import { Package, Copy, Check, ChevronDown, Truck, AlertTriangle, Snowflake, Dumbbell, FileText } from 'lucide-react';

export default function LoadingManifestModal({
  manifest,
  optimizedRoute,
}) {
  const [isOpen, setIsOpen] = useState(false);
  const [activeDriverIdx, setActiveDriverIdx] = useState(0);
  const [localManifest, setLocalManifest] = useState(null);
  const [copied, setCopied] = useState(false);
  const modalRef = useRef(null);
  const buttonRef = useRef(null);

  useEffect(() => {
    if (manifest) {
      setLocalManifest(JSON.parse(JSON.stringify(manifest)));
      setActiveDriverIdx(0);
    }
  }, [manifest]);

  useEffect(() => {
    function handleClickOutside(e) {
      if (modalRef.current && !modalRef.current.contains(e.target) && buttonRef.current && !buttonRef.current.contains(e.target)) {
        setIsOpen(false);
      }
    }
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const handleOpen = () => {
    if (localManifest) {
      setIsOpen(true);
    }
  };

  const handleClose = () => {
    setIsOpen(false);
  };

  const activeManifest = localManifest?.[activeDriverIdx];

  const toggleLoaded = (loadSeq) => {
    setLocalManifest((prev) => {
      if (!prev) return prev;
      return prev.map((driverManifest, driverIdx) => {
        if (driverIdx !== activeDriverIdx) return driverManifest;
        return {
          ...driverManifest,
          loadingSequence: driverManifest.loadingSequence.map((item) =>
            item.loadSeq === loadSeq ? { ...item, loaded: !item.loaded } : item
          ),
        };
      });
    });
  };

  const copyManifest = async () => {
    if (!activeManifest) return;
    const text = generateManifestText(activeManifest);
    try {
      await navigator.clipboard.writeText(text);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      // fallback
      const textarea = document.createElement('textarea');
      textarea.value = text;
      document.body.appendChild(textarea);
      textarea.select();
      document.execCommand('copy');
      document.body.removeChild(textarea);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    }
  };

  const getTagConfig = (tagId) => {
    switch (tagId) {
      case 'fragile':
        return { label: 'Fragile', icon: Package, color: 'text-sky-400', bg: 'bg-sky-500/20' };
      case 'heavy':
        return { label: 'Heavy', icon: Dumbbell, color: 'text-amber-400', bg: 'bg-amber-500/20' };
      case 'cold_chain':
        return { label: 'Cold Chain', icon: Snowflake, color: 'text-blue-400', bg: 'bg-blue-500/20' };
      case 'cod':
        return { label: 'COD', icon: FileText, color: 'text-emerald-400', bg: 'bg-emerald-500/20' };
      case 'signature':
        return { label: 'Signature', icon: FileText, color: 'text-violet-400', bg: 'bg-violet-500/20' };
      default:
        return { label: tagId, icon: Package, color: 'text-slate-400', bg: 'bg-slate-700' };
    }
  };

  const renderTag = (tagId) => {
    const config = getTagConfig(tagId);
    const Icon = config.icon;
    return (
      <span key={tagId} className={`inline-flex items-center gap-1 rounded px-1.5 py-0.5 text-[9px] font-bold ${config.bg} ${config.color} border border-current/30`}>
        <Icon className="w-2.5 h-2.5" />
        {config.label}
      </span>
    );
  };

  const renderZoneHint = (zoneHint) => {
    const isDoor = zoneHint === 'Door / Front';
    const isBack = zoneHint === 'Back / Deep';
    return (
      <span className={`inline-flex items-center gap-1 rounded px-1.5 py-0.5 text-[9px] font-bold ${
        isDoor ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/40' :
        isBack ? 'bg-rose-500/20 text-rose-300 border border-rose-500/40' :
        'bg-slate-700 text-slate-300 border border-slate-600'
      }`}>
        {zoneHint}
      </span>
    );
  };

  if (!optimizedRoute || !localManifest || localManifest.length === 0) {
    return (
      <button
        ref={buttonRef}
        type="button"
        disabled
        className="inline-flex items-center gap-1.5 rounded-lg border border-slate-800 bg-slate-900/50 px-3 py-1.5 text-xs font-semibold text-slate-500 cursor-not-allowed"
      >
        <Package className="w-3.5 h-3.5" />
        Loading Manifest
      </button>
    );
  }

  return (
    <>
      <button
        ref={buttonRef}
        type="button"
        onClick={handleOpen}
        className="inline-flex items-center gap-1.5 rounded-lg border border-slate-700 bg-slate-900 hover:bg-slate-800 px-3 py-1.5 text-xs font-semibold text-slate-200 transition-colors cursor-pointer"
      >
        <Package className="w-3.5 h-3.5" />
        Loading Manifest
      </button>

      {isOpen && (
        <div
          ref={modalRef}
          className="fixed inset-0 z-50 flex items-center justify-center px-4 py-8 animate-fade-in"
          onClick={handleClose}
        >
          <div className="absolute inset-0 bg-slate-950/80 backdrop-blur-sm" />
          <div
            className="relative w-full max-w-4xl max-h-[85vh] overflow-y-auto rounded-2xl border border-slate-700 bg-slate-900/95 p-4 space-y-4 animate-slide-down"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between">
              <h2 className="text-lg font-bold text-slate-100 flex items-center gap-2">
                <Package className="w-5 h-5 text-sky-400" />
                Loading Manifest (LIFO)
              </h2>
              <button
                type="button"
                onClick={handleClose}
                className="rounded-lg p-1.5 text-slate-400 hover:text-slate-200 hover:bg-slate-800 transition-colors cursor-pointer"
              >
                <ChevronDown className="w-5 h-5" />
              </button>
            </div>

            <p className="text-xs text-slate-400">
              Last In, First Out — Load #1 goes deepest (Back/Deep), Load #N at Door/Front. Tick items as loaded.
            </p>

            {localManifest.length > 1 && (
              <div className="flex gap-2 overflow-x-auto pb-2">
                {localManifest.map((driverManifest, idx) => (
                  <button
                    key={driverManifest.driverIndex}
                    type="button"
                    onClick={() => setActiveDriverIdx(idx)}
                    className={`shrink-0 inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold border transition-all cursor-pointer ${
                      activeDriverIdx === idx
                        ? 'bg-slate-800 border-sky-500/60 text-sky-200'
                        : 'bg-slate-900/60 border-slate-800 text-slate-400 hover:text-slate-200'
                    }`}
                  >
                    <span
                      className="w-2.5 h-2.5 rounded-full"
                      style={{ backgroundColor: optimizedRoute.drivers?.[idx]?.color || '#10b981' }}
                    />
                    {driverManifest.driverName}
                  </button>
                ))}
              </div>
            )}

            {activeManifest && (
              <div className="space-y-3">
                <div className="rounded-xl border border-slate-800 bg-slate-900/50 p-3 space-y-2">
                  <div className="flex items-center justify-between flex-wrap gap-2">
                    <div className="flex items-center gap-2">
                      <div className="w-8 h-8 rounded-lg bg-slate-800 flex items-center justify-center">
                        <Truck className="w-4 h-4 text-slate-400" />
                      </div>
                      <div>
                        <h3 className="text-sm font-bold text-slate-100">{activeManifest.driverName}</h3>
                        <p className="text-[11px] text-slate-400">{activeManifest.vehicleName}</p>
                      </div>
                    </div>
                    <div className="flex items-center gap-4 text-xs text-slate-400">
                      <span><strong>{activeManifest.totalPackages}</strong> packages</span>
                      <span><strong>{activeManifest.totalWeightKg} kg</strong> total</span>
                      <span className="text-amber-400"><strong>{activeManifest.heavyItemsCount}</strong> heavy</span>
                      <span className="text-sky-400"><strong>{activeManifest.fragileItemsCount}</strong> fragile</span>
                      <span className="text-blue-400"><strong>{activeManifest.coldChainItemsCount}</strong> cold chain</span>
                    </div>
                  </div>
                </div>

                <div className="rounded-xl border border-slate-800 bg-slate-950/50 overflow-hidden">
                  <div className="overflow-x-auto">
                    <table className="w-full text-xs">
                      <thead>
                        <tr className="bg-slate-900/80 border-b border-slate-800 text-slate-400">
                          <th className="p-2 text-left w-10">✓</th>
                          <th className="p-2 text-left w-16">Load #</th>
                          <th className="p-2 text-left w-20">Del #</th>
                          <th className="p-2 text-left w-24">Zone</th>
                          <th className="p-2 text-left w-16">Weight</th>
                          <th className="p-2 text-left w-48">Tags</th>
                          <th className="p-2 text-left">Stop / Address</th>
                        </tr>
                      </thead>
                      <tbody>
                        {activeManifest.loadingSequence.map((item) => (
                          <tr key={item.loadSeq} className="border-b border-slate-800/50 hover:bg-slate-900/50">
                            <td className="p-2">
                              <input
                                type="checkbox"
                                checked={item.loaded}
                                onChange={() => toggleLoaded(item.loadSeq)}
                                className="w-4 h-4 rounded border-slate-700 bg-slate-900 text-emerald-500 focus:ring-emerald-500 cursor-pointer"
                              />
                            </td>
                            <td className="p-2 font-bold text-slate-100">{item.loadSeq}</td>
                            <td className="p-2 text-slate-300">#{item.deliverySeq}</td>
                            <td className="p-2">{renderZoneHint(item.zoneHint)}</td>
                            <td className="p-2 font-medium text-slate-100">{item.weightKg} kg</td>
                            <td className="p-2 flex flex-wrap gap-1">
                              {item.tags.length > 0 ? item.tags.map(renderTag) : <span className="text-slate-500 text-[10px]">—</span>}
                            </td>
                            <td className="p-2">
                              <div className="font-medium text-slate-100 truncate">{item.stopLabel}</div>
                              <div className="text-[10px] text-slate-500 truncate">{item.address}</div>
                              <div className="text-[10px] text-slate-400">Window: {item.timeWindow}</div>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>

                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={copyManifest}
                    className="inline-flex items-center gap-1.5 rounded-lg bg-sky-500 hover:bg-sky-400 text-slate-950 font-semibold text-xs py-2 px-3 transition-colors cursor-pointer"
                  >
                    <Copy className="w-3.5 h-3.5" />
                    {copied ? 'Copied!' : 'Print / Copy Manifest'}
                  </button>
                  <button
                    type="button"
                    onClick={handleClose}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-slate-700 bg-slate-900 hover:bg-slate-800 text-slate-300 font-semibold text-xs py-2 px-3 transition-colors cursor-pointer"
                  >
                    Done
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>
      )}
    </>
  );
}

function generateManifestText(manifest) {
  const lines = [];
  lines.push('========================================');
  lines.push(`LOADING MANIFEST - ${manifest.driverName} (${manifest.vehicleName})`);
  lines.push(`Date: ${new Date().toLocaleDateString()}`);
  lines.push('========================================');
  lines.push('');
  lines.push(`Total Packages: ${manifest.totalPackages}`);
  lines.push(`Total Weight: ${manifest.totalWeightKg} kg`);
  lines.push(`Heavy Items (>=20kg or tagged): ${manifest.heavyItemsCount}`);
  lines.push(`Fragile Items: ${manifest.fragileItemsCount}`);
  lines.push(`Cold Chain Items: ${manifest.coldChainItemsCount}`);
  lines.push('');
  lines.push('LOADING ORDER (LIFO - Last In, First Out):');
  lines.push('Load # | Delivery # | Zone           | Weight | Tags                    | Stop');
  lines.push('-------|------------|----------------|--------|-------------------------|------------------------');
  
  const TAG_CATALOG = [
    { id: 'fragile', label: 'Fragile' },
    { id: 'heavy', label: 'Heavy Lift' },
    { id: 'cold_chain', label: 'Cold Chain' },
    { id: 'cod', label: 'Cash on Delivery' },
    { id: 'signature', label: 'Signature Required' },
  ];

  manifest.loadingSequence.forEach((item) => {
    const tagsStr = item.tags.length > 0 ? `[${item.tags.map(t => TAG_CATALOG.find(c => c.id === t)?.label || t).join(', ')}]` : '—';
    const loadedMark = item.loaded ? ' ✓' : '';
    lines.push(
      `${String(item.loadSeq).padStart(4)} | ${String(item.deliverySeq).padStart(8)} | ${item.zoneHint.padEnd(14)} | ${String(item.weightKg).padStart(4)} kg | ${tagsStr.padEnd(23)} | ${item.stopLabel}${loadedMark}`
    );
  });

  lines.push('');
  lines.push('INSTRUCTIONS:');
  lines.push('- Load items in order: Load #1 first (Back/Deep), Load #N last (Door/Front)');
  lines.push('- Fragile items: Place on top, secure separately');
  lines.push('- Cold Chain items: Load last, transfer to refrigerated unit immediately');
  lines.push('- Heavy Lift items (>=20kg): Use mechanical aid or two-person lift');
  lines.push('');
  lines.push('========================================');
  lines.push('End of Manifest');
  lines.push('========================================');

  return lines.join('\n');
}