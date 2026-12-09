// Trip map (Leaflet + OpenStreetMap, no key). The page owns selection and writes.

import { useEffect, useRef } from "react";
import * as L from "leaflet";
import "leaflet/dist/leaflet.css";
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

/** Route geometry returned by the routing service, grouped by itinerary day. */
export interface TripMapRoute {
  /** 0-based day that owns this route geometry. */
  dayIndex: number;
  /** Optional per-leg key. A day can contain multiple independently routed legs. */
  legId?: string;
  /** Ordered latitude/longitude pairs, normalized at the API boundary. */
  coordinates: Array<[lat: number, lng: number]>;
}

export interface TripMapCandidate {
  destinationId: string;
  label: string;
  lat: number;
  lng: number;
}

/** Colours come from the shared day palette so the list and the map always agree. */
const FUZHOU_CENTER: L.LatLngExpression = [26.08, 119.3];

/**
 * Production serves this path through its own cached tile proxy. Keeping the
 * browser on the same origin avoids relying on a visitor being able to reach
 * OpenStreetMap's public tile hosts directly. A local/deployment-specific
 * source can still be supplied without another frontend change.
 */
const MAP_TILE_URL =
  import.meta.env.VITE_MAP_TILE_URL?.trim() || "/tiles/{z}/{x}/{y}.png";
const MAP_TILE_ATTRIBUTION =
  import.meta.env.VITE_MAP_TILE_ATTRIBUTION?.trim() ||
  '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors';

type MapCoordinate = [lat: number, lng: number];

/**
 * Keep the route meaningful when a routing provider is unavailable. A sampled
 * quadratic Bezier makes stop-to-stop fallback legs visibly different from a
 * road geometry without pretending to be turn-by-turn navigation.
 */
export function buildCurvedFallback(points: MapCoordinate[]): MapCoordinate[] {
  if (points.length < 2) return points;

  const curve: MapCoordinate[] = [points[0]];
  for (let index = 1; index < points.length; index += 1) {
    const start = points[index - 1];
    const end = points[index];
    const deltaLat = end[0] - start[0];
    const deltaLng = end[1] - start[1];
    const length = Math.hypot(deltaLat, deltaLng);
    if (length === 0) continue;

    // Alternate the bend so consecutive legs remain distinguishable.
    const side = index % 2 === 0 ? -1 : 1;
    const bend = Math.min(0.012, Math.max(0.002, length * 0.18)) * side;
    const control: MapCoordinate = [
      (start[0] + end[0]) / 2 - (deltaLng / length) * bend,
      (start[1] + end[1]) / 2 + (deltaLat / length) * bend,
    ];

    for (let step = 1; step <= 8; step += 1) {
      const t = step / 8;
      const inverse = 1 - t;
      curve.push([
        inverse * inverse * start[0] + 2 * inverse * t * control[0] + t * t * end[0],
        inverse * inverse * start[1] + 2 * inverse * t * control[1] + t * t * end[1],
      ]);
    }
  }
  return curve;
}

function hasRouteGeometry(route: MapCoordinate[]) {
  // Two points are the same direct segment the fallback replaces. A provider
  // geometry contains sampled intermediate points and may be rendered as-is.
  return route.length > 2;
}

interface TripMapProps {
  days: TripMapDay[];
  /** Real routing geometry. Direct point-to-point lines remain as a fallback. */
  routes?: TripMapRoute[];
  candidates?: TripMapCandidate[];
  /** `trip_places.id` of the highlighted stop, or null. */
  selectedPlaceId: number | null;
  onSelect: (placeId: number) => void;
  onAddCandidate?: (destinationId: string) => void;
  onDropDay?: (placeId: number, dayIndex: number) => void;
  onDropPosition?: (placeId: number, dayIndex: number, position: number) => void;
  editable?: boolean;
  label: string;
}

