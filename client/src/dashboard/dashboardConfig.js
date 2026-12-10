import {
  Activity,
  Boxes,
  ChartNoAxesCombined,
  MapPinned,
  PackageCheck,
  Radar,
  Route,
  Truck,
  UserRoundCheck,
} from 'lucide-react';

export const DASHBOARDS = [
  {
    id: 'dispatch',
    title: 'Dispatch Command Center',
    shortTitle: 'Dispatch',
    description: 'Plan routes, monitor stop status, and coordinate the active fleet.',
    icon: Radar,
    accent: 'blue',
    kpis: [
      { label: 'Active routes', detail: 'Awaiting route data' },
      { label: 'Stops in progress', detail: 'Awaiting stop data' },
      { label: 'Drivers on shift', detail: 'Awaiting roster data' },
      { label: 'At-risk deliveries', detail: 'Awaiting SLA data' },
    ],
    panels: [
      { title: 'Dispatch queue', detail: 'Route assignments will appear here when operational data is connected.' },
      { title: 'Live route map', detail: 'The existing route workspace provides the map and optimization tools.' },
      { title: 'Shift activity', detail: 'Driver and vehicle events will be summarized here.' },
    ],
  },
  {
    id: 'fleet',
    title: 'Fleet & Vehicle Health',
    shortTitle: 'Fleet health',
    description: 'Review vehicle availability, utilization, maintenance, and health signals.',
    icon: Truck,
    accent: 'indigo',
    kpis: [
      { label: 'Fleet availability', detail: 'Awaiting vehicle telemetry' },
      { label: 'Vehicles in service', detail: 'Awaiting vehicle status' },
      { label: 'Maintenance due', detail: 'Awaiting maintenance records' },
      { label: 'Utilization', detail: 'Awaiting trip history' },
    ],
    panels: [
      { title: 'Vehicle health', detail: 'Vehicle health and diagnostic signals will appear here.' },
      { title: 'Maintenance queue', detail: 'Upcoming service tasks will be grouped by urgency.' },
      { title: 'Utilization trend', detail: 'Historical utilization will be charted after data is connected.', chart: true },
    ],
  },
  {
    id: 'drivers',
    title: 'Driver Shift & Performance',
    shortTitle: 'Driver performance',
    description: 'Manage shifts, attendance, route compliance, and delivery performance.',
    icon: UserRoundCheck,
    accent: 'blue',
    kpis: [
      { label: 'Drivers on shift', detail: 'Awaiting shift data' },
      { label: 'On-time starts', detail: 'Awaiting attendance data' },
      { label: 'Completed stops', detail: 'Awaiting delivery data' },
      { label: 'Compliance', detail: 'Awaiting shift records' },
    ],
    panels: [
      { title: 'Shift roster', detail: 'Current assignments and shift status will appear here.' },
      { title: 'Performance trends', detail: 'Driver performance history will be charted here.' },
      { title: 'Exceptions', detail: 'Shift and route compliance exceptions will be listed here.' },
    ],
  },
  {
    id: 'analytics',
    title: 'Route Analytics & Costing',
    shortTitle: 'Route analytics',
    description: 'Compare route efficiency, operating cost, mileage, and service outcomes.',
    icon: ChartNoAxesCombined,
    accent: 'indigo',
    kpis: [
      { label: 'Total route cost', detail: 'Awaiting cost data' },
      { label: 'Distance covered', detail: 'Awaiting route history' },
      { label: 'Cost per stop', detail: 'Awaiting cost allocation' },
      { label: 'Optimization savings', detail: 'Awaiting baseline routes' },
    ],
    panels: [
      { title: 'Cost breakdown', detail: 'Fuel, labor, vehicle, and overhead costs will appear here.' },
      { title: 'Route efficiency', detail: 'Distance and duration comparisons will be charted here.', chart: true },
      { title: 'Saved routes', detail: 'Historical route outcomes will be available for comparison.' },
    ],
  },
  {
    id: 'warehouse',
    title: 'Warehouse & Loading Bay',
    shortTitle: 'Warehouse',
    description: 'Coordinate loading waves, dock capacity, manifests, and dispatch readiness.',
    icon: Boxes,
    accent: 'blue',
    kpis: [
      { label: 'Loading bays', detail: 'Awaiting bay configuration' },
      { label: 'Pending manifests', detail: 'Awaiting warehouse data' },
      { label: 'Ready for dispatch', detail: 'Awaiting loading status' },
      { label: 'Dock utilization', detail: 'Awaiting bay activity' },
    ],
    panels: [
      { title: 'Loading schedule', detail: 'Loading waves and dock assignments will appear here.' },
      { title: 'Manifest readiness', detail: 'Shipment readiness will be grouped by status.' },
      { title: 'Bay capacity', detail: 'Current and upcoming dock capacity will be summarized here.' },
    ],
  },
  {
    id: 'customer',
    title: 'Customer Delivery Tracker',
    shortTitle: 'Customer tracking',
    description: 'Track customer shipments, delivery windows, and proof of delivery.',
    icon: PackageCheck,
    accent: 'indigo',
    kpis: [
      { label: 'Tracked deliveries', detail: 'Awaiting shipment data' },
      { label: 'Out for delivery', detail: 'Awaiting route updates' },
      { label: 'Delivered today', detail: 'Awaiting delivery events' },
      { label: 'Customer exceptions', detail: 'Awaiting exception data' },
    ],
    panels: [
      { title: 'Shipment timeline', detail: 'Customer-visible delivery milestones will appear here.' },
      { title: 'Delivery windows', detail: 'Upcoming delivery commitments will be grouped by window.' },
      { title: 'Proof of delivery', detail: 'Delivery confirmations and exceptions will be listed here.', chart: true },
    ],
  },
  {
    id: 'exceptions',
    title: 'Exceptions & SLA Monitor',
    shortTitle: 'Exceptions',
    description: 'Prioritize operational exceptions, service risks, and SLA breaches.',
    icon: Activity,
    accent: 'blue',
    kpis: [
      { label: 'Open exceptions', detail: 'Awaiting operational events' },
      { label: 'SLA at risk', detail: 'Awaiting SLA data' },
      { label: 'Breaches today', detail: 'Awaiting delivery outcomes' },
      { label: 'Unassigned alerts', detail: 'Awaiting alert ownership' },
    ],
    panels: [
      { title: 'Exception queue', detail: 'Prioritized operational exceptions will appear here.' },
      { title: 'SLA timeline', detail: 'At-risk commitments and breaches will be visualized here.', chart: true },
      { title: 'Resolution activity', detail: 'Owners and resolution progress will be summarized here.' },
    ],
  },
  {
    id: 'zones',
    title: 'Zone & Territory Planner',
    shortTitle: 'Zone planner',
    description: 'Design delivery territories, balance demand, and assess zone coverage.',
    icon: MapPinned,
    accent: 'indigo',
    kpis: [
      { label: 'Active zones', detail: 'Awaiting territory data' },
      { label: 'Coverage balance', detail: 'Awaiting zone workload' },
      { label: 'Stops assigned', detail: 'Awaiting assignment data' },
      { label: 'Unassigned stops', detail: 'Awaiting territory plan' },
    ],
    panels: [
      { title: 'Territory map', detail: 'Zone boundaries and assignment density will appear here.' },
      { title: 'Zone balance', detail: 'Demand and workload distribution will be compared here.', chart: true },
      { title: 'Planning notes', detail: 'Territory changes and review notes will be tracked here.' },
    ],
  },
];

