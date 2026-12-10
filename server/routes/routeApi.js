import { Router } from 'express';
import {
  calculateTourCost,
  optimizeFleet,
} from '../services/optimizer.js';
import {
  geocodeAddress,
  getRoadMatrix,
  getRoadRoute,
  reverseGeocode,
} from '../services/osrmService.js';
import {
  VALID_STATUSES,
  createDepot,
  deleteDepot,
  deleteRoute,
  getRouteById,
  listDepots,
  listRoutes,
  saveRoute,
  setDefaultDepot,
  updateStopStatus,
} from '../db.js';

const router = Router();

function normalizeDepotFirstForRequest(stops) {
  const depotIdx = stops.findIndex((s) => Boolean(s.isDepot));
  const startIdx = depotIdx >= 0 ? depotIdx : 0;
  if (startIdx === 0) {
    return stops.map((s, idx) => ({ ...s, isDepot: idx === 0 }));
  }
  return [
    { ...stops[startIdx], isDepot: true },
    ...stops.filter((_, idx) => idx !== startIdx).map((s) => ({ ...s, isDepot: false })),
  ];
}

router.get('/health', (_req, res) => {
  res.json({ status: 'ok', timestamp: new Date().toISOString() });
});

router.get('/geocode', async (req, res) => {
  const query = String(req.query.q || '').trim();
  if (query.length < 2) {
    return res.json({ results: [] });
  }

  try {
    const results = await geocodeAddress(query);
    return res.json({ results });
  } catch (err) {
    return res.status(502).json({
      error: 'Geocoding service temporarily unavailable.',
      details: err.message,
    });
  }
});

router.get('/reverse-geocode', async (req, res) => {
  const lat = Number(req.query.lat);
  const lng = Number(req.query.lng);

  if (!Number.isFinite(lat) || !Number.isFinite(lng)) {
    return res.status(400).json({ error: 'Valid numeric lat and lng query params are required.' });
  }

  const result = await reverseGeocode(lat, lng);
  return res.json(result);
});

