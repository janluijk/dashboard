import type { ReactNode } from 'react';
import { formatKm, formatPace } from '@/lib/stafkaart/card-data';
import type { FoodToday, TodayStat, TodayView, WorkoutView } from '@/lib/trainingsplan/today';
import { DINNER_MOMENT } from '@/lib/trainingsplan/nutrition';
import { Reveal } from './Reveal';
import { Sparkline } from './Sparkline';

export function formatDecimal(value: number, digits: number): string {
  return value.toFixed(digits).replace('.', ',');
}

function Chip({ children, tone = 'muted' }: { children: ReactNode; tone?: 'muted' | 'accent' }) {
  const color = tone === 'accent' ? 'border-accent text-accent' : 'border-rule text-ink';
  return <span className={`tracked inline-flex items-center gap-1.5 border px-1.5 py-0.5 text-[9px] ${color}`}>{children}</span>;
}

function RunResult({ workout }: { workout: WorkoutView }) {
  const actual = workout.actual;
  const hasRun = !!actual && actual.runCount > 0;
  if (!hasRun) {
    const isToday = workout.heading === 'Vandaag';
    return isToday ? <p className="data text-[11px] text-muted">Nog niet gelopen vandaag.</p> : null;
  }
  return (
    <div className="border-t border-rule pt-3">
      <p className="hud-label text-accent">✓ Gelopen{actual.runCount > 1 ? ` · ${actual.runCount} runs` : ''}</p>
      <dl className="mt-2 grid grid-cols-3 gap-2">
        {[
          ['Km', formatKm(actual.km)],
          ['Tempo', actual.secondsPerKm ? formatPace(actual.secondsPerKm) : '–'],
          ['Gem. hr', actual.averageHr ? String(Math.round(actual.averageHr)) : '–'],
        ].map(([label, value]) => (
          <div key={label}>
            <dt className="hud-label text-[9px]">{label}</dt>
            <dd className="data mt-0.5 text-lg text-ink">{value}</dd>
          </div>
        ))}
      </dl>
    </div>
  );
}

function CompactWorkout({ workout }: { workout: WorkoutView }) {
  const { plan, actual } = workout;
  const hasRun = !!actual && actual.runCount > 0;
  const extras = [plan.isLongRun ? 'lange duurloop' : null, plan.double?.toLowerCase() ?? null, plan.strength ? (actual?.hasStrength ? '✓ kracht' : '+ kracht') : null].filter(Boolean);
  return (
    <article className="hud-panel p-4">
      <header className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1">
        <p className="hud-label text-accent">
          {workout.heading} <span className="text-ink">· {plan.label}</span>
        </p>
        <span className="data text-[10px] text-muted">
          {plan.weekNumber ? `week ${plan.weekNumber}` : 'aanloop'} · {plan.source === 'plan' ? 'plan' : 'vaste week'}
        </span>
      </header>
      <p className={`mt-1.5 text-[15px] leading-snug ${plan.isRace ? 'text-accent' : 'text-ink'}`}>
        {plan.isRace ? '◆ ' : ''}
        {plan.text}
      </p>
      <p className="data mt-1.5 flex flex-wrap gap-x-3 text-[10px] text-muted">
        {hasRun ? (
          <span className="text-accent">
            ✓ {formatKm(actual?.km ?? 0)} km · {actual?.secondsPerKm ? formatPace(actual.secondsPerKm) : '–'}/km · hr {actual?.averageHr ? Math.round(actual.averageHr) : '–'}
          </span>
        ) : null}
        {extras.map((extra) => (
          <span key={extra}>{extra}</span>
        ))}
        {plan.paces.slice(0, 2).map((pace) => (
          <span key={pace.label}>
            {pace.label.toLowerCase()} <span className="text-ink">{pace.pace}</span>
          </span>
        ))}
      </p>
    </article>
  );
}

