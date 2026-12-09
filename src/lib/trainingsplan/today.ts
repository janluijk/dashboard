import type { IcuActivity, IcuWellness } from './intervals';
import { AFTER_TRAINING_MOMENT, DINNER_MOMENT, DINNERS, LONG_RUN_FUEL, STANDARD_DAY, upcomingMeal, type Dinner } from './nutrition';
import { BLOCK_START, BLOCK_WEEKS, DOUBLES, MIN_COOLDOWN_KM, PACES, PLAN, STRENGTH_LAST_DATE, isPoorSession, STRENGTH_TARGET, QUALITY_DAY_KM, TAPER_QUALITY_DAY_KM, WARMUP_KM, WEEK_TEMPLATE, type Pace, type Weekday } from './plan';
import { minuteInAmsterdam } from './clock';
import { addDays, daysBetween, isRun, mondayOf } from './summary';
import { formatDate } from './view';

const WEEKDAYS: Weekday[] = ['ma', 'di', 'wo', 'do', 'vr', 'za', 'zo'];
const TREND_DAYS = 14;
const AVERAGE_DAYS = 7;
const LONG_RUN_MIN_KM = 20;

export const DINNER_BY_WEEKDAY: Record<Weekday, string> = {
  ma: 'Rijst met kip',
  di: 'Aardappelen met zalm',
  wo: 'Chili con carne',
  do: 'Wraps',
  vr: 'Pasta bolognese',
  za: 'Vrije avond',
  zo: 'Rijst met kip',
};

export type SessionBuild = {
  warmupKm: number;
  cooldownKm: number;
  totalKm: number;
};

export type DayPlan = {
  date: string;
  label: string;
  weekday: Weekday;
  text: string;
  source: 'plan' | 'template';
  weekNumber: number | null;
  weekKm: number | null;
  isRace: boolean;
  isLongRun: boolean;
  double: string | null;
  strength: string | null;
  paces: Pace[];
  plannedKm: [number, number] | null;
  build: SessionBuild | null;
};

export type DayActual = {
  km: number;
  runCount: number;
  secondsPerKm: number | null;
  averageHr: number | null;
  name: string | null;
  hasStrength: boolean;
};

export type WorkoutView = {
  heading: 'Vandaag' | 'Morgen';
  plan: DayPlan;
  actual: DayActual | null;
  isPrimary: boolean;
};

export type StatPoint = { date: string; label: string; value: number | null };

export type TodayStat = {
  key: 'restingHr' | 'hrv' | 'sleepHours' | 'form';
  label: string;
  unit: string;
  digits: number;
  value: number | null;
  valueLabel: string;
  average: number | null;
  trend: StatPoint[];
  hint: string;
};

export type FuelStep = { label: string; text: string };

export type TodayMeal = {
  moment: string;
  name: string;
  detail: string;
  isDinner: boolean;
  untilMinute: number;
};

export type FoodToday = {
  weekday: Weekday;
  meals: TodayMeal[];
  nextMeal: TodayMeal;
  fuelNote: string | null;
  dinner: Dinner;
  dinnerNote: string | null;
  longRun: { title: string; steps: FuelStep[] } | null;
};

export type WeekDayStatus = 'done' | 'poor' | 'missed' | 'today' | 'upcoming';

export type WeekDayRow = {
  plan: DayPlan;
  actual: DayActual | null;
  status: WeekDayStatus;
  isToday: boolean;
};

export type ThisWeek = {
  rangeLabel: string;
  weekNumber: number | null;
  plannedKm: number | null;
  isApproximate: boolean;
  doneKm: number;
  runCount: number;
  strengthCount: number;
  strengthTarget: number;
  days: WeekDayRow[];
};

export type TodayView = {
  today: string;
  isBeforeBlock: boolean;
  workouts: WorkoutView[];
  stats: TodayStat[];
  food: FoodToday;
};

function weekdayOf(date: string): Weekday {
  return WEEKDAYS[daysBetween(mondayOf(date), date)];
}

function activityDate(activity: IcuActivity): string {
  return activity.start_date_local.slice(0, 10);
}

function isStrength(activity: IcuActivity): boolean {
  return activity.type === 'WeightTraining';
}

function doubleFor(weekday: Weekday, weekNumber: number | null): string | null {
  const extraKm = weekNumber === null ? undefined : DOUBLES[weekNumber]?.[weekday];
  const hasDouble = extraKm !== undefined;
  return hasDouble ? `Double + ${extraKm} km` : null;
}

