import { useEffect, useRef } from "react";
import * as L from "leaflet";
import "leaflet/dist/leaflet.css";

export const FUZHOU_CENTER: L.LatLngExpression = [26.08, 119.3];

export function useLeafletTripMap(scrollWheelZoom = false) {
  const holderRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<L.Map | null>(null);

  useEffect(() => {
    const holder = holderRef.current;
    if (!holder) return;
    const map = L.map(holder, { scrollWheelZoom }).setView(FUZHOU_CENTER, 12);
    L.tileLayer("https://tile.openstreetmap.org/{z}/{x}/{y}.png", {
      maxZoom: 18,
      attribution:
        '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors',
    }).addTo(map);
    mapRef.current = map;

    const frame = requestAnimationFrame(() => map.invalidateSize());
    const observer =
      typeof ResizeObserver === "undefined"
        ? null
        : new ResizeObserver(() => map.invalidateSize());
    observer?.observe(holder);

    return () => {
      cancelAnimationFrame(frame);
      observer?.disconnect();
      map.remove();
      mapRef.current = null;
    };
  }, [scrollWheelZoom]);

  return { holderRef, mapRef };
}
