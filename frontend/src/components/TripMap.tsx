// Trip map (Leaflet + OpenStreetMap, no key). The page owns selection and writes.

import { ArrowsInSimple, ArrowsOutSimple } from "@phosphor-icons/react";
import { useEffect, useRef, useState } from "react";
import * as L from "leaflet";
import "leaflet/dist/leaflet.css";
import { tripDayColor } from "./trip-map-palette";
import { tripRouteLegId, type TripRouteMode } from "./trip-route-legs";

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
  /** Per-leg key. A day can contain multiple independently routed legs. */
  legId: string;
  mode: TripRouteMode;
  /** Ordered latitude/longitude pairs, normalized at the API boundary. */
  coordinates: Array<[lat: number, lng: number]>;
  /** Short distance/time caption drawn beside the leg, e.g. "Walk 1.2 km · 15 min". */
  caption?: string;
}

export interface TripMapCandidate {
  destinationId: string;
  label: string;
  lat: number;
  lng: number;
}

/** Colours come from the shared day palette so the list and the map always agree. */
const FUZHOU_CENTER: L.LatLngExpression = [26.08, 119.3];

type MapCoordinate = [lat: number, lng: number];

/**
 * Keep the route meaningful when a routing provider is unavailable. A sampled
 * quadratic Bezier makes stop-to-stop fallback legs visibly different from a
 * road geometry without pretending to be turn-by-turn navigation.
 */
