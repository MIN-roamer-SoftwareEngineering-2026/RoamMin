# API Contract

Base URL: /api/v1

Successful responses use { "code": 0, "message": "success", "data": ... }.
Errors use a non-zero HTTP status and { "code": status, "message": "...", "data": null }.
Authenticated requests send Authorization: Bearer <token>.

## Authentication

### POST /auth/register

No bearer token required. Register with a unique username and email.

Example request

```json
{"username":"noah","email":"noah@example.com","password":"at-least-8-chars"}
```

Example response (HTTP 201)

```json
{"code":0,"message":"success","data":{"token":"<jwt>","user":{"id":1,"username":"noah","email":"noah@example.com","nickname":"noah","avatarUrl":null,"bio":null,"language":"zh"}}}
```

### POST /auth/login

No bearer token required. Sign in with the account email and password.

Example request

```json
{"email":"noah@example.com","password":"at-least-8-chars"}
```

Example response (HTTP 200)

```json
{"code":0,"message":"success","data":{"token":"<jwt>","user":{"id":1,"username":"noah","email":"noah@example.com","nickname":"noah","avatarUrl":null,"bio":null,"language":"zh"}}}
```

### GET /auth/me

Requires a bearer token. Returns the signed-in user's profile.

Example response (HTTP 200)

```json
{"code":0,"message":"success","data":{"id":1,"username":"noah","email":"noah@example.com","nickname":"Noah","avatarUrl":null,"bio":null,"language":"zh"}}
```

## User Profile

### PUT /users/me

Requires a bearer token. Update the signed-in user's profile.

Example request

```json
{"nickname":"Noah","bio":"Travel enthusiast","language":"zh"}
```

Example response (HTTP 200)

```json
{"code":0,"message":"success","data":{"id":1,"username":"noah","email":"noah@example.com","nickname":"Noah","avatarUrl":null,"bio":"Travel enthusiast","language":"zh"}}
```

### GET /users/search?q=<username>

Requires a bearer token. Search starts at two characters, excludes the current user, and returns up to ten summaries. Search results do not expose email addresses.

Example response to `GET /users/search?q=lin` when another user matches:

```json
{
  "code": 0,
  "message": "success",
  "data": [
    {
      "id": 12,
      "username": "lin",
      "nickname": "Lin",
      "avatarUrl": null
    }
  ]
}
```

### POST /users/me/avatar

Requires a bearer token. Upload a PNG or JPEG up to 5 MB as the multipart field `file`. Use the returned `avatarUrl` to display the image.

Example response (HTTP 200)

```json
{"code":0,"message":"success","data":{"id":1,"username":"noah","email":"noah@example.com","nickname":"Noah","avatarUrl":"/api/v1/users/avatars/00000000-0000-4000-8000-000000000001.png","bio":null,"language":"zh"}}
```

### GET /users/avatars/{filename}

No bearer token required. Use the URL returned by the upload endpoint. A successful response contains the image bytes. For example, a PNG returns `200 OK`, `Content-Type: image/png`, and `Cache-Control: public, max-age=3600`. A missing image returns `404`.

### GET /users/{id}

Requires a bearer token. Returns the user's public profile, published trips and buddy posts.

Example response (HTTP 200)

```json
{"code":0,"message":"success","data":{"id":1,"username":"noah","nickname":"Noah","avatarUrl":null,"bio":null,"publishedTrips":[],"buddyPosts":[]}}
```

## Trips

All routes in this section require a bearer token, including the list of public trips.

### GET /trips/mine

List trips owned by or shared with the signed-in user.

Example response (HTTP 200)

```json
{"code":0,"message":"success","data":[{"id":7,"ownerId":1,"title":"Old town walk","destination":"Fuzhou","startDate":null,"endDate":null,"isPublic":false,"createdAt":"2026-12-05T10:00:00"}]}
```

### POST /trips

Create a private trip. The start and end dates are optional.

Example request

```json
{"title":"Old town walk","destination":"Fuzhou"}
```

Example response (HTTP 200)

```json
{"code":0,"message":"success","data":{"id":7,"ownerId":1,"title":"Old town walk","destination":"Fuzhou","startDate":null,"endDate":null,"isPublic":false,"createdAt":"2026-12-05T10:00:00"}}
```

### GET /trips/public

List published trips.

Example response (HTTP 200)

```json
{"code":0,"message":"success","data":[{"id":7,"ownerId":1,"title":"Old town walk","destination":"Fuzhou","startDate":null,"endDate":null,"isPublic":true,"createdAt":"2026-12-05T10:00:00"}]}
```

### GET /trips/{tripId}

The owner and invited members can read the trip. A missing or inaccessible trip returns `404`, even when the trip is published.

Example response (HTTP 200)

```json
{"code":0,"message":"success","data":{"id":7,"ownerId":1,"title":"Old town walk","destination":"Fuzhou","startDate":null,"endDate":null,"isPublic":false,"createdAt":"2026-12-05T10:00:00"}}
```

### PUT /trips/{tripId}/publish

Only the owner can publish a trip.

Example response (HTTP 200)

