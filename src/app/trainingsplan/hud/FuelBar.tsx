'use client';

import { useState, type CSSProperties } from 'react';
import { ChartTooltip } from './ChartTooltip';
import { useWidth } from './hooks';

export type FuelPart = { moment: string; kcal: number; proteinGrams: number | null; isTraining: boolean };

const MEAL_FILL = '#767676';
const TRAINING_FILL = 'var(--accent)';
const MIN_LABEL_PX = 34;
const BAR_TOP = 26;
const BAR_HEIGHT = 28;

function fillFor(part: FuelPart): string {
  return part.isTraining ? TRAINING_FILL : MEAL_FILL;
}

export function FuelBar({ parts, targetKcal }: { parts: FuelPart[]; targetKcal: number }) {
  const [ref, width] = useWidth<HTMLDivElement>(640);
  const [active, setActive] = useState<number | null>(null);
  const total = parts.reduce((sum, part) => sum + part.kcal, 0);
  const scaleMax = Math.max(total, targetKcal);
  const starts = parts.reduce<number[]>((list, part, index) => [...list, index === 0 ? 0 : list[index - 1] + parts[index - 1].kcal], []);
  const targetShare = (targetKcal / scaleMax) * 100;
  const restKcal = scaleMax - total;
  const activePart = active === null ? null : parts[active];
  const centerOf = (index: number) => ((starts[index] + parts[index].kcal / 2) / scaleMax) * width;

  return (
    <div ref={ref} className="hud-fuelbar relative">
      <div className="relative" style={{ paddingBlockStart: BAR_TOP }}>
        <div className="absolute top-1 w-px bg-ink" style={{ left: `${targetShare}%`, height: BAR_TOP - 6 }} aria-hidden="true">
          <span className="data absolute -top-1 right-1.5 whitespace-nowrap text-[10px] text-ink">doel {targetKcal}</span>
        </div>
        <div className="absolute w-px bg-ink" style={{ left: `${targetShare}%`, top: BAR_TOP + BAR_HEIGHT + 3, height: 6 }} aria-hidden="true" />
        <div className="flex gap-[2px]" style={{ height: BAR_HEIGHT }} role="list" aria-label={`Vaste dag: ${total} kcal over ${parts.length} momenten, doel ${targetKcal} kcal`}>
          {parts.map((part, index) => {
            const blockPx = (part.kcal / scaleMax) * width;
            const share = Math.round((part.kcal / total) * 100);
            return (
              <span
                key={part.moment}
                role="listitem"
                tabIndex={0}
                aria-label={`${part.moment}: ${part.kcal} kcal, ${share}%${part.proteinGrams ? `, ${part.proteinGrams} g eiwit` : ''}`}
                className="hud-fuel-block hud-grow-x flex items-center overflow-hidden rounded-[4px] ps-1.5 text-[11px] font-semibold"
                style={{ flexGrow: part.kcal, flexBasis: 0, background: fillFor(part), color: '#121212', '--i': index } as CSSProperties}
                onPointerEnter={() => setActive(index)}
                onPointerLeave={() => setActive(null)}
                onFocus={() => setActive(index)}
                onBlur={() => setActive(null)}
              >
                <span className="data" aria-hidden="true">
                  {blockPx >= MIN_LABEL_PX ? part.kcal : ''}
                </span>
              </span>
            );
          })}
          {restKcal > 0 ? <span aria-hidden="true" className="rounded-[4px] border border-dashed border-rule" style={{ flexGrow: restKcal, flexBasis: 0 }} /> : null}
        </div>
      </div>
      <ol className="data mt-3 flex flex-wrap gap-x-4 gap-y-1 text-[10px] text-muted">
        {parts.map((part) => (
          <li key={part.moment} className="flex items-center gap-1.5">
            <span className="inline-block h-2.5 w-2.5 rounded-[2px]" style={{ background: fillFor(part) }} />
            {part.moment}
          </li>
        ))}
      </ol>
      {activePart && active !== null ? (
        <ChartTooltip
          x={centerOf(active)}
          y={BAR_TOP + 36}
          containerWidth={width}
          title={activePart.moment}
          rows={[
            { key: 'kcal', value: `${activePart.kcal} kcal`, label: `${Math.round((activePart.kcal / total) * 100)}% van de dag`, swatch: fillFor(activePart) },
            ...(activePart.proteinGrams ? [{ key: 'protein', value: `${activePart.proteinGrams} g`, label: 'eiwit' }] : []),
          ]}
          footer={activePart.isTraining ? 'rond de training' : null}
        />
      ) : null}
    </div>
  );
}
