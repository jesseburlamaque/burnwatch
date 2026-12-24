import {
  CACHE_KEY,
  CACHE_TTL,
  MAX_CACHE_ENTRIES,
  readBBoxCache,
  writeBBoxCache,
} from './useFireData';

function createMemoryStorage() {
  const map = new Map();
  return {
    getItem: key => (map.has(key) ? map.get(key) : null),
    setItem: (key, value) => map.set(key, String(value)),
    removeItem: key => map.delete(key),
  };
}

describe('per-bbox fire cache', () => {
  test('returns null on cache miss and retrieves stored bbox entry on hit', () => {
    const storage = createMemoryStorage();
    const now = 1_700_000_000_000;

    expect(readBBoxCache('-64,-12,-62,-10', now, storage)).toBeNull();

    const sampleData = [{ latitude: '-11.1', longitude: '-63.2', sensor: 'MODIS' }];
    writeBBoxCache('-64,-12,-62,-10', sampleData, ['VIIRS NOAA-21'], now, storage);

    expect(readBBoxCache('-64,-12,-62,-10', now + 1000, storage)).toEqual({
      data: sampleData,
      sensorErrors: ['VIIRS NOAA-21'],
    });
    expect(readBBoxCache('-50,-15,-48,-13', now + 1000, storage)).toBeNull();
  });

  test('expires entries after CACHE_TTL', () => {
    const storage = createMemoryStorage();
    const t0 = 1_700_000_000_000;

    writeBBoxCache('-64,-12,-62,-10', [{ latitude: '-11', longitude: '-63' }], [], t0, storage);

    expect(readBBoxCache('-64,-12,-62,-10', t0 + CACHE_TTL - 1, storage)).not.toBeNull();
    expect(readBBoxCache('-64,-12,-62,-10', t0 + CACHE_TTL, storage)).toBeNull();
  });

  test('evicts oldest entry when exceeding MAX_CACHE_ENTRIES', () => {
    const storage = createMemoryStorage();
    const baseTime = 1_700_000_000_000;

    for (let i = 0; i < MAX_CACHE_ENTRIES + 2; i += 1) {
      writeBBoxCache(`bbox_${i}`, [{ id: i }], [], baseTime + i * 1000, storage);
    }

    const rawStore = JSON.parse(storage.getItem(CACHE_KEY));
    expect(Object.keys(rawStore)).toHaveLength(MAX_CACHE_ENTRIES);
    expect(rawStore.bbox_0).toBeUndefined();
    expect(rawStore.bbox_1).toBeUndefined();
    expect(rawStore[`bbox_${MAX_CACHE_ENTRIES + 1}`]).toBeDefined();
  });

  test('recovers safely from corrupted storage JSON', () => {
    const storage = createMemoryStorage();
    storage.setItem(CACHE_KEY, '{corrupted json');

    expect(readBBoxCache('-64,-12,-62,-10', Date.now(), storage)).toBeNull();
    expect(storage.getItem(CACHE_KEY)).toBeNull();
  });
});
