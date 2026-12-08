import Link from 'next/link';
import type { ReactNode } from 'react';
import { formatKm, formatPace } from '@/lib/stafkaart/card-data';
import type { WorkoutCheck } from '@/lib/trainingsplan/check';
import type { DayActual, ThisWeek, TodayView, WeekDayRow, WorkoutView } from '@/lib/trainingsplan/today';
import { BuildLine } from './hud/BuildLine';
import { NowPanel } from './NowPanel';
import { WorkoutChecks } from './WorkoutChecks';
import './zen.css';

function hasRun(actual: DayActual | null): actual is DayActual {
  return !!actual && actual.runCount > 0;
}

function runLine(actual: DayActual): string {
  const pace = actual.secondsPerKm ? `${formatPace(actual.secondsPerKm)}/km` : '–';
  const hr = actual.averageHr ? `hr ${Math.round(actual.averageHr)}` : 'hr –';
  return `${formatKm(actual.km)} km · ${pace} · ${hr}`;
}

function Label({ children, tone = 'muted' }: { children: ReactNode; tone?: 'muted' | 'accent' }) {
  return <p className={`tracked text-[10px] ${tone === 'accent' ? 'text-accent' : 'text-muted'}`}>{children}</p>;
}

function Tag({ children, isDone = false }: { children: ReactNode; isDone?: boolean }) {
  return <span className={`rounded-full px-3 py-1 text-xs ${isDone ? 'bg-accent/15 text-accent' : 'bg-surface-strong text-muted'}`}>{children}</span>;
}

function Workout({ workout, todayRun }: { workout: WorkoutView; todayRun: DayActual | null }) {
  const { plan, actual } = workout;
  const pace = plan.paces[0] ?? null;
  const strengthDone = !!actual?.hasStrength;
  const hasTags = !!plan.double || !!plan.strength;
  const isTodayRunShownSeparately = workout.heading !== 'Vandaag' && hasRun(todayRun);
  return (
    <section aria-labelledby="zen-workout">
      <Label tone="accent">{workout.heading === 'Vandaag' ? workout.heading : `${workout.heading} · ${plan.label}`}</Label>
      <h1 id="zen-workout" className={`mt-3 font-serif text-[1.85rem] leading-[1.18] sm:text-[2.75rem] sm:leading-[1.12] ${plan.isRace ? 'text-accent' : 'text-ink'}`}>
        {plan.text}
      </h1>
      {plan.build ? <BuildLine build={plan.build} className="mt-3 text-sm" /> : null}
      {pace ? (
        <p className="data mt-4 flex flex-wrap items-baseline gap-x-2 text-muted">
          <span className="tracked text-[10px]">{pace.label}</span>
          <span className="text-base text-ink sm:text-lg">{pace.pace}</span>
          <span className="text-xs">/km</span>
        </p>
      ) : null}
      {hasTags ? (
        <div className="mt-4 flex flex-wrap gap-2">
          {plan.double ? <Tag>{plan.double}</Tag> : null}
          {plan.strength ? <Tag isDone={strengthDone}>{strengthDone ? '✓ kracht' : '+ kracht'}</Tag> : null}
        </div>
      ) : null}
      {hasRun(actual) ? (
        <p className="data mt-5 text-sm text-accent">
          ✓ Gelopen <span className="text-ink">{runLine(actual)}</span>
        </p>
      ) : null}
      {isTodayRunShownSeparately && todayRun ? (
        <p className="data mt-5 text-xs text-muted">
          <span className="text-accent">✓</span> Vandaag gelopen {runLine(todayRun)}
        </p>
      ) : null}
    </section>
  );
}

function dayDotClass(day: WeekDayRow): string {
  const isDone = hasRun(day.actual);
  if (day.isToday) {
    return isDone ? 'bg-accent' : 'border border-accent';
  }
  if (isDone) {
    return 'bg-ink';
  }
  return day.status === 'missed' ? 'bg-rule' : 'border border-rule';
}

