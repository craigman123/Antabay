import { createContext, useContext, useState, type ReactNode } from 'react';

type MapControlsContextValue = {
  ready: boolean;
  currentZoom: number;
  minZoom: number;
  maxZoom: number;
  zoomIn: (() => void) | null;
  zoomOut: (() => void) | null;
  register: (controls: {
    zoomIn: () => void;
    zoomOut: () => void;
    currentZoom: number;
    minZoom: number;
    maxZoom: number;
  }) => void;
  setCurrentZoom: (zoom: number) => void;
  unregister: () => void;
};

const MapControlsContext = createContext<MapControlsContextValue | null>(null);

export function MapControlsProvider({ children }: { children: ReactNode }) {
  const [controls, setControls] = useState<{
    ready: boolean;
    currentZoom: number;
    minZoom: number;
    maxZoom: number;
    zoomIn: (() => void) | null;
    zoomOut: (() => void) | null;
  }>({
    ready: false,
    currentZoom: 12,
    minZoom: 0,
    maxZoom: 18,
    zoomIn: null,
    zoomOut: null,
  });

  const register = (next: {
    zoomIn: () => void;
    zoomOut: () => void;
    currentZoom: number;
    minZoom: number;
    maxZoom: number;
  }) => setControls({
    ready: true,
    currentZoom: next.currentZoom,
    minZoom: next.minZoom,
    maxZoom: next.maxZoom,
    zoomIn: next.zoomIn,
    zoomOut: next.zoomOut,
  });

  const unregister = () => setControls({
    ready: false,
    currentZoom: 12,
    minZoom: 0,
    maxZoom: 18,
    zoomIn: null,
    zoomOut: null,
  });

  const setCurrentZoom = (zoom: number) => setControls((current) => ({
    ...current,
    currentZoom: zoom,
  }));

  return (
    <MapControlsContext.Provider value={{
      ...controls,
      register,
      setCurrentZoom,
      unregister,
    }}>
      {children}
    </MapControlsContext.Provider>
  );
}

export function useMapControls() {
  const context = useContext(MapControlsContext);
  if (!context) throw new Error('useMapControls must be used within MapControlsProvider');
  return context;
}
