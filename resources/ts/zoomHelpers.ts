export type ZoomControlState = {
  ready: boolean;
  currentZoom: number;
  minZoom: number;
  maxZoom: number;
};

export function getZoomDisabledState(currentZoom: number, minZoom: number, maxZoom: number) {
  return {
    zoomInDisabled: currentZoom >= maxZoom,
    zoomOutDisabled: currentZoom <= minZoom,
  };
}

export function registerZoomControls(
  currentZoom: number,
  minZoom: number,
  maxZoom: number,
): ZoomControlState {
  return { ready: true, currentZoom, minZoom, maxZoom };
}

export function unregisterZoomControls(): ZoomControlState {
  return { ready: false, currentZoom: 12, minZoom: 0, maxZoom: 18 };
}
