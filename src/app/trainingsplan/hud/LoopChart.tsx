'use client';

import { useState, type KeyboardEvent, type PointerEvent } from 'react';
import { curveMonotoneX, line } from 'd3-shape';
import { formatKm, formatPace } from '@/lib/stafkaart/card-data';
import { LOOP_GAP_DAYS, type LoopIndex, type LoopRun } from '@/lib/trainingsplan/loop';
import { ChartTooltip, type TooltipRow } from './ChartTooltip';
import { useWidth } from './hooks';

const DAY_MS = 24 * 60 * 60 * 1000;
const MARGIN = { top: 26, right: 14, bottom: 24, left: 40 };
const PLOT_HEIGHT = 170;
const NARROW_WIDTH = 520;
const RUN_INK = 'rgba(233, 233, 228, 0.62)';
const MIN_SPAN_SECONDS = 20;

type Point = { day: number; x: number; y: number };

function dayNumber(date: string): number {
  return Date.parse(`${date}T00:00:00Z`) / DAY_MS;
}

function splitAtGaps(points: Point[]): Point[][] {
  const segments: Point[][] = [];
  for (const point of points) {
    const current = segments.at(-1);
    const previous = current?.at(-1);
    const isGap = !previous || point.day - previous.day > LOOP_GAP_DAYS;
    if (isGap || !current) {
      segments.push([point]);
      continue;
    }
    current.push(point);
  }
  return segments;
}

function tickStep(span: number): number {
  return span > 60 ? 15 : span > 30 ? 10 : 5;
}

function paceDomain(runs: LoopRun[]): { fastest: number; slowest: number; ticks: number[] } {
  const values = runs.flatMap((run) => [run.normalizedSecondsPerKm, ...(run.rollingSecondsPerKm === null ? [] : [run.rollingSecondsPerKm])]);
  const low = Math.min(...values);
  const high = Math.max(...values);
  const middle = (low + high) / 2;
  const span = Math.max(MIN_SPAN_SECONDS, high - low);
  const step = tickStep(span);
  const fastest = Math.floor((middle - span * 0.6) / step) * step;
  const slowest = Math.ceil((middle + span * 0.6) / step) * step;
  const ticks = Array.from({ length: Math.round((slowest - fastest) / step) + 1 }, (_, index) => fastest + index * step);
  return { fastest, slowest, ticks };
}

function mondayTicks(fromDate: string, toDate: string, every: number): string[] {
  const first = dayNumber(fromDate);
  const last = dayNumber(toDate);
  const firstMonday = first + ((8 - new Date(first * DAY_MS).getUTCDay()) % 7);
  const ticks: string[] = [];
  for (let day = firstMonday; day <= last; day += 7 * every) {
    ticks.push(new Date(day * DAY_MS).toISOString().slice(0, 10));
  }
  return ticks;
}

function shortDate(date: string): string {
  return new Date(`${date}T00:00:00Z`).toLocaleDateString('nl-NL', { day: 'numeric', month: 'short', timeZone: 'UTC' }).replace('.', '');
}

function tooltipRows(run: LoopRun, referenceHr: number, windowRuns: number): TooltipRow[] {
  return [
    { key: 'index', value: formatPace(run.normalizedSecondsPerKm), label: `/km bij hr ${referenceHr}, schatting` },
    { key: 'rolling', value: run.rollingSecondsPerKm === null ? '–' : formatPace(run.rollingSecondsPerKm), label: `gem. ${windowRuns} rondjes`, swatch: 'var(--accent)' },
    { key: 'pace', value: formatPace(run.secondsPerKm), label: '/km echt tempo' },
    { key: 'hr', value: String(Math.round(run.averageHr)), label: 'gem. hr' },
    { key: 'km', value: formatKm(run.km), label: 'km' },
  ];
}

