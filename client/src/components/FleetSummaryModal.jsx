import { useState, useRef, useEffect } from 'react';
import { ChevronDown, Download, AlertTriangle, CheckCircle2, Users, Shield, Truck, Fuel, ChevronRight } from 'lucide-react';
import { buildFleetSummary, exportFleetSummaryCsv } from '../utils/fleetSummaryReport';

const STATUS_CONFIG = {
  available: { label: 'Available', bg: 'bg-emerald-500/20', text: 'text-emerald-300', border: 'border-emerald-500/40', iconColor: 'text-emerald-400' },
  on_break: { label: 'On Break', bg: 'bg-amber-500/20', text: 'text-amber-300', border: 'border-amber-500/40', iconColor: 'text-amber-400' },
  off_duty: { label: 'Off Duty', bg: 'bg-slate-500/20', text: 'text-slate-300', border: 'border-slate-500/40', iconColor: 'text-slate-400' },
  vehicle_issue: { label: 'Vehicle Issue', bg: 'bg-rose-500/20', text: 'text-rose-300', border: 'border-rose-500/40', iconColor: 'text-rose-400' },
};

const MAINT_CONFIG = {
  ok: { label: 'OK', bg: 'bg-emerald-500/20', text: 'text-emerald-300', border: 'border-emerald-500/40', icon: CheckCircle2, iconColor: 'text-emerald-400' },
  due_soon: { label: 'Due Soon', bg: 'bg-amber-500/20', text: 'text-amber-300', border: 'border-amber-500/40', icon: AlertTriangle, iconColor: 'text-amber-400' },
  overdue: { label: 'Overdue', bg: 'bg-rose-500/20', text: 'text-rose-300', border: 'border-rose-500/40', icon: AlertTriangle, iconColor: 'text-rose-400' },
};

