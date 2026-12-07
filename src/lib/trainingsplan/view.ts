import { formatKm, formatPace } from '@/lib/stafkaart/card-data';
import { fetchIntervals, type IcuActivity, type IcuWellness } from './intervals';
import { OUTLOOK_WEEKS } from './outlook';
import { BLOCK_START, BLOCK_WEEKS, LTHR, PACES, PLAN, RACES, WEEK_TEMPLATE, type PlannedSession, type Race } from './plan';
import {
  addDays,
  blockEnd,
  currentPlanWeek,
  daysBetween,
  groupByWeek,
  marathon,
  mondayOf,
  nextRace,
  sessionDate,
  toLaps,
  wellnessByWeek,
  type Lap,
  type WeekActual,
  type WellnessWeek,
} from './summary';

export const KEY_SESSION_DAYS = 21;
export const WELLNESS_DAYS = 42;
export const KEY_WEEKDAYS = [2, 4, 6];
const WEEKDAY_LABELS = ['ma', 'di', 'wo', 'do', 'vr', 'za', 'zo'];

export type CountdownRace = {
  name: string;
  target: string;
  dateLabel: string;
  targetMs: number;
  days: number;
  isA: boolean;
};

export type HeroDay = { date: string; weekday: string; km: number; isFuture: boolean; isToday: boolean };

export type HeroData = {
  nowMs: number;
  todayLabel: string;
  status: string;
  rangeLabel: string;
  blockWeek: number;
  blockWeeks: number;
  daysToBlock: number;
  nextRace: CountdownRace | null;
  marathon: CountdownRace;
  weekKm: number;
  weekLabel: string;
  weekPlanKm: number | null;
  weekPlanLabel: string;
  weekDays: HeroDay[];
  weekLongestKm: number;
  weekRunCount: number;
};

export type VolumeRace = { name: string; short: string; dateLabel: string; dayIndex: number; isA: boolean };

export type VolumeWeek = {
  start: string;
  label: string;
  kind: 'plan' | 'outlook';
  tag: string;
  plannedKm: number | null;
  isApproximate: boolean;
  rangeKm: [number, number] | null;
  actualKm: number | null;
  runCount: number;
  longestKm: number;
  strengthCount: number;
  isCurrent: boolean;
  races: VolumeRace[];
};

export type KeySessionView = {
  id: string;
  date: string;
  dateLabel: string;
  name: string;
  km: number;
  secondsPerKm: number | null;
  averageHr: number | null;
  maxHr: number | null;
  plannedText: string | null;
  laps: Lap[];
  repCount: number;
  overThresholdCount: number;
};

export type TelemetryDay = {
  date: string;
  label: string;
  restingHr: number | null;
  hrv: number | null;
  sleepHours: number | null;
  ctl: number | null;
  atl: number | null;
  form: number | null;
};

export type TelemetryWeek = WellnessWeek & { label: string; form: number | null };

export type SessionStatus = 'done' | 'missed' | 'today' | 'upcoming';

export type WeekCardSession = {
  day: string;
  text: string;
  isRace: boolean;
  result: string | null;
  status: SessionStatus;
};

export type WeekCardState = 'past' | 'current' | 'next' | 'future';

export type WeekCard = {
  number: number;
  rangeLabel: string;
  plannedKm: number;
  isApproximate: boolean;
  actualKm: number | null;
  strengthCount: number | null;
  state: WeekCardState;
  sessions: WeekCardSession[];
};

export function formatDate(date: string, options: Intl.DateTimeFormatOptions = { weekday: 'short', day: 'numeric', month: 'short' }): string {
  return new Date(`${date}T00:00:00Z`).toLocaleDateString('nl-NL', { ...options, timeZone: 'UTC' });
}

function amsterdamOffsetMinutes(utcMs: number): number {
  const name = new Intl.DateTimeFormat('en-US', { timeZone: 'Europe/Amsterdam', timeZoneName: 'shortOffset' })
    .formatToParts(new Date(utcMs))
    .find((part) => part.type === 'timeZoneName')?.value;
  const match = /GMT([+-])(\d{1,2})(?::(\d{2}))?/.exec(name ?? '');
  if (!match) {
    return 0;
  }
  const minutes = Number(match[2]) * 60 + Number(match[3] ?? 0);
  return match[1] === '-' ? -minutes : minutes;
}

function amsterdamMidnightMs(date: string): number {
  const naive = Date.parse(`${date}T00:00:00Z`);
  return naive - amsterdamOffsetMinutes(naive) * 60_000;
}