```json
{"code":0,"message":"success","data":{"id":7,"ownerId":1,"title":"Old town walk","destination":"Fuzhou","startDate":null,"endDate":null,"isPublic":true,"createdAt":"2026-12-05T10:00:00"}}
```

### DELETE /trips/{tripId}/publish

Only the owner can make a trip private again.

Example response (HTTP 200)

```json
{"code":0,"message":"success","data":{"id":7,"ownerId":1,"title":"Old town walk","destination":"Fuzhou","startDate":null,"endDate":null,"isPublic":false,"createdAt":"2026-12-05T10:00:00"}}
```

### GET /trips/{tripId}/members

The owner and invited members can list members. The owner row has a null membership ID. Use a member row's `id` for removal.

Example response (HTTP 200)

```json
{"code":0,"message":"success","data":[{"id":null,"userId":1,"username":"noah","nickname":"Noah","avatarUrl":null,"role":"owner","joinedAt":null},{"id":4,"userId":12,"username":"lin","nickname":"Lin","avatarUrl":null,"role":"member","joinedAt":"2026-12-05T11:00:00"}]}
```

### POST /trips/{tripId}/members

Only the owner can invite a user. An existing membership returns `409`. The successful response contains the trip.

Example request

```json
{"username":"lin"}
```

Example response (HTTP 200)

```json
{"code":0,"message":"success","data":{"id":7,"ownerId":1,"title":"Old town walk","destination":"Fuzhou","startDate":null,"endDate":null,"isPublic":false,"createdAt":"2026-12-05T10:00:00"}}
```

### DELETE /trips/members/{memberId}

Only the trip owner can remove a member. Supply the membership ID from the member list.

Example response (HTTP 200)

```json
{"code":0,"message":"success","data":null}
```

### GET /trips/favorites

List the signed-in user's saved trips that are currently public.

Example response (HTTP 200)

```json
{"code":0,"message":"success","data":[{"id":7,"ownerId":1,"title":"Old town walk","destination":"Fuzhou","startDate":null,"endDate":null,"isPublic":true,"createdAt":"2026-12-05T10:00:00"}]}
```

### POST /trips/{tripId}/favorite

Save a published trip for the signed-in user. Repeating the request does not create another favorite.

Example response (HTTP 200)

```json
{"code":0,"message":"success","data":null}
```

### DELETE /trips/{tripId}/favorite

Remove the trip from the signed-in user's favorites.

Example response (HTTP 200)

```json
{"code":0,"message":"success","data":null}
```

## Buddy posts

### GET /buddy/mine

Requires a bearer token. Lists the signed-in user's posts, newest first. An account with no posts receives an empty `data` array.

Example response:

```json
{
  "code": 0,
  "message": "success",
  "data": [
    {
      "id": 31,
      "authorId": 12,
      "title": "Weekend walk",
      "destination": "Fuzhou",
      "travelDate": "2026-12-12",
      "description": "Meet at the park gate.",
      "createdAt": "2026-12-05T10:30:00"
    }
  ]
}
```

### POST /buddy

Requires a bearer token. The signed-in user becomes the author. Provide a nonblank `title` and `destination` (up to 80 characters each) and `description` (up to 1000 characters). `travelDate` is optional.

Example request:

```json
{
  "title": "Weekend walk",
  "destination": "Fuzhou",
  "travelDate": "2026-12-12",
  "description": "Meet at the park gate."
}
```

Example response:

```json
{
  "code": 0,
  "message": "success",
  "data": {
    "id": 31,
    "authorId": 12,
    "title": "Weekend walk",
    "destination": "Fuzhou",
    "travelDate": "2026-12-12",
    "description": "Meet at the park gate.",
    "createdAt": "2026-12-05T10:30:00"
  }
}
```

### DELETE /buddy/{id}

Requires a bearer token. Only the author can delete the post. An existing post owned by another user returns `403`. A missing post returns `404`.

Example response after deleting post `31`:

```json
{
  "code": 0,
  "message": "success",
  "data": null
}
```


## Trip expenses

Both endpoints require a bearer token. The owner and invited members can read and add expenses. An authenticated user outside the trip receives `404` (`Trip not found`), even if the trip is public. A missing trip also returns `404`. Requests without a token return `401`.

### POST /trips/{tripId}/expenses

Add an expense. Send a nonblank `title` (up to 100 characters), `amount_cents` as a positive JSON integer (1–2147483647), a `category` (`transport`, `lodging`, `food`, `ticket`, `shopping`, or `other`), and a `date` in YYYY-MM-DD format. An optional `note` can contain up to 500 characters. For example, 28.50 yuan is 2850 cents. Invalid input returns `400`.

Request:

```json
{"title":"Ferry tickets","amount_cents":2850,"category":"transport","date":"2026-12-05"}
```

Response (200). A null note is omitted:

```json
{"code":0,"message":"success","data":{"id":1,"title":"Ferry tickets","amount_cents":2850,"category":"transport","date":"2026-12-05"}}
```

### GET /trips/{tripId}/expenses