export const DEMO_ROLES = [
  {
    id: 'administrator',
    name: 'Administrator',
    description: 'Full access to every dashboard.',
    initials: 'AD',
    dashboardIds: DASHBOARDS.map((dashboard) => dashboard.id),
  },
  {
    id: 'dispatcher',
    name: 'Dispatch Manager',
    description: 'Dispatch, customer tracking, and exceptions.',
    initials: 'DM',
    dashboardIds: ['dispatch', 'customer', 'exceptions'],
  },
  {
    id: 'fleet-manager',
    name: 'Fleet Manager',
    description: 'Fleet health, drivers, and exceptions.',
    initials: 'FM',
    dashboardIds: ['fleet', 'drivers', 'exceptions'],
  },
  {
    id: 'operations',
    name: 'Operations Lead',
    description: 'Dispatch, warehouse, and exceptions.',
    initials: 'OL',
    dashboardIds: ['dispatch', 'warehouse', 'exceptions'],
  },
  {
    id: 'analyst',
    name: 'Route Analyst',
    description: 'Analytics, dispatch, and territory planning.',
    initials: 'RA',
    dashboardIds: ['analytics', 'dispatch', 'zones'],
  },
  {
    id: 'customer-care',
    name: 'Customer Care',
    description: 'Customer tracking and delivery exceptions.',
    initials: 'CC',
    dashboardIds: ['customer', 'exceptions'],
  },
];

export const DEFAULT_ROLE_ID = 'administrator';

export function getRole(roleId) {
  return DEMO_ROLES.find((role) => role.id === roleId) || DEMO_ROLES[0];
}

export function getAccessibleDashboards(roleId) {
  const role = getRole(roleId);
  return DASHBOARDS.filter((dashboard) => role.dashboardIds.includes(dashboard.id));
}

