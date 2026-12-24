import booleanPointInPolygon from '@turf/boolean-point-in-polygon';
import { point as turfPoint } from '@turf/helpers';

export const MAX_BBOX_SPAN_DEG = 15;

function clampLat(lat) {
  return Math.max(-90, Math.min(90, lat));
}

function normalizeLon(lon) {
  if (lon >= -180 && lon <= 180) return lon;
  const wrapped = ((((lon + 180) % 360) + 360) % 360) - 180;
  if (wrapped === -180 && lon > 0) return 180;
  return wrapped;
}

function normalizePosition(pos) {
  if (!Array.isArray(pos) || pos.length < 2) return null;
  const lon = Number(pos[0]);
  const lat = Number(pos[1]);
  if (!Number.isFinite(lon) || !Number.isFinite(lat)) return null;
  return [normalizeLon(lon), clampLat(lat)];
}

function normalizeRing(ring) {
  if (!Array.isArray(ring)) return null;
  const normalized = [];
  for (const pos of ring) {
    const normPos = normalizePosition(pos);
    if (!normPos) return null;
    normalized.push(normPos);
  }
  return normalized;
}

function normalizeGeometry(geometry) {
  if (!geometry || typeof geometry !== 'object') return null;

  if (geometry.type === 'Polygon' && Array.isArray(geometry.coordinates)) {
    const rings = geometry.coordinates.map(normalizeRing);
    if (rings.length === 0 || rings.some(r => !r || r.length < 4)) return null;
    return { type: 'Polygon', coordinates: rings };
  }

  if (geometry.type === 'MultiPolygon' && Array.isArray(geometry.coordinates)) {
    const polygons = geometry.coordinates.map(poly => {
      if (!Array.isArray(poly)) return null;
      const rings = poly.map(normalizeRing);
      if (rings.length === 0 || rings.some(r => !r || r.length < 4)) return null;
      return rings;
    });
    if (polygons.length === 0 || polygons.some(p => !p)) return null;
    return { type: 'MultiPolygon', coordinates: polygons };
  }

  return null;
}

export function normalizeGeoJSON(geojson) {
  if (!geojson || typeof geojson !== 'object') return null;

  let rawFeatures = [];
  if (geojson.type === 'FeatureCollection' && Array.isArray(geojson.features)) {
    rawFeatures = geojson.features;
  } else if (geojson.type === 'Feature' && geojson.geometry) {
    rawFeatures = [geojson];
  } else if (geojson.type === 'Polygon' || geojson.type === 'MultiPolygon') {
    rawFeatures = [{ type: 'Feature', properties: {}, geometry: geojson }];
  } else {
    return null;
  }

  const features = rawFeatures
    .map(feature => {
      if (!feature || feature.type !== 'Feature') return null;
      const geometry = normalizeGeometry(feature.geometry);
      if (!geometry) return null;
      return {
        type: 'Feature',
        properties: feature.properties || {},
        geometry,
      };
    })
    .filter(Boolean);

  if (features.length === 0) return null;

  return {
    type: 'FeatureCollection',
    features,
  };
}

function collectPositions(geometry, acc) {
  if (geometry.type === 'Polygon') {
    for (const ring of geometry.coordinates) {
      for (const pos of ring) acc.push(pos);
    }
  } else if (geometry.type === 'MultiPolygon') {
    for (const polygon of geometry.coordinates) {
      for (const ring of polygon) {
        for (const pos of ring) acc.push(pos);
      }
    }
  }
}

export function getBBoxBounds(geojson) {
  const normalized = normalizeGeoJSON(geojson);
  if (!normalized) return null;

  const positions = [];
  for (const feature of normalized.features) {
    collectPositions(feature.geometry, positions);
  }
  if (positions.length === 0) return null;

  let west = Infinity;
  let south = Infinity;
  let east = -Infinity;
  let north = -Infinity;

  for (const [lon, lat] of positions) {
    if (lon < west) west = lon;
    if (lon > east) east = lon;
    if (lat < south) south = lat;
    if (lat > north) north = lat;
  }

  return { west, south, east, north };
}

