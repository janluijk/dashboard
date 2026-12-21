# Zones: eigen repo, zelfde hub

Elke pagina met een eigen repo is een Next.js-"zone": eigen Vercel-project, `basePath` gelijk aan het pad in de hub. De hub stuurt `/<pad>` en `/<pad>/*` door (rewrite, geen redirect). De browser ziet alleen het hub-domein.

## Nieuwe zone aansluiten

1. Zone: `basePath: '/<pad>'` in `next.config.ts`. Alle links binnen de zone met `next/link`; naar de hub of een andere zone met een gewone `<a href="/">`.
2. Hub: regel in `ZONES` (`src/lib/zones.ts`), bv. `{ path: '/recepten', envVar: 'RECEPTEN_ZONE_URL' }`, en een tegel in `src/lib/projects.ts` met `isZone: true`.
3. Vercel, hubproject: env var (bv. `RECEPTEN_ZONE_URL=https://recepten-janluijk.vercel.app`), daarna **redeploy** van de hub. Rewrites worden bij de build vastgelegd.
4. Zone-project: Deployment Protection alleen op previews (`ssoProtection.deploymentType = preview`; op productie faalt de rewrite), en dezelfde `SESSION_SECRET` en `ALLOWED_STRAVA_ATHLETE_IDS` als de hub.

Ontbreekt de env var, dan geen rewrite: het pad geeft een 404 in de hub en de tegel staat op "binnenkort".

## Toegang: dezelfde login als de hub

Er is één login: Strava via de hub. De zone logt zelf niet in.

- Cookie `dashboard_session` (httpOnly, `path=/`, op het hub-domein) gaat via de rewrite mee naar de zone.
- Inhoud: JWT, HS256, getekend met `SESSION_SECRET`, payload `{ userId: number, athleteId: number }`, 30 dagen.
- De zone controleert: handtekening + vervaldatum, en `athleteId` staat in `ALLOWED_STRAVA_ATHLETE_IDS` (komma-gescheiden; leeg = niemand). Dat is dezelfde check die de hub bij elk verzoek doet.
- Geen of ongeldige sessie: pagina's sturen door naar `/api/auth/login?next=/<pad>` (de Strava-login van de hub, komt na inloggen terug). API-routes geven 401.
- Direct bezoek aan `<zone>.vercel.app` heeft geen cookie en komt dus niet verder dan die redirect.

Kopieer dit naar de zone (`src/lib/sessie.ts`, met `jose`):

```ts
import { jwtVerify } from 'jose';
import { cookies } from 'next/headers';

export const SESSIE_COOKIE = 'dashboard_session';

function magErin(athleteId: unknown): boolean {
  const ids = (process.env.ALLOWED_STRAVA_ATHLETE_IDS ?? '').split(',').map((d) => d.trim()).filter((d) => /^\d+$/.test(d)).map(Number);
  return typeof athleteId === 'number' && Number.isSafeInteger(athleteId) && athleteId > 0 && ids.includes(athleteId);
}

/** Sessie van de hub, of null. Faalt dicht als SESSION_SECRET ontbreekt. */
export async function haalSessie(): Promise<{ userId: number; athleteId: number } | null> {
  const secret = process.env.SESSION_SECRET;
  const token = (await cookies()).get(SESSIE_COOKIE)?.value;
  if (!secret || !token) return null;
  const res = await jwtVerify(token, new TextEncoder().encode(secret), { algorithms: ['HS256'] }).catch(() => null);
  const p = res?.payload as { userId?: unknown; athleteId?: unknown } | undefined;
  if (!p || typeof p.userId !== 'number' || !magErin(p.athleteId)) return null;
  return { userId: p.userId, athleteId: p.athleteId as number };
}

// Pagina:   if (!(await haalSessie())) redirect('/api/auth/login?next=/todo');
// API-route: if (!(await haalSessie())) return new Response('Unauthorized', { status: 401 });
```

Uitloggen gaat via de hub (`/api/auth/logout`); dat wist het cookie voor alle zones tegelijk.
