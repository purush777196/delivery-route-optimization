export const VEHICLE_PROFILES = [
  {
    id: 'scooter',
    name: 'Delivery Scooter / Bike',
    maxCapacityKg: 25,
    costPerKm: 4,
    co2GramsPerKm: 65,
    avgSpeedKmh: 30,
    icon: 'Bike',
  },
  {
    id: 'van',
    name: 'Cargo Van',
    maxCapacityKg: 500,
    costPerKm: 12,
    co2GramsPerKm: 185,
    avgSpeedKmh: 40,
    icon: 'Truck',
  },
  {
    id: 'truck',
    name: 'Box Truck',
    maxCapacityKg: 1500,
    costPerKm: 22,
    co2GramsPerKm: 340,
    avgSpeedKmh: 35,
    icon: 'Truck',
  },
  {
    id: 'ev_van',
    name: 'Electric Van (EV)',
    maxCapacityKg: 450,
    costPerKm: 5,
    co2GramsPerKm: 0,
    avgSpeedKmh: 40,
    icon: 'Zap',
  },
];

export function getVehicleProfile(id) {
  return VEHICLE_PROFILES.find((p) => p.id === id) || VEHICLE_PROFILES[1];
}