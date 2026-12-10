import { useState, useRef, useEffect, useCallback, useMemo } from 'react';
import {
  Bell,
  Copy,
  Check,
  MessageSquare,
  Phone,
  Filter,
  X,
  ChevronDown,
  ChevronUp,
  User,
  Truck,
  MapPin,
  Clock,
} from 'lucide-react';
import { useDeliveryStatus } from '../hooks/useDeliveryStatus';
import { buildRouteLegs } from '../utils/routeLegs';
import {
  NOTIFICATION_TEMPLATES,
  formatCustomerMessage,
  buildCustomerWhatsAppUrl,
  buildCustomerSmsUrl,
  getRecommendedTemplate,
} from '../utils/customerNotifications';

const TEMPLATE_KEYS = Object.keys(NOTIFICATION_TEMPLATES);

export default function CustomerNotifyModal({ driverRoutes, drivers }) {
  const [isOpen, setIsOpen] = useState(false);
  const [selectedDriverFilter, setSelectedDriverFilter] = useState('all');
  const [globalTemplate, setGlobalTemplate] = useState('en_route');
  const [perStopTemplates, setPerStopTemplates] = useState({});
  const [copiedMessageId, setCopiedMessageId] = useState(null);
  const modalRef = useRef(null);

  const hasRoutes = driverRoutes && driverRoutes.length > 0;
  const { statusMap } = useDeliveryStatus();

  const allStops = useMemo(() => {
    if (!driverRoutes || !driverRoutes.length) return [];
    const stops = [];
    driverRoutes.forEach((route) => {
      const driverIndex = route.driverIndex ?? 0;
      const driverInfo = drivers?.find((d) => d.driverIndex === driverIndex) || { name: `Driver ${driverIndex + 1}` };
      (route.stops || []).forEach((stop) => {
        if (!stop.isDepot && stop.id) {
          stops.push({ ...stop, driverIndex, driverName: driverInfo.name });
        }
      });
    });
    return stops;
  }, [driverRoutes, drivers]);

  const filteredStops = useMemo(() => {
    if (selectedDriverFilter === 'all') return allStops;
    return allStops.filter((s) => s.driverIndex === Number(selectedDriverFilter));
  }, [allStops, selectedDriverFilter]);

  const driverOptions = useMemo(() => {
    const seen = new Set();
    return driverRoutes
      ?.filter((r) => {
        if (seen.has(r.driverIndex)) return false;
        seen.add(r.driverIndex);
        return true;
      })
      .map((r) => ({
        driverIndex: r.driverIndex,
        driverName: drivers?.find((d) => d.driverIndex === r.driverIndex)?.name || `Driver ${r.driverIndex + 1}`,
      })) || [];
  }, [driverRoutes, drivers]);

  const legsByDriver = useMemo(() => {
    const map = {};
    driverRoutes?.forEach((route) => {
      const legs = buildRouteLegs(route.stops || []);
      map[route.driverIndex] = legs;
    });
    return map;
  }, [driverRoutes]);

  const getStopEta = (stop) => {
    const driverLegs = legsByDriver[stop.driverIndex] || [];
    const leg = driverLegs.find((l) => l.toLabel === stop.label);
    if (leg && leg.eta) return leg.eta;
    if (leg && leg.durationMin) {
      const mins = leg.durationMin;
      const h = Math.floor(mins / 60);
      const m = mins % 60;
      return h > 0 ? `${h}h ${m}m` : `${m}min`;
    }
    return 'Soon';
  };

  const getPodRecord = (stopId) => statusMap[stopId] || null;
  const getPodStatus = (stopId) => statusMap[stopId]?.status || 'pending';

  const handleCopyMessage = async (message, stopId) => {
    try {
      await navigator.clipboard.writeText(message);
      setCopiedMessageId(stopId);
      setTimeout(() => setCopiedMessageId(null), 2000);
    } catch {
      // fallback for non-secure contexts
      const textarea = document.createElement('textarea');
      textarea.value = message;
      document.body.appendChild(textarea);
      textarea.select();
      document.execCommand('copy');
      document.body.removeChild(textarea);
      setCopiedMessageId(stopId);
      setTimeout(() => setCopiedMessageId(null), 2000);
    }
  };

  const handleCopyAll = async () => {
    const messages = filteredStops.map((stop) => {
      const templateKey = perStopTemplates[stop.id] || globalTemplate;
      const podRecord = getPodRecord(stop.id);
      const message = formatCustomerMessage(stop, {
        driverName: stop.driverName,
        eta: getStopEta(stop),
        templateKey,
        podRecord,
      });
      return `[${stop.driverName} → ${stop.label}]\n${message}`;
    });
    const combined = messages.join('\n\n---\n\n');
    await handleCopyMessage(combined, 'all');
  };

  const handleOpenWhatsApp = (phone, message) => {
    const url = buildCustomerWhatsAppUrl(phone, message);
    if (url) window.open(url, '_blank', 'noopener,noreferrer');
  };

  const handleOpenSms = (phone, message) => {
    const url = buildCustomerSmsUrl(phone, message);
    if (url) window.open(url, '_blank', 'noopener,noreferrer');
  };

  useEffect(() => {
    function handleClickOutside(e) {
      if (modalRef.current && !modalRef.current.contains(e.target)) {
        setIsOpen(false);
      }
    }
    if (isOpen) {
      document.addEventListener('mousedown', handleClickOutside);
      document.body.style.overflow = 'hidden';
    }
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
      document.body.style.overflow = '';
    };
  }, [isOpen]);

  if (!hasRoutes) return null;

  return (
    <div ref={modalRef}>
      <button
        type="button"
        onClick={() => setIsOpen(true)}
        disabled={!allStops.length}
        className={`inline-flex items-center gap-1.5 rounded-xl px-3 py-2 text-xs font-semibold shadow-lg backdrop-blur-md border transition-all cursor-pointer ${
          !allStops.length
            ? 'bg-slate-800/50 text-slate-500 border-slate-700/50 cursor-not-allowed'
            : 'bg-slate-900/90 text-slate-100 border-slate-700/80 hover:bg-slate-800'
        }`}
        title="Send ETA notifications to customers"
      >
        <Bell className="w-3.5 h-3.5" />
        Notify Customers
        {allStops.length > 0 && (
          <span className="inline-flex items-center justify-center w-5 h-5 rounded-full bg-sky-500/20 text-sky-400 text-[10px] font-bold">
            {allStops.length}
          </span>
        )}
      </button>

      {isOpen && (
        <div className="fixed inset-0 z-[1000] animate-fade-in">
          <div className="absolute inset-0 bg-black/50" onClick={() => setIsOpen(false)} />
          <div className="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 w-full max-w-4xl max-h-[90vh] overflow-y-auto rounded-2xl bg-slate-950 border border-slate-700/80 shadow-2xl animate-slide-down">
            <div className="flex items-center justify-between border-b border-slate-700/60 px-4 py-3">
              <div className="flex items-center gap-2">
                <Bell className="w-5 h-5 text-amber-400" />
                <span className="text-lg font-bold text-slate-100">Customer ETA Notifications</span>
                <span className="text-[10px] text-slate-400">({filteredStops.length} stops)</span>
              </div>
              <button
                type="button"
                onClick={() => setIsOpen(false)}
                className="inline-flex items-center gap-1 p-1.5 rounded-lg text-slate-400 hover:text-slate-100 hover:bg-slate-800 transition-colors cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-4 space-y-4">
              {/* Toolbar */}
              <div className="flex flex-wrap items-center gap-3 rounded-xl border border-slate-700/60 bg-slate-900/50 p-3">
                <div className="flex items-center gap-2">
                  <Filter className="w-4 h-4 text-slate-400" />
                  <select
                    value={selectedDriverFilter}
                    onChange={(e) => setSelectedDriverFilter(e.target.value)}
                    className="rounded-lg border border-slate-700 bg-slate-950 px-2.5 py-1.5 text-xs text-slate-100 focus:border-emerald-500 focus:outline-none"
                  >
                    <option value="all">All Drivers</option>
                    {driverOptions.map((d) => (
                      <option key={d.driverIndex} value={d.driverIndex}>{d.driverName}</option>
                    ))}
                  </select>
                </div>

                <div className="flex items-center gap-2 border-l border-slate-700/60 pl-3 ml-2">
                  <span className="text-[10px] text-slate-400">Global Template:</span>
                  <select
                    value={globalTemplate}
                    onChange={(e) => setGlobalTemplate(e.target.value)}
                    className="rounded-lg border border-slate-700 bg-slate-950 px-2.5 py-1.5 text-xs text-slate-100 focus:border-emerald-500 focus:outline-none"
                  >
                    {TEMPLATE_KEYS.map((key) => (
                      <option key={key} value={key}>{NOTIFICATION_TEMPLATES[key].label}</option>
                    ))}
                  </select>
                </div>

                <div className="flex-1" />

                <button
                  type="button"
                  onClick={handleCopyAll}
                  className="inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold bg-sky-500/20 text-sky-300 border border-sky-500/40 hover:bg-sky-500/30 transition-colors cursor-pointer"
                  title="Copy all messages"
                >
                  <Copy className="w-3.5 h-3.5" />
                  Copy All Messages
                </button>
              </div>

              {/* Stops List */}
              <div className="space-y-2 max-h-[55vh] overflow-y-auto pr-1">
                {filteredStops.length === 0 ? (
                  <div className="rounded-xl border border-dashed border-slate-700/60 bg-slate-900/30 p-6 text-center">
                    <MessageSquare className="w-8 h-8 text-slate-600 mx-auto mb-2" />
                    <p className="text-sm text-slate-400">No delivery stops for selected driver</p>
                  </div>
                ) : (
                  filteredStops.map((stop) => {
                    const podRecord = getPodRecord(stop.id);
                    const podStatus = getPodStatus(stop.id);
                    const recommendedTemplate = getRecommendedTemplate(podStatus);
                    const activeTemplate = perStopTemplates[stop.id] || globalTemplate;
                    const message = formatCustomerMessage(stop, {
                      driverName: stop.driverName,
                      eta: getStopEta(stop),
                      templateKey: activeTemplate,
                      podRecord,
                    });
                    const whatsappUrl = buildCustomerWhatsAppUrl(stop.phone || stop.contactPhone, message);
                    const smsUrl = buildCustomerSmsUrl(stop.phone || stop.contactPhone, message);
                    const hasPhone = !!whatsappUrl;

                    return (
                      <div
                        key={stop.id}
                        className="rounded-xl border border-slate-700/60 bg-slate-900/50 p-3 space-y-2.5 animate-fade-in"
                      >
                        <div className="flex items-start justify-between gap-2">
                          <div className="flex items-center gap-2 flex-1 min-w-0">
                            <div className="w-7 h-7 rounded-lg bg-slate-800 flex items-center justify-center text-[10px] font-bold text-slate-400 shrink-0">
                              {stop.stopNumber ?? stop.sequence ?? '?'}
                            </div>
                            <div className="min-w-0">
                              <div className="flex items-center gap-1.5 flex-wrap">
                                <span className="font-medium text-slate-100 truncate">{stop.label}</span>
                                {stop.customerName && (
                                  <span className="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded text-[10px] font-medium bg-emerald-500/20 text-emerald-300 border border-emerald-500/30">
                                    <User className="w-3 h-3" />
                                    {stop.customerName}
                                  </span>
                                )}
                              </div>
                              <div className="flex items-center gap-2 mt-0.5 text-[10px] text-slate-400">
                                <span className="flex items-center gap-0.5">
                                  <Truck className="w-3 h-3" />
                                  {stop.driverName}
                                </span>
                                <span className="flex items-center gap-0.5">
                                  <MapPin className="w-3 h-3" />
                                  ETA: {getStopEta(stop)}
                                </span>
                                <span
                                  className={`inline-flex items-center gap-0.5 rounded px-1.5 py-0.5 text-[10px] font-medium ${
                                    podStatus === 'delivered' ? 'bg-emerald-500/20 text-emerald-300'
                                    : podStatus === 'in_transit' ? 'bg-sky-500/20 text-sky-300'
                                    : podStatus === 'failed' ? 'bg-rose-500/20 text-rose-300'
                                    : 'bg-slate-800 text-slate-400'
                                  }`}
                                >
                                  {podStatus === 'delivered' && <Check className="w-3 h-3" />}
                                  {podStatus === 'in_transit' && <Truck className="w-3 h-3" />}
                                  {podStatus === 'failed' && <X className="w-3 h-3" />}
                                  {podStatus.charAt(0).toUpperCase() + podStatus.slice(1).replace('_', ' ')}
                                </span>
                              </div>
                            </div>
                          </div>
                        </div>

                        {/* Template selector per stop */}
                        <div className="flex items-center gap-2 text-[10px] text-slate-400">
                          <span className="shrink-0">Template:</span>
                          <select
                            value={activeTemplate}
                            onChange={(e) => setPerStopTemplates((prev) => ({ ...prev, [stop.id]: e.target.value }))}
                            className="rounded-lg border border-slate-700 bg-slate-950 px-2 py-1 text-xs text-slate-100 focus:border-emerald-500 focus:outline-none"
                          >
                            {TEMPLATE_KEYS.map((key) => {
                              const t = NOTIFICATION_TEMPLATES[key];
                              const isRecommended = key === recommendedTemplate;
                              return (
                                <option key={key} value={key}>
                                  {t.icon} {t.label}{isRecommended ? ' (recommended)' : ''}
                                </option>
                              );
                            })}
                          </select>
                          {activeTemplate !== recommendedTemplate && (
                            <span className="text-[9px] text-amber-400 italic">Recommended: {NOTIFICATION_TEMPLATES[recommendedTemplate].label}</span>
                          )}
                        </div>

                        {/* Message Preview */}
                        <div className="rounded-lg border border-slate-700/50 bg-slate-950/80 p-2.5">
                          <div className="font-mono text-[10px] text-slate-300 whitespace-pre-wrap leading-relaxed max-h-32 overflow-y-auto pr-1">
                            {message}
                          </div>
                        </div>

                        {/* Actions */}
                        <div className="flex flex-wrap items-center gap-2 pt-1">
                          <button
                            type="button"
                            onClick={() => handleCopyMessage(message, stop.id)}
                            className={`inline-flex items-center gap-1 rounded-lg px-2.5 py-1.5 text-xs font-semibold transition-all cursor-pointer ${
                              copiedMessageId === stop.id
                                ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/40 cursor-default'
                                : 'bg-slate-800/50 text-slate-300 border border-slate-700/60 hover:bg-emerald-500/10 hover:border-emerald-500/30 hover:text-emerald-300'
                            }`}
                          >
                            {copiedMessageId === stop.id ? (
                              <>
                                <Check className="w-3.5 h-3.5" />
                                Copied!
                              </>
                            ) : (
                              <>
                                <Copy className="w-3.5 h-3.5" />
                                Copy Message
                              </>
                            )}
                          </button>
                          {hasPhone && (
                            <>
                              <button
                                type="button"
                                onClick={() => handleOpenWhatsApp(stop.phone || stop.contactPhone, message)}
                                className="inline-flex items-center gap-1 rounded-lg px-2.5 py-1.5 text-xs font-semibold bg-green-500/20 text-green-300 border border-green-500/40 hover:bg-green-500/30 transition-colors cursor-pointer"
                                title="Open WhatsApp"
                              >
                                <MessageSquare className="w-3.5 h-3.5" />
                                WhatsApp
                              </button>
                              <button
                                type="button"
                                onClick={() => handleOpenSms(stop.phone || stop.contactPhone, message)}
                                className="inline-flex items-center gap-1 rounded-lg px-2.5 py-1.5 text-xs font-semibold bg-sky-500/20 text-sky-300 border border-sky-500/40 hover:bg-sky-500/30 transition-colors cursor-pointer"
                                title="Open SMS"
                              >
                                <Phone className="w-3.5 h-3.5" />
                                SMS
                              </button>
                            </>
                          )}
                          {!hasPhone && (
                            <span className="text-[10px] text-slate-500 italic">No phone number on stop</span>
                          )}
                        </div>
                      </div>
                    );
                  })
                )}
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}