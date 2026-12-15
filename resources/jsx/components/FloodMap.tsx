import StreetViewPanel, { type StreetViewStatus } from './StreetViewPanel';
import { useCallback, useEffect, useRef, useState } from 'react';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import { LocateFixed } from 'lucide-react';
import { isInsidePhilippines } from '../../ts/philippinesBounds';
import {
  getLocationAccuracyRadius,
  getLocationErrorMessage,
  shouldTurnOffFollowOnDrag,
} from '../../ts/locationHelpers';
import {
  RAIN_REFRESH_MS,
  RAIN_SLOW_NOTICE_MS,
  getRainWaitingProgress,
} from '../../ts/rainProgress';
import {
  abortRainRequestForUnmount,
  getRainCache,
  getRainInFlight,
  isRainCacheStale,
  startRainRequest,
  type RainMapResponse,
} from '../../ts/rainStore';
import { useMapControls } from '../MapControlsContext';
import { useMapPanels } from '../MapPanelsContext';
import { useMobileNav } from './AppLayout';
import MapLibre3D from '../map/MapLibre3D';
import { getFloodCircleStyle, getRainCircleStyle } from '../../ts/map/overlayStyles';
import { MAPILLARY_TOKEN, searchStreetPhotos, type StreetPhoto } from '../../ts/map/streetView';

export type MapArea = {
  name: string;
  lat: number;
  lng: number;
  rainfall: number;
  risk: 'low' | 'medium' | 'high';
};

