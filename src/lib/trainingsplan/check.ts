import { distanceLabel, formatKm, formatPace, roundedMeters, type CardLap } from '@/lib/stafkaart/card-data';
import { loadLaps } from '@/lib/stafkaart/source';
import type { IcuActivity, IcuEvent, IcuStep } from './intervals';
import { LTHR, SESSION_VERDICTS, type SessionVerdict } from './plan';
import { isRun } from './summary';
import { formatDate } from './view';

const MIN_REP_METERS = 150;
const REP_PACE_SLACK_S = 15;
const PACE_TOLERANCE_S = 3;
const EASY_TOO_FAST_S = 5;
const MIN_DISTANCE_SHARE = 0.92;
const MIN_REP_SHARE = 0.9;
const STRIDE_MAX_SECONDS = 60;

export type CheckTone = 'ok' | 'warn' | 'none';

export type CheckItem = {
  key: 'distance' | 'reps' | 'pace' | 'hr' | 'strength';
  value: string;
  target: string | null;
  tone: CheckTone;
};

export type CheckStatus = 'done' | 'missed' | 'open';

export type WorkoutCheck = {
  id: number;
  date: string;
  dayLabel: string;
  name: string;
  status: CheckStatus;
  items: CheckItem[];
  verdict: SessionVerdict | null;
};

type Pace = { start: number; end: number };

type WorkBlock = { reps: number; meters: number; pace: Pace };

function paceOf(step: IcuStep): Pace | null {
  const pace = step.pace;
  const isSecsPerKm = !!pace && pace.units === 'secs/km';
  return isSecsPerKm ? { start: pace.start, end: pace.end } : null;
}

function paceRange(pace: Pace): string {
  return `${formatPace(pace.start)}–${formatPace(pace.end)}`;
}

function stepMeters(step: IcuStep, pace: Pace): number {
  if (step.distance) {
    return step.distance;
  }
  return ((step.duration ?? 0) / ((pace.start + pace.end) / 2)) * 1000;
}

// The fastest step inside a repeat block is the work; 6×20 s strides do not count.
function workBlock(steps: IcuStep[]): WorkBlock | null {
  for (const block of steps) {
    const inner = block.steps ?? [];
    const work = inner
      .map((step) => ({ step, pace: paceOf(step) }))
      .filter((candidate): candidate is { step: IcuStep; pace: Pace } => candidate.pace !== null)
      .sort((a, b) => a.pace.start - b.pace.start)[0];
    const isStride = !!work && !work.step.distance && (work.step.duration ?? 0) <= STRIDE_MAX_SECONDS;
    if (work && !isStride && block.reps) {
      return { reps: block.reps, meters: stepMeters(work.step, work.pace), pace: work.pace };
    }
  }
  return null;
}

// The pace of the longest plain step: the easy run itself.
function mainPace(steps: IcuStep[]): Pace | null {
  const plain = steps
    .filter((step) => !step.steps && !step.warmup && !step.cooldown)
    .map((step) => ({ pace: paceOf(step), length: step.distance ?? step.duration ?? 0 }))
    .filter((candidate): candidate is { pace: Pace; length: number } => candidate.pace !== null)
    .sort((a, b) => b.length - a.length);
  return plain[0]?.pace ?? null;
}

function isStrengthEvent(event: IcuEvent): boolean {
  return event.type === 'WeightTraining' || /kracht/i.test(event.name ?? '');
}

function distanceItem(activity: IcuActivity, plannedMeters: number | null): CheckItem | null {
  const hasPlan = !!plannedMeters && plannedMeters > 0;
  if (!hasPlan) {
    return null;
  }
  const meters = activity.distance ?? 0;
  return {
    key: 'distance',
    value: `${formatKm(meters / 1000)} km`,
    target: `${formatKm(plannedMeters / 1000)} km`,
    tone: meters >= plannedMeters * MIN_DISTANCE_SHARE ? 'ok' : 'warn',
  };
}

function repsValue(reps: CardLap[]): string {
  const distances = reps.map((lap) => roundedMeters(lap.distance / 1000));
  const isUniform = distances.every((d) => d === distances[0]);
  if (isUniform) {
    return `${reps.length} × ${distanceLabel(distances[0])}`;
  }
  const totalKm = reps.reduce((sum, lap) => sum + lap.distance, 0) / 1000;
  return `${reps.length} blokken, ${formatKm(totalKm)} km`;
}

function paceTone(secondsPerKm: number, pace: Pace): CheckTone {
  const isInRange = secondsPerKm >= pace.start - PACE_TOLERANCE_S && secondsPerKm <= pace.end + PACE_TOLERANCE_S;
  return isInRange ? 'ok' : 'warn';
}

