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
  start_index: number;
  end_index: number;
  distance: number | null;
  moving_time: number | null;
  elapsed_time: number | null;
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

async function getJson<T>(credentials: Credentials, path: string, revalidate = REVALIDATE_SECONDS): Promise<T | null> {
  const response = await fetch(`${INTERVALS_API_BASE}${path}`, {
    headers: { Authorization: credentials.authorization, Accept: 'application/json' },
    next: { revalidate },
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

export async function fetchActivities(oldest: string, newest: string, revalidate = REVALIDATE_SECONDS): Promise<IcuActivity[] | null> {
  const credentials = readCredentials();
  if (!credentials) {
    return null;
  }
  return getJson<IcuActivity[]>(credentials, `/athlete/${credentials.athleteId}/activities?oldest=${oldest}&newest=${newest}`, revalidate);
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

export type IcuActivityDetail = IcuActivity & {
  elapsed_time: number | null;
  icu_intervals?: IcuInterval[];
};

export type IcuStreams = Partial<Record<'time' | 'distance' | 'heartrate', (number | null)[]>>;

const ACTIVITY_ID = /^i?\d+$/;

export function isActivityId(id: string): boolean {
  return ACTIVITY_ID.test(id);
}

export async function fetchActivityDetail(activityId: string): Promise<IcuActivityDetail | null> {
  const credentials = readCredentials();
  if (!credentials || !isActivityId(activityId)) {
    return null;
  }
  return getJson<IcuActivityDetail>(credentials, `/activity/${activityId}?intervals=true`, 60);
}

export async function fetchStreams(activityId: string): Promise<IcuStreams> {
  const credentials = readCredentials();
  if (!credentials || !isActivityId(activityId)) {
    return {};
  }
  const result = await getJson<{ type: string; data: (number | null)[] }[]>(credentials, `/activity/${activityId}/streams?types=time,distance,heartrate`, 60);
  return Object.fromEntries((result ?? []).map((stream) => [stream.type, stream.data]));
}

export type IcuPace = { start: number; end: number; units: string };

export type IcuStep = {
  text?: string;
  duration?: number;
  distance?: number;
  reps?: number;
  warmup?: boolean;
  cooldown?: boolean;
  pace?: IcuPace;
  steps?: IcuStep[];
};

export type IcuEvent = {
  id: number;
  start_date_local: string;
  category: string;
  type: string | null;
  name: string | null;
  distance: number | null;
  paired_activity_id: string | null;
  workout_doc?: { lthr?: number; steps?: IcuStep[] } | null;
};

export async function fetchEvents(oldest: string, newest: string): Promise<IcuEvent[] | null> {
  const credentials = readCredentials();
  if (!credentials) {
    return null;
  }
  return getJson<IcuEvent[]>(credentials, `/athlete/${credentials.athleteId}/events?oldest=${oldest}&newest=${newest}&resolve=true`, 300);
}