function strengthFor(weekday: Weekday, isRace: boolean, date: string | null): string | null {
  const isAfterLastSession = date !== null && date > STRENGTH_LAST_DATE;
  if (isRace || isAfterLastSession) {
    return null;
  }
  if (weekday === 'ma') {
    return 'Kracht, sportschool';
  }
  const isWeekend = weekday === 'za' || weekday === 'zo';
  return isWeekend ? 'Kracht, za of zo na de lange duurloop' : null;
}

export type StrengthSlot = { weekday: Weekday; kind: 'fixed' | 'either' | null };

export function strengthSlots(): StrengthSlot[] {
  return WEEKDAYS.map((weekday) => {
    const hasStrength = strengthFor(weekday, false, null) !== null;
    const isWeekend = weekday === 'za' || weekday === 'zo';
    return { weekday, kind: hasStrength ? (isWeekend ? 'either' : 'fixed') : null };
  });
}

function pacesFor(weekday: Weekday, text: string, isRace: boolean): Pace[] {
  const labels: string[] = [];
  const add = (label: string) => {
    const isNew = !labels.includes(label);
    if (isNew) {
      labels.push(label);
    }
  };
  if (isRace && /halve/i.test(text)) {
    add('Halve marathon');
  }
  if (isRace && /^15 km/.test(text)) {
    add('15 km');
  }
  if (weekday === 'di' && /×|drempel/i.test(text)) {
    add('Drempel, hr < 172');
  }
  if (weekday === 'do' && /groep|drempel/i.test(text)) {
    add('Drempel, hr < 172');
  }
  if (/sub-3|4:00|\bMP\b/.test(text)) {
    add('Marathon (MP)');
  }
  if (!isRace && /rustig|herstel|versnellingen|lange duurloop|inlopen|groep/i.test(text)) {
    add('Rustig');
  }
  return labels.flatMap((label) => PACES.filter((pace) => pace.label === label));
}

function isLongRunText(text: string): boolean {
  const leadingKm = /^(\d+)(?:–\d+)?\s*km/.exec(text);
  const isLongByDistance = !!leadingKm && Number(leadingKm[1]) >= LONG_RUN_MIN_KM;
  return isLongByDistance || /lange duurloop|halve marathon|asselronde|marathon,/i.test(text);
}

const PLANNED_DISTANCE = /(?<![×\d–])(\d+)(?:–(\d+))?\s*km\b/;

export function plannedDistance(text: string): [number, number] | null {
  const match = PLANNED_DISTANCE.exec(text.replace(/\([^)]*\)/g, ''));
  if (!match) {
    return null;
  }
  const low = Number(match[1]);
  return [low, Number(match[2] ?? low)];
}

const INTERVALS = /^(\d+)×(\d+(?:,\d+)?)\s*km\b/;
const GROUP_BLOCKS = /^Groep, (\d+) km in blokken/;

function workKm(text: string): number | null {
  const intervals = INTERVALS.exec(text);
  if (intervals) {
    return Number(intervals[1]) * Number(intervals[2].replace(',', '.'));
  }
  const blocks = GROUP_BLOCKS.exec(text);
  return blocks ? Number(blocks[1]) : null;
}

function buildFor(text: string, weekNumber: number | null): SessionBuild | null {
  const work = workKm(text);
  if (work === null) {
    return null;
  }
  const dayKm = weekNumber === BLOCK_WEEKS ? TAPER_QUALITY_DAY_KM : QUALITY_DAY_KM;
  const cooldownKm = Math.max(MIN_COOLDOWN_KM, Math.round(dayKm - WARMUP_KM - work));
  return { warmupKm: WARMUP_KM, cooldownKm, totalKm: Math.round(WARMUP_KM + work + cooldownKm) };
}

export function planFor(date: string): DayPlan {
  const weekday = weekdayOf(date);
  const week = PLAN.find((candidate) => candidate.start === mondayOf(date)) ?? null;
  const planned = week?.sessions.find((session) => session.day === weekday) ?? null;
  const template = WEEK_TEMPLATE.find((session) => session.day === weekday) ?? WEEK_TEMPLATE[0];
  const session = planned ?? template;
  const source: DayPlan['source'] = planned ? 'plan' : 'template';
  const weekNumber = week?.number ?? null;
  const isRace = !!session.isRace;
  const build = buildFor(session.text, weekNumber);
  return {
    date,
    label: formatDate(date, { weekday: 'short', day: 'numeric', month: 'short' }),
    weekday,
    text: session.text,
    source,
    weekNumber,
    weekKm: week?.km ?? null,
    isRace,
    isLongRun: isLongRunText(session.text),
    double: doubleFor(weekday, weekNumber),
    strength: strengthFor(weekday, isRace, date),
    paces: pacesFor(weekday, session.text, isRace),
    plannedKm: build ? [build.totalKm, build.totalKm] : plannedDistance(session.text),
    build,
  };
}

