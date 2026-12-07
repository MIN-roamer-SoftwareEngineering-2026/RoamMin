# Trip routing integration contract

The trip map owns markers, day colors, selection, and the fallback straight-line planning preview. The route feature owns travel-mode selection and actual route geometry.

## Request

`POST /api/v1/routes`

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

The endpoint requires the existing Bearer login token and uses the project's standard `ApiResponse` envelope:

```json
{
  "code": 0,
  "message": "success",
  "data": { "dayIndex": 0, "coordinates": [[119.2978, 26.0806], [119.3111, 26.0567]] }
}
```

The current backend implementation is an integration-safe geometry preview: it returns the submitted stops joined in itinerary order. It is intentionally not described as road or turn-by-turn navigation. A later routing-provider integration can replace its internal geometry generation without changing the request or response contract.

## Map handoff

Pass one `TripMapRoute` for each successful request to the `routes` prop. The map uses that geometry when it has at least two coordinates; while routing is pending or unavailable, it keeps the existing direct line between stops.
