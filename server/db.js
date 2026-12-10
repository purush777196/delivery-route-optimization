import Database from 'better-sqlite3';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = dirname(fileURLToPath(import.meta.url));
const DB_PATH = join(__dirname, 'routes.db');

const db = new Database(DB_PATH);
db.pragma('journal_mode = WAL');
db.pragma('foreign_keys = ON');

db.exec(`
  CREATE TABLE IF NOT EXISTS routes (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    name TEXT NOT NULL,
    total_distance_km REAL NOT NULL,
    total_duration_min REAL NOT NULL,
    unoptimized_distance_km REAL NOT NULL DEFAULT 0,
    unoptimized_duration_min REAL NOT NULL DEFAULT 0,
    savings_km REAL NOT NULL DEFAULT 0,
    savings_percent REAL NOT NULL DEFAULT 0,
    round_trip INTEGER NOT NULL DEFAULT 1,
    routing_source TEXT NOT NULL DEFAULT 'osrm',
    geometry_json TEXT NOT NULL DEFAULT '[]',
    legs_json TEXT NOT NULL DEFAULT '[]',
    created_at TEXT NOT NULL DEFAULT (datetime('now'))
  );

  CREATE TABLE IF NOT EXISTS route_stops (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    route_id INTEGER NOT NULL,
    stop_order INTEGER NOT NULL,
    label TEXT NOT NULL,
    address TEXT NOT NULL DEFAULT '',
    lat REAL NOT NULL,
    lng REAL NOT NULL,
    is_depot INTEGER NOT NULL DEFAULT 0,
    leg_distance_km REAL NOT NULL DEFAULT 0,
    leg_duration_min REAL NOT NULL DEFAULT 0,
    FOREIGN KEY (route_id) REFERENCES routes(id) ON DELETE CASCADE
  );

  CREATE INDEX IF NOT EXISTS idx_route_stops_route_id ON route_stops(route_id, stop_order);

  CREATE TABLE IF NOT EXISTS saved_depots (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    name TEXT NOT NULL,
    address TEXT,
    lat REAL NOT NULL,
    lng REAL NOT NULL,
    is_default INTEGER DEFAULT 0,
    created_at TEXT DEFAULT CURRENT_TIMESTAMP
  );
`);

function safeAddColumn(table, columnDef) {
  try {
    db.exec(`ALTER TABLE ${table} ADD COLUMN ${columnDef}`);
  } catch {
    // Column already exists
  }
}

// Phase 5 migrations on route_stops
safeAddColumn('route_stops', 'weight_kg REAL DEFAULT 2.0');
safeAddColumn('route_stops', "time_window TEXT DEFAULT 'Anytime'");
safeAddColumn('route_stops', "status TEXT DEFAULT 'Pending'");
safeAddColumn('route_stops', "priority TEXT DEFAULT 'normal'");
safeAddColumn('route_stops', 'driver_index INTEGER DEFAULT 0');

// Phase 5 fleet metadata columns on routes
safeAddColumn('routes', 'num_drivers INTEGER DEFAULT 1');
safeAddColumn('routes', 'max_capacity_kg REAL DEFAULT 50.0');
safeAddColumn('routes', "drivers_json TEXT DEFAULT '[]'");

export const VALID_TIME_WINDOWS = [
  'Anytime',
  'Morning (9-12)',
  'Afternoon (12-4)',
  'Evening (4-8)',
];

export const VALID_STATUSES = ['Pending', 'Delivered', 'Skipped'];

const insertRouteStmt = db.prepare(`
  INSERT INTO routes (
    name,
    total_distance_km,
    total_duration_min,
    unoptimized_distance_km,
    unoptimized_duration_min,
    savings_km,
    savings_percent,
    round_trip,
    routing_source,
    geometry_json,
    legs_json,
    num_drivers,
    max_capacity_kg,
    drivers_json
  ) VALUES (
    @name,
    @totalDistanceKm,
    @totalDurationMin,
    @unoptimizedDistanceKm,
    @unoptimizedDurationMin,
    @savingsKm,
    @savingsPercent,
    @roundTrip,
    @routingSource,
    @geometryJson,
    @legsJson,
    @numDrivers,
    @maxCapacityKg,
    @driversJson
  )
`);

const insertStopStmt = db.prepare(`
  INSERT INTO route_stops (
    route_id,
    stop_order,
    label,
    address,
    lat,
    lng,
    is_depot,
    leg_distance_km,
    leg_duration_min,
    weight_kg,
    time_window,
    status,
    priority,
    driver_index
  ) VALUES (
    @routeId,
    @stopOrder,
    @label,
    @address,
    @lat,
    @lng,
    @isDepot,
    @legDistanceKm,
    @legDurationMin,
    @weightKg,
    @timeWindow,
    @status,
    @priority,
    @driverIndex
  )
`);

