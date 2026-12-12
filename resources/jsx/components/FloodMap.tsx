import { MapContainer, TileLayer, CircleMarker, Popup } from 'react-leaflet';
import 'leaflet/dist/leaflet.css';

export type MapArea = {
  name: string;
  lat: number;
  lng: number;
  rainfall: number;
  risk: 'low' | 'medium' | 'high';
};

export default function FloodMap({ areas }: { areas: MapArea[] }) {
  const styles = getComputedStyle(document.documentElement);
  const colors = {
    low: styles.getPropertyValue('--status-safe').trim(),
    medium: styles.getPropertyValue('--status-watch').trim(),
    high: styles.getPropertyValue('--status-danger').trim(),
  };
  const labels = { low: 'Low', medium: 'Watch', high: 'Danger' };

  return (
    <MapContainer center={[10.3157, 123.8854]} zoom={12} className="flood-map">
      <TileLayer
        attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
        url="https://tile.openstreetmap.org/{z}/{x}/{y}.png"
      />

      {areas.map((a) => (
        <CircleMarker
          key={a.name}
          center={[a.lat, a.lng]}
          radius={14}
          pathOptions={{ color: colors[a.risk], fillColor: colors[a.risk], fillOpacity: 0.5 }}
        >
          <Popup>
            <strong>{a.name}</strong>
            <br />
            Rainfall: {a.rainfall} mm
            <br />
            Risk: {labels[a.risk]}
          </Popup>
        </CircleMarker>
      ))}
    </MapContainer>
  );
}