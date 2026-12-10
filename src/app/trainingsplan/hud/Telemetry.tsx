'use client';

import { useState, type KeyboardEvent, type PointerEvent } from 'react';
import { area, curveMonotoneX, line } from 'd3-shape';
import type { TelemetryDay } from '@/lib/trainingsplan/view';
import { CountUp, formatDecimal } from './CountUp';
import { useWidth } from './hooks';

type MetricKey = 'restingHr' | 'hrv' | 'sleepHours' | 'ctl' | 'atl' | 'form';

type Series = { key: MetricKey; label: string; color: string };

type PanelSpec = {
  id: string;
  title: string;
  unit: string;
  digits: number;
  kind: 'line' | 'bars';
  series: Series[];
  hasZero?: boolean;
  wide?: boolean;
  note: string;
  good?: (values: number[]) => GoodZone | null;
};

// Where a value counts as good: shaded in the chart, and the day's value gets a mark.
type GoodZone = { from: number; to: number; label: string };

function median(values: number[]): number | null {
  if (values.length === 0) {
    return null;
  }
  const sorted = [...values].sort((a, b) => a - b);
  const middle = Math.floor(sorted.length / 2);
  return sorted.length % 2 === 1 ? sorted[middle] : (sorted[middle - 1] + sorted[middle]) / 2;
}

function belowNormal(values: number[]): GoodZone | null {
  const normal = median(values);
  return normal === null ? null : { from: -Infinity, to: normal, label: `≤ ${Math.round(normal)}, je normaal` };
}

function aboveNormal(values: number[]): GoodZone | null {
  const normal = median(values);
  return normal === null ? null : { from: normal, to: Infinity, label: `≥ ${Math.round(normal)}, je normaal` };
}

const GOOD_SLEEP_HOURS = 8;
const PRODUCTIVE_FORM = { from: -30, to: -10 };

function isGood(zone: GoodZone | null, value: number | null): boolean {
  return !!zone && value !== null && value >= zone.from && value <= zone.to;
}

const BLUE = 'var(--hud-blue)';
const ORANGE = 'var(--accent)';
const MARGIN = { top: 10, right: 12, bottom: 22, left: 34 };
const PLOT_HEIGHT = 118;

const PANELS: PanelSpec[] = [
  { id: 'rhr', title: 'Rust-HR', unit: 'bpm', digits: 0, kind: 'line', series: [{ key: 'restingHr', label: 'rust-hr', color: ORANGE }], note: 'lager is rustiger', good: belowNormal },
  { id: 'hrv', title: 'HRV', unit: 'ms', digits: 0, kind: 'line', series: [{ key: 'hrv', label: 'hrv', color: ORANGE }], note: 'hoger is herstelder', good: aboveNormal },
  { id: 'sleep', title: 'Slaap', unit: 'uur', digits: 1, kind: 'bars', series: [{ key: 'sleepHours', label: 'slaap', color: ORANGE }], note: 'per nacht', good: () => ({ from: GOOD_SLEEP_HOURS, to: Infinity, label: `≥ ${GOOD_SLEEP_HOURS} uur` }) },
  {
    id: 'load',
    title: 'Fitheid en vermoeidheid',
    unit: 'CTL · ATL',
    digits: 0,
    kind: 'line',
    series: [
      { key: 'ctl', label: 'CTL fitheid', color: ORANGE },
      { key: 'atl', label: 'ATL vermoeidheid', color: BLUE },
    ],
    wide: true,
    note: '42 en 7 dagen gewogen belasting',
  },
  { id: 'form', title: 'Vorm', unit: 'CTL − ATL', digits: 0, kind: 'line', series: [{ key: 'form', label: 'vorm', color: ORANGE }], hasZero: true, note: 'boven nul fris, onder nul vermoeid', good: () => ({ ...PRODUCTIVE_FORM, label: `${PRODUCTIVE_FORM.from} tot ${PRODUCTIVE_FORM.to}, productief` }) },
];

