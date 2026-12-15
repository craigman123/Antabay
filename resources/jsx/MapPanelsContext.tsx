import { createContext, useCallback, useContext, useState, type ReactNode } from 'react';
import { X } from 'lucide-react';
import { orderMapPanels, shouldMergeMapPanels, type MapPanelId } from './mapPanelsHelpers';

type MapPanelsContextValue = {
  registerPanel: (id: MapPanelId, panel: ReactNode) => void;
  unregisterPanel: (id: MapPanelId) => void;
};

const MapPanelsContext = createContext<MapPanelsContextValue | null>(null);

export function MapPanelsProvider({ children }: { children: ReactNode }) {
  const [panels, setPanels] = useState<Partial<Record<MapPanelId, ReactNode>>>({});
  const [mergedOpen, setMergedOpen] = useState(true);

  const registerPanel = useCallback((id: MapPanelId, panel: ReactNode) => {
    setPanels((current) => current[id] === panel ? current : { ...current, [id]: panel });
  }, []);

  const unregisterPanel = useCallback((id: MapPanelId) => {
    setPanels((current) => {
      if (!(id in current)) return current;
      const next = { ...current };
      delete next[id];
      return next;
    });
  }, []);

  const orderedIds = orderMapPanels(Object.keys(panels) as MapPanelId[]);
  const merged = shouldMergeMapPanels(orderedIds.length);

  return (
    <MapPanelsContext.Provider value={{ registerPanel, unregisterPanel }}>
      {children}
      {orderedIds.length > 0 && (
        <div className="map-panels-region" role="region" aria-label="Map legends">
          {merged ? (
            mergedOpen ? (
              <div className="map-panels-merged glass-subtle">
                <div className="map-panels-header">
                  <strong>Map legends</strong>
                  <button
                    type="button"
                    className="map-panels-close"
                    aria-label="Close legends"
                    onClick={() => setMergedOpen(false)}
                  >
                    <X size={20} strokeWidth={1.75} aria-hidden="true" />
                  </button>
                </div>
                <div className="map-panels-merged-content">
                  {orderedIds.map((id) => (
                    <div className="map-panel-section" key={id}>{panels[id]}</div>
                  ))}
                </div>
              </div>
            ) : (
              <button
                type="button"
                className="map-panels-reopen glass-subtle"
                aria-label="Open legends"
                aria-expanded="false"
                onClick={() => setMergedOpen(true)}
              >
                Legends ({orderedIds.length})
              </button>
            )
          ) : orderedIds.map((id) => (
            <div className="map-panel-section" key={id}>{panels[id]}</div>
          ))}
        </div>
      )}
    </MapPanelsContext.Provider>
  );
}

export function useMapPanels() {
  const context = useContext(MapPanelsContext);
  if (!context) throw new Error('useMapPanels must be used within MapPanelsProvider');
  return context;
}