export function TripMap({
  days,
  routes = [],
  candidates = [],
  selectedPlaceId,
  onSelect,
  onAddCandidate,
  onDropDay,
  onDropPosition,
  editable = false,
  label,
}: TripMapProps) {
  const holderRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<L.Map | null>(null);
  const layerRef = useRef<L.LayerGroup | null>(null);
  const markersRef = useRef(new Map<number, L.Marker>());
  const onSelectRef = useRef(onSelect);
  onSelectRef.current = onSelect;
  const onAddCandidateRef = useRef(onAddCandidate);
  onAddCandidateRef.current = onAddCandidate;
  const onDropDayRef = useRef(onDropDay);
  onDropDayRef.current = onDropDay;
  const onDropPositionRef = useRef(onDropPosition);
  onDropPositionRef.current = onDropPosition;
  const dragPointerRef = useRef<{ x: number; y: number } | null>(null);

  // The map instance lives for the whole lifetime of the component; only the
  // marker/polyline layer is rebuilt when the plan changes.
  useEffect(() => {
    const holder = holderRef.current;
    if (!holder) return;
    const map = L.map(holder, {
      scrollWheelZoom: false,
      zoomControl: true,
      attributionControl: true,
    }).setView(FUZHOU_CENTER, 12);
    L.tileLayer(MAP_TILE_URL, {
      maxZoom: 18,
      attribution: MAP_TILE_ATTRIBUTION,
    }).addTo(map);
    layerRef.current = L.layerGroup().addTo(map);
    mapRef.current = map;
    const markers = markersRef.current;
    markers.clear();
    const trackPointer = (event: PointerEvent) => {
      dragPointerRef.current = { x: event.clientX, y: event.clientY };
    };
    document.addEventListener("pointermove", trackPointer);

    // The card is laid out after the first paint, so Leaflet's initial size is stale.
    const frame = requestAnimationFrame(() => map.invalidateSize());
    const observer =
      typeof ResizeObserver === "undefined"
        ? null
        : new ResizeObserver(() => map.invalidateSize());
    observer?.observe(holder);

    return () => {
      cancelAnimationFrame(frame);
      observer?.disconnect();
      document.removeEventListener("pointermove", trackPointer);
      map.remove();
      mapRef.current = null;
      layerRef.current = null;
      markers.clear();
    };
  }, []);

  useEffect(() => {
    const map = mapRef.current;
    const layer = layerRef.current;
    if (!map || !layer) return;
    layer.clearLayers();
    markersRef.current.clear();

    const bounds: L.LatLngExpression[] = [];
    for (const candidate of candidates) {
      bounds.push([candidate.lat, candidate.lng]);
      const marker = L.marker([candidate.lat, candidate.lng], {
        interactive: editable,
        icon: L.divIcon({
          className: "trip-map-candidate",
          html: '<span class="trip-map-candidate-pin">+</span>',
          iconSize: [26, 26],
          iconAnchor: [13, 13],
        }),
        title: candidate.label,
        keyboard: editable,
        riseOnHover: true,
      });
      marker.bindTooltip(candidate.label, {
        direction: "top",
        offset: [0, -30],
        className: "trip-map-tooltip",
      });
      if (editable) {
        marker.on("click", () =>
          onAddCandidateRef.current?.(candidate.destinationId),
        );
      }
      marker.addTo(layer);
    }
    for (const day of days) {
      const color = tripDayColor(day.dayIndex);
      const directLine = day.points.map((point): MapCoordinate => [
        point.lat,
        point.lng,
      ]);
      const fallback = buildCurvedFallback(directLine);
      const geometries = routes
        .filter(
          (route) =>
            route.dayIndex === day.dayIndex && hasRouteGeometry(route.coordinates),
        )
        .map((route) => route.coordinates);
      const lines = geometries.length > 0 ? geometries : [fallback];
      for (const line of lines) {
        bounds.push(...line);
        if (line.length < 2) continue;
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
          draggable: editable,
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
        if (editable) {
          marker.on("dragstart", () => {
            dragPointerRef.current = null;
            onSelectRef.current(point.placeId);
          });
          marker.on("dragend", () => {
            const pointer = dragPointerRef.current;
            const layout = holderRef.current?.closest(".trip-places-layout");
            const target =
              pointer &&
              Array.from(
                layout?.querySelectorAll<HTMLElement>(
                  "[data-trip-map-day]",
                ) ?? [],
              ).find((element) => {
                const rect = element.getBoundingClientRect();
                return (
                  pointer.x >= rect.left &&
                  pointer.x <= rect.right &&
                  pointer.y >= rect.top &&
                  pointer.y <= rect.bottom
                );
              });
            const dayIndex = target ? Number(target.dataset.tripMapDay) : NaN;
            const position = target?.dataset.tripMapPosition;
            marker.setLatLng([point.lat, point.lng]);
            if (!Number.isInteger(dayIndex)) return;
            if (position !== undefined) {
              const dropPosition = Number(position);
              if (
                Number.isInteger(dropPosition) &&
                (dayIndex !== point.dayIndex || dropPosition !== point.order - 1)
              ) {
                onDropPositionRef.current?.(
                  point.placeId,
                  dayIndex,
                  dropPosition,
                );
              }
            } else if (dayIndex !== point.dayIndex) {
              onDropDayRef.current?.(point.placeId, dayIndex);
            }
          });
        }
        marker.addTo(layer);
        markersRef.current.set(point.placeId, marker);
      }
    }

    if (bounds.length === 1) {
      map.setView(bounds[0], 14);
    } else if (bounds.length > 1) {
      map.fitBounds(L.latLngBounds(bounds), { padding: [40, 40], maxZoom: 14 });
    } else {
      map.setView(FUZHOU_CENTER, 12);
    }
  }, [candidates, days, editable, routes]);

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
  }, [days, selectedPlaceId]);

  return (
    <div
      className="trip-map"
      ref={holderRef}
      role="region"
      aria-label={label}
    />
  );
}
