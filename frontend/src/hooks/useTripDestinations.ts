import { useState, useEffect, useMemo } from "react";
import { socialApi } from "../api/social";
import { listDestinations } from "../api/destinations";
import { DESTINATION_SAMPLES, type Destination } from "../data/destinations";
import type { Trip } from "../types";

export type Pin = { place: Destination; trips: Trip[] };

const normalize = (s: string) =>
  s
    .normalize("NFKC")
    .toLowerCase()
    .trim()
    .replace(/[\s·-]+/g, "");
const shortNames: Record<string, string[]> = {
  "sanfang-qixiang": ["三坊七巷景区"],
  "pingtan-island": ["平潭", "平潭县", "平潭综合实验区", "Pingtan"],
  yantaishan: ["烟台山"],
  "west-lake-park": ["福州西湖", "西湖公园", "福州西湖公园"],
  gushan: ["鼓山风景区", "鼓山景区"],
  shangxiahang: ["上下杭"],
  fudao: ["福道"],
  "mawei-shipyard": ["马尾船政", "船政文化城"],
  "min-river-waterfront": ["闽江之心", "闽江滨江步道"],
  "fzu-qishan": ["福州大学", "福大", "福州大学旗山校区", "旗山校区", "Fuzhou University"],
};
function findDestination(trip: Trip, places: Destination[]) {
  const name = normalize(trip.destination);
  if (!name) return undefined;
  return places.find((p) =>
    [p.id, p.name.zh, p.name.en, ...(shortNames[p.id] ?? [])].some(
      (label) => normalize(label) === name,
    ),
  );
}

export function useTripDestinations(trips: Trip[]) {
  const [catalog, setCatalog] = useState<Destination[]>(DESTINATION_SAMPLES);
  const [snapshot, setSnapshot] = useState<{
    trips: Trip[];
    stops: Map<number, string[]>;
    failed: boolean;
  } | null>(null);
  const stops = snapshot?.trips === trips ? snapshot.stops : null;
  const [attempt, retry] = useState(0);
  useEffect(() => {
    let active = true;
    void listDestinations().then(({ items, source }) => {
      if (active && source === "api") {
        const merged = new Map(DESTINATION_SAMPLES.map((p) => [p.id, p]));
        items.forEach((p) => merged.set(p.id, p));
        setCatalog([...merged.values()]);
      }
    });
    return () => {
      active = false;
    };
  }, []);
  useEffect(() => {
    let active = true,
      next = 0,
      incomplete = false;
    const loaded = new Map<number, string[]>();

    async function worker() {
      while (active && next < trips.length) {
        const trip = trips[next++];
        try {
          const days = await socialApi.tripPlaces(trip.id);
          loaded.set(
            trip.id,
            days.flatMap((day) => day.places.map((p) => p.destinationId)),
          );
        } catch {
          incomplete = true;
        }
      }
    }
    void Promise.all(
      Array.from({ length: Math.min(4, trips.length) }, worker),
    ).then(() => {
      if (active) {
        setSnapshot({ trips, stops: loaded, failed: incomplete });
      }
    });
    return () => {
      active = false;
    };
  }, [trips, attempt]);
  const { pins, unplaced } = useMemo(() => {
    const byId = new Map(catalog.map((p) => [p.id, p]));
    const all = new Map<string, Pin>();
    const unplaced: Trip[] = [];
    for (const trip of trips) {
      const ids = new Set<string>();
      const destination = findDestination(trip, catalog);
      if (destination) ids.add(destination.id);
      for (const id of stops?.get(trip.id) ?? []) ids.add(id);
      let located = false;
      for (const id of ids) {
        const place = byId.get(id);
        if (
          !place ||
          !Number.isFinite(place.coords.lat) ||
          !Number.isFinite(place.coords.lng)
        )
          continue;
        located = true;
        const pin = all.get(id) ?? { place, trips: [] };
        pin.trips.push(trip);
        all.set(id, pin);
      }
      if (!located && stops?.has(trip.id)) unplaced.push(trip);
    }
    return { pins: [...all.values()], unplaced };
  }, [catalog, trips, stops]);
  return {
    pins,
    unplaced,
    loading: stops === null,
    failed: Boolean(stops && snapshot?.failed),
    retry: () => retry((n) => n + 1),
  };
}
