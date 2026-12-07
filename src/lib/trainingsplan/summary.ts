import type { IcuActivity, IcuInterval, IcuWellness } from './intervals';
import { BLOCK_START, BLOCK_WEEKS, PLAN, RACES, type PlanWeek, type PlannedSession, type Race, type Weekday } from './plan';

const DAY_MS = 24 * 60 * 60 * 1000;
const WEEKDAYS: Weekday[] = ['ma', 'di', 'wo', 'do', 'vr', 'za', 'zo'];
const REP_SPEED_FACTOR = 1.07;
const MIN_LAP_METERS = 200;

export type DayRuns = {
  date: string;
  km: number;
  runs: IcuActivity[];
  main: IcuActivity;
};

export type WeekActual = {
  start: string;
  km: number;
  runCount: number;
  longestKm: number;
  strengthCount: number;
  days: Map<string, DayRuns>;
};

export type Lap = {
  meters: number;
  secondsPerKm: number;
  averageHr: number | null;
  isRep: boolean;
};

export function todayInAmsterdam(): string {
  return new Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/Amsterdam' }).format(new Date());
}

export function minuteInAmsterdam(nowMs: number): number {
  const parts = new Intl.DateTimeFormat('en-GB', { timeZone: 'Europe/Amsterdam', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }).formatToParts(new Date(nowMs));
  const valueOf = (type: string) => Number(parts.find((part) => part.type === type)?.value ?? 0);
  return valueOf('hour') * 60 + valueOf('minute');
}

export function addDays(date: string, days: number): string {
  return new Date(Date.parse(`${date}T00:00:00Z`) + days * DAY_MS).toISOString().slice(0, 10);
}

export function daysBetween(from: string, to: string): number {
  return Math.round((Date.parse(`${to}T00:00:00Z`) - Date.parse(`${from}T00:00:00Z`)) / DAY_MS);
}

export function mondayOf(date: string): string {
  const weekdayIndex = (new Date(`${date}T00:00:00Z`).getUTCDay() + 6) % 7;
  return addDays(date, -weekdayIndex);
}

export function sessionDate(week: PlanWeek, session: PlannedSession): string {
  return addDays(week.start, WEEKDAYS.indexOf(session.day));
}

export function isRun(activity: IcuActivity): boolean {
  return activity.type.includes('Run');
}

export function blockEnd(): string {
  return addDays(BLOCK_START, BLOCK_WEEKS * 7 - 1);
}

export function currentPlanWeek(today: string): PlanWeek | null {
  const monday = mondayOf(today);
  return PLAN.find((week) => week.start === monday) ?? null;
}

export function nextRace(today: string): Race | null {
  return RACES.find((race) => race.date >= today) ?? null;
}

export function marathon(): Race {
  return RACES[RACES.length - 1];
}

export function groupByWeek(activities: IcuActivity[]): Map<string, WeekActual> {
  const weeks = new Map<string, WeekActual>();
  for (const activity of activities) {
    const date = activity.start_date_local.slice(0, 10);
    const start = mondayOf(date);
    const week = weeks.get(start) ?? { start, km: 0, runCount: 0, longestKm: 0, strengthCount: 0, days: new Map() };
    weeks.set(start, week);
    const isStrength = activity.type === 'WeightTraining';
    if (isStrength) {
      week.strengthCount += 1;
      continue;
    }
    if (!isRun(activity)) {
      continue;
    }
    const km = (activity.distance ?? 0) / 1000;
    week.km += km;
    week.runCount += 1;
    week.longestKm = Math.max(week.longestKm, km);
    const day = week.days.get(date);
    if (!day) {
      week.days.set(date, { date, km, runs: [activity], main: activity });
      continue;
    }
    day.km += km;
    day.runs.push(activity);
    const isLonger = km > (day.main.distance ?? 0) / 1000;
    if (isLonger) {
      day.main = activity;
    }
  }
  return weeks;
}

export function toLaps(intervals: IcuInterval[]): Lap[] {
  const laps = intervals
    .filter((interval) => (interval.distance ?? 0) >= MIN_LAP_METERS && (interval.average_speed ?? 0) > 0)
    .map((interval) => ({
      meters: interval.distance ?? 0,
      secondsPerKm: 1000 / (interval.average_speed ?? 1),
      averageHr: interval.average_heartrate,
      isRep: false,
    }));
  const hasLaps = laps.length > 0;
  if (!hasLaps) {
    return laps;
  }
  const totalMeters = laps.reduce((sum, lap) => sum + lap.meters, 0);
  const totalSeconds = laps.reduce((sum, lap) => sum + (lap.meters / 1000) * lap.secondsPerKm, 0);
  const averageSecondsPerKm = totalSeconds / (totalMeters / 1000);
  return laps.map((lap) => ({ ...lap, isRep: lap.secondsPerKm * REP_SPEED_FACTOR < averageSecondsPerKm }));
}

export type WellnessWeek = {
  start: string;
  restingHr: number | null;
  hrv: number | null;
  sleepHours: number | null;
  ctl: number | null;
  atl: number | null;
};

function average(values: (number | null)[]): number | null {
  const present = values.filter((value): value is number => typeof value === 'number' && value > 0);
  const isEmpty = present.length === 0;
  if (isEmpty) {
    return null;
  }
  return present.reduce((sum, value) => sum + value, 0) / present.length;
}

export function wellnessByWeek(days: IcuWellness[]): WellnessWeek[] {
  const groups = new Map<string, IcuWellness[]>();
  for (const day of days) {
    const start = mondayOf(day.id);
    groups.set(start, [...(groups.get(start) ?? []), day]);
  }
  return [...groups.entries()]
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([start, entries]) => {
      const last = entries[entries.length - 1];
      return {
        start,
        restingHr: average(entries.map((entry) => entry.restingHR)),
        hrv: average(entries.map((entry) => entry.hrv)),
        sleepHours: average(entries.map((entry) => (entry.sleepSecs ? entry.sleepSecs / 3600 : null))),
        ctl: last.ctl,
        atl: last.atl,
      };
    });
}
