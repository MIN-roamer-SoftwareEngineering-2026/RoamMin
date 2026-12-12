import { distanceKm } from "../data/distance";

export const tripRouteModes = [
  "walk",
  "bike",
  "transit",
  "subway",
  "drive",
] as const;
export type TripRouteMode = (typeof tripRouteModes)[number];

const speedKmPerHour: Record<TripRouteMode, number> = {
  walk: 4.5,
  bike: 15,
  transit: 22,
  subway: 30,
  drive: 35,
};

interface LegStop {
  placeId: number;
  coords: Parameters<typeof distanceKm>[0];
}

export function isTripRouteMode(value: unknown): value is TripRouteMode {
  return tripRouteModes.some((mode) => mode === value);
}

export function tripRouteLegId(dayIndex: number, fromId: number, toId: number) {
  return `${dayIndex}:${fromId}:${toId}`;
}

export function createTripRouteLeg(
  dayIndex: number,
  from: LegStop,
  to: LegStop,
  overrides: Record<string, TripRouteMode>,
) {
  const id = tripRouteLegId(dayIndex, from.placeId, to.placeId);
  const km = distanceKm(from.coords, to.coords);
  const recommendedMode: TripRouteMode =
    km < 1.2 ? "walk" : km < 4 ? "bike" : km < 10 ? "transit" : "drive";
  const mode = overrides[id] ?? recommendedMode;
  const minutes =
    km === 0 ? 0 : Math.max(1, Math.round((km / speedKmPerHour[mode]) * 60));
  return { id, mode, recommendedMode, km, minutes };
}
