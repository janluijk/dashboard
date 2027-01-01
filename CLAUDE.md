# Project notes for Claude

## Workflow
- Personal project, single user (the repo owner). Work directly on `main`.
- Commit and push after every change; no need to ask.

## What this is
A hub: one Next.js app with one folder per small project. The home page (`src/app/page.tsx`) renders the list in `src/lib/projects.ts`.

## Adding a project
1. Add an entry to `PROJECTS` in `src/lib/projects.ts` (`isLive: false` until it works).
2. Create `src/app/<slug>/page.tsx`. A project may have its own look; the shared tokens (paper, paper-deep, ink, muted, rule, accent, surface, surface-strong, line; fonts sans, serif, mono; `.serif`, `.tracked`, `.data`, `.pill`, `.fx-rise`, `.fx-glow`) are in `src/app/globals.css`. House style: dark, Strava orange (#fc4c02) as the only accent, soft and lively: Instrument Sans for UI, STIX Two Text for titles and long reads, IBM Plex Mono for numbers; rounded cards on translucent surfaces (`rounded-3xl border-line bg-surface`), pill buttons, a soft orange glow, short rise-in animations, hover lifts. Little text. Long-form pages wrap their content in `.article` (serif, rounded tables with an orange rule under the header). The trainingsplan keeps its own HUD look (`hud.css`).
3. Private project: start the page with `getCurrentUser()` and render `<LoginScreen next="/<slug>" />` when there is no user. API routes guard with `requireUser().catch(() => null)` and return 401.
4. `npm run build` must finish without errors or warnings; `npm test` runs `tests/`.

## Stack
- Next.js 16 (App Router) + React 19, Drizzle ORM + Postgres, Tailwind CSS v4.
- JWT session cookie (jose); Strava OAuth for login only (`src/lib/strava`). Only athletes in `ALLOWED_STRAVA_ATHLETE_IDS` (comma separated, `src/lib/auth/allowlist.ts`) get in; unset means nobody. The callback refuses others before storing anything and sends them to `/geweigerd` (shows their Strava id). The session JWT carries `athleteId`; `getCurrentUser` re-checks the allowlist on every request. Run data comes from intervals.icu (`src/lib/trainingsplan/intervals.ts`, `INTERVALS_API_KEY` + `INTERVALS_ATHLETE_ID`, Basic auth `API_KEY:<key>`).
- Schema in `src/lib/db/schema.ts` holds only `users`. The Neon database still has the tables of the removed dashboard features (activities, todos, albums, segments, ...). `npm run db:push` will offer to drop them; decide consciously.

## Stafkaart
- `src/lib/stafkaart/source.ts` loads a run from intervals.icu (laps = `icu_intervals`, km splits from the streams); `card-data.ts` turns it into a table.
- Lap heart rate everywhere (card, checks, trainingsplan laps) is the end heart rate: rounded mean of the last 30 s of the lap (`loadIntervals` in `src/lib/stafkaart/source.ts`), labelled EIND-HR / eind-hr. A flat line in the second half (strap dropped out) gives none. Km splits keep the plain mean. Decided by the owner for the whole block.
- `src/lib/stafkaart/Card.tsx` is the satori layout (flexbox only, no SVG `<text>`), `render.tsx` loads the fonts from `assets/fonts`.

## Afvinken
- The hub (`TodayZen` → `WorkoutChecks.tsx`) lists this week's planned intervals.icu workouts up to today. `src/lib/trainingsplan/check.ts` compares each with its run (`paired_activity_id`, else a run that day): distance ≥ 92% of plan; for a repeat block in `workout_doc`, laps within 15 s/km of the work pace are reps (total ≥ 90% of plan, pace within ±3 s of the range, peak end hr < `THRESHOLD_HR_CAP` (172, just under LTHR 175)); otherwise the easy pace must not be faster than the range. 20 s strides are not checked. Strength counts when a WeightTraining activity exists that day.

## Hardlopen
- `content/hardlopen.md` is the owner's running notebook; `src/lib/hardlopen/notebook.ts` parses it, `src/app/hardlopen/page.tsx` renders it.
- A claim is a `## Title` section whose first line is `- Status:` (open, gesteund, verworpen), then the claim text and an optional `### Ondervinding`. Other `##` sections (Revisies) render collapsed at the bottom. HTML comments are ignored; the template sits in one.
- Write the owner's views as given. Do not correct or soften them; only fix form. Rejected claims stay in the document. Log every change under `## Revisies`.

## Blessure
- `content/blessure.md` is the log and handover of the owner's left-calf injury (since late Nov 2026): agreed pain scale, run rules, timeline, tests, hypotheses, current plan. Read its handover section first when the owner talks about the injury, and update the timeline and plan after each reported run (commit and push).

## Album van de week
- `/album` is for five friends: Discord OAuth login (`src/lib/aotw/session.ts`, cookie `aotw_session`), only members of the Discord server `AOTW_GUILD_ID` get in. Locally, `AOTW_DEV_LOGIN=1` in `next dev` shows a "play as" switch on the login screen.
- Extra look on top of the house style: cover backdrop, record sleeve, score bars (`src/app/album/album.css`).
- `/album` is this week (rate, everyone's scores, comments), `/album/<pickId>` an earlier week, `/album/queue` the next draw, who is in the pot, your queue and the top 5. Scores are visible to everyone right away.
- Data lives in Postgres schema `aotw` (guilds, participants, albums = queue, picks, ratings, comments, members, user_preferences); DDL in `src/lib/aotw/schema.sql`, created once by the SQLite migration of the old bot. Not in Drizzle, so `db:push` does not touch it.
- The Discord bot lives in the hub (it replaced the Railway bot, fork of `Aliijjn/album-of-the-week`). No gateway connection: Discord posts slash commands to `/api/aotw/interactions` (Ed25519-signed, `DISCORD_PUBLIC_KEY`), the bot user of the same Discord app as the login (`DISCORD_CLIENT_ID`, `DISCORD_BOT_TOKEN`) posts via REST. Commands are in Dutch and few (`help`, `current`, `rate`, `status`, `queue add/list/remove`, `admin setup/pause/reroll`); history and scores live on the site. Register them with `node --env-file=.env.local scripts/aotw-register.mjs`.
- The weekly draw (`src/lib/aotw/draw.ts`, ported from the bot): pick a person who has not had a turn this round, then their oldest album; freeze the previous album's scores in the pick's `summary_json`; announce summary + album with Discord nonces. The Vercel schedule `aotw-draw` (vercel.json, every 15 min, Hobby jitter up to 15 min) calls `/api/aotw/tick` with `CRON_SECRET`; every bot command also runs it. Only `AOTW_GUILD_ID` is drawn.
- Every write to a guild's queue or picks first locks its row (`SELECT ... FROM aotw.guilds WHERE id=... FOR UPDATE`); ratings take `FOR SHARE`. Delivery holds an advisory lock.
- Covers and links: Spotify search API when `SPOTIFY_CLIENT_*` is set, otherwise an iTunes cover and a Spotify search link; cached for a week.

## Zones and /ide
- Multi-zones: `ZONES` in `src/lib/zones.ts` (path + env var holding the deployment URL); `next.config.ts` rewrites `/<path>` and `/<path>/*` there. Unset env var = no rewrite. Rewrites only change after a redeploy. Tile in `projects.ts` with `isZone: true` (plain `<a>`, live once the env var is set). Zone access and session check: `docs/zones.md`.
- `/melissa` (light Melissa, for the phone when the pc is off): jot a to-do (type or browser speech), today's list, tick off. The browser talks to the to-do zone directly (`/todo/api/items`, same-origin, hub cookie), so the hub needs no token. Offline: queue + last list in localStorage (`src/lib/melissa/wachtrij.ts`, tests in `tests/melissa.test.mjs`), service worker `/melissa/sw.js` (scope `/melissa` via `Service-Worker-Allowed`) serves the last page without network. Connection chips: internet, to-do, pc (same `no-cors` /health check as `/ide`, `src/lib/ide-bereikbaar.ts`). `/ide` links here when the pc is off. Chat with Jan's profile comes later.
- `/ide`: `IDE_URL` (or `NEXT_PUBLIC_IDE_URL`) must be `https://<pc>.<tailnet>.ts.net` (`src/lib/ide.ts`, otherwise ignored), shown only after login. The browser does a `no-cors` GET of `/health` (no Origin header, the IDE's checks stay as they are). No iframe. Never weaken the IDE's access (Tailscale Serve, never Funnel).
