import {
  MAX_BBOX_SPAN_DEG,
  normalizeGeoJSON,
  getBBox,
  getBBoxBounds,
  validateROI,
  isInsideROI,
  parseFirmsCsv,
  filterByTime,
  parseAcqDateTime,
} from './geoUtils';

const sampleSquarePolygon = {
  type: 'Polygon',
  coordinates: [
    [
      [-64.0, -12.0],
      [-62.0, -12.0],
      [-62.0, -10.0],
      [-64.0, -10.0],
      [-64.0, -12.0],
    ],
  ],
};

const sampleFeatureCollection = {
  type: 'FeatureCollection',
  features: [
    {
      type: 'Feature',
      properties: { id: 1 },
      geometry: sampleSquarePolygon,
    },
  ],
};

describe('normalizeGeoJSON', () => {
  test('accepts FeatureCollection, Feature, Polygon and MultiPolygon', () => {
    expect(normalizeGeoJSON(sampleFeatureCollection).features).toHaveLength(1);
    expect(normalizeGeoJSON({ type: 'Feature', properties: {}, geometry: sampleSquarePolygon }).features).toHaveLength(1);
    expect(normalizeGeoJSON(sampleSquarePolygon).features).toHaveLength(1);

    const multi = {
      type: 'MultiPolygon',
      coordinates: [sampleSquarePolygon.coordinates],
    };
    expect(normalizeGeoJSON(multi).features[0].geometry.type).toBe('MultiPolygon');
  });

  test('wraps longitudes outside [-180, 180] and clamps latitudes to [-90, 90]', () => {
    const shifted = {
      type: 'Polygon',
      coordinates: [
        [
          [300, -100],
          [302, -100],
          [302, 95],
          [300, 95],
          [300, -100],
        ],
      ],
    };

    const normalized = normalizeGeoJSON(shifted);
    const ring = normalized.features[0].geometry.coordinates[0];
    expect(ring[0]).toEqual([-60, -90]);
    expect(ring[1]).toEqual([-58, -90]);
    expect(ring[2]).toEqual([-58, 90]);
  });

  test('returns null for invalid or non-polygon inputs', () => {
    expect(normalizeGeoJSON(null)).toBeNull();
    expect(normalizeGeoJSON({ type: 'Point', coordinates: [0, 0] })).toBeNull();
    expect(
      normalizeGeoJSON({
        type: 'Polygon',
        coordinates: [[[0, 0], [1, 1], [0, 0]]], // fewer than 4 positions
      })
    ).toBeNull();
  });
});

describe('getBBox and getBBoxBounds', () => {
  test('computes formatted bounding box string with 4 decimals', () => {
    expect(getBBox(sampleFeatureCollection)).toBe('-64.0000,-12.0000,-62.0000,-10.0000');
    expect(getBBoxBounds(sampleFeatureCollection)).toEqual({
      west: -64,
      south: -12,
      east: -62,
      north: -10,
    });
  });

  test('returns null for invalid GeoJSON', () => {
    expect(getBBox(null)).toBeNull();
    expect(getBBox({})).toBeNull();
  });
});

describe('validateROI', () => {
  test('validates a polygon within allowed span', () => {
    const result = validateROI(sampleFeatureCollection);
    expect(result.valid).toBe(true);
    expect(result.reason).toBeNull();
    expect(result.bounds).toEqual({ west: -64, south: -12, east: -62, north: -10 });
  });

  test('rejects a polygon exceeding MAX_BBOX_SPAN_DEG', () => {
    const hugePolygon = {
      type: 'Polygon',
      coordinates: [
        [
          [-70, -20],
          [-70 + MAX_BBOX_SPAN_DEG + 5, -20],
          [-70 + MAX_BBOX_SPAN_DEG + 5, -10],
          [-70, -10],
          [-70, -20],
        ],
      ],
    };

    const result = validateROI(hugePolygon);
    expect(result.valid).toBe(false);
    expect(result.reason).toMatch(/muito grande/i);
  });

  test('rejects degenerate zero-span polygon', () => {
    const lineLike = {
      type: 'Polygon',
      coordinates: [
        [
          [-60, -10],
          [-60, -10],
          [-60, -10],
          [-60, -10],
        ],
      ],
    };

    const result = validateROI(lineLike);
    expect(result.valid).toBe(false);
  });
});

