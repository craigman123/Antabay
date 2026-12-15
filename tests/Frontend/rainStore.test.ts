import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  clearRainStoreForTests,
  getRainCache,
  getRainInFlight,
  isRainCacheStale,
  setRainCache,
  startRainRequest,
  type RainMapResponse,
} from '../../resources/ts/rainStore';

const response: RainMapResponse = {
  areas: [{
    name: 'Cebu City',
    latitude: 10.3157,
    longitude: 123.8854,
    current_mm: 1,
    level: 'light',
    next_3_hours: {
      max_mm: 2,
      max_chance_percent: 30,
    },
    fetched_at: '2026-12-15T12:00:00+08:00',
    status: 'fresh',
  }],
};

describe('rain data store', () => {
  beforeEach(() => {
    clearRainStoreForTests();
  });

  afterEach(() => {
    clearRainStoreForTests();
    vi.unstubAllGlobals();
  });

  it('returns cached data for an instant cache hit', () => {
    setRainCache(response, 1_000);
    expect(getRainCache()).toEqual(response);
  });

  it('keeps cached data when toggled off and on', () => {
    setRainCache(response, Date.now());
    expect(getRainCache()).toEqual(response);
    expect(getRainCache()).not.toBeNull();
  });

  it('does not start or cancel a second in-flight request', async () => {
    let resolveRequest!: (value: Response) => void;
    vi.stubGlobal('fetch', vi.fn(() => new Promise<Response>((resolve) => {
      resolveRequest = resolve;
    })));

    const first = startRainRequest();
    const second = startRainRequest();
    expect(second).toBe(first);
    expect(getRainInFlight()).not.toBeNull();

    resolveRequest(new Response(JSON.stringify(response), {
      status: 200,
      headers: { 'Content-Type': 'application/json' },
    }));
    await first;
  });

  it('marks cached data stale after five minutes', () => {
    const now = 10 * 60 * 1000;
    setRainCache(response, now - 5 * 60 * 1000);
    expect(isRainCacheStale(now)).toBe(true);
  });

  it('keeps cached data when a refresh fails', async () => {
    setRainCache(response, Date.now());
    vi.stubGlobal('fetch', vi.fn(() => Promise.reject(new Error('network failure'))));

    await expect(startRainRequest()).rejects.toThrow('network failure');
    expect(getRainCache()).toEqual(response);
  });
});
