# VibeSync

VibeSync is a mood-based music discovery app. This repository contains the
initial web application foundation; playlist recommendations and integrations
are not implemented yet.

## Getting started

1. Install Node.js 20.9 or newer.
2. Copy `.env.example` to `.env.local` and adjust values if needed.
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

## Project structure

- `src/app` — App Router routes and global styles.
- `src/components` — shared layout and feature UI.
- `src/config` — validated runtime configuration.
- `src/lib`, `src/utils`, `src/services`, `src/hooks` — shared foundation
  modules for future features.
- `src/types`, `src/constants` — shared types and constants.
- `scripts`, `public`, `tests` — project scripts, static assets, and tests.

Path alias `@/*` resolves to `src/*`.
