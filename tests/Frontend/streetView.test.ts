import { describe, expect, it } from 'vitest';
import { boundingBox, distanceMeters } from '../../resources/ts/map/streetView';

describe('streetView helpers', () => {
  it('builds a bounding box around a point', () => {
    const [minLng, minLat, maxLng, maxLat] = boundingBox(10.25, 123.83, 60);
    expect(minLat).toBeLessThan(10.25);
    expect(maxLat).toBeGreaterThan(10.25);
    expect(minLng).toBeLessThan(123.83);
    expect(maxLng).toBeGreaterThan(123.83);
    expect(maxLat - minLat).toBeCloseTo(120 / 111320, 6);
  });

  it('measures distance in meters', () => {
    const distance = distanceMeters(10.25, 123.83, 10.2509, 123.83);
    expect(distance).toBeGreaterThan(95);
    expect(distance).toBeLessThan(105);
  });

  it('returns zero for the same point', () => {
    expect(distanceMeters(10.25, 123.83, 10.25, 123.83)).toBe(0);
  });
});