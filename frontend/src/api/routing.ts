import gcoord from "gcoord";
import type { ApiResponse } from "../types";
import { http, unwrap } from "./http";

export type TravelMode =
  "walking" | "driving" | "cycling" | "transit" | "subway";

export interface RoutingStop {
  lat: number;
  lng: number;
}

export interface RouteLegRequest {
  dayIndex: number;
  mode: TravelMode;
  stops: [RoutingStop, RoutingStop];
}

interface RouteLegResponse {
  dayIndex: number;
  distanceMeters: number;
  durationSeconds: number;
  coordinateSystem: "GCJ-02" | "WGS84";
  coordinates: Array<[lng: number, lat: number]>;
  segments?: Array<{
    kind: "walk" | "bus" | "subway";
    line: string | null;
    from: string | null;
    to: string | null;
    stops: number;
  }>;
  preview?: boolean;
}

/** One bus or subway ride of a public transport leg, e.g. 52路 from 南门兜. */
export interface TransitRide {
  kind: "bus" | "subway";
  line: string;
  from: string | null;
  to: string | null;
  stops: number;
}

export interface RouteLeg {
  distanceMeters: number;
  durationSeconds: number;
  positions: Array<[lat: number, lng: number]>;
  /** Rides with a line name; empty for walking, driving, cycling and previews. */
  rides: TransitRide[];
  /** True when public transport only borrowed a road geometry and an estimate. */
  preview: boolean;
}

export async function requestRouteLeg(
  request: RouteLegRequest,
  signal?: AbortSignal,
): Promise<RouteLeg> {
  const route = await unwrap(
    http.post<ApiResponse<RouteLegResponse>>("/routes", request, {
      signal,
      timeout: 12000,
    }),
  );

  if (
    route.dayIndex !== request.dayIndex ||
    (route.coordinateSystem !== "GCJ-02" &&
      route.coordinateSystem !== "WGS84") ||
    !Array.isArray(route.coordinates) ||
    route.coordinates.length < 2 ||
    route.coordinates.some(
      ([lng, lat]) => !Number.isFinite(lng) || !Number.isFinite(lat),
    ) ||
    !Number.isFinite(route.distanceMeters) ||
    !Number.isFinite(route.durationSeconds)
  ) {
    throw new Error("路线接口返回的数据不完整");
  }

  const positions = route.coordinates.map(([lng, lat]): [number, number] => {
    if (route.coordinateSystem === "WGS84") {
      return [lat, lng];
    }
    const [mapLng, mapLat] = gcoord.transform(
      [lng, lat],
      gcoord.GCJ02,
      gcoord.WGS84,
    );
    return [mapLat, mapLng];
  });

  return {
    distanceMeters: route.distanceMeters,
    durationSeconds: route.durationSeconds,
    positions,
    rides: (route.segments ?? []).flatMap((segment): TransitRide[] =>
      (segment.kind === "bus" || segment.kind === "subway") && segment.line
        ? [
            {
              kind: segment.kind,
              line: segment.line,
              from: segment.from,
              to: segment.to,
              stops: segment.stops,
            },
          ]
        : [],
    ),
    preview: route.preview === true,
  };
}
