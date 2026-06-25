import { MapContainer, TileLayer, CircleMarker } from "react-leaflet";
import "leaflet/dist/leaflet.css";

type HeatMapProps = {
  lat: number;
  lng: number;
  temp: number;
};

export default function HeatMap({ lat, lng, temp }: HeatMapProps) {
  const risk =
  temp >= 40
    ? "high"
    : temp >= 32
    ? "medium"
    : "low";

  const heatZones = [
    { lat: lat, lng: lng, risk },
    { lat: lat + 0.02, lng: lng + 0.02, risk },
    { lat: lat - 0.02, lng: lng - 0.01, risk },
    { lat: lat + 0.03, lng: lng - 0.02, risk },
    { lat: lat - 0.03, lng: lng + 0.01, risk },
  ];

  return (
    <div style={{ height: "500px", width: "100%" }}>
      <MapContainer
        center={[lat, lng]}
        zoom={11}
        style={{ height: "100%", width: "100%" }}
      >
        <TileLayer
          attribution="&copy; OpenStreetMap contributors"
          url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
        />

        {heatZones.map((zone, index) => (
          <CircleMarker
            key={index}
            center={[zone.lat, zone.lng]}
            radius={25}
            pathOptions={{
              color:
                zone.risk === "high"
                  ? "red"
                  : zone.risk === "medium"
                  ? "orange"
                  : "green",
              fillColor:
                zone.risk === "high"
                  ? "red"
                  : zone.risk === "medium"
                  ? "orange"
                  : "green",
              fillOpacity: 0.6,
            }}
          />
        ))}
      </MapContainer>

      <div className="flex gap-6 justify-center mt-4 text-sm">
        <div>🔴 High Heat</div>
        <div>🟠 Medium Heat</div>
        <div>🟢 Low Heat</div>
      </div>
    </div>
  );
}