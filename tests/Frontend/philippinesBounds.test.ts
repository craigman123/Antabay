import { describe, expect, it } from 'vitest';
import { isInsidePhilippines } from '../../resources/ts/philippinesBounds';

describe('isInsidePhilippines', () => {
  it('accepts a point inside the Philippines bounds', () => {
    expect(isInsidePhilippines(10.3157, 123.8854)).toBe(true);
  });

  it('rejects a point outside the Philippines bounds', () => {
    expect(isInsidePhilippines(35, 139)).toBe(false);
  });

  it('accepts points on the edges', () => {
    expect(isInsidePhilippines(4.5, 116)).toBe(true);
    expect(isInsidePhilippines(21.5, 127)).toBe(true);
  });
});