export function buildCurvedFallback(
  points: MapCoordinate[],
  mode: TripRouteMode = "walk",
): MapCoordinate[] {
  if (points.length < 2) return points;

  const curve: MapCoordinate[] = [points[0]];
  for (let index = 1; index < points.length; index += 1) {
    const start = points[index - 1];
    const end = points[index];
    const deltaLat = end[0] - start[0];
    const deltaLng = end[1] - start[1];
    const length = Math.hypot(deltaLat, deltaLng);
    if (length === 0) continue;

    // Use the selected mode to vary the preview bend.
    const bendByMode = {
      walk: 0.18,
      bike: -0.22,
      transit: 0.3,
      subway: -0.26,
      drive: -0.15,
    };
    const bend =
      Math.sign(bendByMode[mode]) *
      Math.min(0.012, length * Math.abs(bendByMode[mode]));
    const control: MapCoordinate = [
      (start[0] + end[0]) / 2 - (deltaLng / length) * bend,
      (start[1] + end[1]) / 2 + (deltaLat / length) * bend,
    ];

    for (let step = 1; step <= 8; step += 1) {
      const t = step / 8;
      const inverse = 1 - t;
      curve.push([
        inverse * inverse * start[0] +
          2 * inverse * t * control[0] +
          t * t * end[0],
        inverse * inverse * start[1] +
          2 * inverse * t * control[1] +
          t * t * end[1],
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

/** Point halfway along the line by length; road geometry samples are uneven. */
function midpointAlong(line: MapCoordinate[]): MapCoordinate {
  const lengths = line
    .slice(1)
    .map((point, index) =>
      Math.hypot(point[0] - line[index][0], point[1] - line[index][1]),
    );
  let remaining = lengths.reduce((sum, value) => sum + value, 0) / 2;
  for (let index = 0; index < lengths.length; index += 1) {
    if (remaining <= lengths[index] && lengths[index] > 0) {
      const t = remaining / lengths[index];
      const [a, b] = [line[index], line[index + 1]];
      return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t];
    }
    remaining -= lengths[index];
  }
  return line[Math.floor(line.length / 2)];
}

function escapeHtml(value: string) {
  return value.replace(
    /[&<>"']/g,
    (char) =>
      ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[
        char
      ] ?? char,
  );
}

interface TripMapProps {
  routes?: TripMapRoute[];
  days: TripMapDay[];
  candidates?: TripMapCandidate[];
  /** `trip_places.id` of the highlighted stop, or null. */
  selectedPlaceId: number | null;
  onSelect: (placeId: number) => void;
  onAddCandidate?: (destinationId: string) => void;
  onDropDay?: (placeId: number, dayIndex: number) => void;
  onDropPosition?: (
    placeId: number,
    dayIndex: number,
    position: number,
  ) => void;
  editable?: boolean;
  /** Show only this day and zoom to street level; null shows every day. */
  focusDayIndex?: number | null;
  label: string;
  enterFullscreenLabel: string;
  exitFullscreenLabel: string;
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
  focusDayIndex = null,
  label,
  enterFullscreenLabel,
  exitFullscreenLabel,
}: TripMapProps) {
  const frameRef = useRef<HTMLDivElement | null>(null);
  const holderRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<L.Map | null>(null);
  const layerRef = useRef<L.LayerGroup | null>(null);
  const markersRef = useRef(new Map<number, L.Marker>());
  const routeLinesRef = useRef<Array<{ dayIndex: number; line: L.Polyline }>>(
    [],
  );
  const onSelectRef = useRef(onSelect);
  onSelectRef.current = onSelect;
  const onAddCandidateRef = useRef(onAddCandidate);
  onAddCandidateRef.current = onAddCandidate;
  const onDropDayRef = useRef(onDropDay);
  onDropDayRef.current = onDropDay;
  const onDropPositionRef = useRef(onDropPosition);
  onDropPositionRef.current = onDropPosition;
  const dragPointerRef = useRef<{ x: number; y: number } | null>(null);
  const [isFullscreen, setIsFullscreen] = useState(false);

  const toggleFullscreen = async () => {
    const frame = frameRef.current;
    if (!frame) return;
    if (document.fullscreenElement === frame) {
      await document.exitFullscreen();
    } else {
      await frame.requestFullscreen();
    }
  };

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
    L.tileLayer(
      import.meta.env.VITE_TRIP_TILE_URL?.trim() ||
        import.meta.env.VITE_MAP_TILE_URL?.trim() ||
        (import.meta.env.PROD
          ? "/tiles/{z}/{x}/{y}.png"
          : "https://tile.openstreetmap.org/{z}/{x}/{y}.png"),
      {
        maxZoom: 18,
        attribution:
          import.meta.env.VITE_MAP_TILE_ATTRIBUTION?.trim() ||
          '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors',
      },
    ).addTo(map);
    layerRef.current = L.layerGroup().addTo(map);
    mapRef.current = map;
    const markers = markersRef.current;
    markers.clear();
    const trackPointer = (event: PointerEvent) => {
      dragPointerRef.current = { x: event.clientX, y: event.clientY };
    };
    const enableWheelZoom = () => map.scrollWheelZoom.enable();
    const disableWheelZoom = () => map.scrollWheelZoom.disable();
    document.addEventListener("pointermove", trackPointer);
    holder.addEventListener("pointerdown", enableWheelZoom);
    holder.addEventListener("mouseleave", disableWheelZoom);
    holder.addEventListener("blur", disableWheelZoom);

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
      holder.removeEventListener("pointerdown", enableWheelZoom);
      holder.removeEventListener("mouseleave", disableWheelZoom);
      holder.removeEventListener("blur", disableWheelZoom);
      map.remove();
      mapRef.current = null;
      layerRef.current = null;
      markers.clear();
    };
  }, []);

  useEffect(() => {
    const syncFullscreen = () => {
      const fullscreen = document.fullscreenElement === frameRef.current;
      setIsFullscreen(fullscreen);
      requestAnimationFrame(() => mapRef.current?.invalidateSize());
    };
    document.addEventListener("fullscreenchange", syncFullscreen);
    return () =>
      document.removeEventListener("fullscreenchange", syncFullscreen);
  }, []);

  useEffect(() => {
    const map = mapRef.current;
    const layer = layerRef.current;
    if (!map || !layer) return;
    layer.clearLayers();
    markersRef.current.clear();
    routeLinesRef.current = [];

    const bounds: L.LatLngExpression[] = [];
    const focused = focusDayIndex !== null;
    const visibleDays = focused
      ? days.filter((day) => day.dayIndex === focusDayIndex)
      : days;
    for (const candidate of candidates) {
      if (!focused) bounds.push([candidate.lat, candidate.lng]);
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
    for (const day of visibleDays) {
      const color = tripDayColor(day.dayIndex);
      for (const point of day.points) bounds.push([point.lat, point.lng]);
      for (let index = 1; index < day.points.length; index += 1) {
        const from = day.points[index - 1];
        const to = day.points[index];
        if (to.order !== from.order + 1) continue;
        const legId = tripRouteLegId(day.dayIndex, from.placeId, to.placeId);
        const route = routes.find((item) => item.legId === legId);
        const mode = route?.mode ?? "walk";
        const line =
          route && hasRouteGeometry(route.coordinates)
            ? route.coordinates
            : buildCurvedFallback(
                [
                  [from.lat, from.lng],
                  [to.lat, to.lng],
                ],
                mode,
              );
        if (line.length < 2) continue;
        for (const position of line) bounds.push(position);
        const dashArray = {
          walk: "3 7",
          bike: "9 5",
          transit: "13 5 3 5",
          subway: "16 4",
          drive: undefined,
        }[mode];
        const polyline = L.polyline(line, {
          color,
          dashArray,
          weight: 4,
          opacity: 0.85,
          lineCap: "round",
          lineJoin: "round",
        }).addTo(layer);
        routeLinesRef.current.push({ dayIndex: day.dayIndex, line: polyline });
        if (route?.caption) {
          L.marker(midpointAlong(line), {
            interactive: false,
            keyboard: false,
            // Stop pins stay readable when a short leg puts its caption near them.
            zIndexOffset: -1000,
            icon: L.divIcon({
              className: "trip-map-leg",
              html: `<span class="trip-map-leg-label" style="--pin-color:${color}">${escapeHtml(route.caption)}</span>`,
              iconSize: [0, 0],
            }),
          }).addTo(layer);
        }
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
                layout?.querySelectorAll<HTMLElement>("[data-trip-map-day]") ??
                  [],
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
                (dayIndex !== point.dayIndex ||
                  dropPosition !== point.order - 1)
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
      map.setView(bounds[0], focused ? 16 : 14);
    } else if (bounds.length > 1) {
      // A single day is read at street level; the overview stays at city level.
      map.fitBounds(L.latLngBounds(bounds), {
        padding: [48, 48],
        maxZoom: focused ? 17 : 14,
      });
    } else {
      map.setView(FUZHOU_CENTER, 12);
    }
  }, [candidates, days, editable, focusDayIndex, routes]);

  useEffect(() => {
    const map = mapRef.current;
    const selectedDay = days.find((day) =>
      day.points.some((point) => point.placeId === selectedPlaceId),
    );
    for (const route of routeLinesRef.current) {
      const highlighted =
        !selectedDay || selectedDay.dayIndex === route.dayIndex;
      route.line.setStyle({ opacity: highlighted ? 0.85 : 0.3 });
    }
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
  }, [days, routes, selectedPlaceId]);

  return (
    <div className="trip-map-frame" ref={frameRef}>
      <div
        className="trip-map"
        ref={holderRef}
        role="region"
        aria-label={label}
        tabIndex={0}
      />
      <button
        className="trip-map-expand"
        type="button"
        onClick={() => void toggleFullscreen()}
        aria-label={isFullscreen ? exitFullscreenLabel : enterFullscreenLabel}
        title={isFullscreen ? exitFullscreenLabel : enterFullscreenLabel}
      >
        {isFullscreen ? (
          <ArrowsInSimple size={18} aria-hidden="true" />
        ) : (
          <ArrowsOutSimple size={18} aria-hidden="true" />
        )}
      </button>
    </div>
  );
}
