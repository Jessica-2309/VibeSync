# VibeSync

VibeSync is a mood-based music discovery app. The foundation, catalog ingestion,
embedding pipeline, mood interpretation, hybrid recommendation engine, and API
layer are implemented; live music-provider integrations are not.

## Screenshots

The screenshot below is from the local application. It shows the discovery
interface only; it does not contain generated or mock recommendations.

![VibeSync home page](./docs/screenshots/vibesync-home.png)

## Features

- Describe a mood or listening scene in natural language.
- Interpret intent and retrieve real catalog records through pgvector.
- Rank tracks with semantic and available metadata signals.
- Create standard mixes or a four-phase Mood Journey.
- Save, rename, reorder, remove tracks from, export, and delete playlists.
- Use a persistent local developer identity in development and owner-scoped
  OIDC accounts outside development.
- Play previews and visit source pages only when catalog URLs exist.
- Run locally without OIDC or Upstash; optional local AI fallbacks are clearly
  labeled and lexical vectors are not semantic.

## Technology

Next.js App Router, React, TypeScript, Tailwind CSS, shadcn/ui, Lucide,
PostgreSQL 17, pgvector, Prisma 7 with the PostgreSQL driver adapter, Zod,
React Hook Form, and optional OpenAI embedding/mood-interpretation providers.

## Getting started

1. Install Node.js 20.19+, 22.12+, or 24+.
2. Copy `.env.example` to `.env` and adjust values if needed.
3. Install dependencies and start the development server:

   ```sh
   npm install
   npm run dev
   ```