function niceStep(span: number): number {
  const raw = span / 3;
  const magnitude = Math.pow(10, Math.floor(Math.log10(Math.max(raw, 0.001))));
  const normalized = raw / magnitude;
  const factor = normalized <= 1 ? 1 : normalized <= 2 ? 2 : normalized <= 5 ? 5 : 10;
  return factor * magnitude;
}

function domainFor(values: number[], hasZero: boolean, isBars: boolean): { min: number; max: number; ticks: number[] } {
  const present = values.length > 0 ? values : [0, 1];
  const low = Math.min(...present, ...(hasZero || isBars ? [0] : []));
  const high = Math.max(...present, ...(hasZero ? [0] : []));
  const span = Math.max(1, high - low);
  const step = niceStep(span);
  const min = isBars ? 0 : Math.floor((low - span * 0.08) / step) * step;
  const max = Math.ceil((high + span * 0.08) / step) * step;
  const ticks = Array.from({ length: Math.round((max - min) / step) + 1 }, (_, index) => min + index * step);
  return { min, max, ticks };
}

function valueOf(day: TelemetryDay, key: MetricKey): number | null {
  return day[key];
}

function Panel({ spec, days, hovered, onHover }: { spec: PanelSpec; days: TelemetryDay[]; hovered: number | null; onHover: (index: number | null) => void }) {
  const [ref, width] = useWidth<HTMLDivElement>(360);
  const innerWidth = width - MARGIN.left - MARGIN.right;
  const height = MARGIN.top + PLOT_HEIGHT + MARGIN.bottom;
  const base = MARGIN.top + PLOT_HEIGHT;
  const isBars = spec.kind === 'bars';
  const values = spec.series.flatMap((series) => days.map((day) => valueOf(day, series.key)).filter((value): value is number => value !== null));
  const domain = domainFor(values, !!spec.hasZero, isBars);
  const band = innerWidth / Math.max(1, days.length);
  const x = (index: number) => (isBars ? MARGIN.left + band * (index + 0.5) : MARGIN.left + (index / Math.max(1, days.length - 1)) * innerWidth);
  const y = (value: number) => base - ((value - domain.min) / (domain.max - domain.min)) * PLOT_HEIGHT;
  const lastIndex = days.length - 1;
  const activeIndex = hovered ?? lastIndex;
  const activeDay = days[activeIndex];
  const mondays = days.flatMap((day, index) => (new Date(`${day.date}T00:00:00Z`).getUTCDay() === 1 ? [index] : []));
  const labelEvery = width < 420 ? 2 : 1;
  const zone = spec.good ? spec.good(values) : null;
  const activeValue = activeDay ? valueOf(activeDay, spec.series[0].key) : null;
  const isActiveGood = isGood(zone, activeValue);
  const zoneTop = zone ? y(Math.min(domain.max, zone.to)) : 0;
  const zoneBottom = zone ? y(Math.max(domain.min, zone.from)) : 0;
  const hasZone = !!zone && zoneBottom > zoneTop;

  const indexFromPointer = (event: PointerEvent<SVGRectElement>) => {
    const box = event.currentTarget.ownerSVGElement?.getBoundingClientRect();
    const offset = event.clientX - (box?.left ?? 0) - MARGIN.left;
    const share = offset / innerWidth;
    const index = isBars ? Math.floor(share * days.length) : Math.round(share * (days.length - 1));
    return Math.min(lastIndex, Math.max(0, index));
  };

  const onKeyDown = (event: KeyboardEvent<SVGRectElement>) => {
    const isLeft = event.key === 'ArrowLeft';
    const isRight = event.key === 'ArrowRight';
    if (!isLeft && !isRight) {
      return;
    }
    event.preventDefault();
    onHover(Math.min(lastIndex, Math.max(0, activeIndex + (isLeft ? -1 : 1))));
  };

  return (
    <div className={`hud-panel p-5 sm:p-7 ${spec.wide ? 'lg:col-span-2' : ''}`}>
      <div className="flex items-center justify-between gap-3">
        <p className="hud-label text-accent" title={spec.note}>
          {spec.title}
        </p>
        <p className={`data text-right text-[10px] ${hovered === null ? 'text-muted' : 'text-ink'}`}>
          {isActiveGood ? <span className="mr-2 text-accent">✓ goed</span> : null}
          {activeDay?.label ?? '–'}
        </p>
      </div>
      <div className="mt-4 flex flex-wrap items-end gap-x-6 gap-y-2">
        {spec.series.map((series) => {
          const value = activeDay ? valueOf(activeDay, series.key) : null;
          return (
            <div key={series.key} className="flex items-end gap-2">
              {spec.series.length > 1 ? <span className="mb-2 inline-block h-[2px] w-4" style={{ background: series.color }} /> : null}
              <span className="hud-figure text-4xl text-ink">
                {value === null ? '–' : <CountUp value={value} digits={spec.digits} />}
              </span>
              <span className="data mb-1 text-[10px] text-muted">{spec.series.length > 1 ? series.label : spec.unit}</span>
            </div>
          );
        })}
      </div>
      <div ref={ref} className="relative mt-3">
        <svg width={width} height={height} viewBox={`0 0 ${width} ${height}`} className="block max-w-full" role="img" aria-label={`${spec.title} over de laatste ${days.length} dagen`}>
          <defs>
            <linearGradient id={`wash-${spec.id}`} x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#fc4c02" stopOpacity={0.22} />
              <stop offset="100%" stopColor="#fc4c02" stopOpacity={0} />
            </linearGradient>
            {hasZone ? (
              <clipPath id={`good-${spec.id}`}>
                <rect x={0} y={zoneTop} width={width} height={zoneBottom - zoneTop} />
              </clipPath>
            ) : null}
          </defs>
          {domain.ticks.map((tick) => (
            <g key={tick}>
              <line x1={MARGIN.left} x2={width - MARGIN.right} y1={y(tick)} y2={y(tick)} stroke={tick === 0 && spec.hasZero ? 'var(--hud-axis)' : 'var(--hud-hair)'} />
              <text x={MARGIN.left - 6} y={y(tick)} textAnchor="end" dominantBaseline="middle" fill="var(--muted)" fontSize={9} className="data">
                {formatDecimal(tick, Number.isInteger(tick) ? 0 : 1)}
              </text>
            </g>
          ))}
          {hasZone && zone ? (
            <g>
              <rect x={MARGIN.left} y={zoneTop} width={innerWidth} height={zoneBottom - zoneTop} fill="var(--ink)" fillOpacity={0.05} />
              <text x={width - MARGIN.right - 4} y={zoneTop + 10} textAnchor="end" fill="var(--muted)" fontSize={9} className="data">
                goed: {zone.label}
              </text>
            </g>
          ) : null}
          {mondays.map((index, position) =>
            position % labelEvery === 0 ? (
              <text key={days[index].date} x={x(index)} y={base + 15} textAnchor="middle" fill="var(--muted)" fontSize={9} className="data">
                {days[index].label.replace(/^\S+\s/, '')}
              </text>
            ) : null,
          )}
          {mondays.map((index) => (
            <line key={`m-${index}`} x1={x(index)} x2={x(index)} y1={base} y2={base + 4} stroke="var(--hud-axis)" />
          ))}

          {isBars
            ? days.map((day, index) => {
                const value = valueOf(day, spec.series[0].key);
                if (value === null) {
                  return null;
                }
                const barWidth = Math.max(2, Math.min(8, band - 2));
                const top = y(value);
                const radius = Math.min(2, barWidth / 2);
                const left = x(index) - barWidth / 2;
                return (
                  <path
                    key={day.date}
                    d={`M ${left} ${base} V ${top + radius} Q ${left} ${top} ${left + radius} ${top} H ${left + barWidth - radius} Q ${left + barWidth} ${top} ${left + barWidth} ${top + radius} V ${base} Z`}
                    fill={isGood(zone, value) ? spec.series[0].color : 'var(--muted)'}
                    opacity={hovered === null || hovered === index ? 0.9 : 0.35}
                    className="hud-grow"
                    style={{ ['--i' as string]: index }}
                  />
                );
              })
            : spec.series.map((series, seriesIndex) => {
                const points = days.map((day, index) => [x(index), valueOf(day, series.key)] as const);
                const defined = (point: readonly [number, number | null]) => point[1] !== null;
                const path = line<readonly [number, number | null]>()
                  .defined(defined)
                  .x((point) => point[0])
                  .y((point) => y(point[1] ?? 0))
                  .curve(curveMonotoneX)(points);
                const isSingle = spec.series.length === 1;
                const wash = isSingle
                  ? area<readonly [number, number | null]>()
                      .defined(defined)
                      .x((point) => point[0])
                      .y0(spec.hasZero ? y(0) : base)
                      .y1((point) => y(point[1] ?? 0))
                      .curve(curveMonotoneX)(points)
                  : null;
                const last = [...points].reverse().find((point) => point[1] !== null);
                // With a good zone the line is grey and turns orange where it runs through the zone.
                const isZoned = isSingle && hasZone;
                const colorOf = (value: number | null) => (!isZoned || isGood(zone, value) ? series.color : 'var(--muted)');
                const goodClip = isZoned ? `url(#good-${spec.id})` : undefined;
                const drawLine = (stroke: string, clipPath?: string) => (
                  <path
                    d={path ?? ''}
                    pathLength={1}
                    fill="none"
                    stroke={stroke}
                    strokeWidth={2}
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    className="hud-draw"
                    clipPath={clipPath}
                    style={{ ['--d' as string]: seriesIndex * 250 }}
                  />
                );
                return (
                  <g key={series.key}>
                    {wash ? <path d={wash} fill={`url(#wash-${spec.id})`} clipPath={goodClip} className="hud-fade" /> : null}
                    {isZoned ? drawLine('var(--muted)') : null}
                    {drawLine(series.color, goodClip)}
                    {isZoned
                      ? points.map((point, index) =>
                          point[1] === null ? null : <circle key={days[index].date} cx={point[0]} cy={y(point[1])} r={2.5} fill={colorOf(point[1])} className="hud-fade" />,
                        )
                      : null}
                    {last && hovered === null ? (
                      <g>
                        <circle cx={last[0]} cy={y(last[1] ?? 0)} r={9} fill={colorOf(last[1])} opacity={0.25} className="hud-pulse-svg" />
                        <circle cx={last[0]} cy={y(last[1] ?? 0)} r={4} fill={colorOf(last[1])} stroke="var(--paper)" strokeWidth={2} />
                      </g>
                    ) : null}
                  </g>
                );
              })}

          {hovered === null ? null : (
            <g pointerEvents="none">
              <line x1={x(hovered)} x2={x(hovered)} y1={MARGIN.top} y2={base} stroke="var(--ink)" strokeOpacity={0.45} />
              {isBars
                ? null
                : spec.series.map((series) => {
                    const value = valueOf(days[hovered], series.key);
                    const fill = spec.series.length === 1 && hasZone && !isGood(zone, value) ? 'var(--muted)' : series.color;
                    return value === null ? null : <circle key={series.key} cx={x(hovered)} cy={y(value)} r={4} fill={fill} stroke="var(--paper)" strokeWidth={2} />;
                  })}
            </g>
          )}

          <rect
            x={MARGIN.left - 6}
            y={MARGIN.top}
            width={innerWidth + 12}
            height={PLOT_HEIGHT}
            fill="transparent"
            className="hud-hit"
            tabIndex={0}
            aria-label={`${spec.title}: pijltjestoetsen bladeren door de dagen`}
            onPointerMove={(event) => onHover(indexFromPointer(event))}
            onPointerLeave={() => onHover(null)}
            onBlur={() => onHover(null)}
            onKeyDown={onKeyDown}
          />
        </svg>
      </div>
    </div>
  );
}

export function Telemetry({ days }: { days: TelemetryDay[] }) {
  const [hovered, setHovered] = useState<number | null>(null);
  return (
    <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-3">
      {PANELS.map((spec) => (
        <Panel key={spec.id} spec={spec} days={days} hovered={hovered} onHover={setHovered} />
      ))}
    </div>
  );
}
