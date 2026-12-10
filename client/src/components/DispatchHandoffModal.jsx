import { useState, useRef, useEffect } from 'react';
import { Send, Copy, Download, ChevronDown, FileText, MessageSquare } from 'lucide-react';
import { formatDriverDispatchText, buildWhatsAppShareUrl } from '../utils/dispatchFormatter';
import { getVehicleProfile } from '../utils/vehicleProfiles';

export default function DispatchHandoffModal({
  optimizedRoute,
  driverRoster = [],
}) {
  const [isOpen, setIsOpen] = useState(false);
  const [activeDriverIdx, setActiveDriverIdx] = useState(0);
  const [copied, setCopied] = useState(false);
  const modalRef = useRef(null);
  const buttonRef = useRef(null);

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
    if (optimizedRoute?.drivers?.length) {
      setIsOpen(true);
      setActiveDriverIdx(0);
    }
  };

  const handleClose = () => {
    setIsOpen(false);
    setCopied(false);
  };

  const drivers = optimizedRoute?.drivers || [];

  const activeDriverRoute = drivers[activeDriverIdx];
  const activeRosterDriver = driverRoster[activeDriverIdx];
  const activeVehicleProfile = activeRosterDriver?.vehicleProfileId
    ? getVehicleProfile(activeRosterDriver.vehicleProfileId)
    : getVehicleProfile('van');

  const dispatchText = activeDriverRoute
    ? formatDriverDispatchText(activeDriverRoute, activeRosterDriver, activeVehicleProfile)
    : '';

  const handleCopy = async () => {
    if (!dispatchText) return;
    try {
      await navigator.clipboard.writeText(dispatchText);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      const textarea = document.createElement('textarea');
      textarea.value = dispatchText;
      document.body.appendChild(textarea);
      textarea.select();
      document.execCommand('copy');
      document.body.removeChild(textarea);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    }
  };

  const handleWhatsApp = () => {
    if (!dispatchText || !activeRosterDriver?.phone) return;
    const url = buildWhatsAppShareUrl(activeRosterDriver.phone, dispatchText);
    window.open(url, '_blank', 'noopener,noreferrer');
  };

  const handleDownload = () => {
    if (!dispatchText) return;
    const driverName = activeRosterDriver?.name || `Driver ${activeDriverIdx + 1}`;
    const safeName = driverName.toLowerCase().replace(/[^a-z0-9]+/g, '-');
    const blob = new Blob([dispatchText], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `dispatch-${safeName}.txt`;
    link.click();
    URL.revokeObjectURL(url);
  };

  if (!optimizedRoute || !drivers.length) {
    return (
      <button
        ref={buttonRef}
        type="button"
        disabled
        className="inline-flex items-center gap-1.5 rounded-lg border border-slate-800 bg-slate-900/50 px-3 py-1.5 text-xs font-semibold text-slate-500 cursor-not-allowed"
      >
        <FileText className="w-3.5 h-3.5" />
        Dispatch Sheets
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
        <FileText className="w-3.5 h-3.5" />
        Dispatch Sheets
      </button>

      {isOpen && (
        <div
          ref={modalRef}
          className="fixed inset-0 z-50 flex items-center justify-center px-4 py-8 animate-fade-in"
          onClick={handleClose}
        >
          <div className="absolute inset-0 bg-slate-950/80 backdrop-blur-sm" />
          <div
            className="relative w-full max-w-3xl max-h-[85vh] overflow-hidden rounded-2xl border border-slate-700 bg-slate-900/95 flex flex-col animate-slide-down"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between border-b border-slate-800 p-4">
              <h2 className="text-lg font-bold text-slate-100 flex items-center gap-2">
                <FileText className="w-5 h-5 text-sky-400" />
                Dispatch Handoff Sheets
              </h2>
              <button
                type="button"
                onClick={handleClose}
                className="rounded-lg p-1.5 text-slate-400 hover:text-slate-200 hover:bg-slate-800 transition-colors cursor-pointer"
              >
                <ChevronDown className="w-5 h-5" />
              </button>
            </div>

            <div className="flex gap-2 overflow-x-auto px-4 py-2 border-b border-slate-800">
              {drivers.map((driver, idx) => (
                <button
                  key={driver.driverIndex}
                  type="button"
                  onClick={() => {
                    setActiveDriverIdx(idx);
                    setCopied(false);
                  }}
                  className={`shrink-0 inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold border transition-all cursor-pointer ${
                    activeDriverIdx === idx
                      ? 'bg-slate-800 border-sky-500/60 text-sky-200'
                      : 'bg-slate-900/60 border-slate-800 text-slate-400 hover:text-slate-200'
                  }`}
                >
                  <span
                    className="w-2.5 h-2.5 rounded-full"
                    style={{ backgroundColor: driver.color || '#10b981' }}
                  />
                  {driver.name}
                </button>
              ))}
            </div>

            <div className="flex-1 overflow-y-auto p-4 space-y-4">
              {activeDriverRoute && (
                <>
                  <div className="rounded-xl border border-slate-800 bg-slate-950/50 p-3 space-y-1.5">
                    <div className="flex items-center gap-2">
                      <span
                        className="w-2.5 h-2.5 rounded-full"
                        style={{ backgroundColor: activeDriverRoute.color || '#10b981' }}
                      />
                      <span className="text-sm font-bold text-slate-100">{activeRosterDriver?.name || `Driver ${activeDriverIdx + 1}`}</span>
                      {activeRosterDriver?.phone && (
                        <span className="text-xs text-slate-400 font-normal ml-1">({activeRosterDriver.phone})</span>
                      )}
                    </div>
                    <p className="text-xs text-slate-400">{activeVehicleProfile.name} · {activeDriverRoute.totalDistanceKm} km · {activeDriverRoute.stops?.filter(s => !s.isDepot).length || 0} stops</p>
                  </div>

                  <div className="rounded-xl border border-slate-800 bg-slate-950/50 overflow-hidden">
                    <pre className="p-4 text-xs font-mono text-slate-300 whitespace-pre-wrap max-h-[50vh] overflow-y-auto select-text">
{dispatchText}
                    </pre>
                  </div>

                  <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-slate-800">
                    <button
                      type="button"
                      onClick={handleCopy}
                      className="inline-flex items-center gap-1.5 rounded-lg bg-sky-500 hover:bg-sky-400 text-slate-950 font-semibold text-xs py-2 px-3 transition-colors cursor-pointer"
                    >
                      <Copy className="w-3.5 h-3.5" />
                      {copied ? 'Copied!' : 'Copy Dispatch Text'}
                    </button>

                    {activeRosterDriver?.phone && (
                      <button
                        type="button"
                        onClick={handleWhatsApp}
                        className="inline-flex items-center gap-1.5 rounded-lg bg-green-500 hover:bg-green-400 text-slate-950 font-semibold text-xs py-2 px-3 transition-colors cursor-pointer"
                      >
                        <MessageSquare className="w-3.5 h-3.5" />
                        Share via WhatsApp
                      </button>
                    )}

                    <button
                      type="button"
                      onClick={handleDownload}
                      className="inline-flex items-center gap-1.5 rounded-lg border border-slate-700 bg-slate-900 hover:bg-slate-800 text-slate-300 font-semibold text-xs py-2 px-3 transition-colors cursor-pointer"
                    >
                      <Download className="w-3.5 h-3.5" />
                      Download .txt
                    </button>

                    <button
                      type="button"
                      onClick={handleClose}
                      className="ml-auto inline-flex items-center gap-1.5 rounded-lg border border-slate-700 bg-slate-900 hover:bg-slate-800 text-slate-300 font-semibold text-xs py-2 px-3 transition-colors cursor-pointer"
                    >
                      Done
                    </button>
                  </div>
                </>
              )}
            </div>
          </div>
        </div>
      )}
    </>
  );
}