# VibeSync

VibeSync is a mood-based music discovery app. The foundation, catalog ingestion,
embedding pipeline, mood interpretation, hybrid recommendation engine, and API
layer are implemented; live music-provider integrations are not.

## Getting started

1. Install Node.js 20.19+, 22.12+, or 24+.
2. Copy `.env.example` to `.env` and adjust values if needed.
3. Install dependencies and start the development server:

   ```sh
   npm install
   npm run dev
   ```

Open [http://localhost:3000](http://localhost:3000).

## Scripts

- `npm run dev` — start the development server.
- `npm run build` — create a production build.
- `npm start` — serve the production build.
- `npm run lint` — run ESLint.
- `npm run typecheck` — check TypeScript types.
- `npm run db:up` — start the local PostgreSQL/pgvector container.
- `npm run db:migrate` — apply development migrations.
- `npm run db:generate` — regenerate the Prisma client.
- `npm run db:migrate:deploy` — apply committed migrations outside development.
- `npm run db:status` — show migration status.
- `npm run db:studio` — open Prisma Studio.

## Project structure

- `src/app` — App Router routes and global styles.
- `src/app/api` — server-side API handlers.
- `src/components` — shared layout and feature UI.
- `src/config` — validated runtime configuration.
- `src/lib` — Prisma client and database utilities.
- `src/repositories` — database queries and persistence.
- `src/services` — business rules that orchestrate repositories.
- `src/utils`, `src/hooks` — shared foundation modules for future features.
- `src/types`, `src/constants` — shared types and constants.
- `scripts`, `public`, `tests` — project scripts, static assets, and tests.

Path alias `@/*` resolves to `src/*`.

## Database

The local database uses PostgreSQL 17 with pgvector in Docker Compose. After
copying `.env.example` to `.env`, run:

```sh
npm install
npm run db:up
npm run db:migrate
npm run db:generate
npm run dev
```

The Compose service persists data in the `vibesync_postgres_data` volume.
`npm run db:down` stops the service without deleting that data; use
`docker compose down -v` only when intentionally resetting the local database.

The initial catalog identity constraint is `(title, artist, album)`, with an
empty album string used when album metadata is unavailable. Track embeddings
use pgvector `vector(1536)`, sized for OpenAI `text-embedding-3-small`.

The embedding field is Prisma `Unsupported("vector(1536)")`, not JSON or text.
The track repository uses parameterized raw SQL to write vectors and order
nearest tracks with pgvector cosine distance; an HNSW cosine index is created
in the initial migration. `GET /api/health` reports database, pgvector, and
embedding-provider readiness; `/api/health/db` remains an alias.

## Music catalog ingestion

The catalog pipeline uses the offline Free Music Archive (FMA) metadata
snapshot and remains metadata-only; it does not download audio or fabricate
measured track characteristics. The checked-in development sample is available
without a third-party music API. See [data/README.md](./data/README.md) for
source comparison, licensing and attribution, field limitations, and
acquisition instructions.

After starting the database and applying migrations:

```sh
npm run catalog:validate:sample
npm run catalog:duplicates:sample
npm run catalog:import:sample
npm run catalog:stats
```

To acquire and import the full FMA metadata archive, run
`npm run catalog:acquire:fma`, then `npm run catalog:validate`,
`npm run catalog:duplicates`, and `npm run catalog:import`. The importer
validates with Zod, inserts in batches, skips database duplicates, and resumes
using an input-fingerprinted checkpoint under ignored `data/state/`. It imports
metadata only; it retains per-track license labels and leaves unavailable mood,
artwork, external-track, and preview data unset.

## Embeddings

The semantic provider is OpenAI `text-embedding-3-small`: its default 1,536
dimensions match the existing pgvector column, and OpenAI lists it at $0.02 per
million input tokens. OpenAI reports 62.3% MTEB performance for this model
versus 64.6% for `text-embedding-3-large` at $0.13 per million tokens; the
small model is the practical initial choice for this catalog. See the [model
documentation](https://developers.openai.com/api/docs/models/text-embedding-3-small)
and [embedding guide](https://developers.openai.com/api/docs/guides/embeddings).
Actual latency depends on network and API load; track documents are sent in
batches to reduce request overhead. The SDK retries rate limits and transient
API failures.

Set `OPENAI_API_KEY` in `.env` for real semantic vectors. With no key in
development, the service explicitly logs that it selected a deterministic
lexical feature-hashing fallback. That fallback is not semantic and is never
enabled in production. Its model ID is stored with each vector; searches only
compare vectors made by the same model. Add a key and rerun generation to
replace fallback vectors.

Track documents contain only available title, artist, album, genre, year, mood
tags, duration, popularity, and measured acoustic/audio fields. Missing values
are omitted, and no mood or atmosphere labels are inferred. SHA-256 input hashes
and model IDs are stored beside the pgvector value so unchanged tracks are
cached while metadata or model changes trigger re-embedding.

```sh
npm run db:migrate
npm run embeddings:generate
npm test
```

`EmbeddingService.embedQuery()` uses the same configured provider/model as
track generation. The vector search repository filters by that stored model
ID. The generation script processes all eligible database tracks in bounded
batches; rerunning it safely skips vectors whose model and document hash still
match.

## Mood interpretation

`MoodInterpretationService` converts a validated natural-language description
into a Zod-validated mood profile. It uses OpenAI's Responses API with
`gpt-6-luna` structured output when configured. OpenAI currently lists this
focused model at $0.10 per million input tokens and $0.50 per million output
tokens, with structured outputs supported. The model receives no tools and is
instructed only to interpret intent; it does not select tracks. The separate
embedding service handles vectors and vector search.

Without an API key, or if the LLM fails or returns invalid data, a deterministic
keyword/context interpreter is used. Responses include a `source` field so
callers can distinguish `llm` from `deterministic`; failures are logged rather
than silently hidden. Low-confidence or unrecognized descriptions return an
ambiguous profile with nullable energy/valence and a clarifying question.
Input validation errors are returned to the caller, not converted into a
success-shaped fallback.

## Recommendation engine

Recommendations use the existing embedding provider for the query, retrieve up
to 100 same-model tracks from PostgreSQL with pgvector cosine distance, then
rank only those catalog records. The stages are separate: metadata
compatibility, weighted scoring, and playlist construction. Ranking weights
are centralized in `src/config/recommendation.ts`; unavailable metadata signals
are omitted and the remaining weights are normalized per track. The default
weights are semantic similarity 0.40, mood 0.20, energy 0.15, valence 0.10,
genre 0.10, context 0.05, and diversity 0.05.

Playlist construction removes duplicate artist/title pairs, uses a soft
artist-repeat limit and genre novelty, and orders selected tracks with a small
energy-transition penalty. It relaxes diversity preferences rather than
discarding substantially more relevant tracks. Context matching currently
relies on context-like labels in catalog mood tags because the Track schema has
no dedicated context field. Explanations include actual vector similarity,
available metadata evidence, and the diversity contribution.

`POST /api/recommendations/journey` builds a four-phase Mood Journey
(Unwind → Reflect → Immerse → Restore). It interprets the original query,
creates phase-specific mood profiles, embeds those prompts with the configured
track/query embedding model, and runs each through pgvector retrieval and the
same ranking engine. Track IDs are deduplicated across phases and artist
repetition is limited where viable. Empty phases are allowed when the catalog
does not contain suitable records; no tracks are synthesized. Journey phase
metadata is stored with saved playlists in the existing `interpretedMood`
field, so this feature does not require a schema migration. With the local
lexical embedding fallback, retrieval remains explicitly non-semantic.

Run `npm run recommendations:evaluate` to evaluate the ten checked-in query
scenarios against the actual local FMA sample. It writes
`reports/recommendation-evaluation.md`. This offline run uses deterministic
local lexical vectors and in-memory cosine retrieval, not semantic embeddings
or pgvector; its metadata-fit comparison is only a proxy, not a relevance
judgment. The sample has no mood tags, so mood-tag and context matching cannot
be validated from it.

## Frontend

The App Router UI includes the mood discovery home page, live recommendation
results, saved playlist library and detail editor, and a technical
`/how-it-works` page. The client API module is `src/lib/api-client.ts`;
recommendation and playlist content is fetched from the API and errors are
shown when the database or services are unavailable. Audio controls are
rendered only for catalog tracks with a preview URL; missing previews are
identified, and external music links appear only when supplied by catalog
metadata. Recommendation rows expose their semantic, mood, energy, and genre
signals with a notice that these are internal metrics, not music-quality
ratings. Mood Journey phases and energy targets remain visible after saving.
Saved playlist edits, including removing tracks and reordering, are persisted
through `PATCH /api/playlists/:id`; playlist deletion uses the existing
`DELETE` endpoint. UI operation feedback uses accessible success/error
notifications.

## API

All implemented endpoints return `{ "data": ..., "requestId": "..." }` on
success and `{ "error": { "code": "...", "message": "..." }, "requestId":
"..." }` on failure. Collection endpoints include pagination under `meta`.
`x-request-id` is accepted only when it is a UUID; otherwise the server assigns
one. API keys are read only by server-side services and never returned.

| Endpoint | Behavior |
| --- | --- |
| `POST /api/recommendations` | Interprets a query, embeds it, retrieves catalog tracks, ranks candidates, and returns a generated (not saved) playlist response. Body: `{ "query": "...", "limit": 20 }`; limit is 1–20. |
| `POST /api/recommendations/journey` | Returns a four-phase, pgvector-backed mood journey with ranked tracks and phase metadata. Uses the same query schema, rate limit, and 1–20 track limit. |
| `GET /api/tracks` | Paginated catalog. Supports `page`, `pageSize`, `q` (or `search`), `genre`, `sort` (`title`, `artist`, `releaseYear`, `popularity`, `createdAt`), and `order` (`asc`, `desc`). |
| `GET /api/tracks/:id` | Returns public track metadata without embedding vectors or internal cache hashes. |
| `GET /api/playlists` | Paginated saved playlists with track counts. |
| `POST /api/playlists` | Saves a playlist and ordered track references. |
| `GET /api/playlists/:id` | Returns a saved playlist and its ordered tracks. |
| `PATCH /api/playlists/:id` | Updates `title`, `description`, and/or the ordered retained `tracks` list (`trackId`, `position`). Omitted existing tracks are removed; new or unknown tracks are rejected. |
| `DELETE /api/playlists/:id` | Deletes a saved playlist. |
| `GET /api/health` | Reports application, database, pgvector, and embedding-provider health without exposing credentials. `/api/health/db` remains an alias. |

Recommendation requests have a process-local limit of 10 per minute per
forwarded client address, and route handlers have a bounded response timeout.
The OpenAI providers receive the timeout abort signal. In-memory rate limiting
is best-effort for a single server instance; multi-instance deployments should
use a shared limiter and ensure forwarded-IP headers are set by a trusted
proxy.

Endpoint integration tests seed uniquely identified fixture tracks and
pgvector embeddings in a dedicated migrated database, then remove only those
fixtures. Set `TEST_DATABASE_URL` to that database to enable the PostgreSQL
integration test. Without it, `npm test` runs the unit/API-support tests and
reports the database integration test as skipped.
