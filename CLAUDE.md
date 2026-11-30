# Project notes for Claude

## Workflow
- Personal project, single user (the repo owner). Work directly on `main`.
- Ask before committing or deploying.

## What this is
A hub: one Next.js app with one folder per small project. The home page (`src/app/page.tsx`) renders the list in `src/lib/projects.ts`.

## Adding a project
1. Add an entry to `PROJECTS` in `src/lib/projects.ts` (`isLive: false` until it works).
2. Create `src/app/<slug>/page.tsx`. A project may have its own look; the shared tokens (sand, forest, trail, serif, mono, `.contours`, `.tracked`) are in `src/app/globals.css`.
3. Private project: start the page with `getCurrentUser()` and render `<LoginScreen next="/<slug>" />` when there is no user. API routes guard with `requireUser().catch(() => null)` and return 401.
4. `npm run build` must finish without errors or warnings.

## Stack
- Next.js 16 (App Router) + React 19, Drizzle ORM + Postgres, Tailwind CSS v4.
- JWT session cookie (jose); Strava OAuth for auth (`src/lib/strava`).
- Schema in `src/lib/db/schema.ts` holds only `users`. The Neon database still has the tables of the removed dashboard features (activities, todos, albums, segments, ...). `npm run db:push` will offer to drop them; decide consciously.

## Stafkaart
- `src/lib/stafkaart/card-data.ts` turns a Strava activity into card data. Laps 7% faster than the median lap are reps; without reps the km splits form the profile.
- `src/lib/stafkaart/Card.tsx` is the satori layout (flexbox only, no SVG `<text>`), `render.tsx` loads the fonts from `assets/fonts`.
