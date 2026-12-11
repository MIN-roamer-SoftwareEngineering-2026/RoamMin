# Trip routing integration contract

The map owns markers, day colors, and a curved preview for each unavailable leg.
Travel-mode choices are retained in localStorage per trip.

## Request
Authenticated `POST /api/v1/routes`, using the existing Bearer token:

```json
{
  "dayIndex": 0,
  "mode": "walking",
  "stops": [
    { "lat": 26.0806, "lng": 119.2978 },
    { "lat": 26.0567, "lng": 119.3111 }
  ]
}
```

Send exactly two consecutive stops in WGS84. The backend uses AMap walking,
driving and bicycling (API mode `cycling`) after coordinate conversion.
Transit is currently an estimated preview; a direct transit API request
returns HTTP 422. No live timetable is implied.

## Successful response

```json
{
  "code": 0,
  "message": "success",
  "data": {
    "dayIndex": 0,
    "coordinateSystem": "GCJ-02",
    "distanceMeters": 1400,
    "durationSeconds": 1000,
    "coordinates": [[119.2978, 26.0806], [119.3010, 26.0750], [119.3111, 26.0567]]
  }
}
```

The example values are illustrative. Coordinates are longitude, latitude.
The frontend uses gcoord to convert GCJ-02 to WGS84 and then to Leaflet's
latitude, longitude order. A route containing fewer than three geometry points
uses the preview. Successful routes are cached per leg, mode and endpoints.

Set `AMAP_WEB_SERVICE_KEY` in the backend process. A missing key returns HTTP
503. Provider errors return an API error; the frontend retains a clearly
labelled, mode-specific curved preview and estimates for that leg. The frontend
allows 3 seconds per route request and cancels obsolete requests.
