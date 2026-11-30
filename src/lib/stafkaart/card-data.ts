import type { StravaDetailedActivity, StravaLap } from '@/lib/strava/client';

export type Segment = {
  km: number;
  paceS: number;
  hr: number | null;
  isWork: boolean;
};

export type Stat = {
  value: string;
  label: string;
  isAccent: boolean;
};

export type CardData = {
  title: string;
  dateLabel: string;
  isInterval: boolean;
  segments: Segment[];
  labelled: number[];
  bestIndex: number;
  stats: Stat[];
};

const MIN_LAP_METERS = 50;
const MIN_SPLIT_METERS = 100;
const WORK_PACE_RATIO = 0.93;

export function formatPace(seconds: number): string {
  const rounded = Math.round(seconds);
  return `${Math.floor(rounded / 60)}:${String(rounded % 60).padStart(2, '0')}`;
}

export function formatDuration(seconds: number): string {
  const hours = Math.floor(seconds / 3600);
  const rest = formatPace(seconds % 3600);
  const isUnderAnHour = hours === 0;
  if (isUnderAnHour) {
    return rest;
  }
  return `${hours}:${rest.padStart(5, '0')}`;
}

export function formatKm(km: number): string {
  return km.toFixed(1).replace('.', ',');
}

function toSegment(lap: StravaLap): Segment {
  const km = lap.distance / 1000;
  return { km, paceS: lap.elapsed_time / km, hr: lap.average_heartrate ?? null, isWork: false };
}

function median(values: number[]): number {
  const sorted = [...values].sort((a, b) => a - b);
  const middle = Math.floor(sorted.length / 2);
  const isEven = sorted.length % 2 === 0;
  if (isEven) {
    return (sorted[middle - 1] + sorted[middle]) / 2;
  }
  return sorted[middle];
}

function markWork(laps: Segment[]): Segment[] {
  const hasEnoughLaps = laps.length >= 3;
  if (!hasEnoughLaps) {
    return laps;
  }
  const threshold = median(laps.map((l) => l.paceS)) * WORK_PACE_RATIO;
  return laps.map((l) => ({ ...l, isWork: l.paceS < threshold }));
}

function repDistanceLabel(meters: number): string {
  const isShort = meters < 1000;
  if (isShort) {
    return `${Math.round(meters / 100) * 100} M`;
  }
  const halfKm = Math.round(meters / 500) / 2;
  return `${String(halfKm).replace('.', ',')} KM`;
}

function intervalTitle(work: Segment[]): string {
  const distances = work.map((w) => w.km * 1000);
  const typical = median(distances);
  const isUniform = distances.every((d) => Math.abs(d - typical) / typical <= 0.15);
  if (!isUniform) {
    return `${work.length} REPS`;
  }
  return `${work.length} × ${repDistanceLabel(typical)}`;
}

function dateLabel(startLocal: string): string {
  return new Date(startLocal).toLocaleDateString('nl-NL', {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
    timeZone: 'UTC',
  });
}

function fastestIndex(segments: Segment[], candidates: number[]): number {
  return candidates.reduce((best, i) => (segments[i].paceS < segments[best].paceS ? i : best), candidates[0]);
}

export function buildCardData(activity: StravaDetailedActivity, titleOverride?: string | null): CardData {
  const totalKm = activity.distance / 1000;
  const laps = markWork((activity.laps ?? []).filter((l) => l.distance >= MIN_LAP_METERS).map(toSegment));
  const work = laps.filter((l) => l.isWork);
  const isInterval = work.length >= 2;

  const splits = (activity.splits_metric ?? []).filter((s) => s.distance >= MIN_SPLIT_METERS).map(toSegment);
  const fallback = [{ km: totalKm, paceS: activity.moving_time / totalKm, hr: activity.average_heartrate ?? null, isWork: false }];
  const steadySegments = splits.length > 0 ? splits : fallback;
  const segments = isInterval ? laps : steadySegments;

  const allIndexes = segments.map((_, i) => i);
  const workIndexes = allIndexes.filter((i) => segments[i].isWork);
  const bestIndex = fastestIndex(segments, isInterval ? workIndexes : allIndexes);
  const labelled = isInterval ? workIndexes : [bestIndex];

  const workKm = work.reduce((sum, w) => sum + w.km, 0);
  const workSeconds = work.reduce((sum, w) => sum + w.paceS * w.km, 0);
  const pace = isInterval ? workSeconds / workKm : activity.moving_time / totalKm;
  const heartRate = activity.average_heartrate;

  const stats: Stat[] = [
    { value: formatKm(totalKm), label: 'km', isAccent: false },
    { value: formatDuration(activity.moving_time), label: 'tijd', isAccent: false },
    { value: formatPace(pace), label: isInterval ? 'rep /km' : 'gem /km', isAccent: true },
    { value: heartRate ? String(Math.round(heartRate)) : '–', label: 'bpm', isAccent: false },
  ];

  const defaultTitle = isInterval ? intervalTitle(work) : `${formatKm(totalKm)} KM`;
  const title = titleOverride?.trim() || defaultTitle;

  return { title, dateLabel: dateLabel(activity.start_date_local), isInterval, segments, labelled, bestIndex, stats };
}
