# Delivery Route Optimization - Project Conventions

## Branching Strategy
- One feature branch per PR: `feat/pr-XXX-descriptive-name`
- Branch from `main`
- PR numbering sequential (PR #10, #11, #12...)

## Implementation Pattern
- **Utility first**: Create `client/src/utils/featureName.js` with pure functions
- **Component second**: Create `client/src/components/FeatureComponent.jsx` consuming utility
- **Integration last**: Minimal edits to existing files (`MapView.jsx` for map features, `RouteStats.jsx` for route analysis)
- **Single-line integration**: Prefer `<ComponentName {...props} />` one-liners in parent components

## Code Conventions
- React 18 with hooks (`useState`, `useEffect`, `useMemo`, `useCallback`, `useRef`)
- Leaflet/React-Leaflet for maps (`TileLayer`, `Polyline`, `Marker`, `Circle`, `Tooltip`, `useMap`, `useMapEvents`)
- localStorage persistence with JSON + try/catch, keys prefixed `dro_` + `_v1`
- Tailwind CSS dark theme (slate-900/950 backgrounds, color-coded statuses: emerald/amber/rose)
- Lucide-react icons for UI
- Haversine formula for geodesic distances
- OSRM road routing with straight-line fallback

## UI Patterns
- Floating overlays with z-index: `z-[1000]` (controls), `z-[400]` (toolbar/legend)
- Collapsible cards with CSS animations (`animate-slide-down`, `animate-fade-in`)
- Color-coded status pills/badges (green=OK, amber=warning, rose=critical)
- KPI cards with metrics grids
- CSV export utilities where applicable

## Quality Gates
- **Must pass**: `npm run build` in `client/` before commit
- Chunk size warning (>500kB) acknowledged but non-blocking
- No lint/typecheck configured; build is the verification step

## Commit & Push
- Conventional commits: `feat(pr-XXX): description`
- Push feature branch to origin after successful build
- Do not merge to main via CLI (handled via GitHub PR)

## Memory
- Project auto-memory (`memory/MEMORY.md`) tracks PR implementation log
- Do not create AGENTS.local.md unless personal conventions diverge