function WorkoutCard({ workout }: { workout: WorkoutView }) {
  if (!workout.isPrimary) {
    return <CompactWorkout workout={workout} />;
  }
  const { plan } = workout;
  const isLit = workout.isPrimary;
  const strengthDone = !!workout.actual?.hasStrength;
  return (
    <article className={`hud-panel flex flex-1 flex-col gap-3 p-4 sm:p-5 ${isLit ? 'hud-lit' : ''}`}>
      {isLit ? <span className="hud-lit-sweep" aria-hidden="true" /> : null}
      <header className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1">
        <p className="hud-label text-accent">
          {isLit ? <span className="hud-dot mr-2 align-middle" /> : null}
          {workout.heading} <span className="text-ink">· {plan.label}</span>
        </p>
        <span className="data text-[10px] text-muted">
          {plan.weekNumber ? `week ${plan.weekNumber}` : 'aanloop'} · {plan.source === 'plan' ? 'plan' : 'vaste week'}
        </span>
      </header>
      <p className={`font-serif text-2xl leading-snug sm:text-[1.7rem] ${plan.isRace ? 'text-accent' : 'text-ink'}`}>
        {plan.isRace ? '◆ ' : ''}
        {plan.text}
      </p>
      {plan.double || plan.strength || plan.isLongRun ? (
        <div className="flex flex-wrap gap-1.5">
          {plan.isLongRun ? <Chip tone="accent">Lange duurloop</Chip> : null}
          {plan.double ? <Chip>{plan.double}</Chip> : null}
          {plan.strength ? <Chip tone={strengthDone ? 'accent' : 'muted'}>{strengthDone ? `✓ ${plan.strength}` : plan.strength}</Chip> : null}
        </div>
      ) : null}
      {plan.paces.length > 0 ? (
        <dl className="grid gap-1">
          {plan.paces.map((pace) => (
            <div key={pace.label} className="grid grid-cols-[minmax(0,1fr)_auto] items-baseline gap-3 border-b border-dashed border-rule pb-1">
              <dt className="hud-label">{pace.label}</dt>
              <dd className="data text-right text-sm text-ink">{pace.pace}</dd>
            </div>
          ))}
        </dl>
      ) : null}
      <div className="mt-auto grid gap-3">
        <RunResult workout={workout} />
        {plan.weekNumber && plan.weekKm ? (
          <p className="data border-t border-rule pt-3 text-[11px] text-muted">
            Week {plan.weekNumber} van het blok · plan <span className="text-ink">{plan.weekKm} km</span>
          </p>
        ) : null}
      </div>
    </article>
  );
}

export function deltaText(stat: TodayStat): string | null {
  const isMissing = stat.value === null || stat.average === null;
  if (isMissing) {
    return null;
  }
  const delta = (stat.value ?? 0) - (stat.average ?? 0);
  const sign = delta > 0 ? '+' : delta < 0 ? '−' : '±';
  return `${sign}${formatDecimal(Math.abs(delta), stat.digits)}`;
}

function StatTile({ stat }: { stat: TodayStat }) {
  const delta = deltaText(stat);
  return (
    <div className="flex min-w-0 flex-col bg-paper p-4">
      <div className="flex items-baseline justify-between gap-2">
        <span className="hud-label">{stat.label}</span>
        <span className="data truncate text-[9px] text-muted">{stat.valueLabel}</span>
      </div>
      <p className="mt-2 flex items-baseline gap-1.5">
        <span className="hud-figure text-4xl text-ink">{stat.value === null ? '–' : formatDecimal(stat.value, stat.digits)}</span>
        <span className="data text-[10px] text-muted">{stat.unit}</span>
      </p>
      <p className="data mt-1.5 text-[11px] text-muted">
        gem. 7 d <span className="text-ink">{stat.average === null ? '–' : formatDecimal(stat.average, stat.digits)}</span>
        {delta ? <span className="ml-2">{delta}</span> : null}
      </p>
      <Sparkline points={stat.trend} average={stat.average} digits={stat.digits} label={stat.label} />
    </div>
  );
}