export default function FloodMap({
  areas,
  floodLayerEnabled,
  rainLayerEnabled,
}: {
  areas: MapArea[];
  floodLayerEnabled: boolean;
  rainLayerEnabled: boolean;
}) {
  const containerRef = useRef<HTMLDivElement>(null);
  const mapRef = useRef<L.Map | null>(null);
  const rainLayerRef = useRef<L.LayerGroup | null>(null);
  const rainTimerRef = useRef<number | null>(null);
  const rainProgressTimerRef = useRef<number | null>(null);
  const rainSlowTimerRef = useRef<number | null>(null);
  const rainFadeTimerRef = useRef<number | null>(null);
  const rainRefreshTimerRef = useRef<number | null>(null);
  const rainRetryRef = useRef<(() => void) | null>(null);
  const rainActiveRef = useRef(false);
  const locationWatchRef = useRef<number | null>(null);
  const locationDotRef = useRef<L.CircleMarker | null>(null);
  const locationAccuracyRef = useRef<L.Circle | null>(null);
  const locationFirstFixRef = useRef(false);
  const locationFollowRef = useRef(true);
  const threeDViewRef = useRef<{ center: [number, number]; zoom: number } | null>(null);
  const [rainNotice, setRainNotice] = useState('');
  const [locationActive, setLocationActive] = useState(false);
  const [locationFollow, setLocationFollow] = useState(true);
  const [locationToast, setLocationToast] = useState('');
  const [locationAnnouncement, setLocationAnnouncement] = useState('');
  const [locationPosition, setLocationPosition] = useState<{ latitude: number; longitude: number } | null>(null);
  const [locationAccuracy, setLocationAccuracy] = useState(0);
  const [rainCardMode, setRainCardMode] = useState<'hidden' | 'loading' | 'error' | 'success'>('hidden');
  const [rainCardFading, setRainCardFading] = useState(false);
  const [rainProgress, setRainProgress] = useState(10);
  const [rainStep, setRainStep] = useState('Sending request');
  const [rainSlowNotice, setRainSlowNotice] = useState(false);
  const { setRainLoading } = useMobileNav();
  const { registerPanel, unregisterPanel } = useMapPanels();
  const {
    register: registerMapControls,
    setCurrentZoom,
    unregister: unregisterMapControls,
    mapMode,
    setMapMode,
    satelliteTerrain,
    streetViewOn,
  } = useMapControls();
  const previousMapModeRef = useRef(mapMode);
  const baseTilesRef = useRef<L.TileLayer | null>(null);
  const labelsLayerRef = useRef<L.TileLayer | null>(null);
  const [streetStatus, setStreetStatus] = useState<StreetViewStatus | null>(null);
  const [streetPhotos, setStreetPhotos] = useState<StreetPhoto[]>([]);
  const streetRequestRef = useRef(0);
  const streetControllerRef = useRef<AbortController | null>(null);
  const [streetPoint, setStreetPoint] = useState<{ lat: number; lng: number } | null>(null);
  const is3D = mapMode === '3d' || mapMode === '3d-photo';

  const runStreetSearch = useCallback((lat: number, lng: number, zoom: number) => {
    const requestId = ++streetRequestRef.current;
    streetControllerRef.current?.abort();
    const controller = new AbortController();
    streetControllerRef.current = controller;

    const radius = Math.max(30, Math.min(300, 60 * 2 ** (16 - zoom)));
    setStreetPoint({ lat, lng });
    setStreetPhotos([]);
    setStreetStatus('loading');

    searchStreetPhotos(lat, lng, radius, controller.signal).then((photos) => {
      if (requestId !== streetRequestRef.current) return;
      setStreetPhotos(photos);
      setStreetStatus(photos.length > 0 ? 'ready' : 'empty');
    });
  }, []);

  useEffect(() => {
    const container = containerRef.current;
    if (!container || mapRef.current) return;

    const map = L.map(container, {
      center: [10.3157, 123.8854],
      zoom: 12,
      zoomControl: false,
    });
    mapRef.current = map;

    const streets = L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', {
      attribution: '&copy; <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener noreferrer">OpenStreetMap</a> contributors',
    });
    const fallbackStreets = () => {
      if (baseTilesRef.current) map.removeLayer(baseTilesRef.current);
      if (labelsLayerRef.current) map.removeLayer(labelsLayerRef.current);
      baseTilesRef.current = L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', {
        attribution: '&copy; <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener noreferrer">OpenStreetMap</a> contributors',
      }).addTo(map);
      setMapMode('streets');
    };
    streets.on('tileerror', fallbackStreets);
    baseTilesRef.current = streets;

    if (mapMode === 'satellite') {
      const satellite = L.tileLayer(
        'https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}',
        {
          maxNativeZoom: 19,
          attribution: 'Tiles &copy; Esri &mdash; Source: Esri, i-cubed, USDA, USGS, AEX, GeoEye, Getmapping, Aerogrid, IGN, IGP, UPR-EGP, and the GIS User Community',
        },
      );
      const labels = L.tileLayer(
        'https://server.arcgisonline.com/ArcGIS/rest/services/Reference/World_Boundaries_and_Places/MapServer/tile/{z}/{y}/{x}',
        {
          maxNativeZoom: 19,
          attribution: 'Esri',
        },
      );
      satellite.on('tileerror', fallbackStreets);
      satellite.addTo(map);
      labels.addTo(map);
      baseTilesRef.current = satellite;
      labelsLayerRef.current = labels;
    } else {
      streets.addTo(map);
    }

    const zoomIn = () => map.zoomIn(1, {
      animate: !window.matchMedia('(prefers-reduced-motion: reduce)').matches,
    });
    const zoomOut = () => map.zoomOut(1, {
      animate: !window.matchMedia('(prefers-reduced-motion: reduce)').matches,
    });
    const handleZoomEnd = () => setCurrentZoom(map.getZoom());
    map.on('zoomend', handleZoomEnd);
    registerMapControls({
      zoomIn,
      zoomOut,
      currentZoom: map.getZoom(),
      minZoom: map.getMinZoom(),
      maxZoom: map.getMaxZoom(),
    });

    return () => {
      map.off('zoomend', handleZoomEnd);
      unregisterMapControls();
      abortRainRequestForUnmount();
      map.remove();
      mapRef.current = null;
      delete (container as HTMLElement & { _leaflet_id?: number })._leaflet_id;
    };
  }, []);

    // 2D click handling (Leaflet)
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !streetViewOn || is3D) return;

    const container = map.getContainer();
    container.classList.add('street-view-active');
    const onClick = (event: L.LeafletMouseEvent) => {
      runStreetSearch(event.latlng.lat, event.latlng.lng, map.getZoom());
    };
    map.on('click', onClick);

    return () => {
      map.off('click', onClick);
      container.classList.remove('street-view-active');
    };
  }, [streetViewOn, is3D, runStreetSearch]);

  // 2D marker for the clicked point
  useEffect(() => {
    const map = mapRef.current;
    if (!map || is3D || !streetViewOn || !streetPoint) return;
    const marker = L.circleMarker([streetPoint.lat, streetPoint.lng], {
      radius: 7,
      color: '#22d3ee',
      weight: 2,
      fillOpacity: 0.4,
    }).addTo(map);
    return () => {
      marker.remove();
    };
  }, [streetPoint, is3D, streetViewOn]);

    // Street view coverage lines (2D)
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !streetViewOn || is3D || !MAPILLARY_TOKEN) return;

    let disposed = false;
    let coverage: L.Layer | null = null;

    (async () => {
      // leaflet.vectorgrid expects a global L
      (window as unknown as { L: typeof L }).L = L;
      await import('leaflet.vectorgrid');
      if (disposed) return;

      const url = 'https://tiles.mapillary.com/maps/vtp/mly1_public/2/{z}/{x}/{y}'
        + `?access_token=${encodeURIComponent(MAPILLARY_TOKEN)}`;
      const grid = (L as any).vectorGrid.protobuf(url, {
        rendererFactory: (L as any).canvas.tile,
        vectorTileLayerStyles: {
          sequence: { weight: 3, color: '#2f9bff', opacity: 0.85 },
        },
        maxNativeZoom: 14,
        minZoom: 6,
        interactive: false,
        attribution: '&copy; Mapillary',
      });
      grid.addTo(map);
      coverage = grid;
    })().catch(() => {});

    return () => {
      disposed = true;
      if (coverage) map.removeLayer(coverage);
    };
  }, [streetViewOn, is3D]);

  // Reset when street view is turned off
  useEffect(() => {
    if (streetViewOn) return;
    streetControllerRef.current?.abort();
    streetRequestRef.current += 1;
    setStreetPoint(null);
    setStreetStatus(null);
  }, [streetViewOn]);

  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;
    if (mapMode === '3d') {
      if (previousMapModeRef.current !== '3d') {
        const center = map.getCenter();
        threeDViewRef.current = {
          center: [center.lat, center.lng],
          zoom: map.getZoom(),
        };
      }
    } else if (previousMapModeRef.current === '3d' && threeDViewRef.current) {
      map.setView(threeDViewRef.current.center, threeDViewRef.current.zoom, {
        animate: !window.matchMedia('(prefers-reduced-motion: reduce)').matches,
      });
      window.requestAnimationFrame(() => map.invalidateSize());
    }
    previousMapModeRef.current = mapMode;
  }, [mapMode]);

  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;

    if (baseTilesRef.current) map.removeLayer(baseTilesRef.current);
    if (labelsLayerRef.current) {
      map.removeLayer(labelsLayerRef.current);
      labelsLayerRef.current = null;
    }

    if (mapMode === 'satellite') {
      const satellite = L.tileLayer(
        'https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}',
        {
          maxNativeZoom: 19,
          attribution: 'Tiles &copy; Esri &mdash; Source: Esri, i-cubed, USDA, USGS, AEX, GeoEye, Getmapping, Aerogrid, IGN, IGP, UPR-EGP, and the GIS User Community',
        },
      );
      const labels = L.tileLayer(
        'https://{s}.basemaps.cartocdn.com/dark_only_labels/{z}/{x}/{y}{r}.png',
        {
          subdomains: 'abcd',
          maxZoom: 20,
          attribution: '&copy; OpenStreetMap contributors &copy; CARTO',
        },
      );
      satellite.on('tileerror', () => {
        if (baseTilesRef.current) map.removeLayer(baseTilesRef.current);
        if (labelsLayerRef.current) map.removeLayer(labelsLayerRef.current);
        baseTilesRef.current = L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', {
          attribution: '&copy; <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener noreferrer">OpenStreetMap</a> contributors',
        }).addTo(map);
        setMapMode('streets');
      });
      satellite.addTo(map);
      labels.addTo(map);
      baseTilesRef.current = satellite;
      labelsLayerRef.current = labels;
    } else {
      baseTilesRef.current = L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', {
        attribution: '&copy; <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener noreferrer">OpenStreetMap</a> contributors',
      }).addTo(map);
    }
  }, [mapMode, setMapMode]);

  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;

    const removeLocation = () => {
      if (locationWatchRef.current !== null && navigator.geolocation) {
        navigator.geolocation.clearWatch(locationWatchRef.current);
      }
      locationWatchRef.current = null;
      if (locationDotRef.current) {
        map.removeLayer(locationDotRef.current);
        locationDotRef.current = null;
      }
      if (locationAccuracyRef.current) {
        map.removeLayer(locationAccuracyRef.current);
        locationAccuracyRef.current = null;
      }
      locationFirstFixRef.current = false;
      setLocationPosition(null);
      setLocationAccuracy(0);
    };

    const stopLocation = (message?: string) => {
      removeLocation();
      setLocationActive(false);
      setLocationFollow(false);
      locationFollowRef.current = false;
      setLocationAnnouncement('Location off');
      if (message) setLocationToast(message);
    };

    const handleDragStart = () => {
      if (!shouldTurnOffFollowOnDrag('dragstart')) return;
      locationFollowRef.current = false;
      setLocationFollow(false);
    };

    const startWatch = () => {
      if (!('geolocation' in navigator) || window.isSecureContext === false) {
        setLocationToast('Location is not available in this browser.');
        stopLocation();
        return;
      }
      if (locationWatchRef.current !== null) return;

      setLocationToast('');
      setLocationAnnouncement('Showing your location');
      locationWatchRef.current = navigator.geolocation.watchPosition(
        (position) => {
          const latitude = position.coords.latitude;
          const longitude = position.coords.longitude;
          const accuracy = getLocationAccuracyRadius(position.coords.accuracy);
          setLocationPosition({ latitude, longitude });
          setLocationAccuracy(accuracy);

          if (locationDotRef.current) map.removeLayer(locationDotRef.current);
          if (locationAccuracyRef.current) map.removeLayer(locationAccuracyRef.current);

          const dot = L.circleMarker([latitude, longitude], {
            radius: 8,
            color: '#ffffff',
            weight: 2,
            fillColor: '#2563eb',
            fillOpacity: 1,
          });
          const accuracyCircle = L.circle([latitude, longitude], {
            radius: accuracy,
            color: '#2563eb',
            weight: 1,
            fillColor: '#2563eb',
            fillOpacity: 0.15,
          });
          const approximate = accuracy > 500
            ? '<br />Location may be approximate.'
            : '';
          dot.bindPopup(
            '<strong>You are here</strong>'
            + `<br />Accurate to about ${Math.round(accuracy)} m`
            + '<br />Your location stays in your browser and is not saved.'
            + approximate,
          );
          dot.addTo(map);
          accuracyCircle.addTo(map);
          locationDotRef.current = dot;
          locationAccuracyRef.current = accuracyCircle;
          setLocationToast('');

          if (!locationFirstFixRef.current) {
            locationFirstFixRef.current = true;
            locationFollowRef.current = true;
            setLocationFollow(true);
            map.flyTo([latitude, longitude], 15, {
              animate: !window.matchMedia('(prefers-reduced-motion: reduce)').matches,
            });
          } else if (locationFollowRef.current) {
            map.panTo([latitude, longitude], {
              animate: !window.matchMedia('(prefers-reduced-motion: reduce)').matches,
            });
          }
        },
        (error) => {
          const message = getLocationErrorMessage(error.code);
          setLocationToast(message);
          if (error.code === 1) stopLocation(message);
          if (error.code === 2 || error.code === 3) {
            removeLocation();
            setLocationActive(false);
            setLocationAnnouncement('Location off');
          }
        },
        {
          enableHighAccuracy: true,
          maximumAge: 10_000,
          timeout: 15_000,
        },
      );
    };

    const handleVisibility = () => {
      if (document.visibilityState === 'hidden') {
        removeLocation();
      } else if (locationActive) {
        startWatch();
      }
    };

    map.on('dragstart', handleDragStart);
    document.addEventListener('visibilitychange', handleVisibility);

    if (locationActive) {
      startWatch();
    } else {
      removeLocation();
    }

    return () => {
      map.off('dragstart', handleDragStart);
      document.removeEventListener('visibilitychange', handleVisibility);
      removeLocation();
    };
  }, [locationActive]);

  useEffect(() => {
    const map = mapRef.current;
    if (!map || !floodLayerEnabled) return;

    const styles = getComputedStyle(document.documentElement);
    const colors = {
      low: styles.getPropertyValue('--status-safe').trim(),
      medium: styles.getPropertyValue('--status-watch').trim(),
      high: styles.getPropertyValue('--status-danger').trim(),
    };
    const labels = { low: 'Low', medium: 'Watch', high: 'Danger' };

    const markers = areas.map((area) => {
      const style = getFloodCircleStyle(area.risk, mapMode === 'satellite');
      return L.circleMarker([area.lat, area.lng], {
      radius: style.radius,
      color: style.color,
      fillColor: style.fillColor,
      fillOpacity: 0.5,
      }).bindPopup(
        `<strong>${area.name}</strong><br />Rainfall: ${area.rainfall} mm<br />Risk: ${labels[area.risk]}`,
      ).addTo(map);
    });

    return () => {
      markers.forEach((marker) => marker.remove());
    };
  }, [areas, floodLayerEnabled, mapMode]);

  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;

    rainActiveRef.current = rainLayerEnabled;

    const clearLoadTimers = () => {
      if (rainProgressTimerRef.current !== null) window.clearInterval(rainProgressTimerRef.current);
      if (rainSlowTimerRef.current !== null) window.clearTimeout(rainSlowTimerRef.current);
      if (rainFadeTimerRef.current !== null) window.clearTimeout(rainFadeTimerRef.current);
      rainProgressTimerRef.current = null;
      rainSlowTimerRef.current = null;
      rainFadeTimerRef.current = null;
    };

    const removeRainGroup = () => {
      if (rainLayerRef.current) {
        map.removeLayer(rainLayerRef.current);
        rainLayerRef.current = null;
      }
    };

    const drawRain = (data: RainMapResponse) => {
      if (!rainActiveRef.current) return;
      removeRainGroup();
      const styles = getComputedStyle(document.documentElement);
      const rainColors = {
        none: styles.getPropertyValue('--rain-none').trim(),
        light: styles.getPropertyValue('--rain-light').trim(),
        moderate: styles.getPropertyValue('--rain-moderate').trim(),
        heavy: styles.getPropertyValue('--rain-heavy').trim(),
        intense: styles.getPropertyValue('--rain-intense').trim(),
        unknown: styles.getPropertyValue('--rain-none').trim(),
      };
      const group = L.layerGroup();
      data.areas.forEach((area) => {
        const nullData = area.current_mm === null;
        const rainStyle = getRainCircleStyle(nullData ? 'unknown' : area.level, mapMode === 'satellite');
        const updatedMinutes = area.fetched_at
          ? Math.max(0, Math.floor((Date.now() - new Date(area.fetched_at).getTime()) / 60000))
          : null;
        const marker = L.circleMarker([area.latitude, area.longitude], {
          radius: rainStyle.radius,
          color: rainStyle.color,
          fillColor: rainStyle.fillColor,
          fillOpacity: nullData ? 0 : 0.55,
          weight: nullData ? 2 : 1,
          dashArray: nullData ? '4 3' : undefined,
        });
        const current = area.current_mm === null ? 'no data' : `${area.current_mm.toFixed(1)} mm`;
        const maxMm = area.next_3_hours.max_mm === null ? 'no data' : `${area.next_3_hours.max_mm.toFixed(1)} mm`;
        const chance = area.next_3_hours.max_chance_percent === null
          ? 'no data'
          : `${area.next_3_hours.max_chance_percent}%`;
        marker.bindPopup(
          `<strong>${area.name}</strong><br />Current: ${current}<br />Level: ${nullData ? 'no data' : area.level}`
          + `<br />Next 3 hours max: ${maxMm}<br />Max chance: ${chance}`
          + `<br />Updated ${updatedMinutes === null ? 'no data' : `${updatedMinutes} minutes ago`}`
          + (area.status === 'stale' ? '<br />Data is old' : ''),
        );
        marker.addTo(group);
      });
      group.addTo(map);
      rainLayerRef.current = group;
    };

    const showSuccess = (showCard: boolean) => {
      clearLoadTimers();
      setRainProgress(100);
      setRainStep('Drawing the map');
      if (showCard) {
        setRainCardMode('success');
        setRainCardFading(false);
        setRainLoading(false);
        rainFadeTimerRef.current = window.setTimeout(() => {
          setRainCardFading(true);
          rainFadeTimerRef.current = window.setTimeout(() => {
            setRainCardMode('hidden');
            setRainCardFading(false);
          }, 400);
        }, 800);
      }
    };

    const showError = (showCard: boolean) => {
      clearLoadTimers();
      if (showCard && !getRainCache()) {
        setRainProgress((current) => Math.max(current, 85));
        setRainStep('Waiting for the server');
        setRainCardMode('error');
        setRainLoading(false);
      } else {
        setRainCardMode('hidden');
        setRainLoading(false);
      }
    };

    const attachRequest = (showCard: boolean) => {
      const request = getRainInFlight();
      if (!request) return false;
      if (showCard) {
        setRainCardMode('loading');
        setRainLoading(true);
        setRainProgress(10);
        setRainStep('Sending request');
        setRainSlowNotice(false);
        const startedAt = Date.now();
        rainProgressTimerRef.current = window.setInterval(() => {
          const elapsed = Date.now() - startedAt;
          setRainProgress((current) => Math.max(current, getRainWaitingProgress(elapsed)));
          setRainStep((current) => current === 'Sending request' ? 'Waiting for the server' : current);
        }, 250);
        rainSlowTimerRef.current = window.setTimeout(() => setRainSlowNotice(true), RAIN_SLOW_NOTICE_MS);
      }
      request.promise
        .then((data) => {
          if (!rainActiveRef.current) return;
          drawRain(data);
          showSuccess(showCard);
        })
        .catch(() => {
          if (!rainActiveRef.current) return;
          showError(showCard);
        });
      return true;
    };

    const startRequest = (showCard: boolean) => {
      if (attachRequest(showCard)) return;
      if (showCard) {
        setRainCardMode('loading');
        setRainLoading(true);
        setRainProgress(10);
        setRainStep('Sending request');
        setRainSlowNotice(false);
        const startedAt = Date.now();
        rainProgressTimerRef.current = window.setInterval(() => {
          const elapsed = Date.now() - startedAt;
          setRainProgress((current) => Math.max(current, getRainWaitingProgress(elapsed)));
          setRainStep((current) => current === 'Sending request' ? 'Waiting for the server' : current);
        }, 250);
        rainSlowTimerRef.current = window.setTimeout(() => setRainSlowNotice(true), RAIN_SLOW_NOTICE_MS);
      }
      const request = startRainRequest();
      request
        .then((data) => {
          if (!rainActiveRef.current) return;
          drawRain(data);
          showSuccess(showCard);
        })
        .catch(() => {
          if (!rainActiveRef.current) return;
          showError(showCard);
        });
    };

    if (!rainLayerEnabled) {
      if (rainTimerRef.current !== null) window.clearTimeout(rainTimerRef.current);
      if (rainRefreshTimerRef.current !== null) window.clearInterval(rainRefreshTimerRef.current);
      clearLoadTimers();
      removeRainGroup();
      setRainNotice('');
      setRainCardMode('hidden');
      setRainCardFading(false);
      setRainLoading(false);
      rainActiveRef.current = false;
      return;
    }

    const center = map.getCenter();
    if (!isInsidePhilippines(center.lat, center.lng)) {
      removeRainGroup();
      clearLoadTimers();
      setRainCardMode('hidden');
      setRainLoading(false);
      setRainNotice('Rain data is only available for the Philippines.');
      return;
    }

    setRainNotice('');
    const cached = getRainCache();
    if (cached) {
      drawRain(cached);
      setRainCardMode('hidden');
      setRainLoading(false);
      if (isRainCacheStale()) {
        startRequest(false);
      } else if (getRainInFlight()) {
        startRequest(false);
      }
    } else {
      startRequest(true);
    }

    rainRetryRef.current = () => startRequest(true);

    const scheduleRainLoad = () => {
      if (rainTimerRef.current !== null) window.clearTimeout(rainTimerRef.current);
      rainTimerRef.current = window.setTimeout(() => {
        const cachedOnMove = getRainCache();
        if (!cachedOnMove) {
          startRequest(true);
        } else if (isRainCacheStale()) {
          startRequest(false);
        }
      }, 400);
    };

    rainRefreshTimerRef.current = window.setInterval(() => {
      const centerInside = isInsidePhilippines(map.getCenter().lat, map.getCenter().lng);
      if (centerInside) startRequest(false);
    }, RAIN_REFRESH_MS);
    map.on('moveend', scheduleRainLoad);
    map.on('zoomend', scheduleRainLoad);

    return () => {
      map.off('moveend', scheduleRainLoad);
      map.off('zoomend', scheduleRainLoad);
      if (rainTimerRef.current !== null) window.clearTimeout(rainTimerRef.current);
      if (rainRefreshTimerRef.current !== null) window.clearInterval(rainRefreshTimerRef.current);
      clearLoadTimers();
      removeRainGroup();
      rainActiveRef.current = false;
    };
  }, [rainLayerEnabled, mapMode]);

  useEffect(() => {
    if (!rainLayerEnabled) {
      unregisterPanel('rain');
      unregisterPanel('loading');
      return;
    }

    registerPanel('rain', (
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
    ));

    if (rainCardMode === 'hidden') {
      unregisterPanel('loading');
      return () => {
        unregisterPanel('rain');
        unregisterPanel('loading');
      };
    }

    registerPanel('loading', rainCardMode === 'error' ? (
      <aside className="rain-loading-card rain-loading-error glass-subtle" role="status">
        <strong>Rain data could not be loaded.</strong>
        <button type="button" className="rain-retry-button" onClick={() => rainRetryRef.current?.()}>
          Retry
        </button>
      </aside>
    ) : (
      <aside className={`rain-loading-card glass-subtle${rainCardFading ? ' is-fading' : ''}`}>
        <strong>Loading rain data</strong>
        <div
          className="rain-progress-track"
          role="progressbar"
          aria-valuemin={0}
          aria-valuemax={100}
          aria-valuenow={rainProgress}
        >
          <div className="rain-progress-bar" style={{ width: `${rainProgress}%` }} />
        </div>
        <div className="rain-progress-text">
          {rainProgress}% - <span aria-live="polite" aria-atomic="true">{rainStep}</span>
        </div>
        {rainSlowNotice && rainCardMode === 'loading' && (
          <div className="rain-slow-notice">
            The server may be waking up. This can take up to a minute.
          </div>
        )}
      </aside>
    ));

    return () => {
      unregisterPanel('rain');
      unregisterPanel('loading');
    };
  }, [
    rainLayerEnabled,
    rainCardMode,
    rainCardFading,
    rainProgress,
    rainStep,
    rainSlowNotice,
    registerPanel,
    unregisterPanel,
  ]);

  return (
    <>
      <div
        ref={containerRef}
        className={`flood-map${mapMode === '3d' ? ' is-3d' : ''}`}
      />
      {mapMode === '3d' && (
        <MapLibre3D
          key={satelliteTerrain ? 'satellite' : 'plain'}
          areas={areas}
          center={threeDViewRef.current?.center ?? [10.3157, 123.8854]}
          zoom={threeDViewRef.current?.zoom ?? 12}
          satellite={satelliteTerrain}
          streetViewOn={streetViewOn}
          streetPoint={streetPoint}
          onStreetClick={(lat, lng, zoom) => runStreetSearch(lat, lng, zoom + 1)}
          floodEnabled={floodLayerEnabled}
          rainEnabled={rainLayerEnabled}  
          location={locationPosition
            ? { ...locationPosition, accuracy: locationAccuracy }
            : null}
          onCameraChange={(center, zoom) => {
            threeDViewRef.current = { center, zoom };
          }}
          onUnavailable={() => setMapMode('streets')}
        />
      )}
      <button
        type="button"
        className={[
          'location-control',
          'glass-subtle',
          locationActive ? 'active' : '',
          locationFollow ? 'following' : '',
          rainLayerEnabled ? 'with-rain-panel' : '',
          rainLayerEnabled && rainCardMode !== 'hidden' ? 'with-loading-card' : '',
        ].filter(Boolean).join(' ')}
        aria-label="Show my location"
        aria-pressed={locationActive}
        title={locationActive ? (locationFollow ? 'Follow me' : 'Follow stopped') : 'Locate me'}
        onClick={() => {
          if (locationActive) {
            setLocationActive(false);
            setLocationFollow(false);
            locationFollowRef.current = false;
            setLocationToast('');
            setLocationAnnouncement('Location off');
          } else {
            setLocationFollow(true);
            locationFollowRef.current = true;
            locationFirstFixRef.current = false;
            setLocationActive(true);
          }
        }}
      >
        <LocateFixed size={20} strokeWidth={1.75} aria-hidden="true" />
      </button>
      {locationToast && (
        <aside
          className={[
            'location-toast',
            'glass-subtle',
            rainLayerEnabled ? 'with-rain-panel' : '',
            rainLayerEnabled && rainCardMode !== 'hidden' ? 'with-loading-card' : '',
          ].filter(Boolean).join(' ')}
          role="status"
        >
          {locationToast}
        </aside>
      )}
      <div className="location-announcement" aria-live="polite" aria-atomic="true">
        {locationAnnouncement}
      </div>
      {rainNotice && (
        <aside className="rain-map-notice glass-subtle" role="status">
          {rainNotice}
        </aside>
      )}
      {streetViewOn && streetStatus !== null && (
        <StreetViewPanel
          status={streetStatus}
          photos={streetPhotos}
          onClose={() => setStreetStatus(null)}
        />
      )}
    </>
  );
}
