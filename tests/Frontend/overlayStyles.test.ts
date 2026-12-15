import { describe, expect, it } from 'vitest';
import { getFloodCircleStyle, getRainCircleStyle } from '../../resources/ts/map/overlayStyles';

describe('map overlay styles', () => {
  it('uses matching flood radius and colors in both 2d and 3d', () => {
    expect(getFloodCircleStyle('low', false)).toEqual({
      radius: 14,
      color: '#16a34a',
      fillColor: '#16a34a',
    });
    expect(getFloodCircleStyle('high', true).radius).toBe(14);
  });

  it('uses matching rain radius and satellite outlines', () => {
    expect(getRainCircleStyle('moderate', false)).toEqual({
      radius: 18,
      color: '#6366f1',
      fillColor: '#6366f1',
    });
    expect(getRainCircleStyle('heavy', true).color).toBe('#ffffff');
  });
});
