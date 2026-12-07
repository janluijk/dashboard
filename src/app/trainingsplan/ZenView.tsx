import Link from 'next/link';
import type { ReactNode } from 'react';
import { formatKm, formatPace } from '@/lib/stafkaart/card-data';
import type { DayActual, FoodToday, ThisWeek, TodayStat, TodayView, WeekDayRow, WorkoutView } from '@/lib/trainingsplan/today';
import { LOOP_REFERENCE_HR, LOOP_WINDOW, loopDeltaText, type LoopIndex } from '@/lib/trainingsplan/loop';
import type { HeroData, Journey as JourneyData } from '@/lib/trainingsplan/view';
import { Countdown } from './hud/Countdown';
import { Journey } from './hud/Journey';
import { deltaText, formatDecimal } from './hud/Today';
import { ViewToggle } from './hud/ViewToggle';
import type { ShareInfo } from './TrainingsplanView';

const ZEN_STAT_KEYS: TodayStat['key'][] = ['restingHr', 'hrv', 'sleepHours'];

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
  return <span className={`tracked border px-2 py-1 text-[9px] ${isDone ? 'border-accent/60 text-accent' : 'border-rule text-muted'}`}>{children}</span>;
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

function Stat({ stat }: { stat: TodayStat }) {
  const delta = deltaText(stat);
  const isStale = stat.value !== null && stat.valueLabel !== 'vandaag';
  return (
    <div className="min-w-0">
      <dt className="tracked text-[10px] text-muted">{stat.label}</dt>
      <dd className="mt-2 flex items-baseline gap-1">
        <span className={`data text-[1.6rem] leading-none sm:text-3xl ${isStale ? 'text-muted' : 'text-ink'}`}>{stat.value === null ? '–' : formatDecimal(stat.value, stat.digits)}</span>
        <span className="data text-[10px] text-muted">{stat.unit}</span>
      </dd>
      <dd className="data mt-1.5 truncate text-[11px] text-muted">{isStale ? stat.valueLabel : delta ? `${delta} vs 7 d` : 'geen gem.'}</dd>
    </div>
  );
}

function LoopLine({ loop }: { loop: LoopIndex }) {
  const latest = loop.latestSecondsPerKm;
  if (latest === null) {
    return <p className="data mt-6 text-[11px] text-muted">Rondje · te weinig rondjes voor een index ({loop.runs.length})</p>;
  }
  const delta = loop.deltaSecondsPerKm;
  return (
    <p className="data mt-6 text-[11px] leading-relaxed text-muted">
      <span className="whitespace-nowrap">
        Rondje · <span className="text-ink">{formatPace(latest)}</span>/km bij hr {LOOP_REFERENCE_HR}, schatting
      </span>
      {delta === null ? null : (
        <>
          {' '}
          <span className="whitespace-nowrap">
            · {LOOP_WINDOW} rondjes: <span className="text-ink">{loopDeltaText(delta)}</span>
          </span>
        </>
      )}
    </p>
  );
}

function Recovery({ stats, hasWellness, loop }: { stats: TodayStat[]; hasWellness: boolean; loop: LoopIndex }) {
  const shown = ZEN_STAT_KEYS.flatMap((key) => stats.filter((stat) => stat.key === key));
  return (
    <section aria-label="Herstel">
      {hasWellness ? (
        <dl className="grid grid-cols-3 gap-4 sm:gap-8">
          {shown.map((stat) => (
            <Stat key={stat.key} stat={stat} />
          ))}
        </dl>
      ) : (
        <p className="data text-sm text-muted">Geen wellnessdata van intervals.icu.</p>
      )}
      <LoopLine loop={loop} />
    </section>
  );
}