function toCountdown(race: Race, today: string): CountdownRace {
  return {
    name: race.name,
    target: race.target,
    dateLabel: formatDate(race.date, { weekday: 'short', day: 'numeric', month: 'long', year: 'numeric' }),
    targetMs: amsterdamMidnightMs(race.date),
    days: daysBetween(today, race.date),
    isA: !!race.isA,
  };
}

function runSummary(activity: IcuActivity): string {
  const km = (activity.distance ?? 0) / 1000;
  const hasPace = km > 0 && (activity.moving_time ?? 0) > 0;
  const pace = hasPace ? ` · ${formatPace((activity.moving_time ?? 0) / km)}` : '';
  const hr = activity.average_heartrate ? ` · hr ${Math.round(activity.average_heartrate)}` : '';
  return `${formatKm(km)} km${pace}${hr}`;
}

function plannedFor(date: string): PlannedSession | null {
  const week = PLAN.find((candidate) => candidate.start === mondayOf(date));
  if (!week) {
    return null;
  }
  return week.sessions.find((session) => sessionDate(week, session) === date) ?? null;
}

function blockStatus(today: string): string {
  const week = currentPlanWeek(today);
  const daysToStart = daysBetween(today, BLOCK_START);
  const isBeforeBlock = daysToStart > 0;
  if (isBeforeBlock) {
    return `Blok start over ${daysToStart} ${daysToStart === 1 ? 'dag' : 'dagen'}`;
  }
  if (week) {
    return `Week ${week.number} van ${BLOCK_WEEKS}`;
  }
  return 'Blok afgelopen, tijd om te evalueren';
}

