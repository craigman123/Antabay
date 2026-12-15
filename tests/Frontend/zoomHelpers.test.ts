import { describe, expect, it } from 'vitest';
import {
  getZoomDisabledState,
  registerZoomControls,
  unregisterZoomControls,
} from '../../resources/ts/zoomHelpers';

describe('zoom control helpers', () => {
  it('disables zoom in at max zoom', () => {
    expect(getZoomDisabledState(18, 0, 18)).toEqual({
      zoomInDisabled: true,
      zoomOutDisabled: false,
    });
  });

  it('disables zoom out at min zoom', () => {
    expect(getZoomDisabledState(0, 0, 18)).toEqual({
      zoomInDisabled: false,
      zoomOutDisabled: true,
    });
  });

  it('registers and unregisters map controls', () => {
    expect(registerZoomControls(12, 0, 18)).toEqual({
      ready: true,
      currentZoom: 12,
      minZoom: 0,
      maxZoom: 18,
    });
    expect(unregisterZoomControls()).toEqual({
      ready: false,
      currentZoom: 12,
      minZoom: 0,
      maxZoom: 18,
    });
  });
});