const saveRouteTransaction = db.transaction((routeData) => {
  const info = insertRouteStmt.run({
    name: routeData.name,
    totalDistanceKm: routeData.totalDistanceKm,
    totalDurationMin: routeData.totalDurationMin,
    unoptimizedDistanceKm: routeData.unoptimizedDistanceKm ?? 0,
    unoptimizedDurationMin: routeData.unoptimizedDurationMin ?? 0,
    savingsKm: routeData.savingsKm ?? 0,
    savingsPercent: routeData.savingsPercent ?? 0,
    roundTrip: routeData.roundTrip ? 1 : 0,
    routingSource: routeData.routingSource || 'osrm',
    geometryJson: JSON.stringify(routeData.geometry || []),
    legsJson: JSON.stringify(routeData.legs || []),
    numDrivers: Number(routeData.numDrivers) || 1,
    maxCapacityKg: Number(routeData.maxCapacityKg) || 50,
    driversJson: JSON.stringify(routeData.drivers || []),
  });

  const routeId = Number(info.lastInsertRowid);
  const stops = routeData.stops || [];

  stops.forEach((stop, index) => {
    const weight = stop.isDepot ? 0 : Number(stop.weightKg ?? 2.0);
    const timeWindow = VALID_TIME_WINDOWS.includes(stop.timeWindow)
      ? stop.timeWindow
      : 'Anytime';
    const status = VALID_STATUSES.includes(stop.status) ? stop.status : 'Pending';
    const priority = stop.priority === 'high' ? 'high' : 'normal';

    insertStopStmt.run({
      routeId,
      stopOrder: index,
      label: stop.label || `Stop ${index + 1}`,
      address: stop.address || '',
      lat: stop.lat,
      lng: stop.lng,
      isDepot: stop.isDepot ? 1 : 0,
      legDistanceKm: stop.legDistanceKm ?? 0,
      legDurationMin: stop.legDurationMin ?? 0,
      weightKg: Number.isFinite(weight) ? weight : 2.0,
      timeWindow,
      status,
      priority,
      driverIndex: Number(stop.driverIndex) || 0,
    });
  });

  return getRouteById(routeId);
});

export function saveRoute(routeData) {
  return saveRouteTransaction(routeData);
}

export function listRoutes() {
  const rows = db.prepare(`
    SELECT
      r.id,
      r.name,
      r.total_distance_km,
      r.total_duration_min,
      r.unoptimized_distance_km,
      r.unoptimized_duration_min,
      r.savings_km,
      r.savings_percent,
      r.round_trip,
      r.routing_source,
      r.num_drivers,
      r.max_capacity_kg,
      r.created_at,
      COUNT(s.id) AS stop_count
    FROM routes r
    LEFT JOIN route_stops s ON s.route_id = r.id
    GROUP BY r.id
    ORDER BY r.id DESC
  `).all();

  return rows.map((row) => ({
    id: row.id,
    name: row.name,
    totalDistanceKm: row.total_distance_km,
    totalDurationMin: row.total_duration_min,
    unoptimizedDistanceKm: row.unoptimized_distance_km,
    unoptimizedDurationMin: row.unoptimized_duration_min,
    savingsKm: row.savings_km,
    savingsPercent: row.savings_percent,
    roundTrip: Boolean(row.round_trip),
    routingSource: row.routing_source,
    numDrivers: row.num_drivers || 1,
    maxCapacityKg: row.max_capacity_kg || 50,
    stopCount: row.stop_count,
    createdAt: row.created_at,
  }));
}

export function getRouteById(id) {
  const row = db.prepare(`
    SELECT
      id,
      name,
      total_distance_km,
      total_duration_min,
      unoptimized_distance_km,
      unoptimized_duration_min,
      savings_km,
      savings_percent,
      round_trip,
      routing_source,
      geometry_json,
      legs_json,
      num_drivers,
      max_capacity_kg,
      drivers_json,
      created_at
    FROM routes
    WHERE id = ?
  `).get(id);

  if (!row) return null;

  const stopRows = db.prepare(`
    SELECT
      id,
      stop_order,
      label,
      address,
      lat,
      lng,
      is_depot,
      leg_distance_km,
      leg_duration_min,
      weight_kg,
      time_window,
      status,
      priority,
      driver_index
    FROM route_stops
    WHERE route_id = ?
    ORDER BY stop_order ASC
  `).all(id);

  const stops = stopRows.map((s) => ({
    id: s.id,
    dbId: s.id,
    stopOrder: s.stop_order,
    label: s.label,
    address: s.address,
    lat: s.lat,
    lng: s.lng,
    isDepot: Boolean(s.is_depot),
    legDistanceKm: s.leg_distance_km,
    legDurationMin: s.leg_duration_min,
    weightKg: s.weight_kg ?? 2.0,
    timeWindow: s.time_window || 'Anytime',
    status: s.status || 'Pending',
    priority: s.priority || 'normal',
    driverIndex: s.driver_index ?? 0,
  }));

  let drivers = [];
  try {
    drivers = JSON.parse(row.drivers_json || '[]');
  } catch {
    drivers = [];
  }

  return {
    id: row.id,
    name: row.name,
    totalDistanceKm: row.total_distance_km,
    totalDurationMin: row.total_duration_min,
    unoptimizedDistanceKm: row.unoptimized_distance_km,
    unoptimizedDurationMin: row.unoptimized_duration_min,
    savingsKm: row.savings_km,
    savingsPercent: row.savings_percent,
    roundTrip: Boolean(row.round_trip),
    routingSource: row.routing_source,
    numDrivers: row.num_drivers || 1,
    maxCapacityKg: row.max_capacity_kg || 50,
    drivers,
    geometry: JSON.parse(row.geometry_json || '[]'),
    legs: JSON.parse(row.legs_json || '[]'),
    createdAt: row.created_at,
    stops,
  };
}

