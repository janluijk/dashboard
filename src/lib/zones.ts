// Multi-zones: paths of the hub that are served by another Vercel deployment (own repo, own
// project, `basePath` equal to the path). The hub rewrites `/<path>` and `/<path>/*` there, so the
// browser only ever sees the hub domain and the session cookie goes along. See docs/zones.md.
//
// A zone whose env var is unset gets no rewrite: the path then 404s in the hub, nothing crashes.
// Rewrites are fixed at build time: after setting or changing the env var, redeploy the hub.

export type Zone = {
  /** Path in the hub and `basePath` of the zone, without trailing slash. */
  path: `/${string}`;
  /** Env var with the zone's deployment URL, e.g. https://todo-janluijk.vercel.app */
  envVar: string;
};

export const ZONES: Zone[] = [
  { path: '/todo', envVar: 'TODO_ZONE_URL' },
  { path: '/inrichting', envVar: 'INRICHTING_ZONE_URL' },
];

export type Rewrite = { source: string; destination: string };

/** Zone base URL from the env, or null when unset or not an http(s) URL. */
export function zoneUrl(zone: Zone, env: Record<string, string | undefined> = process.env): string | null {
  const raw = env[zone.envVar]?.trim();
  if (!raw) {
    return null;
  }
  try {
    const url = new URL(raw);
    const isHttp = url.protocol === 'https:' || url.protocol === 'http:';
    return isHttp ? url.origin : null;
  } catch {
    return null;
  }
}

export function zoneRewrites(zones: Zone[] = ZONES, env: Record<string, string | undefined> = process.env): Rewrite[] {
  return zones.flatMap((zone) => {
    const base = zoneUrl(zone, env);
    if (!base) {
      return [];
    }
    return [
      { source: zone.path, destination: `${base}${zone.path}` },
      { source: `${zone.path}/:path*`, destination: `${base}${zone.path}/:path*` },
    ];
  });
}
