'use client';

import { useState, type CSSProperties } from 'react';
import { formatPace } from '@/lib/stafkaart/card-data';
import type { WeekDayRow } from '@/lib/trainingsplan/today';
import { ChartTooltip, type TooltipRow } from './ChartTooltip';
import { formatDecimal } from './CountUp';
import { useWidth } from './hooks';

const MARGIN = { top: 30, right: 6, bottom: 54, left: 30 };
const NARROW_WIDTH = 520;
const PLAN_INK = 'rgba(233, 233, 228, 0.1)';
const PLAN_INK_STRONG = 'rgba(233, 233, 228, 0.22)';

function columnPath(x: number, width: number, top: number, base: number): string {
  const height = Math.max(0, base - top);
  const radius = Math.min(4, width / 2, height);
  return `M ${x} ${base} V ${top + radius} Q ${x} ${top} ${x + radius} ${top} H ${x + width - radius} Q ${x + width} ${top} ${x + width} ${top + radius} V ${base} Z`;
}

function planTag(day: WeekDayRow): string {
  if (day.plan.isRace) {
    return '◆ race';
  }
  const km = day.plan.plannedKm;
  if (km) {
    return km[0] === km[1] ? `${km[0]} km` : `${km[0]}–${km[1]}`;
  }
  return /groep/i.test(day.plan.text) ? 'groep' : 'tempo';
}

function tooltipRows(day: WeekDayRow): TooltipRow[] {
  const rows: TooltipRow[] = [];
  const km = day.plan.plannedKm;
  if (km) {
    rows.push({ key: 'plan', value: km[0] === km[1] ? `${km[0]} km` : `${km[0]}–${km[1]} km`, label: 'plan', swatch: PLAN_INK_STRONG });
  }
  const actual = day.actual;
  const hasRun = !!actual && actual.runCount > 0;
  if (hasRun) {
    rows.push({ key: 'run', value: `${formatDecimal(actual.km, 1)} km`, label: actual.runCount > 1 ? `gelopen · ${actual.runCount} runs` : 'gelopen', swatch: 'var(--accent)' });
    rows.push({ key: 'pace', value: actual.secondsPerKm ? `${formatPace(actual.secondsPerKm)}/km` : '–', label: `hr ${actual.averageHr ? Math.round(actual.averageHr) : '–'}` });
  }
  if (actual?.hasStrength) {
    rows.push({ key: 'strength', value: '✓', label: 'kracht' });
  }
  return rows;
}