function Food({ food }: { food: FoodToday }) {
  const meal = food.nextMeal;
  const fuelSteps = food.longRun?.steps.filter((step) => !meal.isDinner || step.text !== food.dinnerNote) ?? [];
  return (
    <section aria-labelledby="zen-meal">
      <Label>
        <span id="zen-meal">{meal.isDinner ? 'Vanavond' : `Eerstvolgend · ${meal.moment}`}</span>
      </Label>
      <p className="mt-2 font-serif text-xl leading-snug text-ink sm:text-2xl">
        {meal.isDinner ? (
          <>
            {meal.name} <span className="text-muted">· {meal.detail.toLowerCase()}</span>
          </>
        ) : (
          meal.detail
        )}
      </p>
      {food.longRun ? (
        <p className="mt-2 text-[15px] leading-snug text-muted">
          <span className="text-accent">{food.longRun.title}:</span> {fuelSteps.map((step) => `${step.label.toLowerCase()}: ${step.text.charAt(0).toLowerCase()}${step.text.slice(1)}`).join(' · ')}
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
  return (
    <section aria-labelledby="zen-week">
      <div className="flex items-baseline justify-between gap-4">
        <Label>
          <span id="zen-week">Deze week</span>
        </Label>
        <p className="data text-xs text-muted">
          <span className="text-ink">{formatKm(week.doneKm)}</span>
          {week.plannedKm ? ` / ${week.isApproximate ? '~' : ''}${week.plannedKm}` : ''} km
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

function Race({ hero }: { hero: HeroData }) {
  const race = hero.nextRace ?? hero.marathon;
  const isMarathonNext = race.name === hero.marathon.name && race.targetMs === hero.marathon.targetMs;
  const isOver = hero.marathon.days < 0;
  return (
    <section aria-labelledby="zen-race">
      <Label>Volgende wedstrijd</Label>
      <p id="zen-race" className="mt-2 font-serif text-xl text-ink sm:text-2xl">
        {race.name} <span className="text-base text-muted">· {race.dateLabel}</span>
      </p>
      <p className="data mt-1 text-xs text-muted">doel {race.target}</p>
      <div className="mt-5">
        <Countdown targetMs={race.targetMs} nowMs={hero.nowMs} size="small" tone="calm" />
      </div>
      {isMarathonNext || isOver ? null : (
        <p className="data mt-6 text-sm text-muted">
          Marathon over <span className="text-ink">{hero.marathon.days}</span> {hero.marathon.days === 1 ? 'dag' : 'dagen'}
        </p>
      )}
    </section>
  );
}

type ZenViewProps = {
  hero: HeroData;
  journey: JourneyData;
  today: TodayView;
  week: ThisWeek;
  loop: LoopIndex;
  hasWellness: boolean;
  isUnavailable: boolean;
  share: ShareInfo | null;
};

export function ZenView({ hero, journey, today, week, loop, hasWellness, isUnavailable, share }: ZenViewProps) {
  const workout = today.workouts.find((candidate) => candidate.isPrimary) ?? today.workouts[0];
  const todayRun = today.workouts.find((candidate) => candidate.heading === 'Vandaag')?.actual ?? null;
  return (
    <main className="zen min-h-screen px-6 pb-16 pt-5 sm:px-10 sm:pt-8">
      <div className="mx-auto max-w-[40rem]">
        <header className="flex items-center justify-between gap-4">
          {share ? (
            <span className="tracked text-[10px] text-muted">Gedeeld · tot {share.untilLabel}</span>
          ) : (
            <Link href="/" className="tracked text-[10px] text-muted hover:text-ink">
              ← Hub
            </Link>
          )}
          <ViewToggle mode="zen" />
        </header>
        <div className="zen-fade mt-8 grid gap-10 sm:mt-20 sm:gap-16">
          <div>
            <p className="font-serif text-lg text-muted first-letter:uppercase sm:text-xl">{hero.todayLabel}</p>
            <p className="data mt-1 text-xs text-ink">{hero.status}</p>
            {isUnavailable ? <p className="data mt-3 text-xs text-accent">Geen verbinding met intervals.icu, alleen het plan.</p> : null}
          </div>
          <Workout workout={workout} todayRun={todayRun} />
          <Recovery stats={today.stats} hasWellness={hasWellness} loop={loop} />
          <Food food={today.food} />
          <Week week={week} />
          <Journey journey={journey} tone="calm" />
          <Race hero={hero} />
        </div>
      </div>
    </main>
  );
}
