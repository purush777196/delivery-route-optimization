import { useState } from 'react';
import {
  AlertTriangle,
  BookmarkPlus,
  Check,
  ChevronDown,
  ChevronUp,
  Clock,
  Download,
  Fuel,
  Leaf,
  Navigation,
  Route,
  Settings2,
  Sparkles,
  TrendingDown,
} from 'lucide-react';
import FleetUtilizationCard from './FleetUtilizationCard';
import ShiftComplianceCard from './ShiftComplianceCard';
import FleetCostCard from './FleetCostCard';
import DriverBreakCard from './DriverBreakCard';
import CompatibilityCheckCard from './CompatibilityCheckCard';
import EvRangeCard from './EvRangeCard';
import LoadingManifestModal from './LoadingManifestModal';
import WorkloadBalanceCard from './WorkloadBalanceCard';
import DispatchHandoffModal from './DispatchHandoffModal';
import RouteSavingsCard from './RouteSavingsCard';
import RouteLegsModal from './RouteLegsModal';
import SlaComplianceCard from './SlaComplianceCard';
import RouteGeoExportMenu from './RouteGeoExportMenu';
import RouteAnomalyCard from './RouteAnomalyCard';
import RouteScenarioModal from './RouteScenarioModal';
import LiveDispatchBoardModal from './LiveDispatchBoardModal';
import CustomerNotifyModal from './CustomerNotifyModal';
import FailedRecoveryModal from './FailedRecoveryModal';
import EodReportModal from './EodReportModal';
import UnitEconomicsModal from './UnitEconomicsModal';
import HourlyWorkloadCard from './HourlyWorkloadCard';
import DriverLeaderboardModal from './DriverLeaderboardModal';
import DispatchHistoryModal from './DispatchHistoryModal';
import OtpVarianceModal from './OtpVarianceModal';
import ZonePerformanceModal from './ZonePerformanceModal';
import PriorityAnalyticsModal from './PriorityAnalyticsModal';
import DriverPayoutModal from './DriverPayoutModal';
import CodLedgerModal from './CodLedgerModal';
import OperationsCommandModal from './OperationsCommandModal';
import SavedDispatchRunsModal from './SavedDispatchRunsModal';
import PodDbSyncModal from './PodDbSyncModal';
import AddressBookSyncModal from './AddressBookSyncModal';
import FleetRosterDbModal from './FleetRosterDbModal';
import RouteBlueprintsModal from './RouteBlueprintsModal';
import SettlementsDbModal from './SettlementsDbModal';
import FleetExpensesDbModal from './FleetExpensesDbModal';
import IncidentsDbModal from './IncidentsDbModal';
import CustomerFeedbackDbModal from './CustomerFeedbackDbModal';
import ServiceZonesDbModal from './ServiceZonesDbModal';
import NotificationOutboxDbModal from './NotificationOutboxDbModal';
import { calculateFleetUtilization } from '../utils/fleetUtilization';
import { getVehicleProfile } from '../utils/vehicleProfiles';
import { calculateAllDriversShiftStatus } from '../utils/shiftCalculator';
import { calculateFleetCostAndEmissions } from '../utils/fleetCostEstimator';
import { scheduleDriverBreaks } from '../utils/breakScheduler';
import { checkFleetCompatibility } from '../utils/vehicleCompatibility';
import { estimateEvFleetRange } from '../utils/evRangeEstimator';
import { buildLoadingManifest } from '../utils/loadingManifest';
import { analyzeWorkloadBalance } from '../utils/workloadBalance';
import { calculateOptimizationSavings } from '../utils/routeSavings';
import { evaluateRouteSla } from '../utils/slaChecker';

export function formatDuration(minutes) {
  const mins = Math.round(Number(minutes) || 0);
  if (mins < 60) return `${mins} min`;
  const hrs = Math.floor(mins / 60);
  const rem = mins % 60;
  return rem > 0 ? `${hrs}h ${rem}m` : `${hrs}h`;
}