function actualFor(activities: IcuActivity[], date: string): DayActual | null {
  const onDate = activities.filter((activity) => activityDate(activity) === date);
  const runs = onDate.filter(isRun);
  const hasStrength = onDate.some(isStrength);
  const isEmpty = runs.length === 0 && !hasStrength;
  if (isEmpty) {
    return null;
  }
  const km = runs.reduce((sum, run) => sum + (run.distance ?? 0) / 1000, 0);
  const main = runs.reduce<IcuActivity | null>((longest, run) => ((run.distance ?? 0) > (longest?.distance ?? -1) ? run : longest), null);
  const mainKm = (main?.distance ?? 0) / 1000;
  const movingTime = main?.moving_time ?? 0;
  return {
    km,
    runCount: runs.length,
    secondsPerKm: mainKm > 0 && movingTime > 0 ? movingTime / mainKm : null,
    averageHr: main?.average_heartrate ?? null,
    name: main?.name ?? null,
    hasStrength,
  };
}

function strengthDoneThisWeek(activities: IcuActivity[], date: string): number {
  const monday = mondayOf(date);
  return activities.filter((activity) => isStrength(activity) && activityDate(activity) >= monday && activityDate(activity) <= date).length;
}

function withStrengthProgress(plan: DayPlan, activities: IcuActivity[]): DayPlan {
  const isSunday = plan.weekday === 'zo';
  const isMetBefore = strengthDoneThisWeek(activities, addDays(plan.date, -1)) >= STRENGTH_TARGET;
  const isAlreadyDone = isSunday && isMetBefore;
  return isAlreadyDone ? { ...plan, strength: null } : plan;
}

function positive(value: number | null | undefined): number | null {
  return typeof value === 'number' && value > 0 ? value : null;
}

function statValue(day: IcuWellness, key: TodayStat['key']): number | null {
  if (key === 'restingHr') {
    return positive(day.restingHR);
  }
  if (key === 'hrv') {
    return positive(day.hrv);
  }
  if (key === 'sleepHours') {
    return day.sleepSecs ? day.sleepSecs / 3600 : null;
  }
  const hasLoad = day.ctl !== null && day.atl !== null;
  return hasLoad ? (day.ctl ?? 0) - (day.atl ?? 0) : null;
}

function mean(values: (number | null)[]): number | null {
  const present = values.filter((value): value is number => value !== null);
  return present.length === 0 ? null : present.reduce((sum, value) => sum + value, 0) / present.length;
}

const STAT_SPECS: Pick<TodayStat, 'key' | 'label' | 'unit' | 'digits' | 'hint'>[] = [
  { key: 'restingHr', label: 'Rust-HR', unit: 'bpm', digits: 0, hint: 'lager is rustiger' },
  { key: 'hrv', label: 'HRV', unit: 'ms', digits: 0, hint: 'hoger is herstelder' },
  { key: 'sleepHours', label: 'Slaap', unit: 'uur', digits: 1, hint: 'afgelopen nacht' },
  { key: 'form', label: 'Vorm', unit: 'CTL − ATL', digits: 0, hint: 'boven nul fris' },
];

function buildStats(wellness: IcuWellness[], today: string): TodayStat[] {
  const byDate = new Map(wellness.map((day) => [day.id, day]));
  const dates = Array.from({ length: TREND_DAYS }, (_, index) => addDays(today, index - TREND_DAYS + 1));
  return STAT_SPECS.map((spec) => {
    const trend = dates.map((date) => {
      const day = byDate.get(date);
      return { date, label: formatDate(date), value: day ? statValue(day, spec.key) : null };
    });
    const todayValue = trend[trend.length - 1].value;
    const latest = [...trend].reverse().find((point) => point.value !== null) ?? null;
    const value = todayValue ?? latest?.value ?? null;
    const isStale = todayValue === null && latest !== null;
    const previous = trend.slice(-AVERAGE_DAYS - 1, -1).map((point) => point.value);
    return {
      ...spec,
      value,
      valueLabel: isStale && latest ? `laatst ${latest.label}` : 'vandaag',
      average: mean(previous),
      trend,
    };
  });
}

