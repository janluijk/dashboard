const INTERVALS_API_BASE = 'https://intervals.icu/api/v1';
const REVALIDATE_SECONDS = 15 * 60;

export type IcuActivity = {
  id: string;
  start_date_local: string;
  type: string;
  name: string | null;
  distance: number | null;
  moving_time: number | null;
  average_heartrate: number | null;
  max_heartrate: number | null;
  icu_training_load: number | null;
  interval_summary: string[] | null;
};

export type IcuWellness = {
  id: string;
  restingHR: number | null;
  hrv: number | null;
  sleepSecs: number | null;
  ctl: number | null;
  atl: number | null;
};

export type IcuInterval = {
  type: string;
  distance: number | null;
  moving_time: number | null;
  average_speed: number | null;
  average_heartrate: number | null;
  max_heartrate: number | null;
};

type Credentials = { athleteId: string; authorization: string };

function readCredentials(): Credentials | null {
  const apiKey = process.env.INTERVALS_API_KEY;
  const athleteId = process.env.INTERVALS_ATHLETE_ID;
  const isConfigured = !!apiKey && !!athleteId;
  if (!isConfigured) {
    return null;
  }
  const authorization = `Basic ${Buffer.from(`API_KEY:${apiKey}`).toString('base64')}`;
  return { athleteId, authorization };
}

async function getJson<T>(credentials: Credentials, path: string): Promise<T | null> {
  const response = await fetch(`${INTERVALS_API_BASE}${path}`, {
    headers: { Authorization: credentials.authorization, Accept: 'application/json' },
    next: { revalidate: REVALIDATE_SECONDS },
  }).catch(() => null);
  const isOk = !!response && response.ok;
  if (!isOk) {
    return null;
  }
  return (await response.json()) as T;
}

export function isIntervalsConfigured(): boolean {
  return readCredentials() !== null;
}

export async function fetchActivities(oldest: string, newest: string): Promise<IcuActivity[] | null> {
  const credentials = readCredentials();
  if (!credentials) {
    return null;
  }
  return getJson<IcuActivity[]>(credentials, `/athlete/${credentials.athleteId}/activities?oldest=${oldest}&newest=${newest}`);
}

export async function fetchWellness(oldest: string, newest: string): Promise<IcuWellness[] | null> {
  const credentials = readCredentials();
  if (!credentials) {
    return null;
  }
  return getJson<IcuWellness[]>(credentials, `/athlete/${credentials.athleteId}/wellness?oldest=${oldest}&newest=${newest}`);
}

export async function fetchIntervals(activityId: string): Promise<IcuInterval[]> {
  const credentials = readCredentials();
  if (!credentials) {
    return [];
  }
  const result = await getJson<{ icu_intervals?: IcuInterval[] }>(credentials, `/activity/${activityId}/intervals`);
  return result?.icu_intervals ?? [];
}
