import { VEHICLE_PROFILES } from './vehicleProfiles';

export function calculateFleetCostAndEmissions(driverRoutes, drivers, getVehicleProfile) {
  if (!driverRoutes || !Array.isArray(driverRoutes) || driverRoutes.length === 0) {
    return {
      driverCosts: [],
      totalDistanceKm: 0,
      totalEstimatedCost: 0,
      totalCo2Kg: 0,
      evCo2SavingsKg: 0,
      allElectric: false,
    };
  }

  const evProfile = VEHICLE_PROFILES.find((p) => p.id === 'ev_van') || VEHICLE_PROFILES[3];

  const driverCosts = driverRoutes.map((driverRoute, index) => {
    const driver = drivers?.[index] || {};
    const vehicleProfileId = driver.vehicleProfileId || 'van';
    const vehicle = getVehicleProfile(vehicleProfileId);

    const distanceKm = driverRoute?.totalDistanceKm || 0;
    const estimatedCost = distanceKm * vehicle.costPerKm;
    const co2Kg = (distanceKm * vehicle.co2GramsPerKm) / 1000;

    return {
      driverName: driver.name || `Driver ${index + 1}`,
      vehicleName: vehicle.name,
      vehicleId: vehicleProfileId,
      distanceKm: Math.round(distanceKm * 10) / 10,
      estimatedCost: Math.round(estimatedCost * 100) / 100,
      co2Kg: Math.round(co2Kg * 100) / 100,
    };
  });

  const totalDistanceKm = driverCosts.reduce((sum, d) => sum + d.distanceKm, 0);
  const totalEstimatedCost = driverCosts.reduce((sum, d) => sum + d.estimatedCost, 0);
  const totalCo2Kg = driverCosts.reduce((sum, d) => sum + d.co2Kg, 0);

  // Calculate EV CO2 savings: what would be saved if all non-EV drivers used EV van
  const evCo2SavingsKg = driverCosts
    .filter((d) => d.vehicleId !== 'ev_van')
    .reduce((sum, d) => {
      const evCo2Kg = (d.distanceKm * evProfile.co2GramsPerKm) / 1000;
      return sum + (d.co2Kg - evCo2Kg);
    }, 0);

  const allElectric = driverCosts.every((d) => d.vehicleId === 'ev_van');

  return {
    driverCosts,
    totalDistanceKm: Math.round(totalDistanceKm * 10) / 10,
    totalEstimatedCost: Math.round(totalEstimatedCost * 100) / 100,
    totalCo2Kg: Math.round(totalCo2Kg * 100) / 100,
    evCo2SavingsKg: Math.round(evCo2SavingsKg * 100) / 100,
    allElectric,
  };
}