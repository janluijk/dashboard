import type { CSSProperties } from 'react';
import { DINNER_MOMENT, DINNER_PORTION, DINNERS, LONG_RUN_FUEL, NUTRITION_BASIS, NUTRITION_CHECKS, SLEEP, STANDARD_DAY } from '@/lib/trainingsplan/nutrition';
import type { Weekday } from '@/lib/trainingsplan/plan';
import { DINNER_BY_WEEKDAY } from '@/lib/trainingsplan/today';
import { Disclosure } from './Disclosure';
import { fuelFill } from './fuel';
import { FuelBar, type FuelPart } from './FuelBar';
import { Estimate, InfoTip } from './InfoTip';
import { Reveal } from './Reveal';

const WEEKDAY_ORDER: Weekday[] = ['ma', 'di', 'wo', 'do', 'vr', 'za', 'zo'];

function isTrainingMoment(moment: string): boolean {
  return /training/i.test(moment);
}

function splitLine(line: string): { label: string; text: string } {
  const separator = line.indexOf(':');
  return separator > 0 ? { label: line.slice(0, separator).trim(), text: line.slice(separator + 1).trim() } : { label: '', text: line };
}

function MealList({ tonight, nextMoment }: { tonight: string; nextMoment: string }) {
  return (
    <ol className="hud-timeline mt-8 grid">
      {STANDARD_DAY.map((meal) => {
        const isDinner = meal.moment === DINNER_MOMENT;
        const isNext = meal.moment === nextMoment;
        return (
          <li key={meal.moment} className={`border-b border-rule py-3 ${isTrainingMoment(meal.moment) ? 'is-training' : ''}`}>
            <div className="grid gap-x-4 gap-y-1 @xl:grid-cols-[9rem_minmax(0,1fr)_6.5rem]">
              <span className={`hud-label pt-1 ${isNext || isTrainingMoment(meal.moment) ? 'text-accent' : 'text-ink'}`}>
                {isNext ? '▸ ' : ''}
                {meal.moment}
              </span>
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
  );
}

function FuelRow({ label, total, unit, parts, offset }: { label: string; total: number; unit: string; parts: FuelPart[]; offset: number }) {
  return (
    <div className="grid gap-3 @2xl:grid-cols-[10rem_minmax(0,1fr)] @2xl:items-center @2xl:gap-8">
      <p className="flex items-baseline gap-2">
        <span className="hud-figure text-4xl text-ink">{total}</span>
        <span className="data text-[11px] text-muted">
          {unit} {label}
        </span>
      </p>
      <FuelBar parts={parts} unit={unit} label={label} offset={offset} />
    </div>
  );
}

function DayPanel({ tonight, nextMoment }: { tonight: string; nextMoment: string }) {
  const kcal = STANDARD_DAY.map((meal) => ({ moment: meal.moment, value: meal.kcal, isTraining: isTrainingMoment(meal.moment) }));
  const protein = STANDARD_DAY.map((meal) => ({ moment: meal.moment, value: meal.proteinGrams ?? 0, isTraining: isTrainingMoment(meal.moment) }));
  return (
    <div className="hud-panel @container p-6 sm:p-10">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <p className="hud-label flex items-center gap-3 text-accent">
          De vaste dag <Estimate />
          <InfoTip label="Over deze schatting">{NUTRITION_BASIS.note}</InfoTip>
        </p>
        <p className="data flex flex-wrap gap-x-6 gap-y-1 text-[11px] text-muted">
          <span>
            <span className="text-ink">{NUTRITION_BASIS.carbGramsPerDay}</span> g koolhydraten
          </span>
          <span>
            <span className="text-ink">{NUTRITION_BASIS.weightKg}</span> kg · {NUTRITION_BASIS.heightCm} cm
          </span>
        </p>
      </div>
      <div className="mt-10 grid gap-10">
        <FuelRow label="energie" total={NUTRITION_BASIS.kcalPerDay} unit="kcal" parts={kcal} offset={0} />
        <FuelRow label="eiwit" total={NUTRITION_BASIS.proteinGramsPerDay} unit="g" parts={protein} offset={6} />
      </div>
      <p className="data mt-8 flex flex-wrap gap-x-6 gap-y-2 text-[11px] text-muted">
        {[
          { key: 'meal', label: 'maaltijd', isTraining: false },
          { key: 'training', label: 'rond de training', isTraining: true },
        ].map((item) => (
          <span key={item.key} className="flex items-center gap-2">
            <span className="inline-block h-2.5 w-2.5 rounded-[2px]" style={{ background: fuelFill(item) }} />
            {item.label}
          </span>
        ))}
      </p>
      <MealList tonight={tonight} nextMoment={nextMoment} />
    </div>
  );
}

function DinnerStrip({ weekday }: { weekday: Weekday }) {
  const detailOf = (name: string) => DINNERS.find((dinner) => dinner.name === name)?.detail ?? '';
  return (
    <div className="hud-panel @container p-6 sm:p-10">
      <p className="hud-label flex items-center gap-3 text-accent">
        Avondeten
        <InfoTip label="Portie">{DINNER_PORTION}</InfoTip>
      </p>
      <ol className="hud-dinners mt-8">
        {WEEKDAY_ORDER.map((day, index) => {
          const name = DINNER_BY_WEEKDAY[day];
          const isTonight = day === weekday;
          const isFree = /vrij/i.test(name);
          return (
            <li key={day} className={`hud-dinner-day ${isTonight ? 'is-tonight' : ''} ${isFree ? 'is-free' : ''}`} title={detailOf(name)} style={{ '--stagger': index } as CSSProperties}>
              <span className="data text-xs uppercase tracking-[0.14em] text-muted">{day}</span>
              <span className="mt-3 block font-serif text-lg leading-tight text-ink">{name}</span>
              {isTonight ? <span className="hud-label mt-3 block text-accent">vanavond</span> : null}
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
    <div className="hud-panel @container h-full p-6 sm:p-10">
      <p className="hud-label text-accent">Lange duurloop</p>
      <ol className="hud-fuelsteps mt-8">
        {steps.map((step, index) => (
          <li key={step.label}>
            <span className="data text-[10px] text-accent">T{index === 0 ? '−1' : index === 1 ? '0' : '+1'}</span>
            <p className="hud-label mt-2 text-ink">{step.label}</p>
            <p className="mt-1 text-[15px] leading-snug text-muted">{step.text}</p>
          </li>
        ))}
      </ol>
    </div>
  );
}

function Checks() {
  return (
    <div>
      <Disclosure label={`Controles (${NUTRITION_CHECKS.length})`}>
        <ul className="mt-5 grid gap-3">
          {NUTRITION_CHECKS.map((check) => (
            <li key={check} className="grid grid-cols-[1.25rem_minmax(0,1fr)] gap-2 text-[15px] leading-snug">
              <span className="hud-check mt-1" aria-hidden="true" />
              <span>{check}</span>
            </li>
          ))}
        </ul>
      </Disclosure>
    </div>
  );
}

export function NutritionContent({ weekday, tonight, nextMoment }: { weekday: Weekday; tonight: string; nextMoment: string }) {
  return (
    <div className="@container grid gap-6 sm:gap-8">
      <Reveal>
        <DayPanel tonight={tonight} nextMoment={nextMoment} />
      </Reveal>
      <Reveal>
        <DinnerStrip weekday={weekday} />
      </Reveal>
      <Reveal>
        <LongRunFuel />
      </Reveal>
      <Checks />
    </div>
  );
}

export function SleepRules() {
  return (
    <Disclosure label={`Slaapregels (${SLEEP.length})`}>
      <ol className="mt-4 grid gap-0">
        {SLEEP.map((rule, index) => (
          <li key={rule} className="grid grid-cols-[2rem_minmax(0,1fr)] border-b border-rule py-2.5 text-[15px] leading-snug">
            <span className="data text-xs text-accent">{String(index + 1).padStart(2, '0')}</span>
            <span>{rule}</span>
          </li>
        ))}
      </ol>
    </Disclosure>
  );
}