export function updateStopStatus(stopId, status) {
  if (!VALID_STATUSES.includes(status)) {
    throw new Error(`Invalid status. Expected one of: ${VALID_STATUSES.join(', ')}`);
  }

  const info = db.prepare(`
    UPDATE route_stops
    SET status = ?
    WHERE id = ?
  `).run(status, stopId);

  if (info.changes === 0) return null;

  const updated = db.prepare(`
    SELECT
      id,
      route_id,
      stop_order,
      label,
      address,
      lat,
      lng,
      is_depot,
      leg_distance_km,
      leg_duration_min,
      weight_kg,
      time_window,
      status,
      priority,
      driver_index
    FROM route_stops
    WHERE id = ?
  `).get(stopId);

  return {
    id: updated.id,
    dbId: updated.id,
    routeId: updated.route_id,
    stopOrder: updated.stop_order,
    label: updated.label,
    address: updated.address,
    lat: updated.lat,
    lng: updated.lng,
    isDepot: Boolean(updated.is_depot),
    legDistanceKm: updated.leg_distance_km,
    legDurationMin: updated.leg_duration_min,
    weightKg: updated.weight_kg ?? 2.0,
    timeWindow: updated.time_window || 'Anytime',
    status: updated.status || 'Pending',
    priority: updated.priority || 'normal',
    driverIndex: updated.driver_index ?? 0,
  };
}

export function deleteRoute(id) {
  const info = db.prepare('DELETE FROM routes WHERE id = ?').run(id);
  return info.changes > 0;
}

function mapDepotRow(row) {
  if (!row) return null;
  return {
    id: row.id,
    name: row.name,
    address: row.address || '',
    lat: row.lat,
    lng: row.lng,
    isDefault: Boolean(row.is_default),
    createdAt: row.created_at,
  };
}

export function listDepots() {
  const rows = db.prepare(`
    SELECT id, name, address, lat, lng, is_default, created_at
    FROM saved_depots
    ORDER BY is_default DESC, id DESC
  `).all();
  return rows.map(mapDepotRow);
}

const createDepotTransaction = db.transaction(({ name, address, lat, lng, isDefault }) => {
  if (isDefault) {
    db.prepare('UPDATE saved_depots SET is_default = 0').run();
  }

  const info = db.prepare(`
    INSERT INTO saved_depots (name, address, lat, lng, is_default)
    VALUES (@name, @address, @lat, @lng, @isDefault)
  `).run({
    name,
    address: address || '',
    lat,
    lng,
    isDefault: isDefault ? 1 : 0,
  });

  const created = db.prepare(`
    SELECT id, name, address, lat, lng, is_default, created_at
    FROM saved_depots
    WHERE id = ?
  `).get(Number(info.lastInsertRowid));

  return mapDepotRow(created);
});

export function createDepot(depotData) {
  return createDepotTransaction(depotData);
}

const setDefaultDepotTransaction = db.transaction((id) => {
  const existing = db.prepare('SELECT id FROM saved_depots WHERE id = ?').get(id);
  if (!existing) return null;

  db.prepare('UPDATE saved_depots SET is_default = 0').run();
  db.prepare('UPDATE saved_depots SET is_default = 1 WHERE id = ?').run(id);

  const updated = db.prepare(`
    SELECT id, name, address, lat, lng, is_default, created_at
    FROM saved_depots
    WHERE id = ?
  `).get(id);

  return mapDepotRow(updated);
});

export function setDefaultDepot(id) {
  return setDefaultDepotTransaction(id);
}

export function deleteDepot(id) {
  const info = db.prepare('DELETE FROM saved_depots WHERE id = ?').run(id);
  return info.changes > 0;
}

export default db;
