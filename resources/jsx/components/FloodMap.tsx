import { useEffect, useRef } from 'react';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';

export type MapArea = {
  name: string;
  lat: number;
  lng: number;
  rainfall: number;
  risk: 'low' | 'medium' | 'high';
};

export default function FloodMap({ areas }: { areas: MapArea[] }) {
  const containerRef = useRef<HTMLDivElement>(null);
  const mapRef = useRef<L.Map | null>(null);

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

  return <div ref={containerRef} className="flood-map" />;
}