export default function FleetSummaryModal({
  drivers = [],
  driverRoutes = [],
  getVehicleProfile,
  getDriverStatus,
  getMaintenanceStatus,
  isPreTripCleared,
}) {
  const [isOpen, setIsOpen] = useState(false);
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

  const handleOpen = () => setIsOpen(true);
  const handleClose = () => setIsOpen(false);

  const summary = buildFleetSummary(drivers, driverRoutes, {
    getVehicleProfile,
    getDriverStatus,
    getMaintenanceStatus,
    isPreTripCleared,
  });

  const handleDownloadCsv = () => {
    const csv = exportFleetSummaryCsv(summary);
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `fleet-summary-${new Date().toISOString().split('T')[0]}.csv`;
    link.click();
    URL.revokeObjectURL(url);
  };

  return (
    <>
      <button
        ref={buttonRef}
        type="button"
        onClick={handleOpen}
        className="inline-flex items-center gap-1.5 rounded-lg border border-slate-700 bg-slate-900 hover:bg-slate-800 px-3 py-1.5 text-xs font-semibold text-slate-200 transition-colors cursor-pointer"
      >
        <Users className="w-3.5 h-3.5" />
        Fleet Summary
      </button>

      {isOpen && (
        <div
          ref={modalRef}
          className="fixed inset-0 z-50 flex items-center justify-center px-4 py-8 animate-fade-in"
          onClick={handleClose}
        >
          <div className="absolute inset-0 bg-slate-950/80 backdrop-blur-sm" />
          <div
            className="relative w-full max-w-5xl max-h-[85vh] overflow-hidden rounded-2xl border border-slate-700 bg-slate-900/95 flex flex-col animate-slide-down"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between border-b border-slate-800 p-4">
              <h2 className="text-lg font-bold text-slate-100 flex items-center gap-2">
                <Users className="w-5 h-5 text-sky-400" />
                Fleet Health &amp; Readiness Summary
              </h2>
              <button
                type="button"
                onClick={handleClose}
                className="rounded-lg p-1.5 text-slate-400 hover:text-slate-200 hover:bg-slate-800 transition-colors cursor-pointer"
              >
                <ChevronDown className="w-5 h-5" />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto p-4 space-y-4">
              {/* KPI Cards */}
              <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
                <div className="rounded-xl border border-slate-800 bg-slate-950/50 p-3.5">
                  <div className="flex items-center gap-2 text-xs font-medium text-slate-400">
                    <Users className="w-4 h-4 text-emerald-400" />
                    Available Drivers
                  </div>
                  <div className="mt-1 text-2xl font-bold text-slate-100">
                    {summary.availableDrivers} / {summary.totalDrivers}
                  </div>
                </div>

                <div className="rounded-xl border border-slate-800 bg-slate-950/50 p-3.5">
                  <div className="flex items-center gap-2 text-xs font-medium text-slate-400">
                    <Shield className="w-4 h-4 text-emerald-400" />
                    Pre-Trip Cleared
                  </div>
                  <div className="mt-1 text-2xl font-bold text-slate-100">
                    {summary.preTripClearedCount} / {summary.totalDrivers}
                  </div>
                </div>

                <div className="rounded-xl border border-slate-800 bg-slate-950/50 p-3.5">
                  <div className="flex items-center gap-2 text-xs font-medium text-slate-400">
                    <AlertTriangle className="w-4 h-4 text-amber-400" />
                    Maintenance Alerts
                  </div>
                  <div className="mt-1 text-2xl font-bold text-slate-100">
                    {summary.maintenanceAlertsCount}
                  </div>
                </div>

                <div className="rounded-xl border border-slate-800 bg-slate-950/50 p-3.5">
                  <div className="flex items-center gap-2 text-xs font-medium text-slate-400">
                    <Fuel className="w-4 h-4 text-teal-400" />
                    Active Route Cost
                  </div>
                  <div className="mt-1 text-2xl font-bold text-teal-300">
                    ₹{summary.totalEstimatedCost.toLocaleString()}
                  </div>
                  <div className="text-[10px] text-slate-500">{summary.totalRouteDistanceKm} km total</div>
                </div>
              </div>

              {/* Per-Driver Status Table */}
              <div className="rounded-xl border border-slate-800 bg-slate-950/50 overflow-hidden">
                <div className="px-4 py-3 border-b border-slate-800 flex items-center justify-between">
                  <h3 className="text-sm font-semibold text-slate-200">Driver Status Details</h3>
                  <button
                    type="button"
                    onClick={handleDownloadCsv}
                    className="inline-flex items-center gap-1.5 rounded-lg bg-sky-500 hover:bg-sky-400 text-slate-950 font-semibold text-xs py-1.5 px-2.5 transition-colors cursor-pointer"
                  >
                    <Download className="w-3.5 h-3.5" />
                    Download Fleet CSV
                  </button>
                </div>

                <div className="overflow-x-auto">
                  <table className="w-full text-xs">
                    <thead>
                      <tr className="border-b border-slate-800 bg-slate-900/50">
                        <th className="px-3 py-2 text-left font-medium text-slate-400">Driver</th>
                        <th className="px-3 py-2 text-left font-medium text-slate-400">Vehicle</th>
                        <th className="px-3 py-2 text-left font-medium text-slate-400">Availability</th>
                        <th className="px-3 py-2 text-left font-medium text-slate-400">Maintenance</th>
                        <th className="px-3 py-2 text-left font-medium text-slate-400">Pre-Trip</th>
                        <th className="px-3 py-2 text-right font-medium text-slate-400">Stops</th>
                        <th className="px-3 py-2 text-right font-medium text-slate-400">Load</th>
                        <th className="px-3 py-2 text-right font-medium text-slate-400">Distance</th>
                        <th className="px-3 py-2 text-right font-medium text-slate-400">Cost</th>
                      </tr>
                    </thead>
                    <tbody>
                      {summary.drivers.length === 0 ? (
                        <tr>
                          <td colSpan={9} className="px-3 py-8 text-center text-slate-500">
                            No drivers configured
                          </td>
                        </tr>
                      ) : (
                        summary.drivers.map((d, idx) => {
                          const availCfg = STATUS_CONFIG[d.availabilityStatus] || STATUS_CONFIG.available;
                          const maintCfg = MAINT_CONFIG[d.maintenanceStatus] || MAINT_CONFIG.ok;
                          const MaintIcon = maintCfg.icon || CheckCircle2;
                          return (
                            <tr key={idx} className="border-b border-slate-800/50 hover:bg-slate-900/50">
                              <td className="px-3 py-2.5 text-slate-100 font-medium">
                                {d.driverName}
                              </td>
                              <td className="px-3 py-2.5 text-slate-300">
                                {d.vehicleName}
                              </td>
                              <td className="px-3 py-2.5">
                                <span
                                  className={`inline-flex items-center gap-1 rounded px-2 py-0.5 text-[10px] font-bold border ${availCfg.bg} ${availCfg.text} ${availCfg.border}`}
                                >
                                  <span className={`w-1.5 h-1.5 rounded-full ${availCfg.iconColor}`} />
                                  {availCfg.label}
                                </span>
                              </td>
                              <td className="px-3 py-2.5">
                                <span
                                  className={`inline-flex items-center gap-1 rounded px-2 py-0.5 text-[10px] font-bold border ${maintCfg.bg} ${maintCfg.text} ${maintCfg.border}`}
                                >
                                  <MaintIcon className={`w-3 h-3 ${maintCfg.iconColor}`} />
                                  {maintCfg.label}
                                </span>
                              </td>
                              <td className="px-3 py-2.5">
                                <span
                                  className={`inline-flex items-center gap-1 rounded px-2 py-0.5 text-[10px] font-bold ${
                                    d.preTripCleared
                                      ? 'bg-emerald-500/20 text-emerald-300 border-emerald-500/40 border'
                                      : 'bg-slate-700 text-slate-300 border-slate-600 border'
                                  }`}
                                >
                                  <CheckCircle2 className={`w-3 h-3 ${d.preTripCleared ? 'text-emerald-400' : 'text-slate-500'}`} />
                                  {d.preTripCleared ? 'Cleared' : 'Pending'}
                                </span>
                              </td>
                              <td className="px-3 py-2.5 text-right text-slate-300 font-medium">
                                {d.assignedStops}
                              </td>
                              <td className="px-3 py-2.5 text-right text-slate-300 font-medium">
                                {d.loadKg} / {d.maxCapacityKg} kg
                              </td>
                              <td className="px-3 py-2.5 text-right text-slate-300 font-medium">
                                {d.distanceKm} km
                              </td>
                              <td className="px-3 py-2.5 text-right text-teal-300 font-medium">
                                ₹{d.estimatedCost.toLocaleString()}
                              </td>
                            </tr>
                          );
                        })
                      )}
                    </tbody>
                  </table>
                </div>
              </div>

              {summary.drivers.length === 0 && (
                <div className="rounded-xl border border-slate-800 bg-slate-950/50 p-6 text-center text-slate-400">
                  <Truck className="w-12 h-12 mx-auto text-slate-600 mb-2" />
                  <p>No drivers configured. Use the <strong className="text-slate-200">Drivers</strong> button to add drivers.</p>
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </>
  );
}