import type { TripMapRoute } from "../components/TripMap";
import type { ApiResponse } from "../types";
import { http, unwrap } from "./http";

export type TravelMode = "driving" | "walking" | "cycling" | "transit";

export interface RoutingStop {
  lat: number;
  lng: number;
}

export interface RoutingRequest {
  dayIndex: number;
  mode: TravelMode;
  stops: RoutingStop[];
}

interface RoutingResponse {
  dayIndex: number;
  /** GeoJSON ordering: [longitude, latitude]. */
  coordinates: Array<[lng: number, lat: number]>;
}

/**
 * Fetches and normalizes backend route geometry before Leaflet receives it.
 * The shared HTTP client provides the API prefix and current login token.
 */
export async function requestTripRoute(
  request: RoutingRequest,
  signal?: AbortSignal,
): Promise<TripMapRoute | null> {
  if (request.stops.length < 2) return null;

  const payload = await unwrap<RoutingResponse>(
    http.post<ApiResponse<RoutingResponse>>("/routes", request, { signal }),
  );
  if (
    payload.dayIndex !== request.dayIndex ||
    !Array.isArray(payload.coordinates) ||
    payload.coordinates.some(
      (point) =>
        !Array.isArray(point) ||
        point.length !== 2 ||
        !Number.isFinite(point[0]) ||
        !Number.isFinite(point[1]),
    )
  ) {
    throw new Error("Route service returned invalid geometry");
  }

  return {
    dayIndex: payload.dayIndex,
    coordinates: payload.coordinates.map(([lng, lat]) => [lat, lng]),
  };
}
