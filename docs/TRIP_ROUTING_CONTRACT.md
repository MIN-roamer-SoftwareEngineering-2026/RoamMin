# Trip routing integration contract

The trip map owns markers, day colors, selection, and the fallback straight-line planning preview. The route feature owns travel-mode selection and actual route geometry.

## Request

`POST /api/routes`

```json
{
  "dayIndex": 0,
  "mode": "driving",
  "stops": [
    { "lat": 26.0806, "lng": 119.2978 },
    { "lat": 26.0567, "lng": 119.3111 }
  ]
}
```

`mode` is one of `driving`, `walking`, `cycling`, or `transit`. Stops retain itinerary order and use named latitude and longitude properties.

## Response

```json
{
  "dayIndex": 0,
  "coordinates": [
    [119.2978, 26.0806],
    [119.3010, 26.0750],
    [119.3111, 26.0567]
  ]
}
```

Response geometry uses standard GeoJSON `[longitude, latitude]` pairs. `requestTripRoute` validates and converts it to Leaflet's `[latitude, longitude]` format before passing it to `TripMap`.

## Map handoff

Pass one `TripMapRoute` for each successful request to the `routes` prop. The map uses that geometry when it has at least two coordinates; while routing is pending or unavailable, it keeps the existing direct line between stops.
