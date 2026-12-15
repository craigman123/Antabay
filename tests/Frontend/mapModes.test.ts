import { beforeEach, describe, expect, it, vi } from 'vitest';
import {
  MAP_MODE_KEY,
  MAP_MODES,
  normalizeMapMode,
  readMapMode,
  writeMapMode,
  isMapModeAvailable,
} from '../../resources/ts/map/mapModes';

function createStorage() {
  const data = new Map<string, string>();
  return {
    getItem: (key: string) => data.get(key) ?? null,
    setItem: (key: string, value: string) => void data.set(key, value),
    removeItem: (key: string) => void data.delete(key),
  };
}

describe('map modes', () => {
  let storage: ReturnType<typeof createStorage>;

  beforeEach(() => {
    storage = createStorage();
  });

  it('registers four modes with only streets and satellite available', () => {
    expect(MAP_MODES.map((mode) => mode.id)).toEqual(['streets', 'satellite', '3d', '3d-photo']);
    expect(MAP_MODES.filter((mode) => mode.available).map((mode) => mode.id))
      .toEqual(['streets', 'satellite', '3d']);
  });

  it('validates and normalizes modes', () => {
    expect(normalizeMapMode('satellite')).toBe('satellite');
    expect(normalizeMapMode('3d')).toBe('3d');
    expect(normalizeMapMode('invalid')).toBe('streets');
  });

  it('reads streets by default', () => {
    expect(readMapMode(storage)).toBe('streets');
  });

  it('reads and writes the saved mode', () => {
    writeMapMode('satellite', storage);
    expect(storage.getItem(MAP_MODE_KEY)).toBe('satellite');
    expect(readMapMode(storage)).toBe('satellite');
  });

  it('migrates the old basemap key', () => {
    storage.setItem('antabay.map.basemap', 'satellite');
    expect(readMapMode(storage)).toBe('satellite');
    expect(storage.getItem('antabay.map.basemap')).toBeNull();
  });

  it('falls back safely when storage throws', () => {
    const blocked = {
      getItem: () => { throw new Error('blocked'); },
      setItem: () => { throw new Error('blocked'); },
      removeItem: () => { throw new Error('blocked'); },
    };
    expect(readMapMode(blocked)).toBe('streets');
  });

  it('reports unavailable 3d modes', () => {
    expect(isMapModeAvailable('3d')).toBe(true);
    expect(isMapModeAvailable('3d-photo')).toBe(false);
  });
});
