export const MAP_TILE_LAYERS = [
  {
    id: 'street',
    name: 'Street',
    url: 'https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png',
    attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors',
  },
  {
    id: 'light',
    name: 'Clean Light',
    url: 'https://{s}.basemaps.cartocdn.com/light_all/{z}/{x}/{y}{r}.png',
    attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> &copy; <a href="https://carto.com/attributions">CARTO</a>',
  },
  {
    id: 'dark',
    name: 'Dark Dispatch',
    url: 'https://{s}.basemaps.cartocdn.com/dark_all/{z}/{x}/{y}{r}.png',
    attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> &copy; <a href="https://carto.com/attributions">CARTO</a>',
  },
  {
    id: 'satellite',
    name: 'Satellite',
    url: 'https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}',
    attribution: 'Tiles &copy; <a href="https://www.esri.com/">Esri</a> &mdash; Source: Esri, Maxar, Earthstar Geographics, and the GIS User Community',
  },
];

const STORAGE_KEY = 'dro_map_layer_v1';

function getInitialLayerId() {
  try {
    const saved = localStorage.getItem(STORAGE_KEY);
    if (saved && MAP_TILE_LAYERS.some((l) => l.id === saved)) {
      return saved;
    }
  } catch {
    // ignore storage errors
  }
  return 'street';
}

export function getTileLayer(id) {
  return MAP_TILE_LAYERS.find((l) => l.id === id) || MAP_TILE_LAYERS[0];
}

export function getDefaultTileLayer() {
  return getTileLayer(getInitialLayerId());
}

export function setTileLayer(id) {
  try {
    localStorage.setItem(STORAGE_KEY, id);
  } catch {
    // ignore storage errors
  }
}