function Readout({ run, isLatest, referenceHr, windowRuns }: { run: LoopRun; isLatest: boolean; referenceHr: number; windowRuns: number }) {
  return (
    <div className="data mt-1 border-t border-rule pt-2 text-[11px] leading-relaxed" aria-live="polite">
      <p className="hud-label text-accent">
        {isLatest ? 'Laatste rondje · ' : ''}
        {run.label}
      </p>
      <p className="text-muted">
        <span className="text-ink">{formatPace(run.normalizedSecondsPerKm)}</span>/km bij hr {referenceHr} · gem. {windowRuns}:{' '}
        <span className="text-ink">{run.rollingSecondsPerKm === null ? '–' : formatPace(run.rollingSecondsPerKm)}</span>
      </p>
      <p className="text-muted">
        echt <span className="text-ink">{formatPace(run.secondsPerKm)}</span>/km · hr <span className="text-ink">{Math.round(run.averageHr)}</span> · <span className="text-ink">{formatKm(run.km)}</span> km
      </p>
    </div>
  );
}

export function LoopChart({ index, referenceHr, windowRuns }: { index: LoopIndex; referenceHr: number; windowRuns: number }) {
  const [ref, width] = useWidth<HTMLDivElement>(640);
  const [hovered, setHovered] = useState<number | null>(null);
  const { runs, fromDate, toDate } = index;
  const isNarrow = width < NARROW_WIDTH;
  const innerWidth = width - MARGIN.left - MARGIN.right;
  const height = MARGIN.top + PLOT_HEIGHT + MARGIN.bottom;
  const base = MARGIN.top + PLOT_HEIGHT;
  const domain = paceDomain(runs);
  const firstDay = dayNumber(fromDate);
  const daySpan = Math.max(1, dayNumber(toDate) - firstDay);
  const x = (date: string) => MARGIN.left + ((dayNumber(date) - firstDay) / daySpan) * innerWidth;
  const y = (secondsPerKm: number) => MARGIN.top + ((secondsPerKm - domain.fastest) / (domain.slowest - domain.fastest)) * PLOT_HEIGHT;
  const lastIndex = runs.length - 1;
  const rollingPoints = runs.flatMap((run) => (run.rollingSecondsPerKm === null ? [] : [{ day: dayNumber(run.date), x: x(run.date), y: y(run.rollingSecondsPerKm) }]));
  const segments = splitAtGaps(rollingPoints);
  const bridges = segments.slice(1).map((segment, position) => ({ from: segments[position].at(-1), to: segment[0] }));
  const drawLine = line<Point>()
    .x((point) => point.x)
    .y((point) => point.y)
    .curve(curveMonotoneX);
  const lastRolling = rollingPoints.at(-1) ?? null;
  const dateTicks = mondayTicks(fromDate, toDate, isNarrow ? 4 : 2);
  const hoveredRun = hovered === null ? null : runs[hovered];
  const shownRun = hoveredRun ?? runs.at(-1) ?? null;

  const nearestIndex = (event: PointerEvent<SVGRectElement>) => {
    const box = event.currentTarget.ownerSVGElement?.getBoundingClientRect();
    const pointerX = event.clientX - (box?.left ?? 0);
    const distances = runs.map((run) => Math.abs(x(run.date) - pointerX));
    return distances.indexOf(Math.min(...distances));
  };

  const onKeyDown = (event: KeyboardEvent<SVGRectElement>) => {
    const step = event.key === 'ArrowLeft' ? -1 : event.key === 'ArrowRight' ? 1 : 0;
    if (step === 0) {
      return;
    }
    event.preventDefault();
    setHovered(Math.min(lastIndex, Math.max(0, (hovered ?? lastIndex) + step)));
  };

  return (
    <div ref={ref} className="relative">
      <svg width={width} height={height} viewBox={`0 0 ${width} ${height}`} className="block max-w-full" role="img" aria-label={`Rondje-index: ${runs.length} rondjes, tempo bij hr ${referenceHr}, sneller is hoger`}>
        <text x={MARGIN.left - 6} y={10} textAnchor="end" fill="var(--muted)" fontSize={9} className="data">
          min/km
        </text>
        <text x={MARGIN.left + 2} y={10} fill="var(--muted)" fontSize={9} className="data">
          ↑ sneller
        </text>
        {domain.ticks.map((tick) => (
          <g key={tick}>
            <line x1={MARGIN.left} x2={width - MARGIN.right} y1={y(tick)} y2={y(tick)} stroke="var(--hud-hair)" />
            <text x={MARGIN.left - 6} y={y(tick)} textAnchor="end" dominantBaseline="middle" fill="var(--muted)" fontSize={9} className="data">
              {formatPace(tick)}
            </text>
          </g>
        ))}
        {dateTicks.map((date) => (
          <g key={date}>
            <line x1={x(date)} x2={x(date)} y1={base} y2={base + 4} stroke="var(--hud-axis)" />
            <text x={x(date)} y={base + 15} textAnchor="middle" fill="var(--muted)" fontSize={9} className="data">
              {shortDate(date)}
            </text>
          </g>
        ))}

        {runs.map((run, runIndex) => {
          const isActive = hovered === runIndex;
          return (
            <circle
              key={run.id}
              cx={x(run.date)}
              cy={y(run.normalizedSecondsPerKm)}
              r={isActive ? 5 : 4}
              fill={isActive ? 'var(--ink)' : RUN_INK}
              stroke="var(--paper)"
              strokeWidth={2}
              className="hud-fade"
            />
          );
        })}
        {bridges.map(({ from, to }) =>
          from ? <line key={`gap-${to.day}`} x1={from.x} y1={from.y} x2={to.x} y2={to.y} stroke="var(--accent)" strokeOpacity={0.45} strokeWidth={1} strokeDasharray="2 4" className="hud-fade" /> : null,
        )}
        {segments.map((segment, position) =>
          segment.length > 1 ? (
            <path
              key={segment[0].day}
              d={drawLine(segment) ?? ''}
              pathLength={1}
              fill="none"
              stroke="var(--accent)"
              strokeWidth={2}
              strokeLinecap="round"
              strokeLinejoin="round"
              className="hud-draw"
              style={{ ['--d' as string]: position * 250 }}
            />
          ) : (
            <circle key={segment[0].day} cx={segment[0].x} cy={segment[0].y} r={2} fill="var(--accent)" />
          ),
        )}
        {lastRolling && hovered === null ? (
          <g>
            <circle cx={lastRolling.x} cy={lastRolling.y} r={9} fill="var(--accent)" opacity={0.25} className="hud-pulse-svg" />
            <circle cx={lastRolling.x} cy={lastRolling.y} r={4} fill="var(--accent)" stroke="var(--paper)" strokeWidth={2} />
          </g>
        ) : null}

        {hoveredRun ? (
          <g pointerEvents="none">
            <line x1={x(hoveredRun.date)} x2={x(hoveredRun.date)} y1={MARGIN.top} y2={base} stroke="var(--ink)" strokeOpacity={0.45} />
            {hoveredRun.rollingSecondsPerKm === null ? null : (
              <circle cx={x(hoveredRun.date)} cy={y(hoveredRun.rollingSecondsPerKm)} r={4} fill="var(--accent)" stroke="var(--paper)" strokeWidth={2} />
            )}
          </g>
        ) : null}

        <rect
          x={MARGIN.left - 6}
          y={MARGIN.top - 6}
          width={innerWidth + 12}
          height={PLOT_HEIGHT + 12}
          fill="transparent"
          className="hud-hit"
          tabIndex={0}
          aria-label="Rondje-index: pijltjestoetsen bladeren door de rondjes"
          onPointerMove={(event) => setHovered(nearestIndex(event))}
          onPointerLeave={() => setHovered(null)}
          onBlur={() => setHovered(null)}
          onKeyDown={onKeyDown}
        />
      </svg>
      {hoveredRun && !isNarrow ? (
        <ChartTooltip x={x(hoveredRun.date)} y={MARGIN.top} containerWidth={width} title={hoveredRun.label} rows={tooltipRows(hoveredRun, referenceHr, windowRuns)} />
      ) : null}
      {isNarrow && shownRun ? <Readout run={shownRun} isLatest={hoveredRun === null} referenceHr={referenceHr} windowRuns={windowRuns} /> : null}
    </div>
  );
}
