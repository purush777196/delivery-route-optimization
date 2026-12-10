export function calculateFleetUtilization(driverRoutes, drivers, getVehicleProfile) {
  if (!driverRoutes || !Array.isArray(driverRoutes) || driverRoutes.length === 0) {
    return {
      driverUtilization: [],
      totalFleetWeightKg: 0,
      totalFleetCapacityKg: 0,
      overallUtilizationPct: 0,
      overloadedCount: 0,
    };
  }

  const driverUtilization = driverRoutes.map((driverRoute, index) => {
    const driver = drivers?.[index];
    const vehicleProfileId = driver?.vehicleProfileId || 'van';
    const vehicle = getVehicleProfile(vehicleProfileId);

    const stops = driverRoute.stops || [];
    const totalWeightKg = stops.reduce((sum, stop) => sum + (Number(stop.weightKg) || 0), 0);
    const maxCapacityKg = vehicle.maxCapacityKg;
    const utilizationPct = maxCapacityKg > 0 ? Math.round((totalWeightKg / maxCapacityKg) * 100) : 0;

    let status = 'ok';
    if (utilizationPct > 100) status = 'overload';
    else if (utilizationPct > 85) status = 'warning';

    return {
      driverId: driver?.id || `driver-${index + 1}`,
      driverName: driver?.name || `Driver ${index + 1}`,
      vehicleName: vehicle.name,
      vehicleId: vehicleProfileId,
      stopCount: stops.filter((s) => !s.isDepot).length,
      totalWeightKg,
      maxCapacityKg,
      utilizationPct,
      status,
    };
  });

  const totalFleetWeightKg = driverUtilization.reduce((sum, d) => sum + d.totalWeightKg, 0);
  const totalFleetCapacityKg = driverUtilization.reduce((sum, d) => sum + d.maxCapacityKg, 0);
  const overallUtilizationPct = totalFleetCapacityKg > 0 ? Math.round((totalFleetWeightKg / totalFleetCapacityKg) * 100) : 0;
  const overloadedCount = driverUtilization.filter((d) => d.status === 'overload').length;

  return {
    driverUtilization,
    totalFleetWeightKg,
    totalFleetCapacityKg,
    overallUtilizationPct,
    overloadedCount,
  };
}