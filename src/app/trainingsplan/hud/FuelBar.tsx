'use client';

import { useState, type CSSProperties } from 'react';
import { ChartTooltip } from './ChartTooltip';
import { fuelFill } from './fuel';
import { useWidth } from './hooks';

export type FuelPart = { moment: string; value: number; isTraining: boolean };

const MIN_LABEL_PX = 40;
const BAR_HEIGHT = 28;

export function FuelBar({ parts, unit, label, offset = 0 }: { parts: FuelPart[]; unit: string; label: string; offset?: number }) {
  const [ref, width] = useWidth<HTMLDivElement>(640);
  const [active, setActive] = useState<number | null>(null);
  const shown = parts.filter((part) => part.value > 0);
  const total = shown.reduce((sum, part) => sum + part.value, 0);
  const starts = shown.map((_, index) => shown.slice(0, index).reduce((sum, part) => sum + part.value, 0));
  const activePart = active === null ? null : shown[active];
  const centerOf = (index: number) => ((starts[index] + shown[index].value / 2) / total) * width;

  return (
    <div ref={ref} className="hud-fuelbar relative">
      <div className="flex gap-[2px]" style={{ height: BAR_HEIGHT }} role="list" aria-label={`${label}: ${total} ${unit} over ${shown.length} momenten`}>
        {shown.map((part, index) => {
          const blockPx = (part.value / total) * width;
          const share = Math.round((part.value / total) * 100);
          return (
            <span
              key={part.moment}
              role="listitem"
              tabIndex={0}
              aria-label={`${part.moment}: ${part.value} ${unit}, ${share}%`}
              className="hud-fuel-block hud-grow-x flex items-center rounded-[4px] ps-2 text-[11px] font-semibold"
              style={{ flexGrow: part.value, flexBasis: 0, background: fuelFill(part), color: '#121212', '--i': index + offset } as CSSProperties}
              onPointerEnter={() => setActive(index)}
              onPointerLeave={() => setActive(null)}
              onFocus={() => setActive(index)}
              onBlur={() => setActive(null)}
            >
              <span className="data" aria-hidden="true">
                {blockPx >= MIN_LABEL_PX ? part.value : ''}
              </span>
            </span>
          );
        })}
      </div>
      {activePart && active !== null ? (
        <ChartTooltip
          x={centerOf(active)}
          y={BAR_HEIGHT + 8}
          containerWidth={width}
          title={activePart.moment}
          rows={[{ key: 'value', value: `${activePart.value} ${unit}`, label: `${Math.round((activePart.value / total) * 100)}% van de dag`, swatch: fuelFill(activePart) }]}
          footer={activePart.isTraining ? 'rond de training' : null}
        />
      ) : null}
    </div>
  );
}
