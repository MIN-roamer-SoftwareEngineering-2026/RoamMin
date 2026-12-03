# Trip plan state (Beta) — shared by the map and the plan editor

Written 2026-12-03 by Huang Wenjie (map, #64) to settle the one thing the Beta
plan asks the map and the itinerary editor to agree on: **one plan, one state,
one place where a write happens**. The editor is Wang Jingling's (#63); this
document is the interface between the two, not a claim on her UI.

## One source of truth

```
GET  /api/v1/trips/{id}/places      -> TripPlaceDay[]      (server, authoritative)
        ^                                    |
        |                                    v
   useTripPlaces(tripId)  ------------->  map (markers, routes, click, drag)
        |                                    ^
        +------------------------------>  editor (day list, add, drag, delete)
```

- `frontend/src/hooks/useTripPlaces.ts` is the only component-facing owner of
  the plan. It loads once, and after every write it reloads from the server.
- Components must not call `socialApi.tripPlaces` / `addTripPlace` /
  `moveTripPlace` / `deleteTripPlace` themselves. If something is missing from
  the hook, add it to the hook.
- No component keeps a second copy of the stops. Derived views (numbers per
  day, colours, distances) are computed with `useMemo` from `days`, never stored.

## Contract

```ts
const places = useTripPlaces(tripId);

places.days      // TripPlaceDay[] - server shape, grouped by day, sortOrder ascending
places.loading   // first load in flight
places.failed    // the read failed (403 for non-members, network, ...)
places.busy      // a write is in flight

await places.add(destinationId, dayIndex)            // append to the end of a day
await places.moveTo(placeId, dayIndex, position)     // move + rewrite order, 0-based position
await places.remove(placeId)                          // delete
places.reload()                                       // manual refresh
```

Every mutation returns `Promise<boolean>`: `true` when the server accepted it.
Callers show their own toast/inline error on `false`; the hook never throws into
render.

## Ordering rules

- `sortOrder` is per day, `0..n-1`, no gaps, no duplicates.
- `moveTo` computes the target order locally, then patches **only** the stops
  whose `(dayIndex, sortOrder)` actually changes. A drag inside a day of four
  stops therefore costs one or two PATCH calls, not four.
- `dayIndex` is not bounded by the trip's `startDate`/`endDate` on the server;
  the UI decides how many days to expose. Today the panel exposes the days that
  already have stops plus one.
- Deleting the last stop of a day removes the day from the response; empty days
  are never sent back, so never persist "empty day" UI state.

## Selection is UI-only

`selectedPlaceId` stays in `TripDetailPage` (a single `useState`) and is passed
to both sides. It is not persisted and not part of the hook: a reload must not
come back with a selected stop, and a marker click must not trigger a fetch.

## Who owns what

| Area | Owner | Files |
| --- | --- | --- |
| Hook, API calls, ordering logic | Huang Wenjie | `hooks/useTripPlaces.ts`, `api/social.ts`, `types.ts` |
| Map: markers, routes, click to add, drag to re-day | Huang Wenjie | `components/TripMap.tsx`, map part of `TripDetailPage.tsx`, `trips.css` `.trip-map*` |
| Editor: day list, add picker, drag to reorder, delete | Wang Jingling (#63) | editor component + `trips.css` `.trip-route*` / `.trip-plan*` |
| Detail page shell, i18n strings | shared, coordinate before editing | `pages/TripDetailPage.tsx`, `trip-translations.ts` |

If the editor needs a shape the hook does not expose, comment on #63 and we add
it to the hook once - do not fork a second copy of the plan.

## Agreed interaction split (for the 12/08 editor)

- **Map side**: click a stop to select it (shared selection); drag a marker onto
  a day chip in the editor to change its day; right-click / long-press a marker
  to remove is *not* planned - deletion stays in the editor list.
- **Editor side**: drag rows inside a day (reorder) and across day headers
  (change day), both calling `moveTo`; add through the destination picker;
  delete through `remove`.
- Both sides disable their controls while `busy` is true, so two writes never
  race on the same day.

## Rules we both follow

- `npm run lint`, `tsc -b`, `npm run build` green before requesting review.
- One issue per branch, branch life ≤ 3 days, PR ≤ 400 lines.
- Any behaviour change on the detail page needs a line in
  `docs/TRIP_MAP.md` or `docs/TRIP_PLAN_STATE.md`.
