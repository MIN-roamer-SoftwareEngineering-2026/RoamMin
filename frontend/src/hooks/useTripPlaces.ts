// Single owner of the trip-places state (Beta, 12/03).
//
// Both the map (Team C) and the plan editor (#63, Wang Jingling) read and write
// through this hook, so there is exactly one copy of the plan in the page and
// one place where a write happens. Components must not call
// `socialApi.tripPlace*` directly - see docs/TRIP_PLAN_STATE.md.

import { useCallback, useEffect, useRef, useState } from "react";
import { socialApi } from "../api/social";
import type { TripPlace, TripPlaceDay } from "../types";

export interface TripPlacesController {
  days: TripPlaceDay[];
  loading: boolean;
  failed: boolean;
  /** A write is in flight; disable the controls instead of queueing more. */
  busy: boolean;
  /** Appends a destination to the end of the given day. */
  add: (destinationId: string, dayIndex: number) => Promise<boolean>;
  /**
   * Moves a stop to `position` inside `dayIndex`, rewriting the affected
   * `sortOrder` values so the day stays 0..n-1 with no gaps.
   */
  moveTo: (placeId: number, dayIndex: number, position: number) => Promise<boolean>;
  remove: (placeId: number) => Promise<boolean>;
  reload: () => void;
}

/**
 * Writes a whole plan into a trip that has no stops yet, e.g. a freshly
 * created trip saved from the AI route planner. `days[d]` lists destination
 * IDs in visiting order for day index `d`. Writes run one at a time so the
 * per-day `sortOrder` stays 0..n-1.
 */
export async function seedTripPlaces(tripId: number, days: string[][]) {
  for (let dayIndex = 0; dayIndex < days.length; dayIndex += 1) {
    const stops = days[dayIndex];
    for (let sortOrder = 0; sortOrder < stops.length; sortOrder += 1) {
      await socialApi.addTripPlace(tripId, {
        destinationId: stops[sortOrder],
        dayIndex,
        sortOrder,
      });
    }
  }
}

export function useTripPlaces(tripId: number | null): TripPlacesController {
  const [days, setDays] = useState<TripPlaceDay[]>([]);
  const [loading, setLoading] = useState(tripId !== null);
  const [failed, setFailed] = useState(false);
  const [busy, setBusy] = useState(false);
  const [attempt, setAttempt] = useState(0);
  // Mutations read the freshest plan without being re-created on every change.
  const daysRef = useRef<TripPlaceDay[]>([]);
  // A mutation invalidates any older load before React starts the next effect.
  // This closes the window where an initial empty GET resolves after a successful
  // POST and overwrites the newly reloaded plan.
  const loadGenerationRef = useRef(0);
  daysRef.current = days;

  useEffect(() => {
    if (tripId === null) {
      setLoading(false);
      return;
    }
    let active = true;
    const generation = ++loadGenerationRef.current;
    setLoading(true);
    socialApi
      .tripPlaces(tripId)
      .then((next) => {
        if (!active || generation !== loadGenerationRef.current) return;
        setDays(next);
        setFailed(false);
      })
      .catch(() => {
        if (!active || generation !== loadGenerationRef.current) return;
        setDays([]);
        setFailed(true);
      })
      .finally(() => {
        if (active && generation === loadGenerationRef.current) {
          setLoading(false);
        }
      });
    return () => {
      active = false;
    };
  }, [tripId, attempt]);

  const reload = useCallback(() => {
    loadGenerationRef.current += 1;
    setAttempt((value) => value + 1);
  }, []);

  const add = useCallback(
    async (destinationId: string, dayIndex: number) => {
      if (tripId === null) return false;
      const day = daysRef.current.find((item) => item.dayIndex === dayIndex);
      const nextOrder = day
        ? day.places.reduce((max, place) => Math.max(max, place.sortOrder + 1), 0)
        : 0;
      setBusy(true);
      try {
        const created = await socialApi.addTripPlace(tripId, {
          destinationId,
          dayIndex,
          sortOrder: nextOrder,
        });
        loadGenerationRef.current += 1;
        // Commit the persisted row immediately so the route list and map do
        // not wait for a separate async reload before rendering the new stop.
        setDays((current) => {
          const existingDay = current.find((item) => item.dayIndex === dayIndex);
          if (existingDay) {
            return current.map((item) =>
              item.dayIndex === dayIndex
                ? { ...item, places: [...item.places, created] }
                : item,
            );
          }

          return [...current, { dayIndex, places: [created] }].sort(
            (left, right) => left.dayIndex - right.dayIndex,
          );
        });
        setFailed(false);
        setLoading(false);
        return true;
      } catch {
        return false;
      } finally {
        setBusy(false);
      }
    },
    [tripId],
  );

  const moveTo = useCallback(
    async (placeId: number, dayIndex: number, position: number) => {
      if (tripId === null) return false;
      // Work out the target order locally, then only patch the stops that move.
      const target = daysRef.current.find((item) => item.dayIndex === dayIndex);
      const ordered = (target?.places ?? [])
        .filter((place) => place.id !== placeId)
        .slice()
        .sort((a, b) => a.sortOrder - b.sortOrder || a.id - b.id)
        .map((place) => place.id);
      const index = Math.min(Math.max(position, 0), ordered.length);
      ordered.splice(index, 0, placeId);
      const current = new Map<number, TripPlace>();
      for (const day of daysRef.current) {
        for (const place of day.places) current.set(place.id, place);
      }

      setBusy(true);
      try {
        for (let order = 0; order < ordered.length; order += 1) {
          const id = ordered[order];
          const place = current.get(id);
          if (place && place.dayIndex === dayIndex && place.sortOrder === order) continue;
          await socialApi.moveTripPlace(tripId, id, { dayIndex, sortOrder: order });
        }
        reload();
        return true;
      } catch {
        return false;
      } finally {
        setBusy(false);
      }
    },
    [tripId, reload],
  );

  const remove = useCallback(
    async (placeId: number) => {
      if (tripId === null) return false;
      setBusy(true);
      try {
        await socialApi.deleteTripPlace(tripId, placeId);
        reload();
        return true;
      } catch {
        return false;
      } finally {
        setBusy(false);
      }
    },
    [tripId, reload],
  );

  return { days, loading, failed, busy, add, moveTo, remove, reload };
}
