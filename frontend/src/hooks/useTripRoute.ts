// Derives the drawable route of a trip (ordered stops, legs, routed geometry)
// from the plan owned by useTripPlaces. The detail page and the My Trips
// preview both read it, so the two maps always show the same route.

import { useEffect, useMemo, useState } from "react";
import { useTranslation } from "react-i18next";
import {
  requestRouteLeg,
  type RouteLeg,
  type TravelMode,
} from "../api/routing";
import type { TripMapDay, TripMapRoute } from "../components/TripMap";
import {
  createTripRouteLeg,
  isTripRouteMode,
  type TripRouteMode,
} from "../components/trip-route-legs";
import { DESTINATION_SAMPLES } from "../data/destinations";
import { distanceKm, formatDistance } from "../data/distance";
import type { TripPlaceDay } from "../types";

export interface RouteRow {
  placeId: number;
  order: number;
  name: string;
  district: string | null;
  coords: { lat: number; lng: number } | null;
}

export interface RouteDay {
  dayIndex: number;
  rows: RouteRow[];
  /** Straight-line total for the day, null when fewer than two stops have coordinates. */
  km: number | null;
}

interface RoutingLeg {
  cacheKey: string;
  legId: string;
  dayIndex: number;
  mode: TravelMode;
  uiMode: TripRouteMode;
  km: number;
  minutes: number;
  stops: [{ lat: number; lng: number }, { lat: number; lng: number }];
}

export const legModeLabels = {
  walk: "tripRouteWalk",
  bike: "tripRouteBike",
  transit: "tripRouteTransit",
  subway: "tripRouteSubway",
  drive: "tripRouteDrive",
} as const;

const routingModeByLegMode: Record<TripRouteMode, TravelMode> = {
  walk: "walking",
  bike: "cycling",
  transit: "transit",
  subway: "subway",
  drive: "driving",
};

// Shared across pages: a leg routed for the My Trips preview is reused when
// the detail page opens, and the other way round.
const routeCache = new Map<string, RouteLeg>();

const legModeKey = (tripId: number) => `roammin:trip:${tripId}:leg-modes`;

function readLegModes(tripId: number): Record<string, TripRouteMode> {
  try {
    const saved = JSON.parse(localStorage.getItem(legModeKey(tripId)) ?? "{}");
    return Object.fromEntries(
      Object.entries(saved ?? {}).filter(
        (entry): entry is [string, TripRouteMode] => isTripRouteMode(entry[1]),
      ),
    );
  } catch {
    return {};
  }
}

export function buildRouteDays(
  days: TripPlaceDay[],
  language: "zh" | "en",
): RouteDay[] {
  const samples = new Map(DESTINATION_SAMPLES.map((item) => [item.id, item]));
  return days
    .map((day) => {
      const rows = [...day.places]
        .sort((a, b) => a.sortOrder - b.sortOrder || a.id - b.id)
        .map((place, index): RouteRow => {
          const sample = samples.get(place.destinationId);
          return {
            placeId: place.id,
            order: index + 1,
            name: sample ? sample.name[language] : place.destinationId,
            district: sample ? sample.district[language] : null,
            coords: sample ? sample.coords : null,
          };
        });
      let km: number | null = null;
      for (let index = 1; index < rows.length; index += 1) {
        const from = rows[index - 1].coords;
        const to = rows[index].coords;
        if (from && to) km = (km ?? 0) + distanceKm(from, to);
      }
      return { dayIndex: day.dayIndex, rows, km };
    })
    .filter((day) => day.rows.length > 0)
    .sort((a, b) => a.dayIndex - b.dayIndex);
}

