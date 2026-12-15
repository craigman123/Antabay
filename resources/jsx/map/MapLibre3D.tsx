import { useEffect, useRef, useState } from 'react';
import 'maplibre-gl/dist/maplibre-gl.css';
import { getRainCache, type RainMapResponse } from '../../ts/rainStore';
import { getFloodCircleStyle, getRainCircleStyle } from '../../ts/map/overlayStyles';
import { MAPILLARY_TOKEN } from '../../ts/map/streetView';

export type MapLibreArea = {
  name: string;
  lat: number;
  lng: number;
  rainfall: number;
  risk: 'low' | 'medium' | 'high';
};

type Props = {
  areas: MapLibreArea[];
  center: [number, number];
  zoom: number;
  satellite: boolean;
  floodEnabled: boolean;
  rainEnabled: boolean;
  location: { latitude: number; longitude: number; accuracy: number } | null;
  streetViewOn: boolean;
  streetPoint: { lat: number; lng: number } | null;
  onStreetClick: (lat: number, lng: number, zoom: number) => void;
  onCameraChange: (center: [number, number], zoom: number) => void;
  onUnavailable: () => void;
};

export default function MapLibre3D({
  areas,
  center,
  zoom,
  satellite,
  floodEnabled,
  rainEnabled,
  location,
  streetViewOn,
  streetPoint,
  onStreetClick,
  onCameraChange,
  onUnavailable,
}: Props) {
  const containerRef = useRef<HTMLDivElement>(null);
  const mapRef = useRef<{ remove: () => void } | null>(null);
  const maplibreRef = useRef<any>(null);
  const [loadError, setLoadError] = useState('');
  const [rainCache, setRainCache] = useState<RainMapResponse | null>(getRainCache());
  const [mapReady, setMapReady] = useState(false);
  const locationRef = useRef(location);
  locationRef.current = location;
  const onStreetClickRef = useRef(onStreetClick);
  onStreetClickRef.current = onStreetClick;

  useEffect(() => {
    let disposed = false;
    let map: any;

    const load = async () => {
      try {
        const maplibre = await import('maplibre-gl');
        if (disposed || !containerRef.current) return;
        maplibreRef.current = maplibre;
        const probe = document.createElement('canvas');
        if (!probe.getContext('webgl2')) {
          setLoadError('3D view is not available in this browser.');
          onUnavailable();
          return;
        }

        map = new maplibre.Map({
          container: containerRef.current,
          style: 'https://tiles.openfreemap.org/styles/liberty',
          center: [center[1], center[0]],
          zoom: Math.max(zoom - 1, 0),
          pitch: 60,
          bearing: -20,
          attributionControl: {compact: true},
        });
        mapRef.current = map;
        map.addControl(new maplibre.NavigationControl({ visualizePitch: true }), 'bottom-right');
        map.on('moveend', () => {
          if (disposed) return;
          const nextCenter = map.getCenter();
          onCameraChange([nextCenter.lat, nextCenter.lng], map.getZoom() + 1);
        });

        map.on('load', () => {
          if (disposed) return;
          map.addSource('terrain-dem', {
            maxzoom: 15,
            type: 'raster-dem',
            tiles: ['https://s3.amazonaws.com/elevation-tiles-prod/terrarium/{z}/{x}/{y}.png'],
            encoding: 'terrarium',
            tileSize: 256,
            attribution: 'Terrain tiles courtesy AWS Open Data',
          });
          map.setTerrain({ source: 'terrain-dem', exaggeration: 1.5 });

          const hasExtrusion = map.getStyle()?.layers?.some((layer: any) => layer.type === 'fill-extrusion');
            if (!hasExtrusion) {
              map.addSource('buildings', {
                type: 'vector',
                url: 'https://tiles.openfreemap.org/planet',
                attribution: 'OpenFreeMap &copy; OpenMapTiles',
              });
              map.addLayer({
                id: 'antabay-buildings',
                type: 'fill-extrusion',
                source: 'buildings',
                'source-layer': 'building',
                minzoom: 14,
                paint: {
                  'fill-extrusion-height': ['coalesce', ['get', 'render_height'], 12],
                  'fill-extrusion-base': 0,
                  'fill-extrusion-color': '#cbd5e1',
                  'fill-extrusion-opacity': 0.75,
                },
              });
            }

            if (satellite) {
              const styleLayers = map.getStyle()?.layers ?? [];
              styleLayers.forEach((layer: any) => {
                if (layer.type !== 'fill-extrusion') return;
                  map.setPaintProperty(layer.id, 'fill-extrusion-color', [
                  'to-color',
                  ['coalesce', ['get', 'colour'], '#7f8a96'],
                ]);
                map.setPaintProperty(layer.id, 'fill-extrusion-opacity', 0.75);
              });
            }

            if (satellite) {
              map.addSource('esri-satellite', {
                type: 'raster',
                tiles: ['https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}'],
                tileSize: 256,
                maxzoom: 19,
                attribution: 'Tiles &copy; Esri &mdash; Source: Esri, i-cubed, USDA, USGS, AEX, GeoEye, Getmapping, Aerogrid, IGN, IGP, UPR-EGP, and the GIS User Community',
              });
              map.on('click', (event: any) => {
              const layers = ['antabay-location-dot', 'antabay-rain-circles', 'antabay-flood-circles'].filter((id) => map.getLayer(id));
              if (!layers.length) return;
              const feature = map.queryRenderedFeatures(event.point, { layers })[0];
              if (!feature) return;
              const props = feature.properties;
              let html = '';
              let at = event.lngLat;
              if (feature.layer.id === 'antabay-flood-circles') {
                html = `<strong>${props.name}</strong><br />Rainfall: ${props.rainfall} mm<br />Risk: ${props.risk}`;
              } else if (feature.layer.id === 'antabay-rain-circles') {
                const current = props.current === null || props.current === 'null' ? 'no data' : `${Number(props.current).toFixed(1)} mm`;
                html = `<strong>${props.name}</strong><br />Current: ${current}<br />Level: ${props.level}`;
              } else {
                const loc = locationRef.current;
                if (!loc) return;
                at = [loc.longitude, loc.latitude] as any;
                html = '<strong>You are here</strong>'
                  + `<br />Accurate to about ${Math.round(loc.accuracy)} m`
                  + '<br />Your location stays in your browser and is not saved.'
                  + (loc.accuracy > 500 ? '<br />Location may be approximate.' : '');
              }
              new maplibre.Popup({ closeButton: true }).setLngLat(at).setHTML(html).addTo(map);
            });

            setMapReady(true);

              map.addLayer({
                id: 'esri-satellite',
                type: 'raster',
                source: 'esri-satellite',
                paint: { 'raster-opacity': 0.85 },
              });
            }
            });

        map.on('error', (event: any) => {
          console.error('3D error:', event?.error ?? event);
          if (!disposed && !map.isStyleLoaded()) {
            setLoadError('The 3D map could not be loaded.');
            onUnavailable();
          }
        });
      } catch (error) {
        console.error('3D failed:', error);
        if (!disposed) {
          setLoadError('The 3D map could not be loaded.');
          onUnavailable();
        }
      }
    };

    load();
    return () => {
      disposed = true;
      if (map) map.remove();
      mapRef.current = null;
    };
  }, []);

  useEffect(() => {
    const map = mapRef.current as any;
    if (!map || !mapReady) return;
    const addCircleLayers = () => {
      const sourceId = 'antabay-flood';
      if (map.getLayer(`${sourceId}-circles`)) map.removeLayer(`${sourceId}-circles`);
      if (map.getSource(sourceId)) map.removeSource(sourceId);
      if (floodEnabled) {
        map.addSource(sourceId, {
          type: 'geojson',
          data: {
            type: 'FeatureCollection',
            features: areas.map((area) => ({
              type: 'Feature',
              properties: {
                name: area.name,
                rainfall: area.rainfall,
                risk: area.risk,
                fillColor: getFloodCircleStyle(area.risk, satellite).fillColor,
                strokeColor: getFloodCircleStyle(area.risk, satellite).color,
              },
              geometry: { type: 'Point', coordinates: [area.lng, area.lat] },
            })),
          },
        });
        map.addLayer({
          id: `${sourceId}-circles`,
          type: 'circle',
          source: sourceId,
          paint: {
            'circle-radius': 14,
            'circle-color': ['get', 'fillColor'],
            'circle-opacity': 0.5,
            'circle-stroke-width': satellite ? 2 : 1,
            'circle-stroke-color': ['get', 'strokeColor'],
          },
        });
      }
    };

    const addRainAndLocation = () => {
      if (map.getLayer('antabay-rain-circles')) map.removeLayer('antabay-rain-circles');
      if (map.getSource('antabay-rain')) map.removeSource('antabay-rain');
      if (rainEnabled && rainCache) {
        map.addSource('antabay-rain', {
          type: 'geojson',
          data: {
            type: 'FeatureCollection',
            features: rainCache.areas.map((area) => ({
              type: 'Feature',
              properties: {
                name: area.name,
                level: area.level,
                current: area.current_mm,
                fillColor: getRainCircleStyle(area.level, satellite).fillColor,
                strokeColor: getRainCircleStyle(area.level, satellite).color,
              },
              geometry: { type: 'Point', coordinates: [area.longitude, area.latitude] },
            })),
          },
        });
        map.addLayer({
          id: 'antabay-rain-circles',
          type: 'circle',
          source: 'antabay-rain',
          paint: {
            'circle-radius': 18,
            'circle-color': ['get', 'fillColor'],
            'circle-opacity': 0.55,
            'circle-stroke-width': satellite ? 2 : 1,
            'circle-stroke-color': ['get', 'strokeColor'],
          },
        });
      }

      if (map.getLayer('antabay-location-dot')) map.removeLayer('antabay-location-dot');
      if (map.getLayer('antabay-location-circle')) map.removeLayer('antabay-location-circle');
      if (map.getSource('antabay-location')) map.removeSource('antabay-location');
      if (location) {
        map.addSource('antabay-location', {
          type: 'geojson',
          data: {
            type: 'FeatureCollection',
            features: [{
              type: 'Feature',
              properties: { accuracy: location.accuracy },
              geometry: { type: 'Point', coordinates: [location.longitude, location.latitude] },
            }],
          },
        });
        map.addLayer({
          id: 'antabay-location-circle',
          type: 'circle',
          source: 'antabay-location',
          paint: {
            'circle-radius': ['interpolate', ['linear'], ['zoom'], 0, 1, 15, Math.max(location.accuracy / 3, 4)],
            'circle-color': '#2563eb',
            'circle-opacity': 0.15,
            'circle-stroke-color': '#2563eb',
            'circle-stroke-width': 1,
          },
        });
        map.addLayer({
          id: 'antabay-location-dot',
          type: 'circle',
          source: 'antabay-location',
          paint: {
            'circle-radius': 8,
            'circle-color': '#2563eb',
            'circle-opacity': 1,
            'circle-stroke-color': '#ffffff',
            'circle-stroke-width': 2,
          },
        });
      }
    };

    addCircleLayers();
    addRainAndLocation();

  }, [areas, satellite, floodEnabled, rainEnabled, location, rainCache, mapReady]);

  useEffect(() => {
    if (!rainEnabled) return;
    const timer = window.setInterval(() => {
      setRainCache(getRainCache());
    }, 1000);
    return () => window.clearInterval(timer);
  }, [rainEnabled]);

    // Street view: click handler and crosshair cursor
  useEffect(() => {
    const map = mapRef.current as any;
    if (!map || !mapReady || !streetViewOn) return;

    const canvas = map.getCanvas();
    canvas.style.cursor = 'crosshair';
    const onClick = (event: any) => {
      onStreetClickRef.current(event.lngLat.lat, event.lngLat.lng, map.getZoom());
    };
    map.on('click', onClick);

    return () => {
      map.off('click', onClick);
      canvas.style.cursor = '';
    };
  }, [streetViewOn, mapReady]);

  // Street view: marker on the clicked point
  useEffect(() => {
    const map = mapRef.current as any;
    const maplibre = maplibreRef.current;
    if (!map || !maplibre || !mapReady || !streetViewOn || !streetPoint) return;

    const element = document.createElement('div');
    element.className = 'street-view-pin';
    const marker = new maplibre.Marker({ element })
      .setLngLat([streetPoint.lng, streetPoint.lat])
      .addTo(map);

    return () => {
      marker.remove();
    };
  }, [streetPoint, streetViewOn, mapReady]);

    // Street view: coverage lines
  useEffect(() => {
    const map = mapRef.current as any;
    if (!map || !mapReady || !streetViewOn || !MAPILLARY_TOKEN) return;

    map.addSource('mapillary-coverage', {
      type: 'vector',
      tiles: [
        'https://tiles.mapillary.com/maps/vtp/mly1_public/2/{z}/{x}/{y}'
        + `?access_token=${encodeURIComponent(MAPILLARY_TOKEN)}`,
      ],
      minzoom: 6,
      maxzoom: 14,
      attribution: '&copy; Mapillary',
    });
    map.addLayer({
      id: 'mapillary-sequences',
      type: 'line',
      source: 'mapillary-coverage',
      'source-layer': 'sequence',
      layout: { 'line-cap': 'round', 'line-join': 'round' },
      paint: {
        'line-color': '#2f9bff',
        'line-opacity': 0.85,
        'line-width': ['interpolate', ['linear'], ['zoom'], 6, 1, 12, 2, 16, 4],
      },
    });

    return () => {
      try {
        if (map.getLayer('mapillary-sequences')) map.removeLayer('mapillary-sequences');
        if (map.getSource('mapillary-coverage')) map.removeSource('mapillary-coverage');
      } catch {
        // map was already removed
      }
    };
  }, [streetViewOn, mapReady]);

    // Satellite mode: white place names, drawn above the imagery
  useEffect(() => {
    const map = mapRef.current as any;
    if (!map || !mapReady || !satellite) return;

    try {
      const layers: any[] = map.getStyle()?.layers ?? [];
      layers.forEach((layer) => {
        if (layer.type !== 'symbol' || !layer.layout?.['text-field']) return;
        map.setPaintProperty(layer.id, 'text-color', '#ffffff');
        map.setPaintProperty(layer.id, 'text-halo-color', 'rgba(0, 0, 0, 0.85)');
        map.setPaintProperty(layer.id, 'text-halo-width', 1.6);
        map.moveLayer(layer.id);
      });
    } catch {
      // style not ready yet
    }
  }, [satellite, mapReady]);

  if (loadError) {
    return <div className="maplibre-load-error glass-subtle" role="status">{loadError}</div>;
  }

  return <div ref={containerRef} className="maplibre-3d" />;
}
