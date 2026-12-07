export const WATER = {
  bottleLiters: 0.8,
  bottles: 3,
  fromMinute: 8 * 60,
  untilMinute: 22 * 60,
};

export type WaterNow = {
  bottle: number;
  remaining: number;
  emptyAtMinute: number;
};

export function waterAt(minute: number): WaterNow | null {
  const isOutsideDay = minute >= WATER.untilMinute;
  if (isOutsideDay) {
    return null;
  }
  const minutesPerBottle = (WATER.untilMinute - WATER.fromMinute) / WATER.bottles;
  const elapsed = Math.max(0, minute - WATER.fromMinute);
  const index = Math.min(WATER.bottles - 1, Math.floor(elapsed / minutesPerBottle));
  const usedInBottle = elapsed - index * minutesPerBottle;
  return {
    bottle: index + 1,
    remaining: 1 - usedInBottle / minutesPerBottle,
    emptyAtMinute: Math.round(WATER.fromMinute + (index + 1) * minutesPerBottle),
  };
}

type Attention = { text: string; textOnTrainingDay?: string; fromMinute: number; untilMinute: number };

const ATTENTION: Attention[] = [
  { text: 'Geen cafeïne na 14:00', fromMinute: 12 * 60, untilMinute: 15 * 60 },
  { text: 'Niks eten na 20:00', textOnTrainingDay: 'Na 20:00 alleen de kwark na de training', fromMinute: 19 * 60, untilMinute: 20 * 60 + 30 },
  { text: 'Stoppen om 22:00', fromMinute: 21 * 60, untilMinute: 24 * 60 },
];

export function attentionAt(minute: number, hasAfterTrainingMeal: boolean): string | null {
  const item = ATTENTION.find((candidate) => minute >= candidate.fromMinute && minute < candidate.untilMinute);
  if (!item) {
    return null;
  }
  return hasAfterTrainingMeal && item.textOnTrainingDay ? item.textOnTrainingDay : item.text;
}
