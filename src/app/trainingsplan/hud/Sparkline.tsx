'use client';

import { useState, type KeyboardEvent, type PointerEvent } from 'react';
import type { StatPoint } from '@/lib/trainingsplan/today';
import { formatDecimal } from './CountUp';

const WIDTH = 200;
const HEIGHT = 30;
const PAD = 5;

function linePath(points: StatPoint[], x: (index: number) => number, y: (value: number) => number): string {
  return points
    .map((point, index) => {
      if (point.value === null) {
        return '';
      }
      const isStart = index === 0 || points[index - 1].value === null;
      return `${isStart ? 'M' : 'L'} ${x(index).toFixed(1)} ${y(point.value).toFixed(1)}`;
    })
    .join(' ');
}

export function Sparkline({ points, average, digits, label }: { points: StatPoint[]; average: number | null; digits: number; label: string }) {
  const [active, setActive] = useState<number | null>(null);
  const values = points.flatMap((point) => (point.value === null ? [] : [point.value]));
  const hasEnough = values.length >= 2;
  if (!hasEnough) {
    return <p className="data mt-3 text-[10px] text-muted">Te weinig data voor een trend.</p>;
  }
  const reference = average === null ? [] : [average];
  const min = Math.min(...values, ...reference);
  const max = Math.max(...values, ...reference);
  const span = max - min || 1;
  const lastIndex = points.length - 1;
  const x = (index: number) => PAD + (index / Math.max(1, lastIndex)) * (WIDTH - PAD * 2);
  const y = (value: number) => HEIGHT - PAD - ((value - min) / span) * (HEIGHT - PAD * 2);
  const latestIndex = points.findLastIndex((point) => point.value !== null);
  const shownIndex = active !== null && points[active]?.value !== null ? active : latestIndex;
  const shown = points[shownIndex];
  const dotLeft = (x(shownIndex) / WIDTH) * 100;
  const dotTop = y(shown.value ?? 0);

  const onPointer = (event: PointerEvent<SVGSVGElement>) => {
    const box = event.currentTarget.getBoundingClientRect();
    const share = (event.clientX - box.left) / Math.max(1, box.width);
    setActive(Math.min(lastIndex, Math.max(0, Math.round(share * lastIndex))));
  };

  const onKeyDown = (event: KeyboardEvent<SVGSVGElement>) => {
    const step = event.key === 'ArrowLeft' ? -1 : event.key === 'ArrowRight' ? 1 : 0;
    if (step === 0) {
      return;
    }
    event.preventDefault();
    setActive(Math.min(lastIndex, Math.max(0, (active ?? latestIndex) + step)));
  };

  return (
    <div className="mt-2">
      <div className="relative">
        <svg
          viewBox={`0 0 ${WIDTH} ${HEIGHT}`}
          preserveAspectRatio="none"
          height={HEIGHT}
          className="hud-chart block w-full overflow-visible"
          role="img"
          aria-label={`${label}, laatste ${points.length} dagen. Pijltjes links en rechts lopen door de dagen.`}
          tabIndex={0}
          onPointerMove={onPointer}
          onPointerLeave={() => setActive(null)}
          onBlur={() => setActive(null)}
          onKeyDown={onKeyDown}
        >
          {average === null ? null : (
            <line x1={PAD} x2={WIDTH - PAD} y1={y(average)} y2={y(average)} stroke="var(--muted)" strokeOpacity={0.6} strokeDasharray="2 3" vectorEffect="non-scaling-stroke" />
          )}
          <path d={linePath(points, x, y)} fill="none" stroke="var(--ink)" strokeOpacity={0.55} strokeWidth={2} strokeLinejoin="round" vectorEffect="non-scaling-stroke" />
          {active === null ? null : <line x1={x(shownIndex)} x2={x(shownIndex)} y1={0} y2={HEIGHT} stroke="var(--ink)" strokeOpacity={0.3} vectorEffect="non-scaling-stroke" />}
        </svg>
        <span
          className="pointer-events-none absolute h-2 w-2 -translate-x-1/2 -translate-y-1/2 rounded-full bg-accent shadow-[0_0_0_2px_var(--paper),0_0_10px_var(--accent)]"
          style={{ left: `${dotLeft}%`, top: dotTop }}
        />
      </div>
      <p className="data mt-1.5 flex justify-between text-[10px] text-muted" aria-live="polite">
        <span>{active === null ? `${points.length} dagen` : shown.label}</span>
        <span>
          {active === null ? (
            <>
              <span className="mr-1 inline-block h-px w-3 border-t border-dashed border-muted align-middle" />
              gem. 7 d
            </>
          ) : (
            <span className="text-ink">{formatDecimal(shown.value ?? 0, digits)}</span>
          )}
        </span>
      </p>
    </div>
  );
}
