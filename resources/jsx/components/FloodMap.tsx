import { MapContainer, TileLayer, CircleMarker, Popup } from 'react-leaflet';
import 'leaflet/dist/leaflet.css';

export type MapArea = {
  name: string;
  lat: number;
  lng: number;
  rainfall: number;
  risk: 'low' | 'medium' | 'high';
};

const COLORS = { low: '#16a34a', medium: '#f59e0b', high: '#dc2626' };

export default function FloodMap({ areas }: { areas: MapArea[] }) {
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
          pathOptions={{ color: COLORS[a.risk], fillColor: COLORS[a.risk], fillOpacity: 0.5 }}
        >
          <Popup>
            <strong>{a.name}</strong>
            <br />
            Rainfall: {a.rainfall} mm
            <br />
            Risk: {a.risk}
          </Popup>
        </CircleMarker>
      ))}
    </MapContainer>
  );
}