function splitFuel(line: string): FuelStep {
  const separator = line.indexOf(':');
  const hasLabel = separator > 0;
  return hasLabel ? { label: line.slice(0, separator).trim(), text: line.slice(separator + 1).trim() } : { label: '', text: line };
}

function dinnerOn(weekday: Weekday): Dinner {
  return DINNERS.find((candidate) => candidate.name === DINNER_BY_WEEKDAY[weekday]) ?? DINNERS[0];
}

function todayMeals(dinner: Dinner, dinnerNote: string | null, isRestDay: boolean): TodayMeal[] {
  const meals = isRestDay ? STANDARD_DAY.filter((meal) => meal.moment !== AFTER_TRAINING_MOMENT) : STANDARD_DAY;
  return meals.map((meal) => {
    const isDinner = meal.moment === DINNER_MOMENT;
    return isDinner
      ? { moment: meal.moment, name: dinner.name, detail: dinnerNote ?? dinner.detail, isDinner, untilMinute: meal.untilMinute }
      : { moment: meal.moment, name: meal.moment, detail: meal.food, isDinner, untilMinute: meal.untilMinute };
  });
}

function buildFood(today: string, nowMs: number): FoodToday {
  const weekday = weekdayOf(today);
  const dinner = dinnerOn(weekday);
  const isLongRunToday = planFor(today).isLongRun;
  const isLongRunTomorrow = planFor(addDays(today, 1)).isLongRun;
  const steps = LONG_RUN_FUEL.map(splitFuel);
  const dinnerNote = isLongRunTomorrow ? steps[0]?.text ?? null : null;
  const longRun = isLongRunTomorrow
    ? { title: 'Morgen lange duurloop', steps }
    : isLongRunToday
      ? { title: 'Vandaag lange duurloop', steps: steps.slice(1) }
      : null;
  const isRestDay = /^rust/i.test(planFor(today).text);
  const meals = todayMeals(dinner, dinnerNote, isRestDay);
  return {
    weekday,
    meals,
    nextMeal: upcomingMeal(meals, minuteInAmsterdam(nowMs)),
    fuelNote: isLongRunToday ? `Lange duurloop: ${steps[1]?.text ?? ''}, daarna ${(steps[2]?.text ?? '').toLowerCase()}` : null,
    dinner,
    dinnerNote,
    longRun,
  };
}

export function buildToday(activities: IcuActivity[], wellness: IcuWellness[], today: string, nowMs: number): TodayView {
  const isBeforeBlock = today < BLOCK_START;
  const tomorrow = addDays(today, 1);
  const workouts: WorkoutView[] = [
    { heading: 'Vandaag', plan: withStrengthProgress(planFor(today), activities), actual: actualFor(activities, today), isPrimary: !isBeforeBlock },
    { heading: 'Morgen', plan: withStrengthProgress(planFor(tomorrow), activities), actual: null, isPrimary: isBeforeBlock },
  ];
  return { today, isBeforeBlock, workouts, stats: buildStats(wellness, today), food: buildFood(today, nowMs) };
}

export function buildThisWeek(activities: IcuActivity[], today: string): ThisWeek {
  const monday = mondayOf(today);
  const week = PLAN.find((candidate) => candidate.start === monday) ?? null;
  const days = WEEKDAYS.map((_, index) => {
    const date = addDays(monday, index);
    const actual = date <= today ? actualFor(activities, date) : null;
    const hasRun = !!actual && actual.runCount > 0;
    const status: WeekDayStatus = hasRun ? (isPoorSession(date) ? 'poor' : 'done') : date === today ? 'today' : date < today ? 'missed' : 'upcoming';
    return { plan: planFor(date), actual, status, isToday: date === today };
  });
  return {
    rangeLabel: `${formatDate(monday, { day: 'numeric', month: 'short' })} – ${formatDate(addDays(monday, 6), { day: 'numeric', month: 'short' })}`,
    weekNumber: week?.number ?? null,
    plannedKm: week?.km ?? null,
    isApproximate: !!week?.isApproximate,
    doneKm: days.reduce((sum, day) => sum + (day.actual?.km ?? 0), 0),
    runCount: days.reduce((sum, day) => sum + (day.actual?.runCount ?? 0), 0),
    strengthCount: strengthDoneThisWeek(activities, addDays(monday, 6)),
    strengthTarget: STRENGTH_TARGET,
    days,
  };
}
