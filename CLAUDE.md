# Project notes for Claude

## Workflow
- Personal project, single user (the repo owner). Work directly on `main`.
- Ask before committing or deploying.

## What this is
A hub: one Next.js app with one folder per small project. The home page (`src/app/page.tsx`) renders the list in `src/lib/projects.ts`.

## Adding a project
1. Add an entry to `PROJECTS` in `src/lib/projects.ts` (`isLive: false` until it works).
2. Create `src/app/<slug>/page.tsx`. A project may have its own look; the shared tokens (paper, paper-deep, ink, muted, rule, accent, serif, mono, `.tracked`, `.data`) are in `src/app/globals.css`. House style: dark with Strava orange (#fc4c02) as the only accent, scientific, STIX Two Text + IBM Plex Mono, tables with a full grid and an orange rule under the header. Long-form pages (articles) wrap their content in `.article`, which styles headings, links, lists, quotes and tables.
3. Private project: start the page with `getCurrentUser()` and render `<LoginScreen next="/<slug>" />` when there is no user. API routes guard with `requireUser().catch(() => null)` and return 401.
4. `npm run build` must finish without errors or warnings.

## Stack
- Next.js 16 (App Router) + React 19, Drizzle ORM + Postgres, Tailwind CSS v4.
- JWT session cookie (jose); Strava OAuth for auth (`src/lib/strava`).
- Schema in `src/lib/db/schema.ts` holds only `users`. The Neon database still has the tables of the removed dashboard features (activities, todos, albums, segments, ...). `npm run db:push` will offer to drop them; decide consciously.

## Stafkaart
- `src/lib/stafkaart/card-data.ts` turns a Strava activity into a table. Laps 7% faster than the median lap are reps (distance rounded to 100 m, 50 m under 300 m); without reps the km splits form the rows.
- `src/lib/stafkaart/Card.tsx` is the satori layout (flexbox only, no SVG `<text>`), `render.tsx` loads the fonts from `assets/fonts`.

## Hardlopen
- `content/hardlopen.md` is the owner's running notebook; `src/lib/hardlopen/notebook.ts` parses it, `src/app/hardlopen/page.tsx` renders it.
- A claim is a `## S<n> Title` section starting with `- Status:` (open, gesteund, verworpen), `- Zekerheid:`, `- Sinds:`, `- Herzien:` lines, then `### Stelling`, `### Voorspelling`, `### Falsificatie`, `### Waarnemingen`. Other `##` sections render as appendices. HTML comments are ignored; the template sits in one.
- Write the owner's views as given. Do not correct or soften them; only fix form. Rejected claims stay in the document. Log every change under `## Revisies`.

## Album van de week
- `/album` is for five friends: Discord OAuth login (`src/lib/aotw/session.ts`, cookie `aotw_session`), only members of the Discord server `AOTW_GUILD_ID` get in. Locally, `AOTW_DEV_LOGIN=1` in `next dev` shows a "play as" switch on the login screen.
- Own look: Instrument Sans, rounded cards, cover backdrop, light animations (`src/app/album/album.css`). Little text, no explanations.
- `/album` is this week (rate, everyone's scores, comments), `/album/<pickId>` an earlier week, `/album/queue` the next draw, who is in the pot, your queue and the top 5. Scores are visible to everyone right away, unlike in the bot.
- Data lives in Postgres schema `aotw` (guilds, participants, albums = queue, picks, ratings, comments, members). The Discord bot (fork of `Aliijjn/album-of-the-week`) owns the DDL and the weekly draw; the site writes queue entries, ratings and comments. Not in Drizzle, so `db:push` does not touch it.
- Every write to a guild's queue first locks its row (`SELECT ... FROM aotw.guilds WHERE id=... FOR UPDATE`); ratings take `FOR SHARE`. The bot does the same.
- Covers and links: Spotify search API when `SPOTIFY_CLIENT_*` is set, otherwise an iTunes cover and a Spotify search link; cached for a week.
