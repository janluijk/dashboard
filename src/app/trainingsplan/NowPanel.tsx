'use client';

import { useEffect, useState } from 'react';
import { clockLabel, minuteInAmsterdam } from '@/lib/trainingsplan/clock';
import { AFTER_TRAINING_MOMENT, upcomingMeal } from '@/lib/trainingsplan/nutrition';
import { attentionAt, waterAt, WATER } from '@/lib/trainingsplan/reminders';
import type { TodayMeal } from '@/lib/trainingsplan/today';

const TICK_MS = 30_000;
const BOTTLE_INNER = { x: 2.5, y: 7, width: 9, height: 18.5 };

function useMinute(initialMinute: number): number {
  const [minute, setMinute] = useState(initialMinute);
  useEffect(() => {
    const tick = () => setMinute(minuteInAmsterdam(Date.now()));
    tick();
    const timer = window.setInterval(tick, TICK_MS);
    return () => window.clearInterval(timer);
  }, []);
  return minute;
}

function Bottle({ remaining }: { remaining: number }) {
  const level = BOTTLE_INNER.height * remaining;
  return (
    <svg viewBox="0 0 14 28" className="h-7 w-3.5 shrink-0" aria-hidden="true">
      <rect x={4.5} y={0.5} width={5} height={3} rx={0.8} fill="var(--muted)" />
      <path d="M4.5 3.5h5v1.5l2.5 2v18a2 2 0 0 1-2 2h-6a2 2 0 0 1-2-2v-18l2.5-2z" fill="none" stroke="var(--muted)" strokeWidth={1} />
      <rect x={BOTTLE_INNER.x} y={BOTTLE_INNER.y + BOTTLE_INNER.height - level} width={BOTTLE_INNER.width} height={level} rx={1} fill="var(--accent)" opacity={0.85} />
    </svg>
  );
}

export function NowPanel({ meals, fuelNote, initialMinute }: { meals: TodayMeal[]; fuelNote: string | null; initialMinute: number }) {
  const minute = useMinute(initialMinute);
  const meal = upcomingMeal(meals, minute);
  const water = waterAt(minute);
  const hasAfterTrainingMeal = meals.some((candidate) => candidate.moment === AFTER_TRAINING_MOMENT);
  const timedAttention = attentionAt(minute, hasAfterTrainingMeal);
  const attention = timedAttention ?? (fuelNote && minute < 12 * 60 ? fuelNote : null);
  return (
    <section aria-labelledby="zen-now">
      <p id="zen-now" className="tracked text-[10px] text-muted">
        {meal.isDinner ? 'Vanavond' : `Eerstvolgend · ${meal.moment.toLowerCase()}`}
      </p>
      <p className="mt-2 font-serif text-xl leading-snug text-ink sm:text-2xl">
        {meal.isDinner ? (
          <>
            {meal.name} <span className="text-muted">· {meal.detail.toLowerCase()}</span>
          </>
        ) : (
          meal.detail
        )}
      </p>
      {water || attention ? (
        <div className="data mt-4 flex flex-wrap items-center gap-x-6 gap-y-2 text-xs text-muted">
          {water ? (
            <span className="flex items-center gap-2.5">
              <Bottle remaining={water.remaining} />
              <span>
                Fles <span className="text-ink">{water.bottle}</span> van {WATER.bottles} · leeg om <span className="text-ink">{clockLabel(water.emptyAtMinute)}</span>
              </span>
            </span>
          ) : null}
          {attention ? (
            <span className="flex items-center gap-2 text-ink">
              <span className="inline-block h-1.5 w-1.5 rounded-full bg-accent" aria-hidden="true" />
              {attention}
            </span>
          ) : null}
        </div>
      ) : null}
    </section>
  );
}
