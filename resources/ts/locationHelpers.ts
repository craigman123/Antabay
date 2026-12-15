export type LocationErrorCode = 1 | 2 | 3;

export function getLocationAccuracyRadius(accuracy: number): number {
  if (!Number.isFinite(accuracy) || accuracy < 0) return 0;
  return accuracy;
}

export function getLocationErrorMessage(code: number): string {
  if (code === 1) {
    return 'Location permission is off. You can turn it on in your browser’s site settings.';
  }
  if (code === 2) return 'Your location could not be found.';
  if (code === 3) return 'Finding your location is taking too long. Try again.';
  return 'Location is not available in this browser.';
}

export function shouldTurnOffFollowOnDrag(eventName: string): boolean {
  return eventName === 'dragstart';
}
