import { eq } from 'drizzle-orm';
import { db } from '@/lib/db/client';
import { users, type User } from '@/lib/db/schema';
import { refreshAccessToken } from './oauth';

const STRAVA_API_BASE = 'https://www.strava.com/api/v3';
const REFRESH_LEEWAY_MS = 60 * 1000;

async function ensureFreshToken(user: User): Promise<User> {
  const isStillFresh = user.tokenExpiresAt.getTime() - REFRESH_LEEWAY_MS > Date.now();
  if (isStillFresh) {
    return user;
  }

  const refreshed = await refreshAccessToken(user.refreshToken);
  const tokenExpiresAt = new Date(refreshed.expires_at * 1000);

  const [updated] = await db
    .update(users)
    .set({
      accessToken: refreshed.access_token,
      refreshToken: refreshed.refresh_token,
      tokenExpiresAt,
    })
    .where(eq(users.id, user.id))
    .returning();

  return updated;
}

async function loadUser(userId: number): Promise<User> {
  const rows = await db.select().from(users).where(eq(users.id, userId)).limit(1);
  const user = rows[0];
  const exists = !!user;
  if (!exists) {
    throw new Error(`No user row for id ${userId}`);
  }
  return user;
}

export type StravaClient = {
  fetch: (path: string, init?: RequestInit) => Promise<Response>;
};

export async function getStravaClient(userId: number): Promise<StravaClient> {
  let user = await loadUser(userId);
  user = await ensureFreshToken(user);

  async function call(path: string, init?: RequestInit): Promise<Response> {
    const url = path.startsWith('http') ? path : `${STRAVA_API_BASE}${path}`;
    const headers = new Headers(init?.headers);
    headers.set('Authorization', `Bearer ${user.accessToken}`);
    const res = await fetch(url, { ...init, headers });

    const isUnauthorized = res.status === 401;
    if (!isUnauthorized) {
      return res;
    }

    user = await ensureFreshToken({ ...user, tokenExpiresAt: new Date(0) });
    const retryHeaders = new Headers(init?.headers);
    retryHeaders.set('Authorization', `Bearer ${user.accessToken}`);
    return fetch(url, { ...init, headers: retryHeaders });
  }

  return { fetch: call };
}

export const RUN_SPORT_TYPES = new Set(['Run', 'TrailRun', 'VirtualRun']);

export type StravaSummaryActivity = {
  id: number;
  name: string;
  sport_type: string;
  distance: number;
  moving_time: number;
  start_date_local: string;
};

export type StravaLap = {
  distance: number;
  elapsed_time: number;
  moving_time: number;
  average_heartrate?: number;
};

export type StravaDetailedActivity = StravaSummaryActivity & {
  elapsed_time: number;
  average_heartrate?: number;
  laps?: StravaLap[];
  splits_metric?: StravaLap[];
};

async function fetchJson<T>(client: StravaClient, path: string): Promise<T> {
  const res = await client.fetch(path);
  const isOk = res.ok;
  if (!isOk) {
    throw new Error(`Strava fetch ${path} failed: ${res.status} ${await res.text()}`);
  }
  return (await res.json()) as T;
}

export async function fetchRecentRuns(client: StravaClient, count: number): Promise<StravaSummaryActivity[]> {
  const recent = await fetchJson<StravaSummaryActivity[]>(client, '/athlete/activities?per_page=60');
  return recent.filter((a) => RUN_SPORT_TYPES.has(a.sport_type)).slice(0, count);
}

export async function fetchActivity(client: StravaClient, id: number): Promise<StravaDetailedActivity> {
  return fetchJson<StravaDetailedActivity>(client, `/activities/${id}`);
}
