import type { StravaDetailedActivity, StravaLap } from '@/lib/strava/client';

type Segment = {
  km: number;
  seconds: number;
  paceS: number;
  hr: number | null;
  isWork: boolean;
};

export type Row = {
  distance: string;
  time: string;
  pace: string;
  hr: string;
};

export type CardData = {
  title: string;
  isInterval: boolean;
  rows: Row[];
};

const MIN_LAP_METERS = 50;
const MIN_FULL_SPLIT_KM = 0.5;
const WORK_PACE_RATIO = 0.93;

export function formatPace(seconds: number): string {
  const rounded = Math.round(seconds);
  return `${Math.floor(rounded / 60)}:${String(rounded % 60).padStart(2, '0')}`;
}

export function formatKm(km: number): string {
  return km.toFixed(1).replace('.', ',');
}

function formatDuration(seconds: number): string {
  const rounded = Math.round(seconds);
  const hours = Math.floor(rounded / 3600);
  const isUnderHour = hours === 0;
  if (isUnderHour) {
    return formatPace(rounded);
  }
  const rest = rounded % 3600;
  return `${hours}:${String(Math.floor(rest / 60)).padStart(2, '0')}:${String(rest % 60).padStart(2, '0')}`;
}

function formatHr(hr: number | null): string {
  return hr ? String(Math.round(hr)) : '–';
}

function roundedMeters(km: number): number {
  const meters = km * 1000;
  const isShort = meters < 300;
  if (isShort) {
    return Math.round(meters / 50) * 50;
  }
  return Math.round(meters / 100) * 100;
}

function distanceLabel(meters: number): string {
  const isShort = meters < 1000;
  if (isShort) {
    return `${meters} m`;
  }
  return `${String(meters / 1000).replace('.', ',')} km`;
}

function toSegment(lap: StravaLap): Segment {
  const km = lap.distance / 1000;
  return { km, seconds: lap.elapsed_time, paceS: lap.elapsed_time / km, hr: lap.average_heartrate ?? null, isWork: false };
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

function intervalTitle(work: Segment[]): string {
  const distances = work.map((w) => roundedMeters(w.km));
  const isUniform = distances.every((d) => d === distances[0]);
  if (!isUniform) {
    return `${work.length} intervallen`;
  }
  return `${work.length} × ${distanceLabel(distances[0])}`;
}

function toRow(segment: Segment): Row {
  return {
    distance: String(roundedMeters(segment.km)),
    time: formatDuration(segment.seconds),
    pace: formatPace(segment.paceS),
    hr: formatHr(segment.hr),
  };
}

export function buildCardData(activity: StravaDetailedActivity, titleOverride?: string | null): CardData {
  const totalKm = activity.distance / 1000;
  const laps = markWork((activity.laps ?? []).filter((l) => l.distance >= MIN_LAP_METERS).map(toSegment));
  const work = laps.filter((l) => l.isWork);
  const isInterval = work.length >= 2;

  const splits = (activity.splits_metric ?? []).filter((s) => s.distance >= MIN_FULL_SPLIT_KM * 1000).map(toSegment);
  const whole: Segment = { km: totalKm, seconds: activity.moving_time, paceS: activity.moving_time / totalKm, hr: activity.average_heartrate ?? null, isWork: false };
  const shown = isInterval ? work : splits.length > 0 ? splits : [whole];

  const defaultTitle = isInterval ? intervalTitle(work) : `${formatKm(totalKm)} km`;
  const title = titleOverride?.trim() || defaultTitle;

  return {
    title,
    isInterval,
    rows: shown.map(toRow),
  };
}
