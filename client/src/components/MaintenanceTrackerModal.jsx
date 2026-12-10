import { useState, useRef, useEffect } from 'react';
import { Wrench, Truck, AlertTriangle, CheckCircle2, Clock, Plus, Minus, Save, Loader2 } from 'lucide-react';

export default function MaintenanceTrackerModal({
  driverRoster = [],
  optimizedRoute,
  getMaintenanceStatus,
  updateRecord,
  logRouteMileage,
  markServiced,
}) {
  const [isOpen, setIsOpen] = useState(false);
  const [editingId, setEditingId] = useState(null);
  const [editOdometer, setEditOdometer] = useState('');
  const [editInterval, setEditInterval] = useState('');
  const [loggingRoute, setLoggingRoute] = useState(false);
  const modalRef = useRef(null);
  const buttonRef = useRef(null);

  useEffect(() => {
    function handleClickOutside(e) {
      if (modalRef.current && !modalRef.current.contains(e.target) && buttonRef.current && !buttonRef.current.contains(e.target)) {
        setIsOpen(false);
        setEditingId(null);
      }
    }
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const handleOpen = () => {
    setIsOpen(true);
  };

  const handleClose = () => {
    setIsOpen(false);
    setEditingId(null);
  };

  const startEdit = (driver) => {
    const status = getMaintenanceStatus(driver.id);
    setEditingId(driver.id);
    setEditOdometer(String(driver.currentOdometerKm || 0));
    setEditInterval(String(driver.serviceIntervalKm || 5000));
  };

  const saveEdit = (driverId) => {
    const odometer = parseInt(editOdometer, 10);
    const interval = parseInt(editInterval, 10);
    if (!isNaN(odometer) && !isNaN(interval)) {
      updateRecord(driverId, { currentOdometerKm: odometer, serviceIntervalKm: interval });
    }
    setEditingId(null);
  };

  const cancelEdit = () => {
    setEditingId(null);
  };

  const handleLogRoute = async () => {
    if (!optimizedRoute || !optimizedRoute.drivers?.length) return;
    setLoggingRoute(true);
    optimizedRoute.drivers.forEach((d) => {
      if (d.totalDistanceKm > 0) {
        logRouteMileage(d.driverIndex, d.totalDistanceKm);
      }
    });
    setTimeout(() => setLoggingRoute(false), 300);
  };

  const getStatusConfig = (status) => {
    switch (status) {
      case 'ok':
        return { label: 'OK', color: 'text-emerald-400', bg: 'bg-emerald-500/20', border: 'border-emerald-500/40', icon: CheckCircle2 };
      case 'due_soon':
        return { label: 'Due Soon', color: 'text-amber-400', bg: 'bg-amber-500/20', border: 'border-amber-500/40', icon: Clock };
      case 'overdue':
        return { label: 'Overdue', color: 'text-rose-400', bg: 'bg-rose-500/20', border: 'border-rose-500/40', icon: AlertTriangle };
      default:
        return { label: 'OK', color: 'text-emerald-400', bg: 'bg-emerald-500/20', border: 'border-emerald-500/40', icon: CheckCircle2 };
    }
  };

  const renderVehicleRow = (driver, idx) => {
    const rosterDriver = driverRoster[idx] || { name: `Driver ${idx + 1}`, vehicle: '' };
    const record = driver;
    const statusInfo = getMaintenanceStatus(driver.driverIndex ?? idx);
    const cfg = getStatusConfig(statusInfo.status);
    const progressPct = record.serviceIntervalKm > 0
      ? Math.min(100, Math.max(0, Math.round((statusInfo.kmSinceService / record.serviceIntervalKm) * 100)))
      : 0;
    const isEditing = editingId === (driver.driverIndex ?? idx);

    if (isEditing) {
      return (
        <div key={driver.driverIndex ?? idx} className="rounded-xl border border-sky-500/40 bg-sky-500/10 p-3 space-y-3 animate-slide-down">
          <div className="flex items-center gap-2">
            <span className="w-2.5 h-2.5 rounded-full" style={{ backgroundColor: driver.color || '#10b981' }} />
            <span className="text-sm font-semibold text-slate-100">{rosterDriver.name}</span>
            {rosterDriver.vehicle && <span className="text-xs text-slate-400 px-2 py-0.5 rounded bg-slate-800">{rosterDriver.vehicle}</span>}
          </div>
          <div className="grid grid-cols-2 gap-2 text-xs">
            <div>
              <label className="block text-slate-500 mb-0.5">Odometer (km)</label>
              <input
                type="number"
                min="0"
                step="1"
                value={editOdometer}
                onChange={(e) => setEditOdometer(e.target.value)}
                className="w-full rounded-lg border border-slate-700 bg-slate-900 px-2 py-1.5 text-sm text-slate-100 focus:border-sky-400 focus:outline-none"
              />
            </div>
            <div>
              <label className="block text-slate-500 mb-0.5">Service Interval (km)</label>
              <input
                type="number"
                min="100"
                step="100"
                value={editInterval}
                onChange={(e) => setEditInterval(e.target.value)}
                className="w-full rounded-lg border border-slate-700 bg-slate-900 px-2 py-1.5 text-sm text-slate-100 focus:border-sky-400 focus:outline-none"
              />
            </div>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => saveEdit(driver.driverIndex ?? idx)}
              className="flex-1 inline-flex items-center justify-center gap-1.5 rounded-lg bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-semibold text-xs py-1.5 px-2 transition-colors cursor-pointer"
            >
              <Save className="w-3.5 h-3.5" />
              Save
            </button>
            <button
              type="button"
              onClick={cancelEdit}
              className="flex-1 inline-flex items-center justify-center gap-1.5 rounded-lg border border-slate-700 bg-slate-900 hover:bg-slate-800 text-slate-300 font-semibold text-xs py-1.5 px-2 transition-colors cursor-pointer"
            >
              <Loader2 className="w-3.5 h-3.5" />
              Cancel
            </button>
          </div>
        </div>
      );
    }

    return (
      <div key={driver.driverIndex ?? idx} className="rounded-xl border border-slate-800 bg-slate-900/80 p-3 space-y-2.5">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <span className="w-2.5 h-2.5 rounded-full" style={{ backgroundColor: driver.color || '#10b981' }} />
            <span className="text-sm font-semibold text-slate-100">{rosterDriver.name}</span>
            {rosterDriver.vehicle && <span className="text-xs text-slate-400 px-2 py-0.5 rounded bg-slate-800">{rosterDriver.vehicle}</span>}
          </div>
          <span className={`inline-flex items-center gap-1 rounded px-2 py-0.5 text-[10px] font-bold ${cfg.bg} ${cfg.border} ${cfg.color}`}>
            <cfg.icon className="w-3 h-3" />
            {cfg.label}
          </span>
        </div>

        <div className="grid grid-cols-3 gap-2 text-xs">
          <div className="text-center">
            <p className="text-slate-500">Odometer</p>
            <p className="font-bold text-slate-100">{record.currentOdometerKm || 0} km</p>
          </div>
          <div className="text-center">
            <p className="text-slate-500">Since Service</p>
            <p className="font-bold text-slate-100">{statusInfo.kmSinceService} km</p>
          </div>
          <div className="text-center">
            <p className="text-slate-500">Until Service</p>
            <p className={`font-bold ${statusInfo.kmUntilService <= 0 ? 'text-rose-400' : statusInfo.kmUntilService <= 500 ? 'text-amber-400' : 'text-emerald-400'}`}>
              {Math.max(0, statusInfo.kmUntilService)} km
            </p>
          </div>
        </div>

        <div className="h-2 w-full rounded-full bg-slate-950 border border-slate-800 overflow-hidden">
          <div
            className={`h-full rounded-full transition-all duration-300 ${
              statusInfo.status === 'overdue'
                ? 'bg-rose-500'
                : statusInfo.status === 'due_soon'
                ? 'bg-amber-500'
                : 'bg-gradient-to-r from-emerald-500 to-teal-400'
            }`}
            style={{ width: `${progressPct}%` }}
          />
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => startEdit(driver)}
            className="flex-1 inline-flex items-center justify-center gap-1.5 rounded-lg border border-slate-700 bg-slate-900 hover:bg-slate-800 text-slate-300 font-semibold text-xs py-1.5 px-2 transition-colors cursor-pointer"
          >
            <Wrench className="w-3.5 h-3.5" />
            Edit
          </button>
          <button
            type="button"
            onClick={() => markServiced(driver.driverIndex ?? idx)}
            className="flex-1 inline-flex items-center justify-center gap-1.5 rounded-lg bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-semibold text-xs py-1.5 px-2 transition-colors cursor-pointer"
          >
            <CheckCircle2 className="w-3.5 h-3.5" />
            Mark Serviced
          </button>
        </div>
      </div>
    );
  };

  return (
    <>
      <button
        ref={buttonRef}
        type="button"
        onClick={handleOpen}
        className="inline-flex items-center gap-1.5 rounded-lg border border-slate-700 bg-slate-900 hover:bg-slate-800 px-3 py-1.5 text-xs font-semibold text-slate-200 transition-colors cursor-pointer"
      >
        <Wrench className="w-3.5 h-3.5" />
        Maintenance
      </button>

      {isOpen && (
        <div
          ref={modalRef}
          className="fixed inset-0 z-50 flex items-center justify-center px-4 py-8 animate-fade-in"
          onClick={handleClose}
        >
          <div className="absolute inset-0 bg-slate-950/80 backdrop-blur-sm" />
          <div
            className="relative w-full max-w-lg max-h-[85vh] overflow-y-auto rounded-2xl border border-slate-700 bg-slate-900/95 p-4 space-y-4 animate-slide-down"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between">
              <h2 className="text-lg font-bold text-slate-100 flex items-center gap-2">
                <Wrench className="w-5 h-5 text-sky-400" />
                Vehicle Maintenance Tracker
              </h2>
              <button
                type="button"
                onClick={handleClose}
                className="rounded-lg p-1.5 text-slate-400 hover:text-slate-200 hover:bg-slate-800 transition-colors cursor-pointer"
              >
                <Loader2 className="w-5 h-5" />
              </button>
            </div>

            <div className="text-xs text-slate-400 space-y-0.5">
              <p>Track odometer readings and service intervals per vehicle. Log route mileage automatically from the active optimization.</p>
              <p className="text-emerald-400">Green = OK &nbsp;|&nbsp; Amber = Due Soon (≤500 km) &nbsp;|&nbsp; Rose = Overdue</p>
            </div>

            {optimizedRoute && optimizedRoute.drivers?.length > 0 && (
              <button
                type="button"
                onClick={handleLogRoute}
                disabled={loggingRoute}
                className="w-full inline-flex items-center justify-center gap-1.5 rounded-lg bg-sky-500 hover:bg-sky-400 text-slate-950 font-semibold text-xs py-2 px-3 transition-colors cursor-pointer disabled:opacity-50"
              >
                {loggingRoute ? (
                  <>
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                    Logging Route...
                  </>
                ) : (
                  <>
                    <Plus className="w-3.5 h-3.5" />
                    Log Active Route km to All Vehicles
                  </>
                )}
              </button>
            )}

            <div className="space-y-3">
              {(optimizedRoute?.drivers || []).length > 0
                ? optimizedRoute.drivers.map((d, i) => renderVehicleRow(d, i))
                : driverRoster.map((d, i) => renderVehicleRow(
                    { driverIndex: i, color: '#10b981', currentOdometerKm: 0, serviceIntervalKm: 5000, lastServiceKm: 0, lastServiceDate: null },
                    i
                  ))}
            </div>

            {(!optimizedRoute || !optimizedRoute.drivers?.length) && driverRoster.length === 0 && (
              <div className="text-center py-8 text-slate-500">
                <Truck className="w-10 h-10 mx-auto mb-2 opacity-30" />
                <p>No drivers configured. Add drivers from the Roster to track maintenance.</p>
              </div>
            )}
          </div>
        </div>
      )}
    </>
  );
}