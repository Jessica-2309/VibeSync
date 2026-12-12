# VibeSync

VibeSync is a mood-based music discovery app. This repository contains the
initial web application foundation; playlist recommendations and integrations
are not implemented yet.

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
use pgvector `vector(1536)`, sized for OpenAI `text-embedding-3-small`. This
selects a storage dimension only; no embedding generation or recommendation
logic is implemented.

The embedding field is Prisma `Unsupported("vector(1536)")`, not JSON or text.
The track repository uses parameterized raw SQL to write vectors and order
nearest tracks with pgvector cosine distance; an HNSW cosine index is created
in the initial migration. `GET /api/health/db` checks both database access and
the installed pgvector extension.

## Music catalog ingestion

The catalog pipeline uses the offline Free Music Archive (FMA) metadata
snapshot. It adds no AI recommendations, embedding generation, or audio
download. The checked-in development sample is available without a third-party
music API. See [data/README.md](./data/README.md) for source comparison,
licensing and attribution, field limitations, and acquisition instructions.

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
