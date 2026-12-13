# Contributing to VibeSync

Thanks for helping improve VibeSync. Keep changes focused, preserve real-catalog
behavior, and document operational limitations rather than disguising them
with mock data or fallback success responses.

## Prerequisites

- Node.js 20.19+, 22.12+, or 24+.
- npm (lockfile is `package-lock.json`).
- Docker Compose and Python 3 for local PostgreSQL/FMA acquisition.
- Chromium for Playwright E2E tests (`npx playwright install chromium`).
- A disposable PostgreSQL database with pgvector for database-backed tests.
- OpenAI credentials for semantic embeddings (optional; local lexical fallback
  is non-semantic).

## Local workflow

1. Copy `.env.example` to `.env`. Use a separate database for tests.
2. Install packages and prepare local PostgreSQL:

   ```sh
   npm ci
   npm run db:up
   npm run db:migrate
   npm run db:generate
   npm run catalog:import:sample
   npm run embeddings:generate
   ```

3. Start the app with `npm run dev`.
4. Before submitting changes, run:

   ```sh
   npm run typecheck
   npm run lint
   npm test
   npm run test:e2e
   npm run build
   ```

`npm test` and the database-backed Playwright scenario report a clearly
explained skip when `TEST_DATABASE_URL` is not configured. Local development
uses the persisted local identity and in-memory rate limiter, so OIDC and
Upstash are not required. Point `TEST_DATABASE_URL` at a disposable database,
apply migrations, import the sample, and generate embeddings with the provider
selected for the app. Add OpenAI credentials only when testing real semantic
embeddings. OIDC/Upstash integration remains optional and production-specific.
Never point automated tests at production or a personal database containing
user data.

Playwright starts a local Next.js development server on port 3100. To use
another browser executable in constrained environments, set
`PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH`; otherwise install Playwright's browser
with `npx playwright install chromium`.

## Engineering expectations

- Keep API handlers thin; put business behavior in services and persistence in
  repositories.
- Validate untrusted input with Zod. Parameterize all SQL. Restrict catalog
  URLs to HTTP(S), and do not render placeholder tracks or claim lexical
  embeddings are semantic.
- Keep secrets server-side. Do not add credentials to commits, screenshots,
  logs, fixtures, or example API payloads.
- Use only catalog-backed tracks and source-supported metadata. Preserve
  per-track license and attribution data; do not download or commit audio.
- Add focused tests for new behavior and keep DB-dependent tests isolated and
  cleanup-safe.
- Update `README.md` or `docs/API.md` when public behavior or setup changes.
- Keep components keyboard-accessible and verify mobile, tablet, and desktop
  layouts when UI changes.

## Catalog and licensing

The bundled sample is derived from the FMA metadata dataset; it is not invented
music data. Review [`data/README.md`](./data/README.md) before changing catalog
fields, attribution, import behavior, or licensing statements.

## Pull requests

Include a concise description, the tests actually run, any skipped tests and
why, and database/provider setup needed to reproduce results. Do not describe a
feature as end-to-end verified unless it was exercised against the real
services it depends on.
