import type { IcuActivity } from './intervals';
import { LTHR } from './plan';
import { addDays, daysBetween, isRun } from './summary';
import { formatDate, KEY_WEEKDAYS } from './view';

export const LOOP_HISTORY_DAYS = 84;
export const LOOP_REFERENCE_HR = 140;
export const LOOP_WINDOW = 7;
export const LOOP_MIN_KM = 12;
export const LOOP_MAX_KM = 14.5;
export const LOOP_EASY_HR = Math.round(LTHR * 0.9);
export const LOOP_GAP_DAYS = 14;
const MIN_RUNS_FOR_AVERAGE = 3;
export const LOOP_FAST_PART_SECONDS_PER_KM = 270;
const FAST_PART_MIN_SECONDS = 60;
const SUMMARY_PART = /^(\d+)x\s+(\S+)\s+(\d+):(\d{2})$/;

export type LoopRun = {
  id: string;
  date: string;
  label: string;
  km: number;
  secondsPerKm: number;
  averageHr: number;
  normalizedSecondsPerKm: number;
  rollingSecondsPerKm: number | null;
};

export type LoopIndex = {
  runs: LoopRun[];
  fromDate: string;
  toDate: string;
  latestSecondsPerKm: number | null;
  deltaSecondsPerKm: number | null;
  hasGap: boolean;
};

function durationSeconds(text: string): number {
  const parts = /^(?:(\d+)h)?(?:(\d+)m)?(?:(\d+)s)?$/.exec(text);
  if (!parts) {
    return 0;
  }
  return Number(parts[1] ?? 0) * 3600 + Number(parts[2] ?? 0) * 60 + Number(parts[3] ?? 0);
}

function hasFastPart(activity: IcuActivity): boolean {
  return (activity.interval_summary ?? []).some((part) => {
    const match = SUMMARY_PART.exec(part.trim());
    if (!match) {
      return false;
    }
    const secondsPerKm = Number(match[3]) * 60 + Number(match[4]);
    return secondsPerKm < LOOP_FAST_PART_SECONDS_PER_KM && durationSeconds(match[2]) >= FAST_PART_MIN_SECONDS;
  });
}

function firstRunOfEachDay(activities: IcuActivity[]): IcuActivity[] {
  const firstByDate = new Map<string, IcuActivity>();
  const sorted = activities.filter(isRun).sort((a, b) => a.start_date_local.localeCompare(b.start_date_local));
  for (const activity of sorted) {
    const date = activity.start_date_local.slice(0, 10);
    const isFirst = !firstByDate.has(date);
    if (isFirst) {
      firstByDate.set(date, activity);
    }
  }
  return [...firstByDate.values()];
}

function isLoopRun(activity: IcuActivity): boolean {
  const km = (activity.distance ?? 0) / 1000;
  const isLoopDistance = km >= LOOP_MIN_KM && km <= LOOP_MAX_KM;
  const weekday = new Date(`${activity.start_date_local.slice(0, 10)}T00:00:00Z`).getUTCDay();
  const isKeyDay = KEY_WEEKDAYS.includes(weekday);
  const averageHr = activity.average_heartrate ?? 0;
  const isEasy = averageHr > 0 && averageHr <= LOOP_EASY_HR;
  const hasTime = (activity.moving_time ?? 0) > 0;
  return isLoopDistance && !isKeyDay && isEasy && hasTime && !hasFastPart(activity);
}

function average(values: number[]): number {
  return values.reduce((sum, value) => sum + value, 0) / values.length;
}

export function buildLoopIndex(activities: IcuActivity[], today: string): LoopIndex {
  const fromDate = addDays(today, -LOOP_HISTORY_DAYS + 1);
  const loops = firstRunOfEachDay(activities).filter((activity) => {
    const date = activity.start_date_local.slice(0, 10);
    return date >= fromDate && date <= today && isLoopRun(activity);
  });
  const normalized = loops.map((activity) => {
    const km = (activity.distance ?? 0) / 1000;
    const secondsPerKm = (activity.moving_time ?? 0) / km;
    const averageHr = activity.average_heartrate ?? LOOP_REFERENCE_HR;
    const date = activity.start_date_local.slice(0, 10);
    return {
      id: activity.id,
      date,
      label: formatDate(date),
      km,
      secondsPerKm,
      averageHr,
      normalizedSecondsPerKm: (secondsPerKm * averageHr) / LOOP_REFERENCE_HR,
    };
  });
  const runs = normalized.map((run, index) => {
    const window = normalized.slice(Math.max(0, index - LOOP_WINDOW + 1), index + 1);
    const hasEnough = window.length >= MIN_RUNS_FOR_AVERAGE;
    return { ...run, rollingSecondsPerKm: hasEnough ? average(window.map((entry) => entry.normalizedSecondsPerKm)) : null };
  });
  const latest = runs.at(-1)?.rollingSecondsPerKm ?? null;
  const earlier = runs.at(-1 - LOOP_WINDOW)?.rollingSecondsPerKm ?? null;
  const canCompare = latest !== null && earlier !== null;
  return {
    runs,
    fromDate,
    toDate: today,
    latestSecondsPerKm: latest,
    deltaSecondsPerKm: canCompare ? latest - earlier : null,
    hasGap: runs.some((run, index) => index > 0 && daysBetween(runs[index - 1].date, run.date) > LOOP_GAP_DAYS),
  };
}

export function loopDeltaText(deltaSecondsPerKm: number): string {
  const rounded = Math.round(deltaSecondsPerKm);
  if (rounded === 0) {
    return 'gelijk';
  }
  return `${Math.abs(rounded)} s/km ${rounded < 0 ? 'sneller' : 'trager'}`;
}
