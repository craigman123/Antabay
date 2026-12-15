import { describe, expect, it } from 'vitest';
import {
  isMapPanelStateOpen,
  orderMapPanels,
  shouldMergeMapPanels,
} from '../../resources/jsx/mapPanelsHelpers';

describe('map bottom panels', () => {
  it('orders loading, rain legend, and flood legend', () => {
    expect(orderMapPanels(['flood', 'loading', 'rain']))
      .toEqual(['loading', 'rain', 'flood']);
  });

  it('merges at exactly three panels', () => {
    expect(shouldMergeMapPanels(2)).toBe(false);
    expect(shouldMergeMapPanels(3)).toBe(true);
  });

  it('returns below-three panels to separate blocks', () => {
    expect(shouldMergeMapPanels(1)).toBe(false);
    expect(shouldMergeMapPanels(2)).toBe(false);
  });

  it('keeps open and closed state in React state', () => {
    expect(isMapPanelStateOpen(true)).toBe(true);
    expect(isMapPanelStateOpen(false)).toBe(false);
  });
});
