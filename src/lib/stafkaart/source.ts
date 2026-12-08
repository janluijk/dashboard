import { fetchActivities, fetchActivityDetail, fetchStreams, type IcuActivity, type IcuActivityDetail, type IcuInterval, type IcuStreams } from '@/lib/trainingsplan/intervals';
import { addDays, todayInAmsterdam } from '@/lib/trainingsplan/summary';
import type { CardActivity, CardLap } from './card-data';

const RUN_TYPES = new Set(['Run', 'TrailRun', 'VirtualRun']);
const RECENT_DAYS = 60;
const SPLIT_METERS = 1000;
const MIN_DROPOUT_SAMPLES = 60;
const MAX_DROPOUT_SPREAD = 0.5;
const END_WINDOW_SECONDS = 30;

export type RecentRun = Pick<IcuActivity, 'id' | 'name' | 'start_date_local'> & { distance: number; movingTime: number };

export type LoadedRun = { date: string; card: CardActivity };

export async function fetchRecentRuns(count: number): Promise<RecentRun[] | null> {
  const today = todayInAmsterdam();
  const activities = await fetchActivities(addDays(today, -RECENT_DAYS), today, 60);
  if (!activities) {
    return null;
  }
  return activities
    .filter((a) => RUN_TYPES.has(a.type) && (a.distance ?? 0) > 0 && (a.moving_time ?? 0) > 0)
    .sort((a, b) => b.start_date_local.localeCompare(a.start_date_local))
    .slice(0, count)
    .map((a) => ({ id: a.id, name: a.name, start_date_local: a.start_date_local, distance: a.distance ?? 0, movingTime: a.moving_time ?? 0 }));
}

function mean(values: number[]): number {
  return values.reduce((sum, v) => sum + v, 0) / values.length;
}

function spread(values: number[]): number {
  const average = mean(values);
  return Math.sqrt(mean(values.map((v) => (v - average) ** 2)));
}

function presentHr(heartrate: (number | null)[], from: number, to: number): number[] {
  return heartrate.slice(from, to + 1).filter((hr): hr is number => typeof hr === 'number' && hr > 0);
}

// End heart rate: the mean of the last 30 s of the lap, where a steady rep peaks,
// whatever the lap button or the climb after a rest did.
// A strap that dropped out sends a flat line at the end; that lap gets no heart rate.
function lapHr(heartrate: (number | null)[], time: (number | null)[], from: number, to: number): number | null {
  const samples = presentHr(heartrate, from, to);
  const tail = samples.slice(Math.floor(samples.length / 2));
  const isDropout = tail.length >= MIN_DROPOUT_SAMPLES && spread(tail) < MAX_DROPOUT_SPREAD;
  if (isDropout) {
    return null;
  }
  const endTime = time[to] ?? 0;
  const last: number[] = [];
  for (let i = from; i <= to; i++) {
    const hr = heartrate[i];
    const isInWindow = (time[i] ?? 0) > endTime - END_WINDOW_SECONDS;
    if (isInWindow && typeof hr === 'number' && hr > 0) {
      last.push(hr);
    }
  }
  return last.length > 0 ? Math.round(mean(last)) : null;
}

function lapIntervals(activity: IcuActivityDetail, streams: IcuStreams): IcuInterval[] {
  const heartrate = streams.heartrate ?? [];
  const time = streams.time ?? [];
  return (activity.icu_intervals ?? []).map((interval) => ({ ...interval, average_heartrate: lapHr(heartrate, time, interval.start_index, interval.end_index) }));
}

function laps(activity: IcuActivityDetail, streams: IcuStreams): CardLap[] {
  return lapIntervals(activity, streams).map((interval) => ({
    distance: interval.distance ?? 0,
    seconds: interval.elapsed_time ?? interval.moving_time ?? 0,
    hr: interval.average_heartrate,
  }));
}

// Laps with the end heart rate in place of the lap average, for every lap view.
export async function loadIntervals(activityId: string): Promise<IcuInterval[]> {
  const [activity, streams] = await Promise.all([fetchActivityDetail(activityId), fetchStreams(activityId)]);
  return activity ? lapIntervals(activity, streams) : [];
}

function kmSplits(streams: IcuStreams): CardLap[] {
  const time = streams.time ?? [];
  const distance = streams.distance ?? [];
  const heartrate = streams.heartrate ?? [];
  const splits: CardLap[] = [];
  let start = 0;
  const close = (end: number) => {
    const meters = (distance[end] ?? 0) - (distance[start] ?? 0);
    const samples = presentHr(heartrate, start, end);
    splits.push({ distance: meters, seconds: (time[end] ?? 0) - (time[start] ?? 0), hr: samples.length > 0 ? mean(samples) : null });
    start = end;
  };
  for (let i = 1; i < distance.length; i++) {
    const reachedKm = (distance[i] ?? 0) - (distance[start] ?? 0) >= SPLIT_METERS;
    if (reachedKm) {
      close(i);
    }
  }
  const hasRest = start < distance.length - 1;
  if (hasRest) {
    close(distance.length - 1);
  }
  return splits;
}

export async function loadLaps(activityId: string): Promise<CardLap[]> {
  const [activity, streams] = await Promise.all([fetchActivityDetail(activityId), fetchStreams(activityId)]);
  return activity ? laps(activity, streams) : [];
}

export async function loadRun(activityId: string): Promise<LoadedRun | null> {
  const [activity, streams] = await Promise.all([fetchActivityDetail(activityId), fetchStreams(activityId)]);
  const isRun = !!activity && (activity.distance ?? 0) > 0;
  if (!isRun) {
    return null;
  }
  return {
    date: activity.start_date_local.slice(0, 10),
    card: {
      distance: activity.distance ?? 0,
      movingTime: activity.moving_time ?? activity.elapsed_time ?? 0,
      averageHr: activity.average_heartrate,
      laps: laps(activity, streams),
      splits: kmSplits(streams),
    },
  };
}
