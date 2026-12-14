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
  Search,
  TriangleAlert,
  Waves,
  Wind,
  X,
  type LucideIcon,
} from 'lucide-react';
import { useMobileNav } from '../components/AppLayout';

export default function MapPage() {
  const {
    mobileMenuOpen,
    toggleMobileMenu,
    menuButtonRef,
    rainLayerEnabled,
    setRainLayerEnabled,
  } = useMobileNav();
  const layers: { id: string; label: string; Icon: LucideIcon }[] = [
    { id: 'flood', label: 'Flood Perception', Icon: Waves },
    { id: 'wind', label: 'Wind Precipitation', Icon: Wind },
    { id: 'rain', label: 'Rain View', Icon: CloudRain },
    { id: 'disaster', label: 'Disaster View', Icon: TriangleAlert },
    { id: 'history', label: 'Histories', Icon: History },
    { id: 'earthquakes', label: 'Recent Earthquakes', Icon: Activity },
  ];
  const [activeLayers, setActiveLayers] = useState<Set<string>>(() => new Set(['flood']));
  const [recentlyActivated, setRecentlyActivated] = useState('flood');
  const [multiLayerMode, setMultiLayerMode] = useState(false);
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

  const handleLayerClick = (id: string) => {
    setRecentlyActivated(id);
    if (id === 'rain') {
      setRainLayerEnabled(!rainLayerEnabled);
      return;
    }
    if (!multiLayerMode) {
      setActiveLayers(new Set([id]));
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
    setMultiLayerMode((current) => {
      if (current) {
        setActiveLayers(new Set([recentlyActivated]));
      }
      return !current;
    });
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
              className={`icon-btn map-layer-button${id === 'rain' ? (rainLayerEnabled ? ' active' : '') : (activeLayers.has(id) ? ' active' : '')}`}
              aria-label={label}
              aria-pressed={id === 'rain' ? rainLayerEnabled : activeLayers.has(id)}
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

      <aside className="map-legend glass-subtle" aria-label="Flood risk legend">
        <span className="legend-item legend-low"><CircleCheck size={16} strokeWidth={1.75} aria-hidden="true" />Low</span>
        <span className="legend-item legend-watch"><Circle size={16} strokeWidth={1.75} aria-hidden="true" />Watch</span>
        <span className="legend-item legend-warning"><TriangleAlert size={16} strokeWidth={1.75} aria-hidden="true" />Warning</span>
        <span className="legend-item legend-danger"><OctagonAlert size={16} strokeWidth={1.75} aria-hidden="true" />Danger</span>
      </aside>
      {rainLayerEnabled && (
        <aside className="rain-map-legend glass-subtle" aria-label="Rain level legend">
          <strong>Rain level (forecast)</strong>
          <span><i className="rain-key rain-none" />None</span>
          <span><i className="rain-key rain-light" />Light</span>
          <span><i className="rain-key rain-moderate" />Moderate</span>
          <span><i className="rain-key rain-heavy" />Heavy</span>
          <span><i className="rain-key rain-intense" />Intense</span>
          <small>Weather data by Open-Meteo.com</small>
          <small>Rain forecast estimate, not a flood report</small>
        </aside>
      )}
    </>
  );
}