import { Router } from 'express';
import {
  calculateTourCost,
  optimizeRoute,
} from '../services/optimizer.js';
import {
  geocodeAddress,
  getRoadMatrix,
  getRoadRoute,
  reverseGeocode,
} from '../services/osrmService.js';
import {
  deleteRoute,
  getRouteById,
  listRoutes,
  saveRoute,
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

router.post('/routes/optimize', async (req, res) => {
  try {
    const {
      stops,
      roundTrip = true,
      useRoadMatrix = true,
      optimizeBy = 'duration',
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
      if (!Number.isFinite(lat) || !Number.isFinite(lng) || lat < -90 || lat > 90 || lng < -180 || lng > 180) {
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

    const optimized = optimizeRoute(orderedInput, {
      roundTrip: Boolean(roundTrip),
      matrix: optimizationMatrix,
    });

    const roadRoute = await getRoadRoute(optimized.orderedStops, {
      roundTrip: Boolean(roundTrip),
    });

    // Compute accurate baseline unoptimized metrics for comparison
    let unoptimizedDistanceKm = optimized.unoptimizedDistanceKm;
    let unoptimizedDurationMin = Number(((unoptimizedDistanceKm / 38) * 60).toFixed(1));

    if (roadMatrix) {
      const originalOrder = orderedInput.map((_, idx) => idx);
      const rawDistMeters = calculateTourCost(originalOrder, roadMatrix.distances, Boolean(roundTrip));
      const rawDurSeconds = calculateTourCost(originalOrder, roadMatrix.durations, Boolean(roundTrip));
      unoptimizedDistanceKm = Number((rawDistMeters / 1000).toFixed(2));
      unoptimizedDurationMin = Number((rawDurSeconds / 60).toFixed(1));
    }

    // Ensure baseline is never lower than optimized when using same road network
    if (unoptimizedDistanceKm < roadRoute.totalDistanceKm && roadMatrix) {
      // Road route API & table API can differ slightly; keep baseline consistent
      unoptimizedDistanceKm = Math.max(unoptimizedDistanceKm, roadRoute.totalDistanceKm);
    }

    const savingsKm = Number(Math.max(0, unoptimizedDistanceKm - roadRoute.totalDistanceKm).toFixed(2));
    const timeSavedMin = Number(Math.max(0, unoptimizedDurationMin - roadRoute.totalDurationMin).toFixed(1));
    const savingsPercent =
      unoptimizedDistanceKm > 0
        ? Number(((savingsKm / unoptimizedDistanceKm) * 100).toFixed(1))
        : optimized.savingsPercent;

    const stopsWithLegs = optimized.orderedStops.map((stop, idx) => {
      const incomingLeg = idx > 0 ? roadRoute.legs[idx - 1] : null;
      return {
        ...stop,
        stopOrder: idx,
        legDistanceKm: incomingLeg ? incomingLeg.distanceKm : 0,
        legDurationMin: incomingLeg ? incomingLeg.durationMin : 0,
      };
    });

    const payload = {
      name: String(name || '').trim() || `Route (${stopsWithLegs.length} stops)`,
      roundTrip: Boolean(roundTrip),
      routingSource: roadRoute.routingSource,
      matrixSource: roadMatrix ? 'osrm-table' : 'haversine',
      totalDistanceKm: roadRoute.totalDistanceKm,
      totalDurationMin: roadRoute.totalDurationMin,
      unoptimizedDistanceKm,
      unoptimizedDurationMin,
      savingsKm,
      timeSavedMin,
      savingsPercent,
      stops: stopsWithLegs,
      legs: roadRoute.legs,
      geometry: roadRoute.geometry,
    };

    if (save) {
      const saved = saveRoute(payload);
      return res.json({ ...payload, savedRoute: saved });
    }

    return res.json(payload);
  } catch (err) {
    return res.status(500).json({
      error: 'Failed to optimize route.',
      details: err.message,
    });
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

export default router;
