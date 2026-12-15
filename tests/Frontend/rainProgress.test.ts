import { describe, expect, it } from 'vitest';
import {
  RAIN_REQUEST_TIMEOUT_MS,
  RAIN_REFRESH_MS,
  RAIN_SLOW_NOTICE_MS,
  getRainProgressState,
  getRainRetryState,
  getRainWaitingProgress,
} from '../../resources/ts/rainProgress';

describe('rain progress logic', () => {
  it('starts at 10% and advances slowly toward 85%', () => {
    expect(getRainProgressState(0)).toEqual({ percent: 10, step: 'Sending request' });
    expect(getRainProgressState(10_000).percent).toBeGreaterThan(10);
    expect(getRainProgressState(10_000).percent).toBeLessThan(85);
  });

  it('caps waiting progress at 85%', () => {
    expect(getRainWaitingProgress(20_000)).toBe(85);
    expect(getRainWaitingProgress(60_000)).toBe(85);
  });

  it('provides the slow-server and timeout thresholds', () => {
    expect(RAIN_SLOW_NOTICE_MS).toBe(8_000);
    expect(RAIN_REQUEST_TIMEOUT_MS).toBe(60_000);
  });

  it('retry resets progress to the sending state', () => {
    expect(getRainRetryState()).toEqual({ percent: 10, step: 'Sending request' });
  });

  it('keeps refreshes on the silent five-minute interval', () => {
    expect(RAIN_REFRESH_MS).toBe(300_000);
  });
});
