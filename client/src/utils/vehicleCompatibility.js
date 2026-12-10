import { TAG_CATALOG } from './tagCatalog';
import { VEHICLE_PROFILES } from './vehicleProfiles';

const VEHICLE_CAPABILITIES = {
  scooter: ['fragile', 'cod', 'signature'],
  van: ['fragile', 'cod', 'signature', 'heavy'],
  ev_van: ['fragile', 'cod', 'signature', 'heavy'],
  truck: ['fragile', 'cod', 'signature', 'heavy', 'cold_chain'],
};

const VEHICLE_DISPLAY_NAMES = {
  scooter: 'Delivery Scooter / Bike',
  van: 'Standard Box Van',
  ev_van: 'Electric Box Van',
  truck: 'Box Truck',
};

const VEHICLE_SUGGESTIONS = {
  fragile: ['van', 'ev_van', 'truck'],
  cod: ['scooter', 'van', 'ev_van', 'truck'],
  signature: ['scooter', 'van', 'ev_van', 'truck'],
  heavy: ['van', 'ev_van', 'truck'],
  cold_chain: ['truck'],
};

export function checkFleetCompatibility(driverRoutes, drivers, getVehicleProfile) {
  const mismatches = [];

  (driverRoutes || []).forEach((driverRoute) => {
    const driverIndex = driverRoute.driverIndex;
    const driver = drivers?.find((d) => d.driverIndex === driverIndex);
    const driverName = driver?.name || `Driver ${driverIndex + 1}`;

    const vehicleProfileId = driver?.vehicleProfileId || 'van';
    const vehicleProfile = getVehicleProfile(vehicleProfileId);
    const vehicleName = vehicleProfile?.name || VEHICLE_DISPLAY_NAMES[vehicleProfileId] || vehicleProfileId;

    const supportedTags = VEHICLE_CAPABILITIES[vehicleProfileId] || [];

    (driverRoute.stops || []).forEach((stop) => {
      if (stop.isDepot) return;

      const stopTags = stop.tags || [];
      const unsupportedTags = stopTags.filter((tagId) => !supportedTags.includes(tagId));

      if (unsupportedTags.length > 0) {
        const unsupportedTagDetails = unsupportedTags.map((tagId) => {
          const tag = TAG_CATALOG.find((t) => t.id === tagId);
          return tag ? tag.label : tagId;
        });

        const suggestedVehicleIds = new Set();
        unsupportedTags.forEach((tagId) => {
          (VEHICLE_SUGGESTIONS[tagId] || []).forEach((v) => suggestedVehicleIds.add(v));
        });

        let suggestedVehicleName = 'Box Truck';
        if (suggestedVehicleIds.has('van') || suggestedVehicleIds.has('ev_van')) {
          suggestedVehicleName = 'Box Van';
        } else if (suggestedVehicleIds.has('scooter')) {
          suggestedVehicleName = 'Delivery Scooter / Bike';
        }

        mismatches.push({
          driverName,
          vehicleName,
          stopLabel: stop.label,
          unsupportedTags: unsupportedTagDetails,
          suggestedVehicle: suggestedVehicleName,
        });
      }
    });
  });

  const mismatchCount = mismatches.length;
  const compatibleCount = mismatchCount === 0 ? (driverRoutes?.length || 0) : 0;

  return {
    mismatches,
    compatibleCount: mismatchCount === 0 ? (driverRoutes?.length || 0) : 0,
    mismatchCount,
    isAllCompatible: mismatchCount === 0,
  };
}

export { VEHICLE_CAPABILITIES, VEHICLE_DISPLAY_NAMES };