function qualityItems(laps: CardLap[], block: WorkBlock, lthr: number): CheckItem[] {
  const reps = laps.filter((lap) => lap.distance >= MIN_REP_METERS && lap.seconds > 0 && (lap.seconds / lap.distance) * 1000 <= block.pace.end + REP_PACE_SLACK_S);
  const plannedMeters = block.reps * block.meters;
  const repMeters = reps.reduce((sum, lap) => sum + lap.distance, 0);
  const repSeconds = reps.reduce((sum, lap) => sum + lap.seconds, 0);
  const hasReps = reps.length > 0;
  const items: CheckItem[] = [
    {
      key: 'reps',
      value: hasReps ? repsValue(reps) : 'geen blokken',
      target: `${block.reps} × ${distanceLabel(roundedMeters(block.meters / 1000))}`,
      tone: repMeters >= plannedMeters * MIN_REP_SHARE ? 'ok' : 'warn',
    },
  ];
  if (!hasReps) {
    return items;
  }
  const secondsPerKm = (repSeconds / repMeters) * 1000;
  items.push({ key: 'pace', value: `${formatPace(secondsPerKm)} /km`, target: paceRange(block.pace), tone: paceTone(secondsPerKm, block.pace) });
  const heartRates = reps.map((lap) => lap.hr).filter((hr): hr is number => hr !== null);
  const peak = heartRates.length > 0 ? Math.round(Math.max(...heartRates)) : null;
  items.push({
    key: 'hr',
    value: peak === null ? 'eind-hr –' : `eind-hr ${peak}`,
    target: `≤ ${lthr}`,
    tone: peak === null ? 'none' : peak <= lthr ? 'ok' : 'warn',
  });
  return items;
}

function easyPaceItem(activity: IcuActivity, pace: Pace | null): CheckItem | null {
  const meters = activity.distance ?? 0;
  const seconds = activity.moving_time ?? 0;
  const canCheck = !!pace && meters > 0 && seconds > 0;
  if (!canCheck) {
    return null;
  }
  const secondsPerKm = (seconds / meters) * 1000;
  return { key: 'pace', value: `${formatPace(secondsPerKm)} /km`, target: paceRange(pace), tone: secondsPerKm >= pace.start - EASY_TOO_FAST_S ? 'ok' : 'warn' };
}

async function runItems(event: IcuEvent, activity: IcuActivity): Promise<CheckItem[]> {
  const steps = event.workout_doc?.steps ?? [];
  const block = workBlock(steps);
  const items = [distanceItem(activity, event.distance)];
  if (block) {
    const laps = await loadLaps(activity.id);
    items.push(...qualityItems(laps, block, event.workout_doc?.lthr ?? LTHR));
  } else {
    items.push(easyPaceItem(activity, mainPace(steps)));
  }
  return items.filter((item): item is CheckItem => item !== null);
}

function statusFor(date: string, today: string, isDone: boolean): CheckStatus {
  if (isDone) {
    return 'done';
  }
  return date < today ? 'missed' : 'open';
}

export async function buildWorkoutChecks(events: IcuEvent[], activities: IcuActivity[], today: string): Promise<WorkoutCheck[]> {
  const workouts = events
    .filter((event) => event.category === 'WORKOUT' && event.start_date_local.slice(0, 10) <= today)
    .sort((a, b) => a.start_date_local.localeCompare(b.start_date_local));
  const used = new Set<string>();
  const pick = (event: IcuEvent, date: string, isStrength: boolean): IcuActivity | null => {
    const paired = activities.find((activity) => activity.id === event.paired_activity_id);
    const sameDay = activities.find((activity) => !used.has(activity.id) && activity.start_date_local.slice(0, 10) === date && (isStrength ? activity.type === 'WeightTraining' : isRun(activity)));
    const found = paired ?? sameDay ?? null;
    if (found) {
      used.add(found.id);
    }
    return found;
  };
  const checks = workouts.map(async (event): Promise<WorkoutCheck> => {
    const date = event.start_date_local.slice(0, 10);
    const isStrength = isStrengthEvent(event);
    const activity = pick(event, date, isStrength);
    const items = !activity ? [] : isStrength ? [{ key: 'strength' as const, value: 'gedaan', target: null, tone: 'ok' as const }] : await runItems(event, activity);
    return {
      id: event.id,
      date,
      dayLabel: formatDate(date, { weekday: 'short', day: 'numeric' }),
      name: event.name ?? 'Workout',
      status: statusFor(date, today, !!activity),
      items,
      verdict: isStrength ? null : (SESSION_VERDICTS[date] ?? null),
    };
  });
  return Promise.all(checks);
}
