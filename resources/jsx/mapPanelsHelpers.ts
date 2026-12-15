export type MapPanelId = 'loading' | 'rain' | 'flood';

export function orderMapPanels(panels: MapPanelId[]): MapPanelId[] {
  const order: MapPanelId[] = ['loading', 'rain', 'flood'];
  return order.filter((id) => panels.includes(id));
}

export function shouldMergeMapPanels(count: number): boolean {
  return count >= 3;
}

export function isMapPanelStateOpen(open: boolean): boolean {
  return open;
}
