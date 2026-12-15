import { useEffect, useRef, useState } from 'react';
import 'maplibre-gl/dist/maplibre-gl.css';
import { getRainCache, type RainMapResponse } from '../../ts/rainStore';
import { getFloodCircleStyle, getRainCircleStyle } from '../../ts/map/overlayStyles';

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
  onCameraChange,
  onUnavailable,
}: Props) {
  const containerRef = useRef<HTMLDivElement>(null);
  const mapRef = useRef<{ remove: () => void } | null>(null);
  const maplibreRef = useRef<any>(null);
  const [loadError, setLoadError] = useState('');
  const [rainCache, setRainCache] = useState<RainMapResponse | null>(getRainCache());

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
          center,
          zoom,
          pitch: 60,
          bearing: -20,
          attributionControl: {compact: true},
        });
        mapRef.current = map;
        map.addControl(new maplibre.NavigationControl({ visualizePitch: true }), 'top-right');
        map.on('moveend', () => {
          if (disposed) return;
          const nextCenter = map.getCenter();
          onCameraChange([nextCenter.lat, nextCenter.lng], map.getZoom());
        });

        map.on('load', () => {
          if (disposed) return;
          map.addSource('terrain-dem', {
            type: 'raster-dem',
            tiles: ['https://s3.amazonaws.com/elevation-tiles-prod/terrarium/{z}/{x}/{y}.png'],
            encoding: 'terrarium',
            tileSize: 256,
            attribution: 'Terrain tiles courtesy AWS Open Data',
          });
          map.setTerrain({ source: 'terrain-dem', exaggeration: 1.5 });

          const buildingLayer = map.getStyle()?.layers?.find((layer: any) =>
            layer.type === 'fill' && layer['source-layer'] === 'building'
          );
          if (buildingLayer) {
            map.setLayerZoomRange(buildingLayer.id, 14, 24);
            map.setPaintProperty(buildingLayer.id, 'fill-extrusion-height', ['coalesce', ['get', 'render_height'], 12]);
            map.setPaintProperty(buildingLayer.id, 'fill-extrusion-base', 0);
            map.setPaintProperty(buildingLayer.id, 'fill-extrusion-color', '#cbd5e1');
          } else {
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
            map.addSource('esri-satellite', {
              type: 'raster',
              tiles: ['https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}'],
              tileSize: 256,
              maxzoom: 19,
              attribution: 'Tiles &copy; Esri &mdash; Source: Esri, i-cubed, USDA, USGS, AEX, GeoEye, Getmapping, Aerogrid, IGN, IGP, UPR-EGP, and the GIS User Community',
            });
            map.addLayer({
              id: 'esri-satellite',
              type: 'raster',
              source: 'esri-satellite',
              paint: { 'raster-opacity': 0.85 },
            });
          }
        });

        map.on('error', () => {
          if (!disposed) {
            setLoadError('The 3D map could not be loaded.');
            onUnavailable();
          }
        });
      } catch {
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
    if (!map || !map.loaded()) return;
    const addCircleLayers = () => {
      const sourceId = 'antabay-flood';
      if (map.getSource(sourceId)) map.removeSource(sourceId);
      if (map.getLayer(`${sourceId}-circles`)) map.removeLayer(`${sourceId}-circles`);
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
      const rain = map.getSource('antabay-rain');
      if (rain) map.removeSource('antabay-rain');
      if (map.getLayer('antabay-rain-circles')) map.removeLayer('antabay-rain-circles');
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

      if (map.getSource('antabay-location')) map.removeSource('antabay-location');
      if (map.getLayer('antabay-location-circle')) map.removeLayer('antabay-location-circle');
      if (map.getLayer('antabay-location-dot')) map.removeLayer('antabay-location-dot');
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

    if (maplibreRef.current) {
      map.on('click', 'antabay-flood-circles', (event: any) => {
        const feature = event.features?.[0];
        if (!feature) return;
        new maplibreRef.current.Popup({ closeButton: true })
          .setLngLat(event.lngLat)
          .setHTML(`<strong>${feature.properties.name}</strong><br />Rainfall: ${feature.properties.rainfall} mm<br />Risk: ${feature.properties.risk}`)
          .addTo(map);
      });
      map.on('click', 'antabay-rain-circles', (event: any) => {
        const feature = event.features?.[0];
        if (!feature) return;
        const current = feature.properties.current === null ? 'no data' : `${Number(feature.properties.current).toFixed(1)} mm`;
        new maplibreRef.current.Popup({ closeButton: true })
          .setLngLat(event.lngLat)
          .setHTML(`<strong>${feature.properties.name}</strong><br />Current: ${current}<br />Level: ${feature.properties.level}`)
          .addTo(map);
      });
      map.on('click', 'antabay-location-dot', () => {
        if (!location) return;
        new maplibreRef.current.Popup({ closeButton: true })
          .setLngLat([location.longitude, location.latitude])
          .setHTML(
            '<strong>You are here</strong>'
            + `<br />Accurate to about ${Math.round(location.accuracy)} m`
            + '<br />Your location stays in your browser and is not saved.'
            + (location.accuracy > 500 ? '<br />Location may be approximate.' : ''),
          )
          .addTo(map);
      });
    }
  }, [areas, satellite, floodEnabled, rainEnabled, location, rainCache]);

  useEffect(() => {
    if (!rainEnabled) return;
    const timer = window.setInterval(() => {
      setRainCache(getRainCache());
    }, 1000);
    return () => window.clearInterval(timer);
  }, [rainEnabled]);

  if (loadError) {
    return <div className="maplibre-load-error glass-subtle" role="status">{loadError}</div>;
  }

  return <div ref={containerRef} className="maplibre-3d" />;
}
