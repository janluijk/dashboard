import { DINNER_PORTION, DINNERS, LONG_RUN_FUEL, NUTRITION_BASIS, NUTRITION_CHECKS, RECOVERY_SIGNAL, SLEEP, STANDARD_DAY } from '@/lib/trainingsplan/nutrition';
import type { Weekday } from '@/lib/trainingsplan/plan';
import { DINNER_BY_WEEKDAY } from '@/lib/trainingsplan/today';
import { FuelBar, type FuelPart } from './FuelBar';
import { Reveal } from './Reveal';

const WEEKDAY_ORDER: Weekday[] = ['ma', 'di', 'wo', 'do', 'vr', 'za', 'zo'];

function isTrainingMoment(moment: string): boolean {
  return /training/i.test(moment);
}

function splitLine(line: string): { label: string; text: string } {
  const separator = line.indexOf(':');
  return separator > 0 ? { label: line.slice(0, separator).trim(), text: line.slice(separator + 1).trim() } : { label: '', text: line };
}

function BasisTiles() {
  const tiles = [
    { label: 'Energie', value: String(NUTRITION_BASIS.kcalPerDay), unit: 'kcal/dag' },
    { label: 'Eiwit', value: String(NUTRITION_BASIS.proteinGramsPerDay), unit: 'g/dag' },
    { label: 'Koolhydraten', value: String(NUTRITION_BASIS.carbGramsPerDay), unit: 'g/dag' },
    { label: 'Lichaam', value: String(NUTRITION_BASIS.weightKg), unit: `kg · ${NUTRITION_BASIS.heightCm} cm` },
  ];
  return (
    <div className="hud-panel @container">
      <dl className="grid grid-cols-2 gap-px bg-rule @2xl:grid-cols-4">
        {tiles.map((tile) => (
          <div key={tile.label} className="bg-paper p-4">
            <dt className="hud-label">{tile.label}</dt>
            <dd className="mt-2 flex items-baseline gap-1.5">
              <span className="hud-figure text-4xl text-ink">{tile.value}</span>
              <span className="data text-[10px] text-muted">{tile.unit}</span>
            </dd>
          </div>
        ))}
      </dl>
      <p className="border-t border-rule px-4 py-3 text-sm text-muted">{NUTRITION_BASIS.note}</p>
    </div>
  );
}

function DayTimeline({ tonight }: { tonight: string }) {
  const parts: FuelPart[] = STANDARD_DAY.map((meal) => ({
    moment: meal.moment,
    kcal: meal.kcal,
    proteinGrams: meal.proteinGrams ?? null,
    isTraining: isTrainingMoment(meal.moment),
  }));
  const total = STANDARD_DAY.reduce((sum, meal) => sum + meal.kcal, 0);
  const protein = STANDARD_DAY.reduce((sum, meal) => sum + (meal.proteinGrams ?? 0), 0);
  return (
    <div className="hud-panel @container h-full p-4 sm:p-6">
      <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
        <p className="hud-label text-accent">De vaste dag</p>
        <p className="data text-[11px] text-muted">
          <span className="text-ink">{total}</span> kcal · <span className="text-ink">{protein}</span> g eiwit uit de vaste momenten
        </p>
      </div>
      <div className="mt-4">
        <FuelBar parts={parts} targetKcal={NUTRITION_BASIS.kcalPerDay} />
        <p className="data mt-2 text-[10px] text-muted">Blokbreedte = kcal, oranje = rond de training. De streep is het dagdoel.</p>
      </div>
      <ol className="hud-timeline mt-6 grid">
        {STANDARD_DAY.map((meal) => {
          const isDinner = meal.moment === 'Na de training';
          return (
            <li key={meal.moment} className={`border-b border-rule py-3 ${isTrainingMoment(meal.moment) ? 'is-training' : ''}`}>
              <div className="grid gap-x-4 gap-y-1 @xl:grid-cols-[9rem_minmax(0,1fr)_6.5rem]">
                <span className={`hud-label pt-1 ${isTrainingMoment(meal.moment) ? 'text-accent' : 'text-ink'}`}>{meal.moment}</span>
                <span className="text-[15px] leading-snug text-ink">
                  {meal.food}
                  {isDinner ? <span className="data mt-0.5 block text-[11px] text-accent">vanavond: {tonight}</span> : null}
                </span>
                <span className="data text-xs @xl:text-right">
                  <span className="text-ink">{meal.kcal} kcal</span>
                  {meal.proteinGrams ? <span className="block text-muted">{meal.proteinGrams} g eiwit</span> : null}
                </span>
              </div>
            </li>
          );
        })}
      </ol>
    </div>
  );
}