export function getBBox(geojson) {
  const bounds = getBBoxBounds(geojson);
  if (!bounds) return null;

  return [
    bounds.west.toFixed(4),
    bounds.south.toFixed(4),
    bounds.east.toFixed(4),
    bounds.north.toFixed(4),
  ].join(',');
}

export function validateROI(geojson, maxSpanDeg = MAX_BBOX_SPAN_DEG) {
  const normalized = normalizeGeoJSON(geojson);
  if (!normalized) {
    return { valid: false, reason: 'Geometria da área de interesse inválida.' };
  }

  const bounds = getBBoxBounds(normalized);
  if (!bounds) {
    return { valid: false, reason: 'Não foi possível calcular os limites da área desenhada.' };
  }

  const lonSpan = bounds.east - bounds.west;
  const latSpan = bounds.north - bounds.south;

  if (lonSpan <= 0 || latSpan <= 0) {
    return { valid: false, reason: 'A área desenhada é muito pequena ou inválida.' };
  }

  if (lonSpan > maxSpanDeg || latSpan > maxSpanDeg) {
    return {
      valid: false,
      reason: `A área selecionada é muito grande (${lonSpan.toFixed(1)}° × ${latSpan.toFixed(1)}°). Desenhe uma região de até ${maxSpanDeg}° × ${maxSpanDeg}°.`,
    };
  }

  return { valid: true, reason: null, bounds, normalized };
}

export function isInsideROI(lat, lon, geojson) {
  if (!Number.isFinite(lat) || !Number.isFinite(lon)) return false;

  const normalized = normalizeGeoJSON(geojson);
  if (!normalized) return false;

  const pt = turfPoint([normalizeLon(lon), clampLat(lat)]);
  return normalized.features.some(feature => booleanPointInPolygon(pt, feature));
}

export function parseFirmsCsv(csvText, sensorLabel) {
  if (typeof csvText !== 'string' || !csvText.trim()) {
    throw new Error(`Invalid response from ${sensorLabel}`);
  }

  const lines = csvText
    .trim()
    .split(/\r?\n/)
    .map(line => line.trim())
    .filter(Boolean);

  if (lines.length === 0) {
    throw new Error(`Invalid response from ${sensorLabel}`);
  }

  const headers = lines[0].split(',').map(h => h.trim());
  if (!headers.includes('latitude') || !headers.includes('longitude')) {
    throw new Error(`Invalid response from ${sensorLabel}`);
  }

  return lines.slice(1).map(line => {
    const values = line.split(',');
    const obj = {};
    headers.forEach((h, i) => {
      obj[h] = values[i] !== undefined ? values[i].trim() : '';
    });
    if (sensorLabel) {
      obj.sensor = sensorLabel;
    }
    return obj;
  });
}

export function filterByTime(data, filter, now = new Date()) {
  if (filter === 'all') return data;

  const hoursMap = {
    '24h': 24,
    '48h': 48,
    '72h': 72,
  };

  const hoursToSubtract = hoursMap[filter];
  if (!hoursToSubtract) return data;

  const cutoffTime = new Date(now.getTime() - hoursToSubtract * 60 * 60 * 1000);

  return data.filter(point => {
    const pointDateTime = parseAcqDateTime(point.acq_date, point.acq_time);
    if (!pointDateTime) return true;
    return pointDateTime >= cutoffTime;
  });
}

export function parseAcqDateTime(dateStr, timeStr) {
  if (!dateStr || timeStr === undefined || timeStr === null || timeStr === '') return null;

  const time = String(timeStr).padStart(4, '0');
  if (!/^\d{4}-\d{2}-\d{2}$/.test(dateStr) || !/^\d{4}$/.test(time)) return null;

  const parsed = new Date(`${dateStr}T${time.slice(0, 2)}:${time.slice(2, 4)}:00Z`);
  return isNaN(parsed.getTime()) ? null : parsed;
}
