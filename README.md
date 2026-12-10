# Delivery Route Optimizer (RouteFlow)

Full-stack **Delivery Route Optimization** web application built with a free, zero-billing tech stack:

- **Backend (`server/`):** Node.js, Express, `cors`, `better-sqlite3` (port `5000`)
- **Frontend (`client/`):** React + Vite, Tailwind CSS, `leaflet`, `react-leaflet`, `lucide-react` (port `5173`)
- **Free External APIs (No API Keys):**
  - [OSRM Public API](https://router.project-osrm.org) for road-network distance/duration matrices and full driving polylines.
  - [OpenStreetMap Nominatim](https://nominatim.openstreetmap.org) for forward & reverse geocoding.

## Features

- **Nearest Neighbor + 2-Opt TSP Engine:** Automatically reorders delivery stops from your chosen Depot to eliminate crossing paths and reduce total travel time/distance.
- **Live Road Polylines & Comparison:** Renders real street-following routes with Leaflet and lets you toggle the original unoptimized path overlay.
- **Interactive Stop Management:** Search addresses via Nominatim, drop pins directly on the map with automatic reverse geocoding, change the Depot, reorder stops manually, or load demo stops.
- **Route Persistence & Export:** Save optimized routes in SQLite (`server/routes.db`), browse/reload/delete past routes in the History drawer, and export stop manifests as CSV.
- **Shared Operations Dashboard:** A responsive role-based dashboard shell with eight dashboard foundations. The existing route optimizer remains the Dispatch Command Center workspace.

## Dashboard Roles

The frontend includes local demo role switching for administrator, dispatch, fleet, operations, analyst, and customer-care personas. Role access controls the visible dashboard navigation; it does not replace backend authentication. Dashboard pages that are not yet connected to operational data explicitly show empty states rather than simulated live metrics.

## Running Locally

### 1. Start the Backend (`http://localhost:5000`)
```bash
cd server
npm install
npm test
npm start
```

### 2. Start the Frontend (`http://localhost:5173`)
```bash
cd client
npm install
npm run dev
```
