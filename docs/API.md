# VibeSync API

The API is served by Next.js Route Handlers at the same origin as the web app.
All JSON responses include a `requestId`. API keys are server-side only.

## Response envelopes

Successful requests:

```json
{
  "data": {},
  "requestId": "c1b1716d-932e-4323-b59f-3f2a40f230ad"
}
```

Paginated endpoints also return `meta.pagination` with `page`, `pageSize`,
`totalItems`, and `totalPages`.

Errors:

```json
{
  "error": {
    "code": "VALIDATION_ERROR",
    "message": "Recommendation request validation failed.",
    "details": []
  },
  "requestId": "c1b1716d-932e-4323-b59f-3f2a40f230ad"
}
```

Send a UUID in `x-request-id` to correlate a request; invalid IDs are replaced
by the server. JSON request bodies are limited to 64 KiB.

## Endpoints

### `POST /api/recommendations`

Interprets a natural-language request, embeds it with the configured provider,
retrieves catalog records using pgvector cosine distance, ranks the candidates,
and returns a generated (not saved) playlist.

Request:

```json
{
  "query": "Music for a peaceful rainy evening",
  "limit": 20
}
```

`query` is required and must contain 3–1000 characters. `limit` is an integer
from 1–20 and defaults to 20.

Response `data` contains `originalQuery`, `interpretedMood`, `playlistTitle`,
`tracks`, and `rankingMetadata`. Track entries are actual catalog rows and
include `semanticSimilarityScore`, `rankingScore`, `matchScore`, `position`,
`scoreBreakdown`, `metadataMatches`, and a signal-grounded `explanation`.
`semanticEmbeddings` is true when the local Transformers.js semantic model is
used to compare query and catalog vectors.

### `POST /api/recommendations/journey`

Uses the same request schema and returns a Mood Journey with four phase
definitions (`Unwind`, `Reflect`, `Immerse`, `Restore`), selected catalog
tracks, and aggregate `rankingMetadata`. Track entries include their phase ID
and title. Phases can be empty when matching catalog tracks are unavailable.

### `GET /api/tracks`

Returns public track metadata without embedding vectors or internal cache
hashes. Query parameters:

| Parameter | Default | Limits / values |
| --- | --- | --- |
| `page` | `1` | Integer 1–1,000,000 |
| `pageSize` | `20` | Integer 1–100 |
| `q` | — | Search title, artist, and album; 1–200 characters. `search` is an alias. |
| `genre` | — | Case-insensitive exact match; 1–80 characters. |
| `sort` | `createdAt` | `title`, `artist`, `releaseYear`, `popularity`, `createdAt` |
| `order` | `desc` | `asc` or `desc` |

### `GET /api/tracks/:id`

Returns the public metadata for a UUID track ID. Returns `400` for malformed
IDs and `404` when the track does not exist.

### `POST /api/playlists`

Persists a playlist owned by the current server-resolved identity, with
ordered references to existing track IDs. The request cannot choose an owner.

```json
{
  "title": "Peaceful Journey",
  "description": "peaceful",
  "originalMoodQuery": "Music for a peaceful rainy evening",
  "interpretedMood": "{\"kind\":\"mood-journey\",\"version\":1}",
  "tracks": [
    {
      "trackId": "e87286c9-361a-44ef-81cf-60e1e98e7e2a",
      "position": 0,
      "matchScore": 0.83,
      "explanation": "Retrieved for its available catalog signals."
    }
  ]
}
```

Title is 1–200 characters, description at most 2,000, query 1–2,000, mood
metadata at most 4,000, and a request can contain up to 500 tracks. Track IDs
must exist, be unique within the playlist, and have unique non-negative
positions. Returns `201`.

### `GET /api/playlists`

Returns only the current server-resolved identity's saved playlist summaries
and track counts. In development this is the fixed local developer identity;
otherwise it is the authenticated session user. Supports `page` (1–1,000,000)
and `pageSize` (1–100), defaulting to 1 and 20.

### `GET /api/playlists/:id`

Returns the current identity's playlist and ordered tracks by UUID. Returns
`400` for a malformed ID and `404` when not found or owned by another user.

### `PATCH /api/playlists/:id`

Accepts one or more of `title`, `description`, and `tracks`. For `tracks`, send
the complete ordered list of track IDs to retain; omitted current tracks are
removed. New IDs and duplicate IDs/positions are rejected. Only the current
identity can update the playlist.

```json
{
  "title": "Updated title",
  "tracks": [
    { "trackId": "e87286c9-361a-44ef-81cf-60e1e98e7e2a", "position": 0 }
  ]
}
```

Track positions must be contiguous, unique integers from zero. An empty array
removes all tracks.

### `DELETE /api/playlists/:id`

Deletes the current identity's playlist by UUID. Returns `404` if no owned
playlist exists and otherwise returns
`{ "id": "...", "deleted": true }` under `data`.

### `GET /api/health` and `GET /api/health/db`

`/api/health/db` is an alias. Reports application, database, pgvector,
embedding-provider, authentication, and rate-limiter state. Returns `503` when
required infrastructure or security configuration is unavailable; it does not
expose credentials.

## Status and operational behavior

Common statuses: `200`, `201`, `400`, `404`, `409`, `413`, `408`, `429`, `503`,
and `504`. The error envelope uses codes including `VALIDATION_ERROR`,
`DATABASE_UNAVAILABLE`, `RATE_LIMITED`, `REQUEST_TIMEOUT`, and `INTERNAL_ERROR`.

Outside development, recommendation endpoints require an authenticated
Auth.js OIDC session and use a shared Upstash Redis sliding-window limit of 10
requests per minute per user. When `NODE_ENV=development`, the server resolves
a single fixed local developer identity from the database, without a cookie or
client-supplied identity. If Upstash is not configured in development, a
per-process in-memory sliding-window limiter is used; counters reset on restart
and are not shared across instances. Missing Auth.js or Upstash configuration
outside development, or limiter backend failures, return `503`. Requests that
exceed the limit return `429` with `Retry-After`. Forwarded-IP headers and
query parameters are never used as identity or rate-limit keys.

Playlist ownership remains enforced in all modes: the local database identity
is used only in development; other environments require Auth.js OIDC and a
database session. Request bodies cannot specify an owner. Lists include only
the current identity's playlists. Another user's or a legacy ownerless
playlist returns `404` for detail, update, and delete, avoiding ownership
disclosure.

Configure `AUTH_SECRET`, `AUTH_OIDC_ISSUER`, `AUTH_OIDC_CLIENT_ID`, and
`AUTH_OIDC_CLIENT_SECRET` to enable OIDC. The callback URL is
`{NEXT_PUBLIC_APP_URL}/api/auth/callback/vibesync-oidc`. Configure both
`UPSTASH_REDIS_REST_URL` and `UPSTASH_REDIS_REST_TOKEN` for shared rate
limiting. These are optional in development and mandatory outside development.
Health reports the active development fallback separately from production
configuration; database and pgvector errors remain visible.
