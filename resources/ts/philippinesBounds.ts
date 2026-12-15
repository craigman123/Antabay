export const PHILIPPINES_BOUNDS = {
  south: 4.5,
  north: 21.5,
  west: 116,
  east: 127,
} as const;

export function isInsidePhilippines(latitude: number, longitude: number): boolean {
  return latitude >= PHILIPPINES_BOUNDS.south
    && latitude <= PHILIPPINES_BOUNDS.north
    && longitude >= PHILIPPINES_BOUNDS.west
    && longitude <= PHILIPPINES_BOUNDS.east;
}
