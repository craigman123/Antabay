export type StreetSourceId = 'mapillary';

export type StreetPhoto = {
  source: StreetSourceId;
  sourceLabel: string;
  id: string;
  lat: number;
  lng: number;
  imageUrl: string;
  capturedAt: number | null;
  heading: number | null;
  isPano: boolean;
  link: string;
  license: string;
};

export type StreetSource = {
  id: StreetSourceId;
  label: string;
  isAvailable: () => boolean;
  findNearest: (
    lat: number,
    lng: number,
    radiusMeters: number,
    signal: AbortSignal,
  ) => Promise<StreetPhoto | null>;
};

type MapillaryImage = {
  id: string;
  thumb_1024_url?: string;
  computed_geometry?: { coordinates: [number, number] };
  captured_at?: number;
  compass_angle?: number;
  is_pano?: boolean;
};

const GRAPH_URL = 'https://graph.mapillary.com/images';
const METERS_PER_DEGREE = 111320;
const TIMEOUT_MS = 4000;

export const MAPILLARY_TOKEN: string =
  (import.meta.env.VITE_MAPILLARY_TOKEN as string | undefined) ?? '';

export function boundingBox(
  lat: number,
  lng: number,
  radiusMeters: number,
): [number, number, number, number] {
  const dLat = radiusMeters / METERS_PER_DEGREE;
  const dLng = radiusMeters / (METERS_PER_DEGREE * Math.max(Math.cos((lat * Math.PI) / 180), 0.01));
  return [lng - dLng, lat - dLat, lng + dLng, lat + dLat];
}

export function distanceMeters(aLat: number, aLng: number, bLat: number, bLng: number): number {
  const toRad = (value: number) => (value * Math.PI) / 180;
  const dLat = toRad(bLat - aLat);
  const dLng = toRad(bLng - aLng);
  const h = Math.sin(dLat / 2) ** 2
    + Math.cos(toRad(aLat)) * Math.cos(toRad(bLat)) * Math.sin(dLng / 2) ** 2;
  return 2 * 6371000 * Math.asin(Math.min(1, Math.sqrt(h)));
}

const mapillarySource: StreetSource = {
  id: 'mapillary',
  label: 'Mapillary',
  isAvailable: () => MAPILLARY_TOKEN.length > 0,
  findNearest: async (lat, lng, radiusMeters, signal) => {
    const bbox = boundingBox(lat, lng, radiusMeters).join(',');
    const url = `${GRAPH_URL}?access_token=${encodeURIComponent(MAPILLARY_TOKEN)}`
      + '&fields=id,thumb_1024_url,computed_geometry,captured_at,compass_angle,is_pano'
      + `&bbox=${bbox}&limit=50`;
    const response = await fetch(url, { signal });
    if (!response.ok) return null;
    const body = await response.json() as { data?: MapillaryImage[] };

    let best: { image: MapillaryImage; distance: number } | null = null;
    for (const image of body.data ?? []) {
      const coordinates = image.computed_geometry?.coordinates;
      if (!coordinates || !image.thumb_1024_url) continue;
      const distance = distanceMeters(lat, lng, coordinates[1], coordinates[0]);
      if (distance <= radiusMeters && (!best || distance < best.distance)) {
        best = { image, distance };
      }
    }
    if (!best) return null;

    const { image } = best;
    const coordinates = image.computed_geometry!.coordinates;
    return {
      source: 'mapillary',
      sourceLabel: 'Mapillary',
      id: image.id,
      lat: coordinates[1],
      lng: coordinates[0],
      imageUrl: image.thumb_1024_url as string,
      capturedAt: typeof image.captured_at === 'number' ? image.captured_at : null,
      heading: typeof image.compass_angle === 'number' ? image.compass_angle : null,
      isPano: image.is_pano === true,
      link: `https://www.mapillary.com/app/?pKey=${image.id}`,
      license: 'CC BY-SA 4.0',
    };
  },
};

export const STREET_SOURCES: StreetSource[] = [mapillarySource];

export function isStreetViewAvailable(): boolean {
  return STREET_SOURCES.some((source) => source.isAvailable());
}

export async function searchStreetPhotos(
  lat: number,
  lng: number,
  radiusMeters = 60,
  outerSignal?: AbortSignal,
): Promise<StreetPhoto[]> {
  const sources = STREET_SOURCES.filter((source) => source.isAvailable());
  const results = await Promise.all(sources.map(async (source) => {
    const controller = new AbortController();
    const timer = window.setTimeout(() => controller.abort(), TIMEOUT_MS);
    const abortFromOuter = () => controller.abort();
    outerSignal?.addEventListener('abort', abortFromOuter);
    try {
      return await source.findNearest(lat, lng, radiusMeters, controller.signal);
    } catch {
      return null;
    } finally {
      window.clearTimeout(timer);
      outerSignal?.removeEventListener('abort', abortFromOuter);
    }
  }));
  return results.filter((photo): photo is StreetPhoto => photo !== null);
}