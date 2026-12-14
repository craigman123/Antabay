import { useEffect, useRef } from 'react';
import { useState } from 'react';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import { isInsidePhilippines } from '../philippinesBounds';

export type MapArea = {
  name: string;
  lat: number;
  lng: number;
  rainfall: number;
  risk: 'low' | 'medium' | 'high';
};

type RainArea = {
  name: string;
  latitude: number;
  longitude: number;
  current_mm: number | null;
  level: 'none' | 'light' | 'moderate' | 'heavy' | 'intense' | 'unknown';
  next_3_hours: {
    max_mm: number | null;
    max_chance_percent: number | null;
  };
  fetched_at: string | null;
  status: 'fresh' | 'stale' | 'no_data';
};

export default function FloodMap({
  areas,
  rainLayerEnabled,
}: {
  areas: MapArea[];
  rainLayerEnabled: boolean;
}) {
  const containerRef = useRef<HTMLDivElement>(null);
  const mapRef = useRef<L.Map | null>(null);
  const rainLayerRef = useRef<L.LayerGroup | null>(null);
  const rainRequestRef = useRef<{ key: string; controller: AbortController } | null>(null);
  const rainTimerRef = useRef<number | null>(null);
  const [rainNotice, setRainNotice] = useState('');

  useEffect(() => {
    const container = containerRef.current;
    if (!container || mapRef.current) return;

    const map = L.map(container, {
      center: [10.3157, 123.8854],
      zoom: 12,
    });
    mapRef.current = map;

    L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', {
      attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors',
    }).addTo(map);

    return () => {
      map.remove();
      mapRef.current = null;
      delete (container as HTMLElement & { _leaflet_id?: number })._leaflet_id;
    };
  }, []);

  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;

    const styles = getComputedStyle(document.documentElement);
    const colors = {
      low: styles.getPropertyValue('--status-safe').trim(),
      medium: styles.getPropertyValue('--status-watch').trim(),
      high: styles.getPropertyValue('--status-danger').trim(),
    };
    const labels = { low: 'Low', medium: 'Watch', high: 'Danger' };

    const markers = areas.map((area) => L.circleMarker([area.lat, area.lng], {
      radius: 14,
      color: colors[area.risk],
      fillColor: colors[area.risk],
      fillOpacity: 0.5,
    }).bindPopup(
      `<strong>${area.name}</strong><br />Rainfall: ${area.rainfall} mm<br />Risk: ${labels[area.risk]}`,
    ).addTo(map));

    return () => {
      markers.forEach((marker) => marker.remove());
    };
  }, [areas]);

  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;

    const clearRain = () => {
      if (rainTimerRef.current !== null) window.clearTimeout(rainTimerRef.current);
      rainRequestRef.current?.controller.abort();
      rainRequestRef.current = null;
      if (rainLayerRef.current) {
        map.removeLayer(rainLayerRef.current);
        rainLayerRef.current = null;
      }
    };

    if (!rainLayerEnabled) {
      clearRain();
      setRainNotice('');
      return;
    }

    const loadRain = () => {
      const center = map.getCenter();
      if (!isInsidePhilippines(center.lat, center.lng)) {
        clearRain();
        setRainNotice('Rain data is only available for the Philippines.');
        return;
      }

      setRainNotice('');
      const key = `${center.lat.toFixed(2)},${center.lng.toFixed(2)}`;
      if (rainRequestRef.current?.key === key) return;
      rainRequestRef.current?.controller.abort();
      const controller = new AbortController();
      rainRequestRef.current = { key, controller };

      fetch('/api/weather/rain-map', {
        signal: controller.signal,
        headers: { Accept: 'application/json' },
      })
        .then((response) => {
          if (!response.ok) throw new Error('Rain map unavailable');
          return response.json() as Promise<{ areas: RainArea[] }>;
        })
        .then((data) => {
          if (rainRequestRef.current?.key !== key) return;
          clearRain();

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
            const updatedMinutes = area.fetched_at
              ? Math.max(0, Math.floor((Date.now() - new Date(area.fetched_at).getTime()) / 60000))
              : null;
            const marker = L.circleMarker([area.latitude, area.longitude], {
              radius: 18,
              color: nullData ? styles.getPropertyValue('--rain-nodata').trim() : rainColors[area.level],
              fillColor: nullData ? styles.getPropertyValue('--rain-nodata').trim() : rainColors[area.level],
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
        })
        .catch((error: unknown) => {
          if (error instanceof DOMException && error.name === 'AbortError') return;
          rainRequestRef.current = null;
          setRainNotice('Rain data is unavailable right now.');
        });
    };

    const scheduleRainLoad = () => {
      if (rainTimerRef.current !== null) window.clearTimeout(rainTimerRef.current);
      rainTimerRef.current = window.setTimeout(loadRain, 400);
    };

    scheduleRainLoad();
    map.on('moveend', scheduleRainLoad);
    map.on('zoomend', scheduleRainLoad);

    return () => {
      map.off('moveend', scheduleRainLoad);
      map.off('zoomend', scheduleRainLoad);
      clearRain();
    };
  }, [rainLayerEnabled]);

  return (
    <>
      <div ref={containerRef} className="flood-map" />
      {rainNotice && (
        <aside className="rain-map-notice glass-subtle" role="status">
          {rainNotice}
        </aside>
      )}
    </>
  );
}