// Trip map (Leaflet + OpenStreetMap, no key). The page owns selection and writes.

import { ArrowsInSimple, ArrowsOutSimple } from "@phosphor-icons/react";
import { useEffect, useRef, useState } from "react";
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

export interface TripMapCandidate {
  destinationId: string;
  label: string;
  lat: number;
  lng: number;
}

/** Colours come from the shared day palette so the list and the map always agree. */
const FUZHOU_CENTER: L.LatLngExpression = [26.08, 119.3];

interface TripMapProps {
  days: TripMapDay[];
  candidates?: TripMapCandidate[];
  /** `trip_places.id` of the highlighted stop, or null. */
  selectedPlaceId: number | null;
  onSelect: (placeId: number) => void;
  onAddCandidate?: (destinationId: string) => void;
  onDropDay?: (placeId: number, dayIndex: number) => void;
  onDropPosition?: (placeId: number, dayIndex: number, position: number) => void;
  editable?: boolean;
  label: string;
  enterFullscreenLabel: string;
  exitFullscreenLabel: string;
}

export function TripMap({
  days,
  candidates = [],
  selectedPlaceId,
  onSelect,
  onAddCandidate,
  onDropDay,
  onDropPosition,
  editable = false,
  label,
  enterFullscreenLabel,
  exitFullscreenLabel,
}: TripMapProps) {
  const frameRef = useRef<HTMLDivElement | null>(null);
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
    L.tileLayer(import.meta.env.VITE_TRIP_TILE_URL || "https://tile.openstreetmap.org/{z}/{x}/{y}.png", {
      maxZoom: 18,
      attribution:
        '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors',
    }).addTo(map);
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
    return () => document.removeEventListener("fullscreenchange", syncFullscreen);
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
  }, [candidates, days, editable]);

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
