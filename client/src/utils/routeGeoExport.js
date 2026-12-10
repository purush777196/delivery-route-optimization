function escapeXml(str) {
  return String(str ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

function getDriverPolylineCoords(driver) {
  if (driver.geometry && driver.geometry.length >= 2) {
    return driver.geometry;
  }
  const stops = (driver.stops || []).filter((s) => !s.isDepot);
  if (stops.length >= 2) {
    return stops.map((s) => [Number(s.lat), Number(s.lng)]);
  }
  return [];
}

export function buildRouteGeoJson(driverRoutes, drivers) {
  const features = [];

  (driverRoutes || []).forEach((driver) => {
    const driverInfo = drivers.find((d) => d.driverIndex === driver.driverIndex) || driver;
    const driverName = driverInfo.name || `Driver ${driver.driverIndex + 1}`;
    const color = driverInfo.color || driver.color || '#10b981';
    const coords = getDriverPolylineCoords(driver);

    if (coords.length >= 2) {
      features.push({
        type: 'Feature',
        geometry: {
          type: 'LineString',
          coordinates: coords,
        },
        properties: {
          driverIndex: driver.driverIndex,
          driverName,
          color,
          distanceKm: Number(driver.totalDistanceKm) || 0,
          stopCount: (driver.stops || []).filter((s) => !s.isDepot).length,
        },
      });
    }

    (driver.stops || [])
      .filter((s) => !s.isDepot)
      .forEach((stop, seq) => {
        features.push({
          type: 'Feature',
          geometry: {
            type: 'Point',
            coordinates: [Number(stop.lng), Number(stop.lat)],
          },
          properties: {
            driverIndex: driver.driverIndex,
            driverName,
            stopSeq: seq + 1,
            label: stop.label,
            weightKg: stop.weightKg ?? 0,
            timeWindow: stop.timeWindow || 'Anytime',
            isPriority: stop.isPriority || false,
          },
        });
      });
  });

  return {
    type: 'FeatureCollection',
    features,
  };
}

export function buildRouteGpx(driverRoutes, drivers) {
  const now = new Date().toISOString();
  let xml = `<?xml version="1.0" encoding="UTF-8"?>\n`;
  xml += `<gpx version="1.1" creator="Delivery Route Optimizer" xmlns="http://www.topografix.com/GPX/1/1" xmlns:xsi="http://www.w3.org/2001/XMLSchema-instance" xsi:schemaLocation="http://www.topografix.com/GPX/1/1 http://www.topografix.com/GPX/1/1/gpx.xsd">\n`;
  xml += `  <metadata>\n`;
  xml += `    <name>Delivery Routes Export</name>\n`;
  xml += `    <time>${now}</time>\n`;
  xml += `  </metadata>\n`;

  (driverRoutes || []).forEach((driver) => {
    const driverInfo = drivers.find((d) => d.driverIndex === driver.driverIndex) || driver;
    const driverName = escapeXml(driverInfo.name || `Driver ${driver.driverIndex + 1}`);

    const coords = getDriverPolylineCoords(driver);
    if (coords.length >= 2) {
      xml += `  <trk>\n`;
      xml += `    <name>${driverName} Route</name>\n`;
      xml += `    <trkseg>\n`;
      coords.forEach((coord) => {
        xml += `      <trkpt lat="${Number(coord[0]).toFixed(6)}" lon="${Number(coord[1]).toFixed(6)}"></trkpt>\n`;
      });
      xml += `    </trkseg>\n`;
      xml += `  </trk>\n`;
    }

    (driver.stops || [])
      .filter((s) => !s.isDepot)
      .forEach((stop, seq) => {
        const name = escapeXml(`${driverName} - Stop ${seq + 1}: ${stop.label}`);
        const desc = escapeXml(`Weight: ${stop.weightKg ?? 0} kg | Window: ${stop.timeWindow || 'Anytime'} | Priority: ${stop.isPriority ? 'Yes' : 'No'}`);
        xml += `  <wpt lat="${Number(stop.lat).toFixed(6)}" lon="${Number(stop.lng).toFixed(6)}">\n`;
        xml += `    <name>${name}</name>\n`;
        xml += `    <desc>${desc}</desc>\n`;
        xml += `    <sym>Waypoint</sym>\n`;
        xml += `  </wpt>\n`;
      });
  });

  xml += `</gpx>`;
  return xml;
}

export function triggerFileDownload(content, filename, mimeType) {
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  link.style.display = 'none';
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}

export function buildRouteGeoJsonFilename(routeName) {
  const base = (routeName || 'delivery-routes').toLowerCase().replace(/[^a-z0-9]+/g, '-');
  const date = new Date().toISOString().split('T')[0];
  return `${base}-${date}.geojson`;
}

export function buildRouteGpxFilename(routeName) {
  const base = (routeName || 'delivery-routes').toLowerCase().replace(/[^a-z0-9]+/g, '-');
  const date = new Date().toISOString().split('T')[0];
  return `${base}-${date}.gpx`;
}