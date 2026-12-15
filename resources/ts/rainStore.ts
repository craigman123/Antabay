export type RainArea = {
  name: string;
  latitude: number;
  longitude: number;
  current_mm: number | null;
  level: 'none' | 'light' | 'moderate' | 'heavy' | 'intense' | 'unknown';
  next_3_hours: {
    max_mm: number | null;
    max_chance_percent: number | null;
  };
  fetched_at: string | null;
  status: 'fresh' | 'stale' | 'no_data';
};

export type RainMapResponse = {
  areas: RainArea[];
};

export type RainInFlight = {
  key: string;
  controller: AbortController;
  promise: Promise<RainMapResponse>;
};

const SESSION_KEY = 'antabay.rain-map';
const CACHE_MAX_AGE_MS = 30 * 60 * 1000;
const REFRESH_INTERVAL_MS = 5 * 60 * 1000;
const REQUEST_TIMEOUT_MS = 60 * 1000;

let cachedData: RainMapResponse | null = null;
let receivedAt: number | null = null;
let inFlight: RainInFlight | null = null;

function isValidRainArea(value: unknown): value is RainArea {
  if (!value || typeof value !== 'object') return false;
  const area = value as Partial<RainArea>;
  const levels = ['none', 'light', 'moderate', 'heavy', 'intense', 'unknown'];
  const statuses = ['fresh', 'stale', 'no_data'];
  return typeof area.name === 'string'
    && typeof area.latitude === 'number'
    && typeof area.longitude === 'number'
    && (area.current_mm === null || typeof area.current_mm === 'number')
    && typeof area.next_3_hours === 'object'
    && area.next_3_hours !== null
    && (area.next_3_hours.max_mm === null || typeof area.next_3_hours.max_mm === 'number')
    && (area.next_3_hours.max_chance_percent === null || typeof area.next_3_hours.max_chance_percent === 'number')
    && typeof area.level === 'string'
    && levels.includes(area.level)
    && (area.fetched_at === null || typeof area.fetched_at === 'string')
    && typeof area.status === 'string'
    && statuses.includes(area.status);
}

function isValidResponse(value: unknown): value is RainMapResponse {
  return !!value
    && typeof value === 'object'
    && Array.isArray((value as RainMapResponse).areas)
    && (value as RainMapResponse).areas.every(isValidRainArea);
}

function loadSessionCache(): void {
  if (typeof window === 'undefined') return;

  try {
    const raw = window.sessionStorage.getItem(SESSION_KEY);
    if (!raw) return;
    const stored = JSON.parse(raw) as { receivedAt?: unknown; data?: unknown };
    if (typeof stored.receivedAt !== 'number' || !isValidResponse(stored.data)) return;
    if (Date.now() - stored.receivedAt > CACHE_MAX_AGE_MS) return;
    receivedAt = stored.receivedAt;
    cachedData = stored.data;
  } catch {
    return;
  }
}

loadSessionCache();

export function getRainCache(): RainMapResponse | null {
  return cachedData;
}

export function getRainCacheReceivedAt(): number | null {
  return receivedAt;
}

export function isRainCacheStale(now: number = Date.now()) {
  return receivedAt === null || now - receivedAt >= REFRESH_INTERVAL_MS;
}

export function getRainInFlight(): RainInFlight | null {
  return inFlight;
}

export function setRainCache(data: RainMapResponse, received = Date.now()) {
  if (!isValidResponse(data)) throw new Error('Invalid rain map response');
  cachedData = data;
  receivedAt = received;

  if (typeof window !== 'undefined') {
    try {
      window.sessionStorage.setItem(SESSION_KEY, JSON.stringify({
        receivedAt,
        data,
      }));
    } catch {
      return;
    }
  }
}

export function startRainRequest(key = 'rain-map'): Promise<RainMapResponse> {
  if (inFlight) return inFlight.promise;

  const controller = new AbortController();
  const timeoutId = globalThis.setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS);
  const promise = fetch('/api/weather/rain-map', {
    signal: controller.signal,
    headers: { Accept: 'application/json' },
  })
    .then((response) => {
      if (!response.ok) throw new Error('Rain map unavailable');
      return response.json() as Promise<unknown>;
    })
    .then((data) => {
      if (!isValidResponse(data)) throw new Error('Invalid rain map response');
      globalThis.clearTimeout(timeoutId);
      setRainCache(data);
      if (inFlight?.controller === controller) inFlight = null;
      return data;
    })
    .catch((error: unknown) => {
      globalThis.clearTimeout(timeoutId);
      if (inFlight?.controller === controller) inFlight = null;
      throw error;
    });

  inFlight = { key, controller, promise };
  return promise;
}

export function abortRainRequestForUnmount(): void {
  inFlight?.controller.abort();
  inFlight = null;
}

export function clearRainStoreForTests(): void {
  inFlight?.controller.abort();
  inFlight = null;
  cachedData = null;
  receivedAt = null;
  if (typeof window !== 'undefined') {
    try {
      window.sessionStorage.removeItem(SESSION_KEY);
    } catch {
      return;
    }
  }
}
