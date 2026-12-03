// Trip map (Leaflet + OpenStreetMap, no key). Read-only by design:
// it draws what the places API returned and reports clicks back to the page,
// it never creates, moves or deletes a stop. Editing lives in the plan editor (#63).

import { useEffect, useRef } from "react";
import * as L from "leaflet";
import { FUZHOU_CENTER, useLeafletTripMap } from "../hooks/useLeafletTripMap";
import { tripDayColor } from "./trip-map-palette";

export interface TripMapPoint {
  /** `trip_places.id`, used as the selection key shared with the route list. */
  placeId: number;
  /** 0-based day, only used for the colour. */
  dayIndex: number;
  /** 1-based position inside its day. */
  order: number;
  label: string;
  lat: number;
  lng: number;
}

export interface TripMapDay {
  dayIndex: number;
  points: TripMapPoint[];
}

interface TripMapProps {
  days: TripMapDay[];
  /** `trip_places.id` of the highlighted stop, or null. */
  selectedPlaceId: number | null;
  onSelect: (placeId: number) => void;
  label: string;
}

export function TripMap({
  days,
  selectedPlaceId,
  onSelect,
  label,
}: TripMapProps) {
  const { holderRef, mapRef } = useLeafletTripMap();
  const markersRef = useRef(new Map<number, L.Marker>());
  const onSelectRef = useRef(onSelect);
  onSelectRef.current = onSelect;

  // Rebuild the drawing layer when the plan changes without replacing the map.
  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;
    const layer = L.layerGroup().addTo(map);
    const markers = markersRef.current;

    const bounds: L.LatLngExpression[] = [];
    for (const day of days) {
      const color = tripDayColor(day.dayIndex);
      const line = day.points.map((point): [number, number] => [
        point.lat,
        point.lng,
      ]);
      bounds.push(...line);
      if (line.length > 1) {
        L.polyline(line, {
          color,
          weight: 4,
          opacity: 0.85,
          lineCap: "round",
          lineJoin: "round",
        }).addTo(layer);
      }
      for (const point of day.points) {
        const marker = L.marker([point.lat, point.lng], {
          icon: L.divIcon({
            className: "trip-map-marker",
            html: `<span class="trip-map-pin" style="--pin-color:${color}">${point.order}</span>`,
            iconSize: [26, 26],
            iconAnchor: [13, 13],
          }),
          title: point.label,
          keyboard: true,
          riseOnHover: true,
        });
        marker.bindTooltip(point.label, {
          direction: "top",
          offset: [0, -30],
          className: "trip-map-tooltip",
        });
        marker.on("click", () => onSelectRef.current(point.placeId));
        marker.addTo(layer);
        markers.set(point.placeId, marker);
      }
    }

    if (bounds.length === 1) {
      map.setView(bounds[0], 14);
    } else if (bounds.length > 1) {
      map.fitBounds(L.latLngBounds(bounds), { padding: [40, 40], maxZoom: 14 });
    } else {
      map.setView(FUZHOU_CENTER, 12);
    }
    return () => {
      layer.remove();
      markers.clear();
    };
  }, [days, mapRef]);

  useEffect(() => {
    const map = mapRef.current;
    markersRef.current.forEach((marker, placeId) => {
      marker
        .getElement()
        ?.classList.toggle("is-selected", placeId === selectedPlaceId);
    });
    if (!map || selectedPlaceId === null) return;
    const marker = markersRef.current.get(selectedPlaceId);
    if (!marker) return;
    marker.openTooltip();
    if (!map.getBounds().pad(-0.15).contains(marker.getLatLng())) {
      map.panTo(marker.getLatLng());
    }
  }, [days, mapRef, selectedPlaceId]);

  return (
    <div
      className="trip-map"
      ref={holderRef}
      role="region"
      aria-label={label}
    />
  );
}