function StatsPanel({ stats }: { stats: TodayStat[] }) {
  return (
    <div className="hud-panel flex h-full flex-col">
      <div className="flex items-baseline justify-between border-b border-rule px-4 py-3">
        <span className="hud-label text-accent">Herstel vandaag</span>
        <span className="data text-[10px] text-muted">intervals.icu wellness</span>
      </div>
      <div className="grid flex-1 grid-cols-2 gap-px bg-rule">
        {stats.map((stat) => (
          <StatTile key={stat.key} stat={stat} />
        ))}
      </div>
    </div>
  );
}

function FoodPanel({ food }: { food: FoodToday }) {
  return (
    <div className="hud-panel flex h-full flex-col p-4 sm:p-5">
      <div className="flex items-baseline justify-between gap-3">
        <span className="hud-label text-accent">Eten vandaag</span>
        <span className="data text-[10px] text-muted">
          {food.totalKcal} kcal · {food.totalProteinGrams} g eiwit
        </span>
      </div>
      <ol className="mt-3 grid gap-px">
        {food.meals.map((meal) => {
          const isDinner = meal.moment === DINNER_MOMENT;
          const isNext = meal.moment === food.nextMeal.moment;
          return (
            <li key={meal.moment} className="grid grid-cols-[minmax(0,1fr)_auto] items-baseline gap-x-3 border-b border-rule py-1.5">
              <span className="min-w-0">
                <span className={`hud-label me-2 ${isNext ? 'text-accent' : 'text-ink'}`}>
                  {isNext ? '▸ ' : ''}
                  {meal.moment}
                </span>
                <span className="block truncate text-[13px] leading-snug text-muted" title={meal.food}>
                  {isDinner ? (
                    <>
                      <span className="text-accent">Vanavond: {food.dinner.name}</span> · {food.dinnerNote ?? food.dinner.detail}
                    </>
                  ) : (
                    meal.food
                  )}
                </span>
              </span>
              <span className="data text-xs text-ink">{meal.kcal}</span>
            </li>
          );
        })}
      </ol>
      {food.longRun ? (
        <div className="mt-3 border border-dashed border-accent/60 p-3">
          <p className="hud-label text-accent">{food.longRun.title}</p>
          <ul className="mt-1.5 grid gap-1">
            {food.longRun.steps.map((step) => (
              <li key={step.label} className="text-[13px] leading-snug">
                <span className="data me-1.5 text-[10px] uppercase text-muted">{step.label}</span>
                {step.text}
              </li>
            ))}
          </ul>
        </div>
      ) : null}
      <a href="#eten" className="hud-label mt-auto pt-3 hover:text-ink">
        Volledig eetplan →
      </a>
    </div>
  );
}

export function TodayPanels({ view, hasWellness }: { view: TodayView; hasWellness: boolean }) {
  return (
    <div className="@container mt-6 sm:mt-8">
      <div className="grid gap-6 @4xl:grid-cols-[minmax(0,1.15fr)_minmax(0,1fr)_minmax(0,1fr)]">
        <Reveal stagger={2} className="h-full">
          <div className="flex h-full flex-col gap-6">
            {[...view.workouts].sort((a, b) => Number(b.isPrimary) - Number(a.isPrimary)).map((workout) => (
              <WorkoutCard key={workout.heading} workout={workout} />
            ))}
          </div>
        </Reveal>
        <Reveal stagger={3} className="h-full">
          {hasWellness ? <StatsPanel stats={view.stats} /> : <div className="hud-panel data h-full p-5 text-sm text-muted">Geen wellnessdata van intervals.icu.</div>}
        </Reveal>
        <Reveal stagger={4} className="h-full">
          <FoodPanel food={view.food} />
        </Reveal>
      </div>
    </div>
  );
}