Open [http://localhost:3000](http://localhost:3000).

Local development does not require OIDC sign-in or Upstash. Recommendation and
playlist APIs require a running, migrated PostgreSQL/pgvector database with
catalog tracks; missing database or AI configuration is reported as an error,
not replaced with fake tracks.

## Scripts

- `npm run dev` — start the development server.
- `npm run build` — create a production build.
- `npm start` — serve the production build.
- `npm run lint` — run ESLint.
- `npm run typecheck` — check TypeScript types.
- `npm test` — run unit, ranking, API-support, and conditional DB tests.
- `npm run test:e2e` — run Playwright UI and conditional real-DB flows.
- `npm run db:up` — start the local PostgreSQL/pgvector container.
- `npm run db:migrate` — apply development migrations.
- `npm run db:generate` — regenerate the Prisma client.
- `npm run db:migrate:deploy` — apply committed migrations outside development.
- `npm run db:status` — show migration status.
- `npm run db:studio` — open Prisma Studio.
- `npm run auth:e2e-session` — provision a session in the isolated E2E database.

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

## Architecture

```mermaid
flowchart LR
  Browser[Next.js UI] --> Routes[Route Handlers]
  Browser --> Auth[Auth.js OIDC]
  Auth --> DB[(PostgreSQL + pgvector)]
  Routes --> Services[Business services]
  Routes --> Limits[Upstash rate limiter]
  Services --> Mood[Mood interpreter]
  Services --> Embeddings[Embedding provider]
  Services --> Ranking[Compatibility and playlist ranking]
  Services --> Repos[Repositories]
  Repos --> DB
  Catalog[Metadata ingestion scripts] --> DB
  Embeddings --> DB
```

Route handlers validate requests and return a consistent response envelope.
Services orchestrate interpretation, embeddings, retrieval, ranking, and
playlist operations. Repositories own Prisma and parameterized vector SQL.
Secrets and provider clients stay server-side; the browser talks only to the
same-origin API.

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
embedding, authentication, and rate-limiter readiness;
`/api/health/db` remains an alias.

### Schema

| Model | Purpose | Important constraints |
| --- | --- | --- |
| `Track` | Catalog metadata, source tags, measured audio fields, source/license attribution, embedding and cache metadata. | UUID primary key; unique `(title, artist, album)` and `(source, sourceId)`; `vector(1536)`; HNSW cosine index. |
| `Playlist` | Saved query, mood metadata, owner, title, description, timestamps. | UUID primary key; nullable owner for legacy records; owner/creation index. |
| `PlaylistTrack` | Ordered track membership, match score, explanation. | UUID primary key; cascading foreign keys; unique `(playlistId, trackId)` and `(playlistId, position)`. |
| `User`, `Account`, `Session`, `VerificationToken` | Auth.js OIDC identities and database sessions. | Standard Prisma adapter models; cascading foreign keys. |

New playlists are assigned to a server-resolved identity (the Auth.js session
user outside development, or the fixed local developer user in development).
Every playlist list/detail/update/delete operation is owner-scoped; clients
cannot choose an owner ID. Pre-existing ownerless playlists remain in the
database but are intentionally inaccessible until an explicit reviewed data
migration assigns ownership.

### Authentication and rate limiting

When `NODE_ENV=development`, protected APIs use one fixed local developer
identity, persisted in the configured database. No client-supplied ID, header,
or query parameter can select that identity or impersonate another user. The
navigation shows "Local development"; no OIDC credentials are needed.

Auth.js OIDC and database sessions are still used in production and other
non-development environments. Configure `AUTH_SECRET`, `AUTH_OIDC_ISSUER`,
`AUTH_OIDC_CLIENT_ID`, and `AUTH_OIDC_CLIENT_SECRET`; the callback URL is
`{NEXT_PUBLIC_APP_URL}/api/auth/callback/vibesync-oidc`. Missing production
authentication configuration fails closed.

When Upstash credentials are configured, recommendations use its shared
10-requests-per-minute sliding window per user. Without credentials, only
development falls back to an in-memory limiter: limits are per process, reset
on restart, and do not coordinate across multiple instances. Production never
uses this fallback and returns `503` if shared rate limiting is unavailable.
Track browsing remains public; playlists stay owner-scoped in every mode.
`/api/health` distinguishes development fallbacks from configured production
services and continues to report actual database/pgvector failures.

The Prisma definition and committed SQL migrations are under
[`prisma/`](./prisma/). The initial SQL migration creates `vector` before
creating the vector column and HNSW index.

## Music catalog ingestion

The catalog pipeline uses the offline Free Music Archive (FMA) metadata
snapshot and remains metadata-only; it does not download audio or fabricate
measured track characteristics. Generic source tags are stored separately from
`moodTags`, which remain empty unless the source explicitly provides mood data.
The checked-in 200-track development sample is available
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

To regenerate the curated sample after acquiring the official metadata, run
`npm run catalog:sample:build`. It selects 200 unique records with attribution,
share-alike, CC0, or public-domain recording labels and excludes noncommercial,
no-derivatives, and unclear labels. See [`data/README.md`](./data/README.md)
for the source citation and license details.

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

Track documents contain only available title, artist, album, genre, year,
source tags, mood tags, duration, popularity, and measured acoustic/audio
fields. Missing values are omitted, and no mood or atmosphere labels are inferred. SHA-256 input hashes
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

### Local database-backed verification

The local API identity and in-memory limiter need no external auth services.
Database-backed tests and the Playwright save/edit/delete flow require an
isolated migrated test database, imported catalog, and embeddings generated
with the same provider/model selected by the app. OpenAI is optional; without
it, development uses clearly labeled lexical vectors (not semantic search).
For local testing, use PowerShell:

```powershell
npm run db:up
docker compose exec -T db createdb -U vibesync vibesync_test
$env:TEST_DATABASE_URL = "postgresql://vibesync:vibesync_dev_password@localhost:5432/vibesync_test?schema=public"
$developmentDatabaseUrl = "postgresql://vibesync:vibesync_dev_password@localhost:5432/vibesync?schema=public"
try {
  $env:DATABASE_URL = $env:TEST_DATABASE_URL
  npm run db:migrate:deploy
  npm run catalog:import:sample
  npm run embeddings:generate
} finally {
  $env:DATABASE_URL = $developmentDatabaseUrl
}
npm test
npm run test:e2e
```

If the test database has real OpenAI embeddings, configure `OPENAI_API_KEY`
before generating them and running tests. The optional OIDC/Upstash integration
test remains gated on those services; ordinary local API and browser testing
does not require them. Never point tests at a production or personal database.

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
| `GET /api/playlists` | Current identity's paginated saved playlists with track counts. |
| `POST /api/playlists` | Saves a playlist owned by the server-resolved identity. |
| `GET /api/playlists/:id` | Returns the current identity's playlist and ordered tracks. |
| `PATCH /api/playlists/:id` | Updates `title`, `description`, and/or the ordered retained `tracks` list (`trackId`, `position`). Omitted existing tracks are removed; new or unknown tracks are rejected. |
| `DELETE /api/playlists/:id` | Deletes a saved playlist. |
| `GET /api/health` | Reports application, database, pgvector, embedding, authentication, and rate-limiter health without exposing credentials. `/api/health/db` remains an alias. |

In development, recommendation requests use the fixed local identity and the
in-memory limiter when Upstash is absent. Outside development they require
Auth.js and the shared limiter. Endpoint integration verification uses actual
database catalog rows; OpenAI vectors and production-like OIDC/Upstash tests
are separately gated by their real service credentials.

## API reference

The endpoint table above is a quick index. Request/response fields, examples,
validation limits, error codes, and pagination details are in
[`docs/API.md`](./docs/API.md).

## Deployment

### Recommended initial hosting

- **Next.js:** Vercel, using its Next.js framework support and Node.js runtime.
- **PostgreSQL:** Neon, using a TLS-enabled connection string and its supported
  `pgvector` extension. Neon documents `CREATE EXTENSION vector` and supports
  pgvector on its plans. Enable the extension in the exact database before
  applying migrations. See [Neon pgvector
  docs](https://neon.com/docs/extensions/pgvector) and [Vercel's Next.js
  docs](https://vercel.com/docs/frameworks/full-stack/nextjs).
- **Rate limiting:** Upstash Redis REST, configured with its HTTPS URL and
  access token.

Other Node.js hosts and managed PostgreSQL providers can work, but confirm
support for the `vector` extension, HNSW index creation, TLS, and the required
vector dimension first. The local Docker Compose file is for development only.

### Production configuration and release order

1. Provision managed PostgreSQL and enable pgvector:

   ```sql
   CREATE EXTENSION IF NOT EXISTS vector;
   ```

2. Configure Auth.js OIDC and Upstash Redis. Set `AUTH_SECRET`,
   `AUTH_OIDC_ISSUER`, `AUTH_OIDC_CLIENT_ID`, `AUTH_OIDC_CLIENT_SECRET`,
   `UPSTASH_REDIS_REST_URL`, and `UPSTASH_REDIS_REST_TOKEN` in the host's
   secret manager. Register
   `{NEXT_PUBLIC_APP_URL}/api/auth/callback/vibesync-oidc` with the OIDC
   provider.
3. Set server-side `DATABASE_URL` to the provider's TLS-enabled connection
   string. Prefer the provider's pooled URL for serverless deployments,
   following its transaction-pooling compatibility guidance. Set
   `OPENAI_API_KEY` in the host's secret manager if real semantic embeddings
   and LLM mood interpretation are required. Never prefix secrets with
   `NEXT_PUBLIC_`.
4. Configure `NEXT_PUBLIC_APP_URL` to the deployed origin. Keep
   `TEST_DATABASE_URL` confined to CI and use a separate disposable database.
5. Build and apply migrations in a controlled deployment job:

   ```sh
   npm ci
   npm run db:migrate:deploy
   npm run build
   ```

   Production refuses the development-only lexical embedding fallback. Check
   `GET /api/health` after deploy.
6. Acquire, validate, and import FMA metadata on a trusted one-off runner; then
   run `npm run embeddings:generate`. This calls the configured embedding
   provider and may incur costs. Do not put catalog downloads, imports, or
   full-catalog embedding generation in a web request or build step.

Vercel and Neon are a recommended starting point, not a claim that this
repository has been deployed or load-tested there. Configure database
connection pooling, backups, region proximity, function limits, and observability
for the selected plan. See [Next.js self-hosting
guidance](https://nextjs.org/docs/app/guides/self-hosting) for compatible
Node.js alternatives.

## Known limitations

- Production Auth.js/Upstash integrations need external OIDC and Redis
  configuration and have not been live-verified here. Local development uses
  its fixed database user and process-local limiter.
- Legacy playlists without `userId` are intentionally hidden and need a
  reviewed ownership migration if they must be retained for individual users.
- Without OpenAI credentials in development, embeddings are lexical feature
  vectors and do not provide semantic search. Production refuses this mode.
- The FMA sample is small and lacks controlled mood tags. Full-source FMA is a
  historical metadata snapshot; per-recording audio licenses vary.
- Database-backed ingestion, vector retrieval, and playlist CRUD require
  PostgreSQL/pgvector and a populated catalog. Semantic retrieval additionally
  requires real embeddings and an OpenAI key; production auth/rate limits
  require OIDC and Upstash. These have not been live-verified in this
  environment.
- No live music-provider integrations or background job queue are included.

## Future improvements

- Add abuse protection for non-AI write endpoints and production observability.
- Add database-backed CI and real-browser E2E runs using an isolated test
  database and provisioned auth session.
- Benchmark pgvector recall/latency and query plans at representative catalog
  sizes; tune HNSW and pool settings from measured results.
- Add observability for provider latency, DB pool saturation, and recommendation
  quality, with privacy-aware retention.
- Add reviewed, licensed metadata sources for richer artwork, previews, and
  mood labels.
