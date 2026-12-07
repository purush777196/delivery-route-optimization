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
`);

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
    legs_json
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
    @legsJson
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
    leg_duration_min
  ) VALUES (
    @routeId,
    @stopOrder,
    @label,
    @address,
    @lat,
    @lng,
    @isDepot,
    @legDistanceKm,
    @legDurationMin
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
  });

  const routeId = Number(info.lastInsertRowid);
  const stops = routeData.stops || [];

  stops.forEach((stop, index) => {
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
      leg_duration_min
    FROM route_stops
    WHERE route_id = ?
    ORDER BY stop_order ASC
  `).all(id);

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
    geometry: JSON.parse(row.geometry_json || '[]'),
    legs: JSON.parse(row.legs_json || '[]'),
    createdAt: row.created_at,
    stops: stopRows.map((s) => ({
      id: s.id,
      stopOrder: s.stop_order,
      label: s.label,
      address: s.address,
      lat: s.lat,
      lng: s.lng,
      isDepot: Boolean(s.is_depot),
      legDistanceKm: s.leg_distance_km,
      legDurationMin: s.leg_duration_min,
    })),
  };
}

export function deleteRoute(id) {
  const info = db.prepare('DELETE FROM routes WHERE id = ?').run(id);
  return info.changes > 0;
}

export default db;
