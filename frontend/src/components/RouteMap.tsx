import React, { useEffect } from 'react';
import { MapContainer, TileLayer, Polyline, Marker, Popup, useMap } from 'react-leaflet';
import L from 'leaflet';

export interface Stop {
  type: string;
  title: string;
  location: string;
  coords: [number, number];
  time: string;
  details: string;
}

const createBadgeIcon = (color: string, label: string) =>
  L.divIcon({
    className: 'custom-pin',
    html: `<div style="background:${color};color:white;font-weight:800;font-size:11px;width:28px;height:28px;border-radius:50%;display:flex;align-items:center;justify-content:center;border:2.5px solid white;box-shadow:0 3px 8px rgba(0,0,0,0.35);">${label}</div>`,
    iconSize: [28, 28],
    iconAnchor: [14, 14],
  });

const ICONS: Record<string, L.DivIcon> = {
  START: createBadgeIcon('#0f172a', 'S'),
  PICKUP: createBadgeIcon('#2563eb', 'P'),
  DROPOFF: createBadgeIcon('#16a34a', 'D'),
  FUEL: createBadgeIcon('#d97706', 'F'),
  REST: createBadgeIcon('#7c3aed', 'R'),
  BREAK: createBadgeIcon('#0891b2', 'B'),
};

const FitBounds: React.FC<{ coords: [number, number][] }> = ({ coords }) => {
  const map = useMap();
  useEffect(() => {
    map.invalidateSize();
    if (coords.length > 0) {
      map.fitBounds(L.latLngBounds(coords), { padding: [45, 45] });
    }
  }, [coords, map]);
  return null;
};

export const RouteMap: React.FC<{ coordinates: [number, number][]; stops: Stop[] }> = ({
  coordinates,
  stops,
}) => {
  return (
    <div className="h-[440px] w-full rounded-xl overflow-hidden border border-slate-300 shadow-sm relative z-0">
      <MapContainer center={[39.8283, -98.5795]} zoom={4} className="h-full w-full">
      <TileLayer
          attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
          url="https://tile.openstreetmap.org/{z}/{x}/{y}.png"
        />
        {coordinates.length > 0 && (
          <>
            <Polyline positions={coordinates} pathOptions={{ color: '#2563eb', weight: 5, opacity: 0.85 }} />
            <FitBounds coords={coordinates} />
          </>
        )}
        {stops.map((stop, idx) => (
          <Marker key={idx} position={stop.coords} icon={ICONS[stop.type] || ICONS.REST}>
            <Popup>
              <div className="text-xs space-y-1 min-w-[180px]">
                <div className="font-bold text-slate-900">{stop.title}</div>
                <div className="font-semibold text-blue-700">{stop.location}</div>
                <div className="text-slate-500 font-mono">{stop.time}</div>
                <p className="text-slate-700 pt-1 border-t border-slate-100">{stop.details}</p>
              </div>
            </Popup>
          </Marker>
        ))}
      </MapContainer>
    </div>
  );
};