async function handleOptimize(req, res) {
  try {
    const {
      stops,
      roundTrip = true,
      useRoadMatrix = true,
      optimizeBy = 'duration',
      numDrivers = 1,
      maxCapacityKg = 50,
      save = false,
      name = '',
    } = req.body || {};

    if (!Array.isArray(stops) || stops.length < 2) {
      return res.status(400).json({
        error: 'At least 2 stops (1 depot and 1 delivery stop) are required to optimize a route.',
      });
    }

    for (let i = 0; i < stops.length; i += 1) {
      const lat = Number(stops[i]?.lat);
      const lng = Number(stops[i]?.lng);
      if (
        !Number.isFinite(lat) ||
        !Number.isFinite(lng) ||
        lat < -90 ||
        lat > 90 ||
        lng < -180 ||
        lng > 180
      ) {
        return res.status(400).json({
          error: `Stop #${i + 1} has invalid latitude/longitude coordinates.`,
        });
      }
    }

    const orderedInput = normalizeDepotFirstForRequest(stops);
    const roadMatrix = useRoadMatrix ? await getRoadMatrix(orderedInput) : null;

    const optimizationMatrix = roadMatrix
      ? optimizeBy === 'distance'
        ? roadMatrix.distances
        : roadMatrix.durations
      : null;

    const parsedCap = Number(maxCapacityKg);
    const effectiveCapKg = Number.isFinite(parsedCap) && parsedCap > 0 ? parsedCap : 50;

    const fleet = optimizeFleet(orderedInput, {
      roundTrip: Boolean(roundTrip),
      matrix: optimizationMatrix,
      numDrivers: Number(numDrivers) || 1,
      maxCapacityKg: effectiveCapKg,
    });

    const driverRoutes = await Promise.all(
      fleet.drivers.map(async (driver) => {
        const roadRoute = await getRoadRoute(driver.orderedStops, {
          roundTrip: Boolean(roundTrip),
        });

        const stopsWithLegs = driver.orderedStops.map((stop, idx) => {
          const incomingLeg = idx > 0 ? roadRoute.legs[idx - 1] : null;
          return {
            ...stop,
            stopOrder: idx,
            driverIndex: driver.driverIndex,
            legDistanceKm: incomingLeg ? incomingLeg.distanceKm : 0,
            legDurationMin: incomingLeg ? incomingLeg.durationMin : 0,
          };
        });

        return {
          driverIndex: driver.driverIndex,
          name: driver.name,
          color: driver.color,
          totalDistanceKm: roadRoute.totalDistanceKm,
          totalDurationMin: roadRoute.totalDurationMin,
          totalWeightKg: driver.totalWeightKg,
          maxCapacityKg: driver.maxCapacityKg,
          capacityWarning: driver.capacityWarning,
          routingSource: roadRoute.routingSource,
          stops: stopsWithLegs,
          legs: roadRoute.legs,
          geometry: roadRoute.geometry,
        };
      })
    );

    const totalDistanceKm = Number(
      driverRoutes.reduce((sum, d) => sum + d.totalDistanceKm, 0).toFixed(2)
    );
    const totalDurationMin = Number(
      driverRoutes.reduce((sum, d) => sum + d.totalDurationMin, 0).toFixed(1)
    );
    const maxDriverDurationMin = Number(
      Math.max(...driverRoutes.map((d) => d.totalDurationMin), 0).toFixed(1)
    );

    // Baseline unoptimized comparison (single vehicle visiting all stops in input order)
    let unoptimizedDistanceKm = fleet.unoptimizedDistanceKm;
    let unoptimizedDurationMin = Number(((unoptimizedDistanceKm / 38) * 60).toFixed(1));

    if (roadMatrix) {
      const originalOrder = orderedInput.map((_, idx) => idx);
      const rawDistMeters = calculateTourCost(originalOrder, roadMatrix.distances, Boolean(roundTrip));
      const rawDurSeconds = calculateTourCost(originalOrder, roadMatrix.durations, Boolean(roundTrip));
      unoptimizedDistanceKm = Number((rawDistMeters / 1000).toFixed(2));
      unoptimizedDurationMin = Number((rawDurSeconds / 60).toFixed(1));
    }

    if (unoptimizedDistanceKm < totalDistanceKm && roadMatrix && driverRoutes.length === 1) {
      unoptimizedDistanceKm = Math.max(unoptimizedDistanceKm, totalDistanceKm);
    }

    const savingsKm = Number(Math.max(0, unoptimizedDistanceKm - totalDistanceKm).toFixed(2));
    const timeSavedMin = Number(Math.max(0, unoptimizedDurationMin - maxDriverDurationMin).toFixed(1));
    const savingsPercent =
      unoptimizedDistanceKm > 0
        ? Number(((savingsKm / unoptimizedDistanceKm) * 100).toFixed(1))
        : fleet.savingsPercent;

    // Combined stop list with depot once + all driver stops in order
    const combinedStops =
      driverRoutes.length === 1
        ? driverRoutes[0].stops
        : [
            { ...driverRoutes[0].stops[0], driverIndex: 0, stopOrder: 0 },
            ...driverRoutes.flatMap((d) => d.stops.filter((s) => !s.isDepot)),
          ].map((s, idx) => ({ ...s, stopOrder: idx }));

    const primaryDriver = driverRoutes[0];
    const allRoutingSources = driverRoutes.map((d) => d.routingSource);
    const routingSource = allRoutingSources.every((s) => s === 'osrm') ? 'osrm' : 'fallback';
    const deliveryStopCount = orderedInput.filter((stop) => !stop.isDepot).length;
    const optimizationMethod =
      deliveryStopCount <= 1
        ? 'Direct Route'
        : [
            ...(driverRoutes.length > 1 ? ['Geographic Clustering'] : []),
            'Nearest Neighbor',
            '2-opt',
          ].join(' + ');

    const payload = {
      name:
        String(name || '').trim() ||
        (driverRoutes.length > 1
          ? `Fleet Route (${driverRoutes.length} drivers, ${combinedStops.length} stops)`
          : `Route (${combinedStops.length} stops)`),
      roundTrip: Boolean(roundTrip),
      routingSource,
      matrixSource: roadMatrix ? 'osrm-table' : 'haversine',
      optimizationMethod,
      numDrivers: driverRoutes.length,
      maxCapacityKg: effectiveCapKg,
      totalWeightKg: fleet.totalWeightKg,
      capacityWarning: driverRoutes.some((d) => d.capacityWarning),
      totalDistanceKm,
      totalDurationMin,
      maxDriverDurationMin,
      unoptimizedDistanceKm,
      unoptimizedDurationMin,
      savingsKm,
      timeSavedMin,
      savingsPercent,
      stops: combinedStops,
      legs: primaryDriver ? primaryDriver.legs : [],
      geometry: primaryDriver ? primaryDriver.geometry : [],
      drivers: driverRoutes,
    };

    if (save) {
      const saved = saveRoute(payload);
      return res.json({ ...payload, savedRoute: saved, stops: saved.stops });
    }

    return res.json(payload);
  } catch (err) {
    return res.status(500).json({
      error: 'Failed to optimize route.',
      details: err.message,
    });
  }
}

router.post('/optimize', handleOptimize);
router.post('/routes/optimize', handleOptimize);

router.patch('/stops/:id/status', (req, res) => {
  const stopId = Number(req.params.id);
  if (!Number.isInteger(stopId) || stopId <= 0) {
    return res.status(400).json({ error: 'Invalid stop ID.' });
  }

  const status = String(req.body?.status || '');
  if (!VALID_STATUSES.includes(status)) {
    return res.status(400).json({
      error: `Invalid status. Allowed values: ${VALID_STATUSES.join(', ')}`,
    });
  }

  try {
    const updated = updateStopStatus(stopId, status);
    if (!updated) {
      return res.status(404).json({ error: 'Stop not found in saved routes.' });
    }
    return res.json({ stop: updated });
  } catch (err) {
    return res.status(500).json({ error: 'Failed to update stop status.', details: err.message });
  }
});

