import { Head } from '@inertiajs/react';
import { useEffect, useRef, useState } from 'react';
import {
  Activity,
  Circle,
  CircleCheck,
  CloudRain,
  History,
  Layers,
  LayersPlus,
  Menu,
  OctagonAlert,
  Plus,
  Minus,
  Map as MapIcon,
  Satellite,
  Box,
  Search,
  TriangleAlert,
  Waves,
  Wind,
  X,
  type LucideIcon,
} from 'lucide-react';
import { useMobileNav } from '../components/AppLayout';
import { useMapControls } from '../MapControlsContext';
import { useMapPanels } from '../MapPanelsContext';
import {
  MAP_LAYER_IDS,
  createMapLayerSaveGuard,
  readMapLayerState,
  writeMapLayerState,
  type MapLayerId,
  type MapLayerState,
} from '../../ts/mapLayerPreference';

export default function MapPage() {
  const {
    mobileMenuOpen,
    toggleMobileMenu,
    menuButtonRef,
    floodLayerEnabled,
    setFloodLayerEnabled,
    rainLayerEnabled,
    setRainLayerEnabled,
    rainLoading,
  } = useMobileNav();
  const {
    ready: mapReady,
    currentZoom,
    minZoom,
    maxZoom,
    zoomIn,
    zoomOut,
    mapMode,
    setMapMode,
    satelliteTerrain,
    setSatelliteTerrain,
  } = useMapControls();
  const { registerPanel, unregisterPanel } = useMapPanels();
  const layers: { id: string; label: string; Icon: LucideIcon }[] = [
    { id: 'flood', label: 'Flood Perception', Icon: Waves },
    { id: 'wind', label: 'Wind Perception', Icon: Wind },
    { id: 'rain', label: 'Rain View', Icon: CloudRain },
    { id: 'disaster', label: 'Disaster View', Icon: TriangleAlert },
    { id: 'history', label: 'Histories', Icon: History },
    { id: 'earthquakes', label: 'Recent Earthquakes', Icon: Activity },
  ];
  const [initialMapLayerState] = useState<MapLayerState>(() => readMapLayerState());
  const [activeLayers, setActiveLayers] = useState<Set<string>>(
    () => new Set(initialMapLayerState.layers.filter((id) => id !== 'flood' && id !== 'rain')),
  );
  const [recentlyActivated, setRecentlyActivated] = useState<MapLayerId>(
    () => initialMapLayerState.layers[initialMapLayerState.layers.length - 1] ?? 'flood',
  );
  const [multiLayerMode, setMultiLayerMode] = useState(initialMapLayerState.multi);
  const skipInitialMapLayerSave = useRef(createMapLayerSaveGuard()).current;
  const [toolbarOverflows, setToolbarOverflows] = useState(false);
  const [mobileSearchOpen, setMobileSearchOpen] = useState(false);
  const toolbarRef = useRef<HTMLDivElement>(null);
  const mobileSearchButtonRef = useRef<HTMLButtonElement>(null);
  const mobileSearchInputRef = useRef<HTMLInputElement>(null);

  const closeMobileSearch = (returnFocus = true) => {
    setMobileSearchOpen(false);
    if (returnFocus) {
      window.requestAnimationFrame(() => mobileSearchButtonRef.current?.focus());
    }
  };

  useEffect(() => {
    if (!mobileSearchOpen) return;
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        event.preventDefault();
        closeMobileSearch();
      }
    };
    document.addEventListener('keydown', handleKeyDown);
    window.requestAnimationFrame(() => mobileSearchInputRef.current?.focus());
    return () => document.removeEventListener('keydown', handleKeyDown);
  }, [mobileSearchOpen]);

  useEffect(() => {
    const handleResize = () => {
      if (window.innerWidth > 800) setMobileSearchOpen(false);
    };
    window.addEventListener('resize', handleResize);
    return () => window.removeEventListener('resize', handleResize);
  }, []);

  useEffect(() => {
    const toolbar = toolbarRef.current;
    if (!toolbar) return;

    const updateOverflow = () => setToolbarOverflows(toolbar.scrollWidth > toolbar.clientWidth);
    updateOverflow();
    const observer = new ResizeObserver(updateOverflow);
    observer.observe(toolbar);
    return () => observer.disconnect();
  }, []);

  useEffect(() => {
    const toolbar = toolbarRef.current;
    if (!toolbar) return;

    const handleWheel = (event: WheelEvent) => {
      if (toolbar.scrollWidth <= toolbar.clientWidth) return;
      if (Math.abs(event.deltaX) > Math.abs(event.deltaY)) return;
      event.preventDefault();
      toolbar.scrollLeft += event.deltaY;
    };

    toolbar.addEventListener('wheel', handleWheel, { passive: false });
    return () => toolbar.removeEventListener('wheel', handleWheel);
  }, []);

  const scrollButtonIntoView = (button: HTMLButtonElement) => {
    const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    button.scrollIntoView({
      inline: 'nearest',
      block: 'nearest',
      behavior: reducedMotion ? 'auto' : 'smooth',
    });
  };

  useEffect(() => {
    if (skipInitialMapLayerSave()) return;
    const layers = MAP_LAYER_IDS.filter((id) => {
      if (id === 'flood') return floodLayerEnabled;
      if (id === 'rain') return rainLayerEnabled;
      return activeLayers.has(id);
    });
    writeMapLayerState({ layers, multi: multiLayerMode });
  }, [floodLayerEnabled, rainLayerEnabled, activeLayers, multiLayerMode]);

  useEffect(() => {
    if (!floodLayerEnabled) {
      unregisterPanel('flood');
      return;
    }
    registerPanel('flood', (
      <aside className="map-legend glass-subtle" aria-label="Flood risk legend">
        <span className="legend-item legend-low"><CircleCheck size={16} strokeWidth={1.75} aria-hidden="true" />Low</span>
        <span className="legend-item legend-watch"><Circle size={16} strokeWidth={1.75} aria-hidden="true" />Watch</span>
        <span className="legend-item legend-warning"><TriangleAlert size={16} strokeWidth={1.75} aria-hidden="true" />Warning</span>
        <span className="legend-item legend-danger"><OctagonAlert size={16} strokeWidth={1.75} aria-hidden="true" />Danger</span>
      </aside>
    ));
    return () => unregisterPanel('flood');
  }, [floodLayerEnabled, registerPanel, unregisterPanel]);

  const handleLayerClick = (id: string) => {
    setRecentlyActivated(id as MapLayerId);

    if (!multiLayerMode) {
      setActiveLayers(id === 'flood' || id === 'rain' ? new Set() : new Set([id]));
      setFloodLayerEnabled(id === 'flood');
      setRainLayerEnabled(id === 'rain');
      return;
    }

    if (id === 'rain') {
      setRainLayerEnabled(!rainLayerEnabled);
      return;
    }

    if (id === 'flood') {
      setFloodLayerEnabled(!floodLayerEnabled);
      return;
    }

    setActiveLayers((current) => {
      const next = new Set(current);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const toggleMultiLayerMode = () => {
    if (multiLayerMode) {
      const keep = recentlyActivated;
      setActiveLayers(keep === 'flood' || keep === 'rain' ? new Set() : new Set([keep]));
      setFloodLayerEnabled(keep === 'flood');
      setRainLayerEnabled(keep === 'rain');
    }
    setMultiLayerMode(!multiLayerMode);
  };

  return (
    <>
      <Head title="Map View" />
      <header className="topbar">
        <button
          ref={menuButtonRef}
          type="button"
          className="icon-btn topbar-menu-button"
          aria-label="Menu"
          aria-expanded={mobileMenuOpen}
          aria-controls="nav-dropdown"
          aria-haspopup="true"
          onClick={toggleMobileMenu}
        >
          {mobileMenuOpen
            ? <X className="icon-anim" size={20} strokeWidth={1.75} aria-hidden="true" />
            : <Menu className="icon-anim" size={20} strokeWidth={1.75} aria-hidden="true" />}
        </button>
        <div
          ref={toolbarRef}
          className={`map-toolbar${toolbarOverflows ? ' map-toolbar-overflow' : ''}`}
          role="toolbar"
          aria-label="Map layers"
        >
          {layers.map(({ id, label, Icon }) => (
            <button
              key={id}
              type="button"
              className={`icon-btn map-layer-button${id === 'rain' ? (rainLayerEnabled ? ' active' : '') : id === 'flood' ? (floodLayerEnabled ? ' active' : '') : (activeLayers.has(id) ? ' active' : '')}`}
              aria-label={label}
              aria-pressed={id === 'rain' ? rainLayerEnabled : id === 'flood' ? floodLayerEnabled : activeLayers.has(id)}
              aria-busy={id === 'rain' && rainLoading ? true : undefined}
              onClick={(event) => {
                handleLayerClick(id);
                scrollButtonIntoView(event.currentTarget);
              }}
              onFocus={(event) => scrollButtonIntoView(event.currentTarget)}
            >
              <Icon className="icon-anim" size={20} strokeWidth={1.75} aria-hidden="true" />
              <span className="map-layer-label">{label}</span>
            </button>
          ))}
          <span className="map-toolbar-divider" role="separator" aria-orientation="vertical" />
          <button
            type="button"
            className={`icon-btn map-layer-button map-multi-button${multiLayerMode ? ' active' : ''}`}
            aria-label="Multi-layer mode"
            aria-pressed={multiLayerMode}
            onClick={(event) => {
              toggleMultiLayerMode();
              scrollButtonIntoView(event.currentTarget);
            }}
            onFocus={(event) => scrollButtonIntoView(event.currentTarget)}
          >
            {multiLayerMode
              ? <LayersPlus className="icon-anim" size={20} strokeWidth={1.75} aria-hidden="true" />
              : <Layers className="icon-anim" size={20} strokeWidth={1.75} aria-hidden="true" />}
            <span className="map-layer-label">Multi-layer</span>
          </button>
        </div>
        {mapReady && (
          <div className="map-mode-controls" role="group" aria-label="Map mode">
            <button
              type="button"
              className={`map-mode-button${mapMode === 'streets' ? ' active' : ''}`}
              aria-label="Streets map mode"
              aria-pressed={mapMode === 'streets'}
              onClick={() => setMapMode('streets')}
            >
              <MapIcon size={20} strokeWidth={1.75} aria-hidden="true" />
            </button>
            <button
              type="button"
              className={`map-mode-button${mapMode === 'satellite' ? ' active' : ''}`}
              aria-label="Satellite map mode"
              aria-pressed={mapMode === 'satellite'}
              onClick={() => setMapMode('satellite')}
            >
              <Satellite size={20} strokeWidth={1.75} aria-hidden="true" />
            </button>
            <button
              type="button"
              className={`map-mode-button${mapMode === '3d' ? ' active' : ''}`}
              aria-label="3D map mode"
              aria-pressed={mapMode === '3d'}
              onClick={() => setMapMode('3d')}
            >
              <Box size={20} strokeWidth={1.75} aria-hidden="true" />
            </button>
          </div>
        )}
        {mapReady && mapMode === '3d' && (
          <button
            type="button"
            className={`map-mode-button map-satellite-subtoggle${satelliteTerrain ? ' active' : ''}`}
            aria-label="Satellite terrain"
            aria-pressed={satelliteTerrain}
            onClick={() => setSatelliteTerrain(!satelliteTerrain)}
          >
            <Satellite size={20} strokeWidth={1.75} aria-hidden="true" />
          </button>
        )}
        {mapReady && (
          <div className="map-zoom-controls" role="group" aria-label="Map zoom controls">
            <button
              type="button"
              className="map-zoom-button"
              aria-label="Zoom in"
              aria-disabled={currentZoom >= maxZoom}
              disabled={currentZoom >= maxZoom}
              onClick={() => zoomIn?.()}
            >
              <Plus size={20} strokeWidth={1.75} aria-hidden="true" />
            </button>
            <button
              type="button"
              className="map-zoom-button"
              aria-label="Zoom out"
              aria-disabled={currentZoom <= minZoom}
              disabled={currentZoom <= minZoom}
              onClick={() => zoomOut?.()}
            >
              <Minus size={20} strokeWidth={1.75} aria-hidden="true" />
            </button>
          </div>
        )}
        <button
          ref={mobileSearchButtonRef}
          type="button"
          className="icon-btn topbar-search-button"
          aria-label="Search area"
          aria-expanded={mobileSearchOpen}
          aria-controls="topbar-search"
          onClick={() => setMobileSearchOpen(true)}
        >
          <Search className="icon-anim" size={20} strokeWidth={1.75} aria-hidden="true" />
        </button>
        <div
          id="topbar-search"
          className={`icon-btn map-search${mobileSearchOpen ? ' is-open' : ''}`}
          role="search"
          aria-hidden="false"
        >
          <button
            type="button"
            className="icon-btn topbar-search-close"
            aria-label="Close search"
            onClick={() => closeMobileSearch()}
          >
            <X className="icon-anim" size={20} strokeWidth={1.75} aria-hidden="true" />
          </button>
          <input
            ref={mobileSearchInputRef}
            type="search"
            aria-label="Search flood map"
            placeholder="Search area"
          />
          <span className="map-area-chip">Cebu City</span>
          <Search className="icon-anim" size={20} strokeWidth={1.75} aria-hidden="true" />
        </div>
      </header>

    </>
  );
}