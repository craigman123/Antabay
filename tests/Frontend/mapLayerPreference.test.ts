import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  createMapLayerSaveGuard,
  normalizeMapLayerState,
  readMapLayerState,
  writeMapLayerState,
} from '../../resources/ts/mapLayerPreference';

function createStorage() {
  const data = new Map<string, string>();
  return {
    getItem: (key: string) => (data.has(key) ? data.get(key)! : null),
    setItem: (key: string, value: string) => void data.set(key, value),
    removeItem: (key: string) => void data.delete(key),
    clear: () => data.clear(),
  };
}

describe('map layer preference', () => {
  let storage: ReturnType<typeof createStorage>;

  beforeEach(() => {
    storage = createStorage();
    vi.stubGlobal('window', { localStorage: storage });
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('restores several layers', () => {
    writeMapLayerState({ layers: ['flood', 'rain'], multi: true });
    expect(readMapLayerState()).toEqual({ layers: ['flood', 'rain'], multi: true });
  });

  it('restores an empty list', () => {
    writeMapLayerState({ layers: [], multi: true });
    expect(readMapLayerState().layers).toEqual([]);
  });

  it('removes duplicates and unknown ids', () => {
    expect(normalizeMapLayerState({ layers: ['rain', 'rain', 'nope'], multi: true }))
      .toEqual({ layers: ['rain'], multi: true });
  });

  it('keeps one layer when not in multi mode', () => {
    expect(normalizeMapLayerState({ layers: ['flood', 'rain'], multi: false })?.layers)
      .toEqual(['flood']);
  });

  it('skips the mount save before restored toggles change', () => {
    const shouldSkip = createMapLayerSaveGuard();
    expect(shouldSkip()).toBe(true);
    expect(shouldSkip()).toBe(false);
  });

  it('ignores invalid JSON', () => {
    storage.setItem('antabay.map.layers', '{oops');
    expect(readMapLayerState().layers).toEqual([]);
  });

  it('falls back to the default when storage throws', () => {
    vi.stubGlobal('window', {
      localStorage: {
        getItem: () => {
          throw new Error('blocked');
        },
      },
    });
    expect(readMapLayerState()).toEqual({ layers: [], multi: false });
  });
});