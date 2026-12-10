import { buildRouteLegs } from './routeLegs';

export const DEFAULT_PAYOUT_RATES = {
  baseShiftPay: 500,
  perDeliveredBonus: 15,
  perKmAllowance: 4,
  overtimeHourlyRate: 120,
  standardShiftHours: 8,
};

export function calculateDriverPayouts(
  driverRoutes,
  drivers,
  statusMap = {},
  rates = DEFAULT_PAYOUT_RATES,
  { avgSpeedKmh = 35, serviceMinutesPerStop = 5 } = {}
) {
  if (!driverRoutes || !driverRoutes.length) {
    return {
      driverPayouts: [],
      totals: {
        totalFleetPayout: 0,
        totalBasePay: 0,
        totalDeliveryBonuses: 0,
        totalDistanceAllowance: 0,
        totalOvertimePay: 0,
        avgPayoutPerDriver: 0,
      },
    };
  }

  const driverPayouts = [];

  driverRoutes.forEach((route) => {
    if (!route || !route.stops || !route.stops.length) return;

    const deliveryStops = route.stops.filter((s) => !s.isDepot);
    const assignedStops = deliveryStops.length;

    let deliveredStops = 0;
    deliveryStops.forEach((stop) => {
      const stopKey = `${route.driverIndex}-${stop.label}`;
      if (statusMap[stopKey]?.status === 'delivered') {
        deliveredStops++;
      }
    });

    const legsResult = buildRouteLegs(route, { startTime: '09:00', avgSpeedKmh, serviceMinutesPerStop });
    const distanceKm = legsResult.totalDistanceKm;
    const totalDriveMin = legsResult.totalDriveMin;
    const totalServiceMin = assignedStops * serviceMinutesPerStop;
    const estShiftMin = totalDriveMin + totalServiceMin;

    const standardShiftMin = rates.standardShiftHours * 60;
    const overtimeMin = Math.max(0, estShiftMin - standardShiftMin);

    const basePay = rates.baseShiftPay;
    const deliveryBonus = deliveredStops * rates.perDeliveredBonus;
    const distanceAllowance = Math.round(distanceKm * rates.perKmAllowance);
    const overtimePay = Math.round((overtimeMin / 60) * rates.overtimeHourlyRate);
    const totalPayout = basePay + deliveryBonus + distanceAllowance + overtimePay;

    const driverName = route.name || `Driver ${route.driverIndex + 1}`;

    driverPayouts.push({
      driverIndex: route.driverIndex,
      driverName,
      assignedStops,
      deliveredStops,
      distanceKm,
      estShiftMin,
      overtimeMin,
      basePay,
      deliveryBonus,
      distanceAllowance,
      overtimePay,
      totalPayout,
    });
  });

  const totals = {
    totalFleetPayout: driverPayouts.reduce((sum, d) => sum + d.totalPayout, 0),
    totalBasePay: driverPayouts.reduce((sum, d) => sum + d.basePay, 0),
    totalDeliveryBonuses: driverPayouts.reduce((sum, d) => sum + d.deliveryBonus, 0),
    totalDistanceAllowance: driverPayouts.reduce((sum, d) => sum + d.distanceAllowance, 0),
    totalOvertimePay: driverPayouts.reduce((sum, d) => sum + d.overtimePay, 0),
    avgPayoutPerDriver: driverPayouts.length > 0
      ? Math.round(driverPayouts.reduce((sum, d) => sum + d.totalPayout, 0) / driverPayouts.length)
      : 0,
  };

  return { driverPayouts, totals };
}

export function exportDriverPayoutsCsv(report) {
  if (!report || !report.driverPayouts?.length) return;

  const dateStr = new Date().toISOString().split('T')[0];
  const header = 'Driver,Assigned Stops,Delivered Stops,Distance (km),Est Shift (min),Overtime (min),Base Pay,Delivery Bonus,Distance Allowance,Overtime Pay,Total Payout\n';
  const rows = report.driverPayouts.map((d) =>
    [
      d.driverName,
      d.assignedStops,
      d.deliveredStops,
      d.distanceKm,
      d.estShiftMin,
      d.overtimeMin,
      d.basePay,
      d.deliveryBonus,
      d.distanceAllowance,
      d.overtimePay,
      d.totalPayout,
    ].join(',')
  );
  const csv = header + rows.join('\n');

  const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = `driver-payouts-${dateStr}.csv`;
  link.click();
  URL.revokeObjectURL(url);
}