router.get('/routes', (_req, res) => {
  try {
    const routes = listRoutes();
    return res.json({ routes });
  } catch (err) {
    return res.status(500).json({ error: 'Failed to load route history.', details: err.message });
  }
});

router.get('/routes/:id', (req, res) => {
  const id = Number(req.params.id);
  if (!Number.isInteger(id) || id <= 0) {
    return res.status(400).json({ error: 'Invalid route ID.' });
  }

  const route = getRouteById(id);
  if (!route) {
    return res.status(404).json({ error: 'Route not found.' });
  }

  return res.json({ route });
});

router.post('/routes', (req, res) => {
  try {
    const body = req.body || {};
    if (!Array.isArray(body.stops) || body.stops.length < 2) {
      return res.status(400).json({ error: 'Route must include at least 2 stops.' });
    }

    const saved = saveRoute({
      name: String(body.name || '').trim() || `Saved Route (${body.stops.length} stops)`,
      totalDistanceKm: Number(body.totalDistanceKm) || 0,
      totalDurationMin: Number(body.totalDurationMin) || 0,
      unoptimizedDistanceKm: Number(body.unoptimizedDistanceKm) || 0,
      unoptimizedDurationMin: Number(body.unoptimizedDurationMin) || 0,
      savingsKm: Number(body.savingsKm) || 0,
      savingsPercent: Number(body.savingsPercent) || 0,
      roundTrip: Boolean(body.roundTrip ?? true),
      routingSource: body.routingSource || 'osrm',
      numDrivers: Number(body.numDrivers) || 1,
      maxCapacityKg: Number(body.maxCapacityKg) || 50,
      drivers: Array.isArray(body.drivers) ? body.drivers : [],
      geometry: Array.isArray(body.geometry) ? body.geometry : [],
      legs: Array.isArray(body.legs) ? body.legs : [],
      stops: body.stops,
    });

    return res.status(201).json({ route: saved });
  } catch (err) {
    return res.status(500).json({ error: 'Failed to save route.', details: err.message });
  }
});

router.delete('/routes/:id', (req, res) => {
  const id = Number(req.params.id);
  if (!Number.isInteger(id) || id <= 0) {
    return res.status(400).json({ error: 'Invalid route ID.' });
  }

  const deleted = deleteRoute(id);
  if (!deleted) {
    return res.status(404).json({ error: 'Route not found.' });
  }

  return res.json({ deleted: true, id });
});

router.get('/depots', (_req, res) => {
  try {
    const depots = listDepots();
    return res.json({ depots });
  } catch (err) {
    return res.status(500).json({ error: 'Failed to load saved depots.', details: err.message });
  }
});

router.post('/depots', (req, res) => {
  try {
    const body = req.body || {};
    const name = String(body.name || '').trim();
    const address = String(body.address || '').trim();
    const lat = Number(body.lat);
    const lng = Number(body.lng);
    const isDefault = Boolean(body.isDefault ?? body.is_default);

    if (!name) {
      return res.status(400).json({ error: 'Depot name is required.' });
    }
    if (
      !Number.isFinite(lat) ||
      !Number.isFinite(lng) ||
      lat < -90 ||
      lat > 90 ||
      lng < -180 ||
      lng > 180
    ) {
      return res.status(400).json({ error: 'Valid numeric lat and lng coordinates are required.' });
    }

    const depot = createDepot({ name, address, lat, lng, isDefault });
    return res.status(201).json({ depot });
  } catch (err) {
    return res.status(500).json({ error: 'Failed to save depot.', details: err.message });
  }
});

router.patch('/depots/:id/default', (req, res) => {
  const id = Number(req.params.id);
  if (!Number.isInteger(id) || id <= 0) {
    return res.status(400).json({ error: 'Invalid depot ID.' });
  }

  try {
    const depot = setDefaultDepot(id);
    if (!depot) {
      return res.status(404).json({ error: 'Depot not found.' });
    }
    return res.json({ depot });
  } catch (err) {
    return res.status(500).json({ error: 'Failed to set default depot.', details: err.message });
  }
});

router.delete('/depots/:id', (req, res) => {
  const id = Number(req.params.id);
  if (!Number.isInteger(id) || id <= 0) {
    return res.status(400).json({ error: 'Invalid depot ID.' });
  }

  try {
    const deleted = deleteDepot(id);
    if (!deleted) {
      return res.status(404).json({ error: 'Depot not found.' });
    }
    return res.json({ deleted: true, id });
  } catch (err) {
    return res.status(500).json({ error: 'Failed to delete depot.', details: err.message });
  }
});

export default router;
