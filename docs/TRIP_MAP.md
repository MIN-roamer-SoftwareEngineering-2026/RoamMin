# Trip map (Team C) — Issue #64

Read-only map for the trip detail page. It draws the stops the places API
returns, one numbered marker per stop and one polyline per day, and it shares a
single selection with the day list beside it. It never writes: creating, moving
and deleting stops belongs to the plan editor (#63), which consumes the same
API.

## Data flow

```
GET /api/v1/trips/{id}/places        ->  [{ dayIndex, places: [{ id, destinationId, dayIndex, sortOrder }] }]
        (TripPlaceDay, api/social.ts)
                    |
                    v
TripDetailPage -> resolve destinationId -> data/destinations.ts (name, district, coords)
                    |
                    +--> route list (day groups, numbered rows)
                    +--> TripMap (markers + polyline per day)
```

The places API stores a `destinationId` only, so coordinates come from the
Fuzhou sample data. A stop whose ID is not in the samples is still listed, but
without a marker and flagged “暂无坐标 / No coordinates” — the map never places a
stop at a guessed position.

## Behaviour

| Concern              | Behaviour                                                                                                                                                                                                                                    |
| -------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Markers              | One `divIcon` per stop, numbered by its position inside the day, tinted with the day colour                                                                                                                                                  |
| Routes               | One `L.polyline` per day, drawn in `sortOrder`; a day with a single stop draws no line                                                                                                                                                       |
| Colours              | Five mid-tone colours, reused from day 5 onwards (`trip-map-palette.ts`)                                                                                                                                                                     |
| Selection            | Marker click opens its tooltip and highlights the matching row; row click highlights the marker and pans to it if it is off screen                                                                                                           |
| Day summary          | Each day head shows its stop count and the straight-line total (`haversine`, same helper as the nearby block), omitted when fewer than two stops have coordinates                                                                            |
| Viewport             | `fitBounds` over every stop with 40px padding, capped at zoom 14; a single stop centres at zoom 14                                                                                                                                           |
| Empty trip           | Since #97 the map still renders on the Fuzhou centre with a theme-aware veil and the hint on top, so the page reads as a map even with no stops; the scope of the veil switched to a light one in the light theme so the hint stays readable |
| Places request fails | The rest of the page still renders; the plan area shows the placeholder with a load-failure hint                                                                                                                                             |
| Themes               | The light and dark themes share the layout; the dark theme inverts the OSM tile pane only, markers, routes and controls keep their colours                                                                                                   |
| Z-index              | The map sits inside `.trip-map-shell { z-index: 0; isolation: isolate }`, so Leaflet's 400–800 panes cannot climb over the sticky header or the side navigation                                                                              |
| Bundle               | `TripMap` is `React.lazy`-loaded, so Leaflet (~150 kB) never enters the main bundle                                                                                                                                                          |

## File layout

```
frontend/src/components/TripMap.tsx            Leaflet wrapper: layers, markers, fitBounds
frontend/src/components/trip-map-palette.ts    shared day colours (no Leaflet import)
frontend/src/hooks/useTripPlaces.ts            the only owner of the plan state (see TRIP_PLAN_STATE.md)
frontend/src/pages/TripDetailPage.tsx          loads places, route list, lazy map
frontend/src/api/social.ts                     socialApi.tripPlaces (read-only call)
frontend/src/types.ts                          TripPlace, TripPlaceDay
frontend/src/trip-translations.ts              zh/en strings for the panel
frontend/src/trips.css                         .trip-map*, .trip-route*, breakpoints
frontend/scripts/verify-trip-map.cjs           browser check for this panel
```

## Run and verify

```powershell
# backend on 8080, front-end on 5173, then:
$env:PLAYWRIGHT_MODULE="<path to playwright-core>"
$env:QA_OUTPUT="<screenshot folder>"
node scripts/verify-trip-map.cjs
```

The check registers a throw-away account, seeds three trips through the places
API (one day, two days, empty), and asserts:

- one marker per stop, numbered `1..n` per day, restarting on day 2
- one polyline for a one-day plan, two polylines with different colours for a
  two-day plan
- marker click sets `aria-pressed` and `.is-selected` on the matching row
- row click moves the selection, leaving exactly one selected marker
- theme switch keeps both routes
- an empty plan shows the placeholder and creates no map
- 390px viewport: no horizontal overflow, the map fits the card

Baseline on `main` @ `217127e` (2026-12-01):

```
tsc -b        clean
npm run lint  0 error / 0 warning
npm run build 4721 modules; index 511.47 kB JS / 124.13 kB CSS;
              TripMap 151.72 kB JS / 15.04 kB CSS (lazy chunk)
verify-trip-map.cjs   green
```

## Screenshots

`test/record1/trip-map/` (2026-12-01, seeded through the places API):

- `01-one-day-route-1201.png` — one day, four stops, numbered 1–4, one route
- `02-two-day-routes-1201.png` — two days, three plus two stops, two colours
- `03-two-day-light-1201.png` — the same plan on the light theme
- `04-empty-map-overlay-1203.png` — empty plan, map kept with the veil and hint (light theme)
- `04b-empty-map-overlay-dark-1203.png` — the same empty plan on the dark theme
- `05-two-day-mobile-390-1201.png` — 390px, map and list stacked

## Not in this issue

- Persisting a route built on the map (that is #63 + #62, already merged as API)
- Dragging stops or re-ordering across days (#63)
- Real road routing; lines are straight segments between sample coordinates
- Marker clustering — at city zoom two nearby stops can overlap
- Offline tiles; the map needs network access to `tile.openstreetmap.org`

## Beta map planning

On a trip owned by the current user, the map controls add a sampled destination
to a chosen day with `useTripPlaces.add`, and remove the selected stop with
`useTripPlaces.remove`. Select a marker (or route row) and use the day targets
over the map, or drag a marker onto one of those targets. Both move interactions
call `useTripPlaces.moveTo` and append the stop to the chosen day. The hook
reloads the authoritative plan for the map and route list. Members can select
markers but cannot edit them. Map coordinates remain sample locations, not
user-editable stops.
