export type RainProgressStep = 'Sending request' | 'Waiting for the server' | 'Data received' | 'Drawing the map';
export const RAIN_SLOW_NOTICE_MS = 8_000;
export const RAIN_REQUEST_TIMEOUT_MS = 60_000;
export const RAIN_REFRESH_MS = 300_000;

export function getRainWaitingProgress(elapsedMs: number): number {
  if (elapsedMs <= 0) return 10;

  const normalized = Math.min(elapsedMs / 20_000, 1);
  const eased = 1 - Math.pow(1 - normalized, 3);
  return Math.min(85, Math.round(10 + (75 * eased)));
}

export function getRainProgressState(elapsedMs: number): { percent: number; step: RainProgressStep } {
  if (elapsedMs <= 250) {
    return { percent: 10, step: 'Sending request' };
  }

  return { percent: getRainWaitingProgress(elapsedMs), step: 'Waiting for the server' };
}

export function getRainRetryState(): { percent: number; step: RainProgressStep } {
  return { percent: 10, step: 'Sending request' };
}

