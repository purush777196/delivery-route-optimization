export function buildFleetSummary(
  drivers,
  driverRoutes,
  {
    getVehicleProfile,
    getDriverStatus,
    getMaintenanceStatus,
    isPreTripCleared,
  }
) {
  if (!drivers || !drivers.length) {
    return {
      drivers: [],
      totalDrivers: 0,
      availableDrivers: 0,
      maintenanceAlertsCount: 0,
      preTripClearedCount: 0,
      totalRouteDistanceKm: 0,
      totalEstimatedCost: 0,
    };
  }

  const driverSummaries = drivers.map((driver, idx) => {
    const route = driverRoutes?.find((r) => r.driverIndex === idx) || {};
    const vehicleProfile = driver.vehicleProfileId
      ? getVehicleProfile(driver.vehicleProfileId)
      : getVehicleProfile('van');

    const availabilityStatus = getDriverStatus ? getDriverStatus(driver.id) : 'available';
    const maintenance = getMaintenanceStatus ? getMaintenanceStatus(driver.id) : { status: 'ok', kmUntilService: 0 };
    const preTripCleared = isPreTripCleared ? isPreTripCleared(driver.id) : false;

    const assignedStops = route.stops?.filter((s) => !s.isDepot).length || 0;
    const loadKg = route.totalWeightKg || 0;
    const maxCapacityKg = route.maxCapacityKg || vehicleProfile.maxCapacityKg || 500;
    const distanceKm = route.totalDistanceKm || 0;
    const estimatedCost = distanceKm * (vehicleProfile.costPerKm || 12);

    return {
      driverName: driver.name || `Driver ${idx + 1}`,
      vehicleName: vehicleProfile.name,
      availabilityStatus,
      maintenanceStatus: maintenance.status,
      preTripCleared,
      assignedStops,
      loadKg: Math.round(loadKg),
      maxCapacityKg,
      distanceKm: Math.round(distanceKm),
      estimatedCost: Math.round(estimatedCost),
    };
  });

  const availableDrivers = driverSummaries.filter((d) => d.availabilityStatus === 'available').length;
  const maintenanceAlertsCount = driverSummaries.filter((d) => d.maintenanceStatus === 'due_soon' || d.maintenanceStatus === 'overdue').length;
  const preTripClearedCount = driverSummaries.filter((d) => d.preTripCleared).length;
  const totalRouteDistanceKm = driverSummaries.reduce((sum, d) => sum + d.distanceKm, 0);
  const totalEstimatedCost = driverSummaries.reduce((sum, d) => sum + d.estimatedCost, 0);

  return {
    drivers: driverSummaries,
    totalDrivers: drivers.length,
    availableDrivers,
    maintenanceAlertsCount,
    preTripClearedCount,
    totalRouteDistanceKm,
    totalEstimatedCost,
  };
}

export function exportFleetSummaryCsv(summary) {
  const date = new Date().toISOString().split('T')[0];
  const header = 'Driver,Vehicle,Availability,Maintenance,Pre-Trip Cleared,Assigned Stops,Load (kg),Capacity (kg),Distance (km),Estimated Cost (₹)\n';
  
  const rows = summary.drivers
    .map((d) => {
      const escapeCsv = (val) => `"${String(val ?? '').replace(/"/g, '""')}"`;
      const maintLabel = d.maintenanceStatus === 'overdue' ? 'Overdue' : d.maintenanceStatus === 'due_soon' ? 'Due Soon' : 'OK';
      const availLabel = d.availabilityStatus.charAt(0).toUpperCase() + d.availabilityStatus.slice(1).replace('_', ' ');
      return [
        escapeCsv(d.driverName),
        escapeCsv(d.vehicleName),
        escapeCsv(availLabel),
        escapeCsv(maintLabel),
        escapeCsv(d.preTripCleared ? 'Yes' : 'No'),
        d.assignedStops,
        d.loadKg,
        d.maxCapacityKg,
        d.distanceKm,
        d.estimatedCost,
      ].join(',');
    })
    .join('\n');

  return header + rows;
}