export const MAP_LAYER_IDS = [
  'flood',
  'wind',
  'rain',
  'disaster',
  'history',
  'earthquakes',
] as const;

export type MapLayerId = (typeof MAP_LAYER_IDS)[number];

export type MapLayerState = {
  layers: MapLayerId[];
  multi: boolean;
};

const STORAGE_KEY = 'antabay.map.layers';

export const DEFAULT_MAP_LAYER_STATE: MapLayerState = { layers: [], multi: false };

const isLayerId = (value: unknown): value is MapLayerId =>
  typeof value === 'string' && (MAP_LAYER_IDS as readonly string[]).includes(value);

export function normalizeMapLayerState(value: unknown): MapLayerState | null {
  if (!value || typeof value !== 'object') return null;
  const { layers, multi } = value as { layers?: unknown; multi?: unknown };
  if (!Array.isArray(layers)) return null;

  const unique = MAP_LAYER_IDS.filter((id) => layers.includes(id));
  const isMulti = multi === true;
  return { layers: isMulti ? unique : unique.slice(0, 1), multi: isMulti };
}

export function writeMapLayerState(state: MapLayerState): void {
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  } catch {
    // Storage may be blocked; the in-memory state still works.
  }
}

export function readMapLayerState(): MapLayerState {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (raw !== null) {
      return normalizeMapLayerState(JSON.parse(raw)) ?? DEFAULT_MAP_LAYER_STATE;
    }
  } catch {
    return DEFAULT_MAP_LAYER_STATE;
  }
  return DEFAULT_MAP_LAYER_STATE;
}

export function createMapLayerSaveGuard() {
  let hasMounted = false;
  return () => {
    if (!hasMounted) {
      hasMounted = true;
      return true;
    }
    return false;
  };
}