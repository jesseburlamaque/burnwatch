import { useState, useEffect } from 'react';
import { getBBox, isInsideROI, parseFirmsCsv, validateROI } from './geoUtils';
import { FIRMS_SENSORS } from './mapConfig';

export const CACHE_KEY = 'burnwatch_cache_v3';
export const CACHE_TTL = 60 * 60 * 1000; // 1 hora em ms
export const MAX_CACHE_ENTRIES = 5;
const DAY_RANGE = 5; // FIRMS NRT aceita no máximo 5 dias

function loadCacheStore(storage = localStorage) {
  try {
    const raw = storage.getItem(CACHE_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw);
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
      storage.removeItem(CACHE_KEY);
      return {};
    }
    return parsed;
  } catch (e) {
    try {
      storage.removeItem(CACHE_KEY);
    } catch (_) {
      // ignore storage errors
    }
    return {};
  }
}

export function readBBoxCache(bbox, now = Date.now(), storage = localStorage) {
  const store = loadCacheStore(storage);
  const entry = store[bbox];
  if (!entry) return null;

  if (!Array.isArray(entry.data) || typeof entry.timestamp !== 'number' || now - entry.timestamp >= CACHE_TTL) {
    delete store[bbox];
    try {
      storage.setItem(CACHE_KEY, JSON.stringify(store));
    } catch (_) {
      // ignore storage errors
    }
    return null;
  }

  return {
    data: entry.data,
    sensorErrors: Array.isArray(entry.sensorErrors) ? entry.sensorErrors : [],
  };
}

export function writeBBoxCache(bbox, data, sensorErrors, now = Date.now(), storage = localStorage) {
  try {
    const store = loadCacheStore(storage);

    Object.keys(store).forEach(key => {
      const item = store[key];
      if (!item || typeof item.timestamp !== 'number' || now - item.timestamp >= CACHE_TTL) {
        delete store[key];
      }
    });

    store[bbox] = {
      data,
      sensorErrors: Array.isArray(sensorErrors) ? sensorErrors : [],
      timestamp: now,
    };

    const keys = Object.keys(store);
    if (keys.length > MAX_CACHE_ENTRIES) {
      keys
        .sort((a, b) => store[a].timestamp - store[b].timestamp)
        .slice(0, keys.length - MAX_CACHE_ENTRIES)
        .forEach(oldestKey => {
          delete store[oldestKey];
        });
    }

    storage.setItem(CACHE_KEY, JSON.stringify(store));
  } catch (e) {
    console.warn('Falha ao salvar cache:', e.message);
  }
}

function filterPointsInsideROI(flatData, roi) {
  return flatData.filter(d => {
    const lat = parseFloat(d.latitude);
    const lon = parseFloat(d.longitude);
    return Number.isFinite(lat) && Number.isFinite(lon) && isInsideROI(lat, lon, roi);
  });
}

async function fetchSensorData(sensor, mapKey, bbox, signal) {
  const url = `https://firms.modaps.eosdis.nasa.gov/api/area/csv/${mapKey}/${sensor.name}/${bbox}/${DAY_RANGE}`;
  const response = await fetch(url, { signal });
  if (!response.ok) throw new Error(`Error from ${sensor.label}: ${response.status}`);
  const text = await response.text();
  return parseFirmsCsv(text, sensor.label);
}

export function useFireData(roi) {
  const [fireData, setFireData] = useState([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);
  const [sensorErrors, setSensorErrors] = useState([]);

  useEffect(() => {
    if (!roi) {
      setFireData([]);
      setSensorErrors([]);
      setError(null);
      setLoading(false);
      return undefined;
    }

    const validation = validateROI(roi);
    if (!validation.valid) {
      setFireData([]);
      setSensorErrors([]);
      setError(new Error(validation.reason));
      setLoading(false);
      return undefined;
    }

    const mapKey = process.env.REACT_APP_FIRMS_KEY;
    if (!mapKey) {
      setFireData([]);
      setSensorErrors([]);
      setError(new Error('REACT_APP_FIRMS_KEY não está configurada. Defina a variável no arquivo .env.'));
      setLoading(false);
      return undefined;
    }

    const normalizedROI = validation.normalized;
    const bbox = getBBox(normalizedROI);
    const cached = readBBoxCache(bbox);
    if (cached) {
      setFireData(filterPointsInsideROI(cached.data, normalizedROI));
      setSensorErrors(cached.sensorErrors);
      setError(null);
      setLoading(false);
      return undefined;
    }

    const controller = new AbortController();

    const fetchAllSensors = async () => {
      setLoading(true);
      setError(null);
      setSensorErrors([]);

      try {
        const results = await Promise.allSettled(
          FIRMS_SENSORS.map(sensor => fetchSensorData(sensor, mapKey, bbox, controller.signal))
        );

        if (controller.signal.aborted) return;

        const sensorData = [];
        const failedSensors = [];

        results.forEach((result, i) => {
          if (result.status === 'fulfilled') {
            sensorData.push(result.value);
          } else if (result.reason?.name !== 'AbortError') {
            failedSensors.push(FIRMS_SENSORS[i].label);
            console.warn(`Sensor ${FIRMS_SENSORS[i].label} falhou:`, result.reason?.message || result.reason);
          }
        });

        const flatData = sensorData.flat();

        if (flatData.length === 0 && failedSensors.length > 0) {
          throw new Error(
            `Nenhum dado recebido (falha em: ${failedSensors.join(', ')}). Verifique sua conexão ou a chave da API.`
          );
        }

        const merged = filterPointsInsideROI(flatData, normalizedROI);
        setFireData(merged);
        setSensorErrors(failedSensors);
        writeBBoxCache(bbox, flatData, failedSensors);
      } catch (err) {
        if (controller.signal.aborted || err?.name === 'AbortError') return;
        setFireData([]);
        setSensorErrors([]);
        setError(err);
      } finally {
        if (!controller.signal.aborted) {
          setLoading(false);
        }
      }
    };

    fetchAllSensors();

    return () => {
      controller.abort();
    };
  }, [roi]);

  return { fireData, loading, error, sensorErrors };
}
