import { describe, expect, it } from 'vitest';
import {
  getLocationAccuracyRadius,
  getLocationErrorMessage,
  shouldTurnOffFollowOnDrag,
} from '../../resources/ts/locationHelpers';

describe('location helpers', () => {
  it('returns accuracy as the circle radius', () => {
    expect(getLocationAccuracyRadius(42)).toBe(42);
    expect(getLocationAccuracyRadius(-1)).toBe(0);
  });

  it('maps location errors to friendly messages', () => {
    expect(getLocationErrorMessage(1)).toContain('permission');
    expect(getLocationErrorMessage(2)).toBe('Your location could not be found.');
    expect(getLocationErrorMessage(3)).toContain('too long');
  });

  it('turns follow off on drag start', () => {
    expect(shouldTurnOffFollowOnDrag('dragstart')).toBe(true);
    expect(shouldTurnOffFollowOnDrag('moveend')).toBe(false);
  });
});
