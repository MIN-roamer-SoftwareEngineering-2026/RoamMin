import gcoord from "gcoord";
import type { ApiResponse } from "../types";
import { http, unwrap } from "./http";

export type TravelMode = "walking" | "driving" | "cycling" | "transit";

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
}

export interface RouteLeg {
  distanceMeters: number;
  durationSeconds: number;
  positions: Array<[lat: number, lng: number]>;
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
  };
}
