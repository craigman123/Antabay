export const MAP_MODE_IDS = ['streets', 'satellite', '3d', '3d-photo'] as const;

export type MapModeId = (typeof MAP_MODE_IDS)[number];

export type MapMode = {
  id: MapModeId;
  label: string;
  available: boolean;
};

export const MAP_MODES: MapMode[] = [
  { id: 'streets', label: 'Streets', available: true },
  { id: 'satellite', label: 'Satellite', available: true },
  { id: '3d', label: '3D', available: true },
  { id: '3d-photo', label: '3D photo', available: false },
];

export const MAP_MODE_KEY = 'antabay.map.mode';
export const OLD_MAP_BASEMAP_KEY = 'antabay.map.basemap';

export function isMapModeId(value: unknown): value is MapModeId {
  return typeof value === 'string'
    && (MAP_MODE_IDS as readonly string[]).includes(value);
}

export function isMapModeAvailable(value: unknown): boolean {
  if (!isMapModeId(value)) return false;
  return MAP_MODES.find((mode) => mode.id === value)?.available === true;
}

export function normalizeMapMode(value: unknown): MapModeId {
  if (isMapModeAvailable(value) && isMapModeId(value)) return value;
  return 'streets';
}

export function readMapMode(
  storage?: Pick<Storage, 'getItem' | 'removeItem' | 'setItem'>,
): MapModeId {
  try {
    const target = storage ?? window.localStorage;
    const saved = target.getItem(MAP_MODE_KEY);
    if (saved !== null) return normalizeMapMode(saved);

    const old = target.getItem(OLD_MAP_BASEMAP_KEY);
    if (old !== null) {
      const migrated = normalizeMapMode(old);
      target.setItem(MAP_MODE_KEY, migrated);
      target.removeItem(OLD_MAP_BASEMAP_KEY);
      return migrated;
    }
  } catch {
    return 'streets';
  }
  return 'streets';
}

export function writeMapMode(
  mode: unknown,
  storage?: Pick<Storage, 'setItem'>,
): MapModeId {
  const normalized = normalizeMapMode(mode);
  try {
    const target = storage ?? window.localStorage;
    target.setItem(MAP_MODE_KEY, normalized);
  } catch {
    return normalized;
  }
  return normalized;
}