function Week({ week }: { week: ThisWeek }) {
  const remainingKm = week.plannedKm === null ? null : Math.max(0, week.plannedKm - week.doneKm);
  const daysLeft = week.days.filter((day) => day.status === 'upcoming' || day.status === 'today').length;
  return (
    <section aria-labelledby="zen-week">
      <div className="flex items-baseline justify-between gap-4">
        <Label>
          <span id="zen-week">Deze week</span>
        </Label>
        <p className="data text-xs text-muted">
          <span className="text-ink">{formatKm(week.doneKm)}</span>
          {week.plannedKm ? ` / ${week.isApproximate ? '~' : ''}${week.plannedKm}` : ''} km
          {remainingKm !== null && remainingKm > 0 && daysLeft > 0 ? (
            <>
              {' '}
              · nog <span className="text-ink">{Math.round(remainingKm)}</span> in {daysLeft} {daysLeft === 1 ? 'dag' : 'dagen'}
            </>
          ) : null}
        </p>
      </div>
      <ol className="mt-4 grid grid-cols-7">
        {week.days.map((day) => {
          const isDone = hasRun(day.actual);
          const status = isDone ? `gelopen, ${formatKm(day.actual?.km ?? 0)} km` : day.isToday ? 'vandaag' : day.status === 'missed' ? 'niet gelopen' : 'nog te gaan';
          return (
            <li key={day.plan.date} className="flex flex-col items-center gap-2" aria-label={`${day.plan.label}: ${status}`}>
              <span className={`data text-[11px] uppercase ${day.isToday ? 'text-accent' : 'text-muted'}`}>{day.plan.weekday}</span>
              <span className={`block h-2.5 w-2.5 rounded-full ${dayDotClass(day)}`} aria-hidden="true" />
              <span className={`data h-4 text-[10px] ${day.isToday ? 'text-accent' : 'text-muted'}`} aria-hidden="true">
                {isDone ? Math.round(day.actual?.km ?? 0) : ''}
              </span>
            </li>
          );
        })}
      </ol>
    </section>
  );
}

type ZenViewProps = {
  todayLabel: string;
  today: TodayView;
  week: ThisWeek;
  initialMinute: number;
  isUnavailable: boolean;
  checks: WorkoutCheck[];
};

export function ZenView({ todayLabel, today, week, initialMinute, isUnavailable, checks }: ZenViewProps) {
  const workout = today.workouts.find((candidate) => candidate.isPrimary) ?? today.workouts[0];
  const todayRun = today.workouts.find((candidate) => candidate.heading === 'Vandaag')?.actual ?? null;
  const tomorrow = today.workouts.find((candidate) => candidate.heading === 'Morgen') ?? null;
  const isTodayDone = workout.heading === 'Vandaag' && hasRun(todayRun);
  return (
    <section className="zen px-6 pb-10 pt-5 sm:px-10 sm:pt-8">
      <div className="mx-auto max-w-[40rem]">
        <header className="flex items-baseline justify-between gap-4">
          <p className="serif text-lg text-muted first-letter:uppercase sm:text-xl">{todayLabel}</p>
          <Link href="/trainingsplan" className="shrink-0 rounded-full bg-surface px-3 py-1 text-xs text-muted transition hover:bg-surface-strong hover:text-ink">
            Trainingsplan →
          </Link>
        </header>
        {isUnavailable ? <p className="data mt-3 text-xs text-accent">Geen verbinding met intervals.icu, alleen het plan.</p> : null}
        <div className="zen-fade mt-8 grid gap-10 sm:mt-14 sm:gap-14">
          <div>
            <Workout workout={workout} todayRun={todayRun} />
            {isTodayDone && tomorrow ? (
              <p className="data mt-3 text-xs text-muted">
                Morgen · <span className="text-ink">{tomorrow.plan.text}</span>
              </p>
            ) : null}
          </div>
          <NowPanel meals={today.food.meals} fuelNote={today.food.fuelNote} initialMinute={initialMinute} />
          <Week week={week} />
          <WorkoutChecks checks={checks} />
        </div>
      </div>
    </section>
  );
}