export function useTripRoute(tripId: number, days: TripPlaceDay[]) {
  const { t, i18n } = useTranslation();
  const language = i18n.resolvedLanguage === "en" ? "en" : "zh";
  const [legModes, setLegModes] = useState(() => readLegModes(tripId));
  const [routeResults, setRouteResults] = useState<Record<string, RouteLeg>>(
    () => Object.fromEntries(routeCache),
  );

  function changeLegMode(legId: string, mode: TripRouteMode) {
    const next = { ...legModes, [legId]: mode };
    setLegModes(next);
    try {
      localStorage.setItem(legModeKey(tripId), JSON.stringify(next));
    } catch {
      // Keep the selection for this view if storage is unavailable.
    }
  }

  const routeDays = useMemo(
    () => buildRouteDays(days, language),
    [days, language],
  );

  const routingLegs = useMemo<RoutingLeg[]>(() => {
    const legs: RoutingLeg[] = [];
    for (const day of routeDays) {
      for (let index = 1; index < day.rows.length; index += 1) {
        const from = day.rows[index - 1];
        const to = day.rows[index];
        if (!from.coords || !to.coords) continue;
        const leg = createTripRouteLeg(
          day.dayIndex,
          { placeId: from.placeId, coords: from.coords },
          { placeId: to.placeId, coords: to.coords },
          legModes,
        );
        const mode = routingModeByLegMode[leg.mode];
        legs.push({
          cacheKey: `${tripId}:${leg.id}:${mode}:${from.coords.lat}:${from.coords.lng}:${to.coords.lat}:${to.coords.lng}`,
          legId: leg.id,
          dayIndex: day.dayIndex,
          mode,
          uiMode: leg.mode,
          km: leg.km,
          minutes: leg.minutes,
          stops: [from.coords, to.coords],
        });
      }
    }
    return legs;
  }, [legModes, routeDays, tripId]);

  useEffect(() => {
    const controller = new AbortController();
    for (const leg of routingLegs) {
      if (routeCache.has(leg.cacheKey)) continue;
      void requestRouteLeg(
        { dayIndex: leg.dayIndex, mode: leg.mode, stops: leg.stops },
        controller.signal,
      )
        .then((result) => {
          if (controller.signal.aborted) return;
          routeCache.set(leg.cacheKey, result);
          setRouteResults((previous) => ({
            ...previous,
            [leg.cacheKey]: result,
          }));
        })
        .catch(() => {
          // Estimates and the curved preview remain available on failure.
        });
    }
    return () => controller.abort();
  }, [routingLegs]);

  const legSummaries = useMemo(
    () =>
      new Map(
        routingLegs.map((leg) => {
          const resolved = routeResults[leg.cacheKey];
          const km = resolved ? resolved.distanceMeters / 1000 : leg.km;
          const minutes = resolved
            ? Math.ceil(resolved.durationSeconds / 60)
            : leg.minutes;
          return [leg.legId, { leg, resolved, km, minutes }] as const;
        }),
      ),
    [routingLegs, routeResults],
  );

  const mapRoutes = useMemo<TripMapRoute[]>(
    () =>
      [...legSummaries.values()].map(({ leg, resolved, km, minutes }) => ({
        dayIndex: leg.dayIndex,
        legId: leg.legId,
        mode: leg.uiMode,
        coordinates: resolved?.positions ?? [],
        caption: t("tripMapLegCaption", {
          // Bus and subway legs name their lines, e.g. "52路 → 地铁1号线".
          mode: resolved?.rides.length
            ? resolved.rides.map((ride) => ride.line).join(" → ")
            : t(legModeLabels[leg.uiMode]),
          km: formatDistance(km),
          minutes,
        }),
      })),
    [legSummaries, t],
  );

  const mapDays = useMemo<TripMapDay[]>(
    () =>
      routeDays
        .map((day) => ({
          dayIndex: day.dayIndex,
          points: day.rows.flatMap((row) =>
            row.coords
              ? [
                  {
                    placeId: row.placeId,
                    dayIndex: day.dayIndex,
                    order: row.order,
                    label: row.name,
                    lat: row.coords.lat,
                    lng: row.coords.lng,
                  },
                ]
              : [],
          ),
        }))
        .filter((day) => day.points.length > 0),
    [routeDays],
  );

  function dayTotals(dayIndex: number) {
    let km = 0;
    let minutes = 0;
    let legs = 0;
    for (const item of legSummaries.values()) {
      if (item.leg.dayIndex !== dayIndex) continue;
      km += item.km;
      minutes += item.minutes;
      legs += 1;
    }
    return legs === 0 ? null : { km, minutes };
  }

  return {
    language,
    legModes,
    changeLegMode,
    routeDays,
    legSummaries,
    mapRoutes,
    mapDays,
    dayTotals,
  };
}