function Dinners({ tonight }: { tonight: string }) {
  return (
    <div className="hud-panel @container h-full p-4 sm:p-6">
      <p className="hud-label text-accent">Avondeten · rotatie</p>
      <p className="mt-2 border-l-2 border-accent pl-3 text-[15px] leading-snug text-ink">
        <span className="hud-label me-2">Portie</span>
        {DINNER_PORTION}
      </p>
      <ol className="mt-4 grid gap-2 @md:grid-cols-2">
        {DINNERS.map((dinner, index) => {
          const days = WEEKDAY_ORDER.filter((day) => DINNER_BY_WEEKDAY[day] === dinner.name);
          const isTonight = dinner.name === tonight;
          const isFree = /vrij/i.test(dinner.name);
          return (
            <li key={dinner.name} className={`hud-dinner relative border border-rule p-3 ${isTonight ? 'is-tonight' : ''} ${isFree ? 'is-free' : ''}`}>
              <div className="flex items-baseline justify-between gap-2">
                <span className="data text-[10px] text-accent">{String(index + 1).padStart(2, '0')}</span>
                <span className="data text-[10px] uppercase tracking-[0.12em] text-muted">
                  {isTonight ? <span className="text-accent">vanavond · </span> : null}
                  {days.join(' · ')}
                </span>
              </div>
              <p className="mt-1 font-serif text-lg leading-tight text-ink">{dinner.name}</p>
              <p className="text-sm text-muted">{dinner.detail}</p>
            </li>
          );
        })}
      </ol>
    </div>
  );
}

function LongRunFuel() {
  const steps = LONG_RUN_FUEL.map(splitLine);
  return (
    <div className="hud-panel @container h-full p-4 sm:p-6">
      <p className="hud-label text-accent">Lange duurloop</p>
      <ol className="mt-4 grid gap-3 @xl:grid-cols-3">
        {steps.map((step, index) => (
          <li key={step.label} className="relative border-t-2 border-accent pt-3">
            <span className="data text-[10px] text-muted">T{index === 0 ? '−1' : index === 1 ? '0' : '+1'}</span>
            <p className="hud-label mt-1 text-ink">{step.label}</p>
            <p className="mt-1 text-[15px] leading-snug text-ink">{step.text}</p>
          </li>
        ))}
      </ol>
    </div>
  );
}

function Checks() {
  return (
    <div className="hud-panel h-full p-4 sm:p-6">
      <p className="hud-label text-accent">Controles</p>
      <ul className="mt-4 grid gap-3">
        {NUTRITION_CHECKS.map((check) => (
          <li key={check} className="grid grid-cols-[1.25rem_minmax(0,1fr)] gap-2 text-[15px] leading-snug">
            <span className="hud-check mt-1" aria-hidden="true" />
            <span>{check}</span>
          </li>
        ))}
      </ul>
    </div>
  );
}

export function NutritionContent({ tonight }: { tonight: string }) {
  return (
    <div className="@container grid gap-4">
      <Reveal>
        <BasisTiles />
      </Reveal>
      <div className="grid gap-4 @5xl:grid-cols-[minmax(0,1.35fr)_minmax(0,1fr)]">
        <Reveal className="h-full">
          <DayTimeline tonight={tonight} />
        </Reveal>
        <Reveal stagger={1} className="h-full">
          <Dinners tonight={tonight} />
        </Reveal>
      </div>
      <div className="grid gap-4 @5xl:grid-cols-[minmax(0,1.35fr)_minmax(0,1fr)]">
        <Reveal className="h-full">
          <LongRunFuel />
        </Reveal>
        <Reveal stagger={1} className="h-full">
          <Checks />
        </Reveal>
      </div>
    </div>
  );
}

export function SleepContent() {
  return (
    <div className="@container">
      <div className="grid gap-4 @4xl:grid-cols-[minmax(0,1.35fr)_minmax(0,1fr)]">
        <Reveal className="h-full">
          <div className="hud-panel h-full p-4 sm:p-6">
            <p className="hud-label text-accent">Slaap</p>
            <ol className="mt-4 grid gap-0">
              {SLEEP.map((rule, index) => (
                <li key={rule} className="grid grid-cols-[2rem_minmax(0,1fr)] border-b border-rule py-2.5 text-[15px] leading-snug">
                  <span className="data text-xs text-accent">{String(index + 1).padStart(2, '0')}</span>
                  <span>{rule}</span>
                </li>
              ))}
            </ol>
          </div>
        </Reveal>
        <Reveal stagger={1} className="h-full">
          <div className="hud-panel hud-lit h-full p-4 sm:p-6">
            <span className="hud-lit-sweep" aria-hidden="true" />
            <p className="hud-label text-accent">
              <span className="hud-dot mr-2 align-middle" />
              Herstelsignaal
            </p>
            <p className="mt-4 font-serif text-2xl leading-snug text-ink">{RECOVERY_SIGNAL}</p>
          </div>
        </Reveal>
      </div>
    </div>
  );
}
