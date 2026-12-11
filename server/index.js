import express from 'express';
import cors from 'cors';
import routeApi from './routes/routeApi.js';
import dispatchRunsApi from './routes/dispatchRuns.js';
import podLogsApi from './routes/podLogs.js';
import addressBookApi from './routes/addressBook.js';
import fleetRosterApi from './routes/fleetRoster.js';
import routeBlueprintsApi from './routes/routeBlueprints.js';
import settlementsApi from './routes/settlements.js';
import fleetExpensesApi from './routes/fleetExpenses.js';
import deliveryIncidentsApi from './routes/deliveryIncidents.js';
import customerFeedbackApi from './routes/customerFeedback.js';
import serviceZonesApi from './routes/serviceZones.js';
import notificationLogsApi from './routes/notificationLogs.js';

const PORT = Number(process.env.PORT) || 5000;
const app = express();

app.use(cors());
app.use(express.json({ limit: '2mb' }));

app.use('/api', routeApi);
app.use('/api/dispatch-runs', dispatchRunsApi);
app.use('/api/pod-logs', podLogsApi);
app.use('/api/address-book', addressBookApi);
app.use('/api/fleet-roster', fleetRosterApi);
app.use('/api/route-blueprints', routeBlueprintsApi);
app.use('/api/settlements', settlementsApi);
app.use('/api/fleet-expenses', fleetExpensesApi);
app.use('/api/delivery-incidents', deliveryIncidentsApi);
app.use('/api/customer-feedback', customerFeedbackApi);
app.use('/api/service-zones', serviceZonesApi);
app.use('/api/notification-logs', notificationLogsApi);

app.use((err, _req, res, _next) => {
  console.error('Unhandled server error:', err);
  res.status(500).json({ error: 'Internal server error' });
});

app.listen(PORT, () => {
  console.log(`Delivery Route Optimizer API listening on http://localhost:${PORT}`);
});
