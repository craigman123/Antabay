import { createContext, useContext, useState, type ReactNode } from 'react';
import { readMapMode, writeMapMode, type MapModeId } from '../ts/map/mapModes';

type MapControlsContextValue = {
  ready: boolean;
  currentZoom: number;
  minZoom: number;
  maxZoom: number;
  mapMode: MapModeId;
  setMapMode: (mode: MapModeId) => void;
  satelliteTerrain: boolean;
  setSatelliteTerrain: (enabled: boolean) => void;
  streetViewOn: boolean;
  setStreetViewOn: (enabled: boolean) => void;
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
    mapMode: MapModeId;
    satelliteTerrain: boolean;
    streetViewOn: boolean;
  }>({
    ready: false,
    currentZoom: 12,
    minZoom: 0,
    maxZoom: 18,
    zoomIn: null,
    zoomOut: null,
    mapMode: readMapMode(),
    satelliteTerrain: false,
    streetViewOn: false,
  });

  const setMapMode = (mode: MapModeId) => {
    const normalized = writeMapMode(mode);
    setControls((current) => ({ ...current, mapMode: normalized }));
  };

  const setSatelliteTerrain = (enabled: boolean) => {
    setControls((current) => ({ ...current, satelliteTerrain: enabled }));
  };
  const setStreetViewOn = (enabled: boolean) => {
    console.log('setStreetViewOn called with', enabled);
    setControls((current) => ({ ...current, streetViewOn: enabled }));
  };

  const register = (next: {
    zoomIn: () => void;
    zoomOut: () => void;
    currentZoom: number;
    minZoom: number;
    maxZoom: number;
  }) => setControls((current) => ({
    ...current,
    ready: true,
    currentZoom: next.currentZoom,
    minZoom: next.minZoom,
    maxZoom: next.maxZoom,
    zoomIn: next.zoomIn,
    zoomOut: next.zoomOut,
  }));

  const unregister = () => setControls({
    ready: false,
    currentZoom: 12,
    minZoom: 0,
    maxZoom: 18,
    zoomIn: null,
    zoomOut: null,
    mapMode: readMapMode(),
    satelliteTerrain: false,
    streetViewOn: false,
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
      setMapMode,
      setSatelliteTerrain,
      setStreetViewOn,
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
