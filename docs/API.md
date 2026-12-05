# API Contract

Base URL: /api/v1

Successful responses use { "code": 0, "message": "success", "data": ... }.
Errors use a non-zero HTTP status and { "code": status, "message": "...", "data": null }.
Authenticated requests send Authorization: Bearer <token>.

## Authentication

### POST /auth/register

Request:

    { "username": "noah", "email": "noah@example.com", "password": "at-least-8-chars" }

Creates the account and returns the same shape as login, including a JWT and safe user profile.
Usernames and emails are unique; passwords are BCrypt-hashed and never returned.

### POST /auth/login

Request:

    { "email": "noah@example.com", "password": "at-least-8-chars" }

### GET /auth/me

Requires a bearer token. Returns the current user's safe profile.

Auth response data:

    {
      "token": "jwt",
      "user": {
        "id": 1,
        "username": "noah",
        "email": "noah@example.com",
        "nickname": "noah",
        "avatarUrl": null,
        "bio": null,
        "language": "zh"
      }
    }

## User Profile

### PUT /users/me

Requires a bearer token.

    {
      "nickname": "Noah",
      "avatarUrl": "",
      "bio": "Travel enthusiast",
      "language": "zh"
    }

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

Requires a bearer token and a multipart form with a `file` field. Accepts PNG and JPEG up to 5 MB and returns the updated user profile in the standard response envelope.

### GET /users/{id}

Requires a bearer token. Returns the user's public profile, published trips, and buddy posts. Email and account settings are not exposed.

### GET /trips/mine and POST /trips

Requires a bearer token. Lists trips owned by the user or shared with them. Creating a trip accepts `title`, `destination`, and optional `startDate` / `endDate` ISO dates. New trips are private.

### GET /trips/{id}

Requires a bearer token. Returns the requested trip (`id`, `ownerId`, `title`, `destination`, `startDate`, `endDate`, `isPublic`, `createdAt`) to its owner or an invited member. Dates may be null. Returns `404` for a missing or inaccessible trip, including published trips whose workspace the requester has not joined. Use `GET /trips/{id}/members` for the member list and count (including the owner).

### PUT /trips/{id}/publish and DELETE /trips/{id}/publish

The owner can publish a trip or make it private again.

### GET /trips/{id}/members, POST /trips/{id}/members, DELETE /trips/members/{memberId}

The owner and invited members can list trip members; only the owner can add or remove members. Adding a member accepts `{ "username": "..." }`; matching is case-insensitive and a user cannot be added twice or add themselves.

### GET /trips/favorites, POST /trips/{id}/favorite, DELETE /trips/{id}/favorite

Manage the signed-in user's saved public trips.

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

### POST /ai/generate-itinerary and POST /ai/chat

Both endpoints require a bearer token. The [AI assistant API guide](AI_ASSISTANT.md#api-contracts) covers inputs, example responses, validation, and failure statuses.
