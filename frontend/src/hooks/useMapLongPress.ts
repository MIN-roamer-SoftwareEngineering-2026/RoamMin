import { useEffect, type RefObject } from "react";
import type { LatLng, Map } from "leaflet";

const HOLD_MS = 550;
const MOVE_THRESHOLD = 8;
const CONTROL_SELECTOR =
  ".leaflet-control, .leaflet-popup, .leaflet-marker-icon";

export function useMapLongPress(
  mapRef: RefObject<Map>,
  onLongPress: (point: LatLng) => void,
) {
  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;
    const container = map.getContainer();
    let press: { id: number; x: number; y: number; timer: number } | null =
      null;
    let suppressClick = false;

    function cancelPress() {
      if (press) window.clearTimeout(press.timer);
      press = null;
    }

    const beginPress = (event: PointerEvent) => {
      cancelPress();
      suppressClick = false;
      if (
        !event.isPrimary ||
        event.button !== 0 ||
        (event.target instanceof Element &&
          event.target.closest(CONTROL_SELECTOR))
      )
        return;

      const point = map.mouseEventToLatLng(event);
      press = {
        id: event.pointerId,
        x: event.clientX,
        y: event.clientY,
        timer: window.setTimeout(() => {
          press = null;
          suppressClick = true;
          onLongPress(point);
        }, HOLD_MS),
      };
    };

    function trackMovement(event: PointerEvent) {
      if (
        press?.id === event.pointerId &&
        Math.hypot(event.clientX - press.x, event.clientY - press.y) >
          MOVE_THRESHOLD
      )
        cancelPress();
    }

    function finishPress(event: PointerEvent) {
      if (press?.id === event.pointerId) cancelPress();
    }

    function preventReleaseClick(event: MouseEvent) {
      if (!suppressClick) return;
      suppressClick = false;
      event.preventDefault();
      event.stopImmediatePropagation();
    }

    container.addEventListener("pointerdown", beginPress);
    container.addEventListener("click", preventReleaseClick, true);
    window.addEventListener("pointermove", trackMovement, true);
    window.addEventListener("pointerup", finishPress, true);
    window.addEventListener("pointercancel", finishPress, true);
    window.addEventListener("blur", cancelPress);
    map.on("dragstart zoomstart", cancelPress);
    return () => {
      cancelPress();
      container.removeEventListener("pointerdown", beginPress);
      container.removeEventListener("click", preventReleaseClick, true);
      window.removeEventListener("pointermove", trackMovement, true);
      window.removeEventListener("pointerup", finishPress, true);
      window.removeEventListener("pointercancel", finishPress, true);
      window.removeEventListener("blur", cancelPress);
      map.off("dragstart zoomstart", cancelPress);
    };
  }, [mapRef, onLongPress]);
}