export function WeekBars({ days }: { days: WeekDayRow[] }) {
  const [ref, width] = useWidth<HTMLDivElement>(760);
  const [hovered, setHovered] = useState<number | null>(null);
  const isNarrow = width < NARROW_WIDTH;
  const height = isNarrow ? 250 : 300;
  const innerWidth = width - MARGIN.left - MARGIN.right;
  const innerHeight = height - MARGIN.top - MARGIN.bottom;
  const base = MARGIN.top + innerHeight;
  const band = innerWidth / days.length;
  const planWidth = Math.min(46, band * 0.66);
  const runWidth = Math.min(20, band * 0.34);
  const highest = Math.max(20, ...days.map((day) => Math.max(day.plan.plannedKm?.[1] ?? 0, day.actual?.km ?? 0)));
  const scaleMax = Math.ceil(highest / 10) * 10;
  const ticks = Array.from({ length: scaleMax / 10 + 1 }, (_, index) => index * 10).filter((tick) => scaleMax <= 40 || tick % 20 === 0);
  const y = (km: number) => base - (Math.min(km, scaleMax) / scaleMax) * innerHeight;
  const centerX = (index: number) => MARGIN.left + band * (index + 0.5);
  const hoveredDay = hovered === null ? null : days[hovered];

  return (
    <div ref={ref} className="relative">
      <svg width={width} height={height} viewBox={`0 0 ${width} ${height}`} className="block max-w-full" role="img" aria-label="Deze week per dag: plan tegenover gelopen km">
        {ticks.map((tick) => (
          <g key={tick}>
            <line x1={MARGIN.left} x2={width - MARGIN.right} y1={y(tick)} y2={y(tick)} stroke={tick === 0 ? 'var(--hud-axis)' : 'var(--hud-hair)'} />
            <text x={MARGIN.left - 8} y={y(tick)} textAnchor="end" dominantBaseline="middle" fill="var(--muted)" fontSize={10} className="data">
              {tick}
            </text>
          </g>
        ))}

        {days.map((day, index) => {
          const isToday = day.isToday;
          const isActive = hovered === index;
          return isToday || isActive ? (
            <rect key={`band-${day.plan.date}`} x={centerX(index) - band / 2 + 2} y={MARGIN.top - 18} width={band - 4} height={innerHeight + 18} fill={isToday ? 'rgba(252, 76, 2, 0.07)' : 'rgba(233, 233, 228, 0.045)'} rx={4} />
          ) : null;
        })}

        {days.map((day, index) => {
          const km = day.plan.plannedKm;
          if (!km) {
            return null;
          }
          const x = centerX(index) - planWidth / 2;
          return (
            <g key={`plan-${day.plan.date}`} className="hud-grow" style={{ '--i': index } as CSSProperties}>
              <path d={columnPath(x, planWidth, y(km[1]), base)} fill={PLAN_INK} />
              {km[0] === km[1] ? null : <rect x={x} y={y(km[1])} width={planWidth} height={y(km[0]) - y(km[1])} fill={PLAN_INK_STRONG} />}
              <line x1={x} x2={x + planWidth} y1={y(km[0])} y2={y(km[0])} stroke="var(--ink)" strokeOpacity={0.5} />
            </g>
          );
        })}

        {days.map((day, index) => {
          const actual = day.actual;
          const hasRun = !!actual && actual.runCount > 0 && actual.km > 0.05;
          if (!hasRun) {
            return null;
          }
          const top = y(actual.km);
          return (
            <g key={`run-${day.plan.date}`}>
              <path d={columnPath(centerX(index) - runWidth / 2, runWidth, top, base)} fill="var(--accent)" className="hud-grow" style={{ '--i': index + 3 } as CSSProperties} />
              <text x={centerX(index)} y={top - 8} textAnchor="middle" fill="var(--ink)" fontSize={isNarrow ? 10 : 11} className="data hud-fade" style={{ '--d': 200 + index * 60 } as CSSProperties}>
                {formatDecimal(actual.km, isNarrow ? 0 : 1)}
              </text>
            </g>
          );
        })}

        {days.map((day, index) => {
          const isMissed = day.status === 'missed';
          return isMissed ? (
            <text key={`miss-${day.plan.date}`} x={centerX(index)} y={base - 8} textAnchor="middle" fill="var(--muted)" fontSize={11} className="data">
              ✕
            </text>
          ) : null;
        })}

        {days.map((day, index) => (
          <g key={`axis-${day.plan.date}`}>
            <text x={centerX(index)} y={base + 19} textAnchor="middle" fill={day.isToday ? 'var(--accent)' : 'var(--ink)'} fontSize={12} letterSpacing="0.08em" className="data">
              {day.plan.weekday.toUpperCase()}
            </text>
            <text x={centerX(index)} y={base + 36} textAnchor="middle" fill={day.plan.isRace ? 'var(--accent)' : 'var(--muted)'} fontSize={isNarrow ? 9 : 10} className="data">
              {planTag(day)}
            </text>
            {day.isToday ? <circle cx={centerX(index)} cy={MARGIN.top - 8} r={3.5} fill="var(--accent)" className="hud-pulse-svg" /> : null}
          </g>
        ))}

        {days.map((day, index) => (
          <rect
            key={`hit-${day.plan.date}`}
            x={centerX(index) - band / 2}
            y={MARGIN.top - 18}
            width={band}
            height={innerHeight + 18 + 40}
            fill="transparent"
            className="hud-hit"
            tabIndex={0}
            aria-label={`${day.plan.label}: ${day.plan.text}`}
            onPointerEnter={() => setHovered(index)}
            onPointerLeave={() => setHovered(null)}
            onFocus={() => setHovered(index)}
            onBlur={() => setHovered(null)}
          />
        ))}
      </svg>
      {hoveredDay && hovered !== null ? (
        <ChartTooltip
          x={centerX(hovered)}
          y={MARGIN.top}
          containerWidth={width}
          title={hoveredDay.plan.label}
          rows={tooltipRows(hoveredDay)}
          footer={<span className="block max-w-[14rem] whitespace-normal">{hoveredDay.plan.text}</span>}
        />
      ) : null}
    </div>
  );
}
