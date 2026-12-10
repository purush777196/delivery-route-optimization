import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import 'leaflet/dist/leaflet.css';
import './index.css';
import DashboardShell from './dashboard/DashboardShell.jsx';

createRoot(document.getElementById('root')).render(
  <StrictMode>
    <DashboardShell />
  </StrictMode>
);