export function buildHero(weeks: Map<string, WeekActual>, today: string, nowMs: number): HeroData {
  const planWeek = currentPlanWeek(today);
  const daysToBlock = daysBetween(today, BLOCK_START);
  const isBeforeBlock = daysToBlock > 0;
  const blockWeek = planWeek?.number ?? (isBeforeBlock ? 0 : BLOCK_WEEKS);
  const weekStart = mondayOf(today);
  const actual = weeks.get(weekStart);
  const race = nextRace(today);
  const finalRace = marathon();
  const firstWeek = PLAN[0];
  const weekPlanKm = planWeek?.km ?? (isBeforeBlock ? firstWeek.km : null);
  const weekPlanLabel = planWeek ? `Plan week ${planWeek.number}` : isBeforeBlock ? `Plan week 1, vanaf ${formatDate(BLOCK_START, { day: 'numeric', month: 'short' })}` : 'Geen plan';
  return {
    nowMs,
    todayLabel: formatDate(today, { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' }),
    status: blockStatus(today),
    rangeLabel: `${formatDate(BLOCK_START, { day: 'numeric', month: 'short' })} – ${formatDate(blockEnd(), { day: 'numeric', month: 'short' })}`,
    blockWeek,
    blockWeeks: BLOCK_WEEKS,
    daysToBlock,
    nextRace: race ? toCountdown(race, today) : null,
    marathon: toCountdown(finalRace, today),
    weekKm: actual?.km ?? 0,
    weekLabel: `${formatDate(weekStart, { day: 'numeric', month: 'short' })} – ${formatDate(addDays(weekStart, 6), { day: 'numeric', month: 'short' })}`,
    weekPlanKm,
    weekPlanLabel,
    weekDays: WEEKDAY_LABELS.map((weekday, index) => {
      const date = addDays(weekStart, index);
      return { date, weekday, km: actual?.days.get(date)?.km ?? 0, isFuture: date > today, isToday: date === today };
    }),
    weekLongestKm: actual?.longestKm ?? 0,
    weekRunCount: actual?.runCount ?? 0,
  };
}

function shortRaceName(name: string): string {
  const distance = /(\d+)\s*km/i.exec(name);
  if (distance) {
    return `${distance[1]}K`;
  }
  const isHalf = /halve/i.test(name);
  return isHalf ? 'HM' : name.slice(0, 1).toUpperCase();
}

function racesInWeek(start: string): VolumeRace[] {
  return RACES.filter((race) => mondayOf(race.date) === start).map((race) => ({
    name: race.name,
    short: shortRaceName(race.name),
    dateLabel: formatDate(race.date),
    dayIndex: daysBetween(start, race.date),
    isA: !!race.isA,
  }));
}

export function weekdayIndex(date: string): number {
  return daysBetween(mondayOf(date), date);
}

export function buildVolume(weeks: Map<string, WeekActual>, today: string): VolumeWeek[] {
  const currentStart = mondayOf(today);
  const actualFor = (start: string) => {
    const week = weeks.get(start);
    const hasStarted = start <= today;
    return {
      actualKm: hasStarted ? (week?.km ?? 0) : null,
      runCount: week?.runCount ?? 0,
      longestKm: week?.longestKm ?? 0,
      strengthCount: week?.strengthCount ?? 0,
      isCurrent: start === currentStart,
      races: racesInWeek(start),
      label: formatDate(start, { day: 'numeric', month: 'short' }),
    };
  };
  const planned: VolumeWeek[] = PLAN.map((week) => ({
    start: week.start,
    kind: 'plan',
    tag: String(week.number),
    plannedKm: week.km,
    isApproximate: !!week.isApproximate,
    rangeKm: null,
    ...actualFor(week.start),
  }));
  const outlook: VolumeWeek[] = OUTLOOK_WEEKS.map((week) => {
    const hasRange = week.kmLow !== null && week.kmHigh !== null;
    return {
      start: week.start,
      kind: 'outlook',
      tag: week.label,
      plannedKm: null,
      isApproximate: true,
      rangeKm: hasRange ? [week.kmLow ?? 0, week.kmHigh ?? 0] : null,
      ...actualFor(week.start),
    };
  });
  return [...planned, ...outlook];
}

export async function buildKeySessions(activities: IcuActivity[], today: string, windowDays = KEY_SESSION_DAYS): Promise<KeySessionView[]> {
  const from = addDays(today, -windowDays);
  const days = [...groupByWeek(activities).values()]
    .flatMap((week) => [...week.days.values()])
    .filter((day) => day.date > from && KEY_WEEKDAYS.includes(new Date(`${day.date}T00:00:00Z`).getUTCDay()))
    .sort((a, b) => b.date.localeCompare(a.date));
  return Promise.all(
    days.map(async (day) => {
      const laps = toLaps(await fetchIntervals(day.main.id));
      const km = (day.main.distance ?? 0) / 1000;
      const movingTime = day.main.moving_time ?? 0;
      return {
        id: day.main.id,
        date: day.date,
        dateLabel: formatDate(day.date),
        name: day.main.name ?? 'Run',
        km,
        secondsPerKm: km > 0 && movingTime > 0 ? movingTime / km : null,
        averageHr: day.main.average_heartrate,
        maxHr: day.main.max_heartrate,
        plannedText: plannedFor(day.date)?.text ?? null,
        laps,
        repCount: laps.filter((lap) => lap.isRep).length,
        overThresholdCount: laps.filter((lap) => (lap.averageHr ?? 0) > LTHR).length,
      };
    }),
  );
}

export type PaceMark = { from: number; to: number; note: string };

export type PaceRung = { label: string; text: string; marks: PaceMark[] };

const PACE_TOKEN = /\d:\d{2}/g;

function secondsOfPace(token: string): number {
  const [minutes, seconds] = token.split(':').map(Number);
  return minutes * 60 + seconds;
}

export function buildPaceLadder(): PaceRung[] {
  return PACES.map((pace) => ({
    label: pace.label,
    text: pace.pace,
    marks: pace.pace.split(';').flatMap((part) => {
      const seconds = (part.match(PACE_TOKEN) ?? []).map(secondsOfPace);
      const isEmpty = seconds.length === 0;
      if (isEmpty) {
        return [];
      }
      const note = part.replace(/~?\d:\d{2}(?:–\d:\d{2})?/g, '').trim();
      return [{ from: Math.min(...seconds), to: Math.max(...seconds), note }];
    }),
  }));
}

export type RhythmKind = 'easy' | 'quality' | 'long';

export type RhythmDay = { day: string; kind: RhythmKind; short: string; text: string };

function rhythmKind(text: string): RhythmKind {
  if (/lange duurloop/i.test(text)) {
    return 'long';
  }
  return /drempel|groep|×1 km/i.test(text) ? 'quality' : 'easy';
}

export function buildWeekRhythm(): RhythmDay[] {
  return WEEK_TEMPLATE.map((session) => ({
    day: session.day,
    kind: rhythmKind(session.text),
    short: session.text.replace(/\([^)]*\)/g, '').split(/,| \+ /)[0].trim(),
    text: session.text,
  }));
}

function formOf(ctl: number | null, atl: number | null): number | null {
  const isMissing = ctl === null || atl === null;
  return isMissing ? null : ctl - atl;
}

function positiveOrNull(value: number | null): number | null {
  return typeof value === 'number' && value > 0 ? value : null;
}

export function buildTelemetry(wellness: IcuWellness[]): { days: TelemetryDay[]; weeks: TelemetryWeek[] } {
  const sorted = wellness.slice().sort((a, b) => a.id.localeCompare(b.id));
  const days = sorted.map((day) => ({
    date: day.id,
    label: formatDate(day.id),
    restingHr: positiveOrNull(day.restingHR),
    hrv: positiveOrNull(day.hrv),
    sleepHours: day.sleepSecs ? day.sleepSecs / 3600 : null,
    ctl: day.ctl,
    atl: day.atl,
    form: formOf(day.ctl, day.atl),
  }));
  const weeks = wellnessByWeek(sorted).map((week) => ({
    ...week,
    label: formatDate(week.start, { day: 'numeric', month: 'short' }),
    form: formOf(week.ctl, week.atl),
  }));
  return { days, weeks };
}

export function buildWeekCards(weeks: Map<string, WeekActual>, today: string): WeekCard[] {
  const current = currentPlanWeek(today);
  const isBeforeBlock = today < BLOCK_START;
  return PLAN.map((week) => {
    const actual = weeks.get(week.start);
    const hasStarted = week.start <= today;
    const isCurrent = current?.number === week.number;
    const isNext = isBeforeBlock && week.number === 1;
    const isPast = addDays(week.start, 6) < today;
    const state: WeekCardState = isCurrent ? 'current' : isNext ? 'next' : isPast ? 'past' : 'future';
    return {
      number: week.number,
      rangeLabel: `${formatDate(week.start, { day: 'numeric', month: 'short' })} – ${formatDate(addDays(week.start, 6), { day: 'numeric', month: 'short' })}`,
      plannedKm: week.km,
      isApproximate: !!week.isApproximate,
      actualKm: hasStarted ? (actual?.km ?? 0) : null,
      strengthCount: hasStarted ? (actual?.strengthCount ?? 0) : null,
      state,
      sessions: week.sessions.map((session) => {
        const date = sessionDate(week, session);
        const day = actual?.days.get(date);
        const status: SessionStatus = day ? 'done' : date < today ? 'missed' : date === today ? 'today' : 'upcoming';
        const result = day ? `${day.runs.length > 1 ? `${formatKm(day.km)} km, langste ` : ''}${runSummary(day.main)}` : null;
        return { day: session.day, text: session.text, isRace: !!session.isRace, result, status };
      }),
    };
  });
}

export type JourneyRace = { label: string; pct: number; isA: boolean; isPast: boolean; isFinish: boolean };

export type JourneyWeek = { tag: string; pct: number; isCurrent: boolean };

export type Journey = {
  progressPct: number;
  day: number;
  totalDays: number;
  blockKm: number;
  races: JourneyRace[];
  weeks: JourneyWeek[];
};

function journeyLabel(name: string): string {
  const startsWithDistance = /^\d/.test(name);
  return startsWithDistance ? name : name.split(' ')[0];
}

export function buildJourney(weeks: Map<string, WeekActual>, today: string): Journey {
  const finish = marathon();
  const totalDays = daysBetween(BLOCK_START, finish.date);
  const elapsed = Math.min(totalDays, Math.max(0, daysBetween(BLOCK_START, today)));
  const hasStarted = today >= BLOCK_START;
  const pctOf = (date: string) => (Math.min(totalDays, Math.max(0, daysBetween(BLOCK_START, date))) / totalDays) * 100;
  const currentStart = mondayOf(today);
  const starts = [...PLAN.map((week) => ({ start: week.start, tag: String(week.number) })), ...OUTLOOK_WEEKS.map((week) => ({ start: week.start, tag: week.label.slice(0, 1) }))];
  return {
    progressPct: hasStarted ? Math.min(100, ((elapsed + 0.5) / totalDays) * 100) : 0,
    day: hasStarted ? elapsed + 1 : 0,
    totalDays,
    blockKm: starts.filter((week) => week.start <= today).reduce((sum, week) => sum + (weeks.get(week.start)?.km ?? 0), 0),
    races: RACES.map((race) => ({ label: journeyLabel(race.name), pct: pctOf(race.date), isA: !!race.isA, isPast: race.date < today, isFinish: race.date === finish.date })),
    weeks: starts.map((week) => ({ tag: week.tag, pct: pctOf(week.start), isCurrent: week.start === currentStart })),
  };
}