List the trip's expenses, newest date first. Entries on the same date are ordered by descending expense ID. An empty trip returns an empty list in `data`.

Response (200):

```json
{"code":0,"message":"success","data":[{"id":1,"title":"Ferry tickets","amount_cents":2850,"category":"transport","date":"2026-12-05"}]}
```

## Itinerary stops

All four endpoints require a bearer token. The owner and invited members can list stops. Only the owner can add, move, or remove a stop. A signed-in outsider reading an existing trip or a non-owner changing its stops receives `403`. A missing trip returns `404`. Requests without a token return `401`.

### POST /trips/{tripId}/places

Add a stop. Provide a supported `destinationId` and the nonnegative integers `dayIndex` and `sortOrder`. Day 0 is the first day. An unknown destination ID returns `400` (`Unknown destination ID`).

Request:

```json
{"destinationId":"sanfang-qixiang","dayIndex":0,"sortOrder":0}
```

Response (200). Use the returned stop `id` to move or remove this entry:

```json
{"code":0,"message":"success","data":{"id":1,"destinationId":"sanfang-qixiang","dayIndex":0,"sortOrder":0}}
```

### GET /trips/{tripId}/places

List stops grouped by day, ordered by `dayIndex`, then `sortOrder` and stop ID, all ascending. Only days with stops are returned. A trip with no stops returns an empty list in `data`.

Response (200):

```json
{"code":0,"message":"success","data":[{"dayIndex":0,"places":[{"id":1,"destinationId":"sanfang-qixiang","dayIndex":0,"sortOrder":0}]}]}
```

### PATCH /trips/{tripId}/places/{id}

Move the stop to a different day or position. Send both `dayIndex` and `sortOrder`. The ID must identify a stop belonging to this trip, otherwise the owner receives `404`.

Request:

```json
{"dayIndex":1,"sortOrder":0}
```

Response (200):

```json
{"code":0,"message":"success","data":{"id":1,"destinationId":"sanfang-qixiang","dayIndex":1,"sortOrder":0}}
```

### DELETE /trips/{tripId}/places/{id}

Remove the stop from this trip. The request has no body. A missing stop, including an ID belonging to another trip, returns `404` to the owner.

Response (200):

```json
{"code":0,"message":"success","data":null}
```

## AI travel assistant

### POST /ai/generate-itinerary

Requires a bearer token. See the [request and successful response example](AI_ASSISTANT.md#post-aigenerate-itinerary).

### POST /ai/chat

Requires a bearer token. See the [chat request format](AI_ASSISTANT.md#post-aichat).

Example response (HTTP 200)

```json
{"code":0,"message":"success","data":{"reply":"Start in the old quarter."}}
```

## Route planning

### POST /routes

Calculate a route between two consecutive itinerary stops. Use the application's bearer token when calling the API from a signed-in session.

The request uses WGS84 latitude and longitude coordinates.

| Field | Type | Constraints |
| --- | --- | --- |
| `dayIndex` | Integer | Required, nonnegative; day 0 is the first day. |
| `mode` | String | Required: `walking`, `driving`, `cycling`, `transit`, or `subway`. |
| `stops` | Array | Required; exactly two stops. |
| `stops[].lat` | Number | Required; between -90 and 90. |
| `stops[].lng` | Number | Required; between -180 and 180. |

Example request:

```json
{
  "dayIndex": 0,
  "mode": "walking",
  "stops": [
    {"lat": 26.087, "lng": 119.298},
    {"lat": 26.081, "lng": 119.305}
  ]
}
```

Illustrative successful response (HTTP 200):

```json
{
  "code": 0,
  "message": "success",
  "data": {
    "dayIndex": 0,
    "distanceMeters": 1200,
    "durationSeconds": 900,
    "coordinateSystem": "WGS84",
    "coordinates": [[119.298, 26.087], [119.305, 26.081]],
    "segments": [],
    "preview": false
  }
}
```

Actual distance, duration and geometry depend on the routing provider.

| Response field | Description |
| --- | --- |
| `dayIndex` | Requested itinerary day. |
| `distanceMeters` | Route distance in meters. |
| `durationSeconds` | Route duration in seconds. |
| `coordinateSystem` | `GCJ-02` for Amap or `WGS84` for OSRM. |
| `coordinates` | Ordered longitude/latitude pairs for the route geometry. |
| `segments` | Public transport or walking segments, when available. |
| `preview` | Whether the result is an estimated public transport preview. |

Each segment contains `kind`, `line`, `from`, `to`, `stops`, `distanceMeters` and `durationSeconds`.

Amap provides routing when its API key is configured. Without the key, OSRM is used when enabled. For bus and subway requests, the OSRM fallback uses road geometry and an estimated duration, sets `preview` to `true`, and does not invent line names.

Error responses:

| HTTP status | Meaning |
| --- | --- |
| 400 | Invalid request fields. |
| 422 | Amap returned no route for the requested leg. |
| 502 | The routing provider did not return usable data. |
| 503 | No Amap key is configured and OSRM is disabled. |

See `RouteController.java` and [the routing contract](TRIP_ROUTING_CONTRACT.md) for implementation details.