export default function RouteStats({
  optimizedRoute,
  onSaveRoute,
  saving,
  justSaved,
}) {
  const [routeName, setRouteName] = useState('');
  const [showLegs, setShowLegs] = useState(false);
  const [showEcoSettings, setShowEcoSettings] = useState(false);
  const [mileageKmPerL, setMileageKmPerL] = useState(15);
  const [fuelPriceInr, setFuelPriceInr] = useState(105);
  const [serviceMinutesPerStop, setServiceMinutesPerStop] = useState(5);
  const [workThresholdMin, setWorkThresholdMin] = useState(240); // 4 hours in minutes
  const [breakDurationMin, setBreakDurationMin] = useState(30);
  const [fullRangeKm, setFullRangeKm] = useState(220);
  const [reserveBufferPct, setReserveBufferPct] = useState(20);

  if (!optimizedRoute) {
    return (
      <div className="rounded-2xl border border-slate-800/90 bg-slate-900/70 p-4 text-sm text-slate-400">
        <div className="flex items-center gap-2.5 text-slate-200 font-medium mb-1">
          <Route className="w-4 h-4 text-emerald-400" />
          Ready to Optimize
        </div>
        <p className="text-xs leading-relaxed text-slate-400">
          Set drivers, max vehicle capacity, weights, and time windows below, then click{' '}
          <span className="text-emerald-400 font-medium">Optimize Route</span>.
        </p>
      </div>
    );
  }

  const savingsKm = Number(optimizedRoute.savingsKm) || 0;
  const effectiveMileage = mileageKmPerL > 0 ? mileageKmPerL : 15;
  const fuelSavedL = savingsKm / effectiveMileage;
  const moneySavedInr = fuelSavedL * (fuelPriceInr >= 0 ? fuelPriceInr : 105);
  const co2SavedKg = savingsKm * 0.21;

  const handleSave = (e) => {
    e.preventDefault();
    onSaveRoute(routeName.trim() || optimizedRoute.name);
  };

  const handleExportCsv = () => {
    const header =
      'Order,Driver,Role,Label,Address,Latitude,Longitude,Weight (kg),Time Window,Status,Leg Distance (km),Leg ETA (min)\n';
    const rows = optimizedRoute.stops
      .map((s, idx) => {
        const escapeCsv = (val) => `"${String(val ?? '').replace(/"/g, '""')}"`;
        return [
          idx + 1,
          s.isDepot ? 'All' : `Driver ${(s.driverIndex ?? 0) + 1}`,
          s.isDepot ? 'Depot' : 'Stop',
          escapeCsv(s.label),
          escapeCsv(s.address),
          s.lat,
          s.lng,
          s.weightKg ?? 0,
          escapeCsv(s.timeWindow || 'Anytime'),
          escapeCsv(s.status || 'Pending'),
          s.legDistanceKm ?? 0,
          s.legDurationMin ?? 0,
        ].join(',');
      })
      .join('\n');

    const blob = new Blob([header + rows], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `${(optimizedRoute.name || 'delivery-route').toLowerCase().replace(/[^a-z0-9]+/g, '-')}.csv`;
    link.click();
    URL.revokeObjectURL(url);
  };

  const drivers = optimizedRoute.drivers || [];
  const overloadedDrivers = drivers.filter((d) => d.capacityWarning);

  const fleetUtilization = calculateFleetUtilization(
    optimizedRoute.drivers || [],
    optimizedRoute.driverRoster || [],
    getVehicleProfile
  );

  const shiftStatuses = calculateAllDriversShiftStatus(
    optimizedRoute.drivers || [],
    optimizedRoute.driverRoster || [],
    serviceMinutesPerStop
  );

  const fleetCosts = calculateFleetCostAndEmissions(
    optimizedRoute.drivers || [],
    optimizedRoute.driverRoster || [],
    getVehicleProfile
  );

  const breakSchedules = scheduleDriverBreaks(
    optimizedRoute.drivers || [],
    optimizedRoute.driverRoster || [],
    { workThresholdMin, breakDurationMin, serviceMinutesPerStop }
  );

  const compatibility = checkFleetCompatibility(
    optimizedRoute.drivers || [],
    optimizedRoute.driverRoster || [],
    getVehicleProfile
  );

  const evRange = estimateEvFleetRange(
    optimizedRoute.drivers || [],
    optimizedRoute.driverRoster || [],
    { fullRangeKm, reserveBufferPct }
  );

  const loadingManifest = buildLoadingManifest(
    optimizedRoute.drivers || [],
    optimizedRoute.driverRoster || [],
    getVehicleProfile
  );

  const workload = analyzeWorkloadBalance(
    optimizedRoute.drivers || [],
    optimizedRoute.driverRoster || [],
    getVehicleProfile
  );

  const savings = calculateOptimizationSavings(
    optimizedRoute.originalStops || optimizedRoute.stops,
    optimizedRoute.drivers || [],
    { avgSpeedKmh: 35, costPerKm: 12 }
  );

  const sla = evaluateRouteSla(
    optimizedRoute.drivers || [],
    optimizedRoute.driverRoster || [],
    { startTime: '09:00', avgSpeedKmh: 35, serviceMinutesPerStop: 5, riskBufferMin: 15 }
  );

  return (
    <div className="space-y-3">
      {/* Capacity Warning Banner */}
      {(optimizedRoute.capacityWarning || overloadedDrivers.length > 0) && (
        <div className="rounded-xl border border-rose-500/50 bg-rose-500/15 px-3 py-2.5 text-xs text-rose-200 flex items-start gap-2">
          <AlertTriangle className="w-4 h-4 text-rose-400 shrink-0 mt-0.5" />
          <div>
            <div className="font-bold text-rose-300">Vehicle Capacity Exceeded</div>
            <p className="text-[11px] text-rose-200/90 mt-0.5">
              {overloadedDrivers.length > 0
                ? overloadedDrivers
                    .map((d) => `${d.name} (${d.totalWeightKg} / ${d.maxCapacityKg} kg)`)
                    .join(', ')
                : `Load ${optimizedRoute.totalWeightKg} kg exceeds ${optimizedRoute.maxCapacityKg} kg limit.`}
            </p>
          </div>
        </div>
      )}

      {/* KPI Cards */}
      <div className="grid grid-cols-3 gap-2">
        <div className="rounded-xl border border-slate-800 bg-slate-900/90 p-3">
          <div className="flex items-center gap-1.5 text-[11px] font-medium text-slate-400 uppercase tracking-wider">
            <Navigation className="w-3.5 h-3.5 text-sky-400" />
            Distance
          </div>
          <div className="mt-1 text-lg font-bold text-slate-100">
            {optimizedRoute.totalDistanceKm}{' '}
            <span className="text-xs font-normal text-slate-400">km</span>
          </div>
          {optimizedRoute.unoptimizedDistanceKm > optimizedRoute.totalDistanceKm && (
            <div className="text-[11px] text-slate-500 line-through">
              {optimizedRoute.unoptimizedDistanceKm} km
            </div>
          )}
        </div>

        <div className="rounded-xl border border-slate-800 bg-slate-900/90 p-3">
          <div className="flex items-center gap-1.5 text-[11px] font-medium text-slate-400 uppercase tracking-wider">
            <Clock className="w-3.5 h-3.5 text-amber-400" />
            Est. ETA
          </div>
          <div className="mt-1 text-lg font-bold text-slate-100">
            {formatDuration(optimizedRoute.totalDurationMin)}
          </div>
          <div className="text-[11px] text-slate-400">
            {optimizedRoute.numDrivers > 1
              ? `${optimizedRoute.numDrivers} drivers`
              : optimizedRoute.roundTrip
              ? 'Round trip'
              : 'One-way'}
          </div>
        </div>

        <div className="rounded-xl border border-emerald-500/30 bg-emerald-500/10 p-3">
          <div className="flex items-center gap-1.5 text-[11px] font-medium text-emerald-300 uppercase tracking-wider">
            <TrendingDown className="w-3.5 h-3.5 text-emerald-400" />
            Saved
          </div>
          <div className="mt-1 text-lg font-bold text-emerald-300">
            {optimizedRoute.savingsPercent}%
          </div>
          <div className="text-[11px] text-emerald-400/90">-{savingsKm} km</div>
        </div>
      </div>

      {/* Route Optimization Savings Card */}
      <RouteSavingsCard savings={savings} />

      {/* Leg Breakdown Modal */}
      <RouteLegsModal optimizedRoute={optimizedRoute} />

      {/* SLA Compliance Card */}
      <SlaComplianceCard sla={sla} />

      {/* Cost & Eco Impact Card */}
      <div className="relative rounded-xl border border-teal-500/30 bg-gradient-to-br from-slate-900 via-slate-900 to-teal-950/40 p-3">
        <div className="flex items-center justify-between mb-2">
          <span className="inline-flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-teal-300">
            <Leaf className="w-3.5 h-3.5 text-emerald-400" />
            Cost &amp; Eco Impact
          </span>
          <button
            type="button"
            onClick={() => setShowEcoSettings((prev) => !prev)}
            className="inline-flex items-center gap-1 rounded-lg px-2 py-0.5 text-[11px] text-slate-400 hover:text-slate-100 hover:bg-slate-800 transition-colors cursor-pointer"
            title="Edit mileage and fuel price"
          >
            <Settings2 className="w-3.5 h-3.5" />
            Rates
          </button>
        </div>

        {showEcoSettings && (
          <div className="mb-2.5 grid grid-cols-2 gap-2 rounded-lg border border-slate-700/80 bg-slate-950/90 p-2 text-[11px]">
            <label className="flex flex-col gap-1 text-slate-400">
              <span>Mileage (km/L)</span>
              <input
                type="number"
                min="1"
                step="0.5"
                value={mileageKmPerL}
                onChange={(e) => setMileageKmPerL(Number(e.target.value) || 1)}
                className="rounded border border-slate-700 bg-slate-900 px-2 py-1 text-slate-100 focus:border-emerald-500 focus:outline-none"
              />
            </label>
            <label className="flex flex-col gap-1 text-slate-400">
              <span>Fuel Price (₹/L)</span>
              <input
                type="number"
                min="1"
                step="1"
                value={fuelPriceInr}
                onChange={(e) => setFuelPriceInr(Number(e.target.value) || 0)}
                className="rounded border border-slate-700 bg-slate-900 px-2 py-1 text-slate-100 focus:border-emerald-500 focus:outline-none"
              />
            </label>
          </div>
        )}

        <div className="grid grid-cols-3 gap-2 text-center">
          <div className="rounded-lg bg-slate-950/70 border border-slate-800/80 px-2 py-2">
            <div className="flex items-center justify-center gap-1 text-[10px] text-slate-400">
              <Fuel className="w-3 h-3 text-amber-400" />
              Fuel Saved
            </div>
            <div className="mt-0.5 text-sm font-bold text-slate-100">
              {fuelSavedL.toFixed(2)} L
            </div>
          </div>
          <div className="rounded-lg bg-slate-950/70 border border-slate-800/80 px-2 py-2">
            <div className="text-[10px] text-slate-400">Money Saved</div>
            <div className="mt-0.5 text-sm font-bold text-emerald-300">
              ₹{moneySavedInr.toFixed(0)}
            </div>
          </div>
          <div className="rounded-lg bg-slate-950/70 border border-slate-800/80 px-2 py-2">
            <div className="text-[10px] text-slate-400">CO₂ Reduced</div>
            <div className="mt-0.5 text-sm font-bold text-teal-300">
              {co2SavedKg.toFixed(2)} kg
            </div>
          </div>
        </div>
      </div>

      {/* Multi-Driver Load Breakdown */}
      {drivers.length > 1 && (
        <div className="rounded-xl border border-slate-800 bg-slate-900/70 p-3 space-y-1.5">
          <div className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
            Fleet Dispatch Breakdown
          </div>
          {drivers.map((d) => (
            <div
              key={d.driverIndex}
              className={`flex items-center justify-between rounded-lg px-2.5 py-1.5 text-xs border ${
                d.capacityWarning
                  ? 'border-rose-500/40 bg-rose-500/10 text-rose-200'
                  : 'border-slate-800 bg-slate-950/60 text-slate-300'
              }`}
            >
              <span className="inline-flex items-center gap-2 font-medium">
                <span
                  className="w-2.5 h-2.5 rounded-full inline-block"
                  style={{ backgroundColor: d.color }}
                />
                {d.name} ({Math.max(0, (d.stops?.length || 1) - 1)} stops)
              </span>
              <span className="text-[11px]">
                {d.totalDistanceKm} km ·{' '}
                <span className={d.capacityWarning ? 'text-rose-300 font-bold' : 'text-slate-400'}>
                  {d.totalWeightKg}/{d.maxCapacityKg} kg
                </span>
              </span>
            </div>
          ))}
        </div>
      )}

      {/* Fleet Load Utilization Card */}
      <FleetUtilizationCard
        driverUtilization={fleetUtilization.driverUtilization}
        totalFleetWeightKg={fleetUtilization.totalFleetWeightKg}
        totalFleetCapacityKg={fleetUtilization.totalFleetCapacityKg}
        overallUtilizationPct={fleetUtilization.overallUtilizationPct}
        overloadedCount={fleetUtilization.overloadedCount}
      />

      {/* Driver Shift Compliance Card */}
      <ShiftComplianceCard
        shiftStatuses={shiftStatuses}
        serviceMinutesPerStop={serviceMinutesPerStop}
        onServiceTimeChange={setServiceMinutesPerStop}
      />

      {/* Fleet Cost & Emissions Card */}
      <FleetCostCard
        driverCosts={fleetCosts.driverCosts}
        totalDistanceKm={fleetCosts.totalDistanceKm}
        totalEstimatedCost={fleetCosts.totalEstimatedCost}
        totalCo2Kg={fleetCosts.totalCo2Kg}
        evCo2SavingsKg={fleetCosts.evCo2SavingsKg}
        allElectric={fleetCosts.allElectric}
      />

      {/* Driver Break Scheduler Card */}
      <DriverBreakCard
        breakSchedules={breakSchedules}
        workThresholdMin={workThresholdMin}
        breakDurationMin={breakDurationMin}
        onChangeWorkThreshold={setWorkThresholdMin}
        onChangeBreakDuration={setBreakDurationMin}
      />

      {/* Vehicle Compatibility Check Card */}
      <CompatibilityCheckCard compatibility={compatibility} />

      {/* EV Range & Charging Card */}
      <EvRangeCard
        evRange={evRange}
        fullRangeKm={fullRangeKm}
        reserveBufferPct={reserveBufferPct}
        onChangeFullRange={setFullRangeKm}
        onChangeReserveBuffer={setReserveBufferPct}
      />

      {/* Loading Manifest Modal */}
      <LoadingManifestModal
        manifest={loadingManifest}
        optimizedRoute={optimizedRoute}
      />

      {/* Workload Balance Card */}
      <WorkloadBalanceCard workload={workload} />

      {/* Route Anomaly Detector Card */}
      <RouteAnomalyCard
        driverRoutes={optimizedRoute.drivers || []}
        drivers={optimizedRoute.driverRoster || []}
      />

      {/* Dispatch Handoff Modal */}
      <DispatchHandoffModal
        optimizedRoute={optimizedRoute}
        driverRoster={optimizedRoute.driverRoster || []}
      />

      {/* Route Scenario Comparison Modal */}
      <RouteScenarioModal
        driverRoutes={optimizedRoute.drivers || []}
        driverRoster={optimizedRoute.driverRoster || []}
      />

      {/* Live Dispatch Operations Board */}
      <LiveDispatchBoardModal
        driverRoutes={optimizedRoute.drivers || []}
        drivers={optimizedRoute.driverRoster || []}
      />

      {/* Customer ETA Notification & Alert Generator */}
      <CustomerNotifyModal
        driverRoutes={optimizedRoute.drivers || []}
        drivers={optimizedRoute.driverRoster || []}
      />

      {/* Failed Delivery Recovery Queue */}
      <FailedRecoveryModal
        driverRoutes={optimizedRoute.drivers || []}
        drivers={optimizedRoute.driverRoster || []}
      />

      {/* End-of-Day Dispatch Summary Report */}
      <EodReportModal
        driverRoutes={optimizedRoute.drivers || []}
        drivers={optimizedRoute.driverRoster || []}
      />

      {/* Cost-Per-Stop & Unit Economics Breakdown */}
      <UnitEconomicsModal
        driverRoutes={optimizedRoute.drivers || []}
        drivers={optimizedRoute.driverRoster || []}
      />

      {/* Hourly Delivery Workload & Peak-Hour Distribution */}
      <HourlyWorkloadCard
        driverRoutes={optimizedRoute.drivers || []}
        drivers={optimizedRoute.driverRoster || []}
      />

      {/* Driver Performance Leaderboard & Efficiency Scorecard */}
      <DriverLeaderboardModal
        driverRoutes={optimizedRoute.drivers || []}
        drivers={optimizedRoute.driverRoster || []}
      />

      {/* Historical Dispatch Run Archive & Multi-Day Trends */}
      <DispatchHistoryModal
        driverRoutes={optimizedRoute.drivers || []}
        drivers={optimizedRoute.driverRoster || []}
      />

      {/* OTP Audit & ETA Variance */}
      <OtpVarianceModal
        driverRoutes={optimizedRoute.drivers || []}
        drivers={optimizedRoute.driverRoster || []}
      />

      {/* Zone & Geographic Sector Performance Analytics */}
      <ZonePerformanceModal
        depot={optimizedRoute.stops?.find((s) => s.isDepot) || null}
        driverRoutes={optimizedRoute.drivers || []}
      />

      {/* Priority & Express Tier Fulfillment Analytics */}
      <PriorityAnalyticsModal
        driverRoutes={optimizedRoute.drivers || []}
        drivers={optimizedRoute.driverRoster || []}
      />

      {/* Driver Shift Payout, Overtime & Delivery Incentive Calculator */}
      <DriverPayoutModal
        driverRoutes={optimizedRoute.drivers || []}
        drivers={optimizedRoute.driverRoster || []}
      />

      {/* Cash-on-Delivery Collection & Settlement Ledger */}
      <CodLedgerModal
        driverRoutes={optimizedRoute.drivers || []}
        drivers={optimizedRoute.driverRoster || []}
      />

      {/* Operations Command Center & Executive Dispatch Scorecard */}
      <OperationsCommandModal
        depot={optimizedRoute.stops?.find((s) => s.isDepot) || null}
        driverRoutes={optimizedRoute.drivers || []}
        drivers={optimizedRoute.driverRoster || []}
      />

      {/* Saved Dispatch Runs Modal (SQLite-backed) */}
      <SavedDispatchRunsModal
        driverRoutes={optimizedRoute.drivers || []}
        depot={optimizedRoute.stops?.find((s) => s.isDepot) || null}
        drivers={optimizedRoute.driverRoster || []}
      />

      {/* POD Cloud Sync & Audit Modal (SQLite-backed) */}
      <PodDbSyncModal
        driverRoutes={optimizedRoute.drivers || []}
        drivers={optimizedRoute.driverRoster || []}
      />

      {/* Address Book DB Sync Modal (SQLite-backed) */}
      <AddressBookSyncModal
        depot={optimizedRoute.stops?.find((s) => s.isDepot) || null}
        driverRoutes={optimizedRoute.drivers || []}
      />

      {/* Fleet Roster DB Sync Modal (SQLite-backed) */}
      <FleetRosterDbModal
        driverRoutes={optimizedRoute.drivers || []}
        drivers={optimizedRoute.driverRoster || []}
      />

      {/* Route Blueprints DB Modal (SQLite-backed) */}
      <RouteBlueprintsModal
        depot={optimizedRoute.stops?.find((s) => s.isDepot) || null}
        driverRoutes={optimizedRoute.drivers || []}
      />

      {/* Shift Settlements DB Modal (SQLite-backed) */}
      <SettlementsDbModal
        driverRoutes={optimizedRoute.drivers || []}
        drivers={optimizedRoute.driverRoster || []}
      />

      {/* Fleet Expenses DB Modal (SQLite-backed) */}
      <FleetExpensesDbModal
        driverRoutes={optimizedRoute.drivers || []}
        drivers={optimizedRoute.driverRoster || []}
      />

      {/* Delivery Incidents DB Modal (SQLite-backed) */}
      <IncidentsDbModal
        driverRoutes={optimizedRoute.drivers || []}
        drivers={optimizedRoute.driverRoster || []}
      />

      {/* Customer Feedback DB Modal (SQLite-backed) */}
      <CustomerFeedbackDbModal
        driverRoutes={optimizedRoute.drivers || []}
        drivers={optimizedRoute.driverRoster || []}
      />

      {/* Service Zones & Territory Rules DB Modal (SQLite-backed) */}
      <ServiceZonesDbModal
        driverRoutes={optimizedRoute.drivers || []}
        drivers={optimizedRoute.driverRoster || []}
      />

      {/* Notification Outbox & ETA Alert Logs DB Modal (SQLite-backed) */}
      <NotificationOutboxDbModal
        driverRoutes={optimizedRoute.drivers || []}
        drivers={optimizedRoute.driverRoster || []}
      />

      {/* Routing source & Save form */}
      <div className="rounded-xl border border-slate-800 bg-slate-900/70 p-3 space-y-2.5">
        <div className="flex items-center justify-between text-xs">
          <span className="inline-flex items-center gap-1.5 text-slate-300">
            <Sparkles className="w-3.5 h-3.5 text-emerald-400" />
            {optimizedRoute.routingSource === 'osrm'
              ? 'OSRM Live Road Network'
              : 'Haversine Fallback Estimate'}
          </span>
          <div className="flex items-center gap-2">
            <RouteGeoExportMenu
              driverRoutes={optimizedRoute.drivers || []}
              drivers={optimizedRoute.driverRoster || []}
              routeName={optimizedRoute.name}
            />
            <button
              type="button"
              onClick={handleExportCsv}
              className="inline-flex items-center gap-1 text-xs text-sky-400 hover:text-sky-300 transition-colors cursor-pointer"
              title="Download driver manifest CSV"
            >
              <Download className="w-3.5 h-3.5" />
              Export CSV
            </button>
          </div>
        </div>

        <form onSubmit={handleSave} className="flex gap-2">
          <input
            type="text"
            value={routeName}
            onChange={(e) => setRouteName(e.target.value)}
            placeholder={optimizedRoute.name || 'Name this route...'}
            className="flex-1 min-w-0 rounded-lg border border-slate-700/80 bg-slate-950/80 px-2.5 py-1.5 text-xs text-slate-100 placeholder:text-slate-500 focus:border-emerald-500 focus:outline-none"
          />
          <button
            type="submit"
            disabled={saving}
            className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition-all cursor-pointer ${
              justSaved
                ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/40'
                : 'bg-slate-800 hover:bg-slate-700 text-slate-100 border border-slate-700'
            }`}
          >
            {justSaved ? (
              <>
                <Check className="w-3.5 h-3.5" />
                Saved
              </>
            ) : (
              <>
                <BookmarkPlus className="w-3.5 h-3.5 text-emerald-400" />
                {saving ? 'Saving...' : 'Save'}
              </>
            )}
          </button>
        </form>

        {/* Leg-by-leg breakdown toggle */}
        {optimizedRoute.legs?.length > 0 && (
          <div className="pt-1 border-t border-slate-800/80">
            <button
              type="button"
              onClick={() => setShowLegs((prev) => !prev)}
              className="flex w-full items-center justify-between text-xs font-medium text-slate-400 hover:text-slate-200 transition-colors cursor-pointer"
            >
              <span>Leg-by-Leg Breakdown ({optimizedRoute.legs.length} legs)</span>
              {showLegs ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
            </button>

            {showLegs && (
              <div className="mt-2 max-h-40 overflow-y-auto space-y-1.5 pr-1">
                {optimizedRoute.legs.map((leg, i) => (
                  <div
                    key={`${leg.fromLabel}-${leg.toLabel}-${i}`}
                    className="flex items-center justify-between rounded-lg bg-slate-950/60 px-2.5 py-1.5 text-[11px]"
                  >
                    <span className="truncate text-slate-300 pr-2">
                      <span className="text-slate-500 mr-1">{i + 1}.</span>
                      {leg.fromLabel} → {leg.toLabel}
                    </span>
                    <span className="shrink-0 font-medium text-slate-400">
                      {leg.distanceKm} km · {formatDuration(leg.durationMin)}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