describe('isInsideROI', () => {
  test('detects points inside and outside the polygon', () => {
    expect(isInsideROI(-11, -63, sampleFeatureCollection)).toBe(true);
    expect(isInsideROI(-15, -63, sampleFeatureCollection)).toBe(false);
    expect(isInsideROI(-11, -60, sampleSquarePolygon)).toBe(false);
  });

  test('handles coordinates at (0, 0) correctly', () => {
    const equatorPoly = {
      type: 'Polygon',
      coordinates: [
        [
          [-1, -1],
          [1, -1],
          [1, 1],
          [-1, 1],
          [-1, -1],
        ],
      ],
    };

    expect(isInsideROI(0, 0, equatorPoly)).toBe(true);
    expect(isInsideROI(2, 0, equatorPoly)).toBe(false);
  });

  test('returns false for non-finite coordinates or invalid ROI', () => {
    expect(isInsideROI(NaN, -63, sampleFeatureCollection)).toBe(false);
    expect(isInsideROI(-11, Infinity, sampleFeatureCollection)).toBe(false);
    expect(isInsideROI(-11, -63, null)).toBe(false);
  });
});

describe('parseFirmsCsv', () => {
  test('parses valid FIRMS CSV with CRLF and attaches sensor label', () => {
    const csv = [
      'latitude,longitude,brightness,acq_date,acq_time,satellite',
      '-11.25,-63.5,325.4,2026-08-20,530,N20',
      '-11.50,-63.1,310.2,2026-08-21,1420,N20',
      '',
    ].join('\r\n');

    const rows = parseFirmsCsv(csv, 'VIIRS NOAA-20');
    expect(rows).toHaveLength(2);
    expect(rows[0]).toEqual({
      latitude: '-11.25',
      longitude: '-63.5',
      brightness: '325.4',
      acq_date: '2026-08-20',
      acq_time: '530',
      satellite: 'N20',
      sensor: 'VIIRS NOAA-20',
    });
  });

  test('returns empty array when CSV has only headers', () => {
    const csv = 'latitude,longitude,brightness,acq_date,acq_time\n';
    expect(parseFirmsCsv(csv, 'MODIS')).toEqual([]);
  });

  test('throws on empty text or invalid headers', () => {
    expect(() => parseFirmsCsv('', 'MODIS')).toThrow(/Invalid response/i);
    expect(() => parseFirmsCsv('Invalid MAP_KEY.', 'MODIS')).toThrow(/Invalid response/i);
  });
});

describe('parseAcqDateTime and filterByTime', () => {
  test('parses 3-digit, 4-digit and zero acq_time values as UTC', () => {
    expect(parseAcqDateTime('2026-08-20', '530').toISOString()).toBe('2026-08-20T05:30:00.000Z');
    expect(parseAcqDateTime('2026-08-20', '1425').toISOString()).toBe('2026-08-20T14:25:00.000Z');
    expect(parseAcqDateTime('2026-08-20', 0).toISOString()).toBe('2026-08-20T00:00:00.000Z');
    expect(parseAcqDateTime('invalid', '1200')).toBeNull();
  });

  test('filters hotspots by 24h, 48h, 72h and all deterministically', () => {
    const now = new Date('2026-08-25T12:00:00Z');
    const points = [
      { id: '12h', acq_date: '2026-08-25', acq_time: '0000' },
      { id: '36h', acq_date: '2026-08-24', acq_time: '0000' },
      { id: '60h', acq_date: '2026-08-23', acq_time: '0000' },
      { id: '96h', acq_date: '2026-08-21', acq_time: '1200' },
    ];

    expect(filterByTime(points, 'all', now).map(p => p.id)).toEqual(['12h', '36h', '60h', '96h']);
    expect(filterByTime(points, '24h', now).map(p => p.id)).toEqual(['12h']);
    expect(filterByTime(points, '48h', now).map(p => p.id)).toEqual(['12h', '36h']);
    expect(filterByTime(points, '72h', now).map(p => p.id)).toEqual(['12h', '36h', '60h']);
  });
});
