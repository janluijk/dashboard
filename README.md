# Hub

One Next.js app on Vercel that hosts small personal projects. Every project is a folder under `src/app/<slug>` and a row in `src/lib/projects.ts`. The home page lists them.

## Projects

| Slug | What | Access |
|---|---|---|
| `/stafkaart` | Journal-style table of a Strava run (reps or km splits with time, pace, HR), shareable to Strava from the phone | Strava login |
| `/hardlopen` | Running articles with infographics | Public, not built yet |

## Stack

- Next.js 16 (App Router) + React 19, Tailwind CSS v4
- Drizzle ORM + Neon Postgres, only the `users` table (Strava tokens)
- JWT session cookie (jose), Strava OAuth
- `next/og` renders the Stafkaart PNG server side with the fonts in `assets/fonts`

## Setup

1. `npm install`
2. Copy `.env.example` to `.env.local` and fill it in. The Strava app lives at https://www.strava.com/settings/api
3. `npm run dev`

## Deploy

`vercel --prod`, or connect the GitHub repo in Vercel so every push to `main` deploys.
