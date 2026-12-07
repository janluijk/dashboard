'use client';

import { useState, type CSSProperties } from 'react';
import { curveMonotoneX, line } from 'd3-shape';
import type { VolumeWeek } from '@/lib/trainingsplan/view';
import { ChartTooltip, type TooltipRow } from './ChartTooltip';
import { formatDecimal } from './CountUp';
import { useWidth } from './hooks';

const SCALE_MAX_KM = 160;
const Y_TICKS = [0, 40, 80, 120, 160];
const NARROW_WIDTH = 640;
const MARGIN = { top: 50, right: 10, bottom: 46, left: 34 };
const PLAN_INK = 'rgba(233, 233, 228, 0.11)';
const PLAN_INK_STRONG = 'rgba(233, 233, 228, 0.24)';

function columnPath(x: number, width: number, top: number, base: number): string {
  const height = base - top;
  const radius = Math.min(4, width / 2, height);
  return `M ${x} ${base} V ${top + radius} Q ${x} ${top} ${x + radius} ${top} H ${x + width - radius} Q ${x + width} ${top} ${x + width} ${top + radius} V ${base} Z`;
}

function tooltipRows(week: VolumeWeek): TooltipRow[] {
  const rows: TooltipRow[] = [];
  rows.push({ key: 'plan', value: `${week.isApproximate ? '~' : ''}${week.plannedKm} km`, label: 'plan', swatch: PLAN_INK_STRONG });
  if (week.actualKm !== null) {
    rows.push({ key: 'actual', value: `${formatDecimal(week.actualKm, 1)} km`, label: week.isCurrent ? 'gelopen, loopt nog' : 'gelopen', swatch: 'var(--accent)' });
    rows.push({ key: 'runs', value: String(week.runCount), label: `runs · langste ${formatDecimal(week.longestKm, 1)} km` });
    rows.push({ key: 'strength', value: String(week.strengthCount), label: 'kracht' });
  }
  for (const race of week.races) {
    rows.push({ key: race.name, value: race.name, label: race.dateLabel, swatch: 'var(--accent)' });
  }
  return rows;
}

export function VolumeChart({ weeks, todayDayIndex }: { weeks: VolumeWeek[]; todayDayIndex: number }) {
  const [ref, width] = useWidth<HTMLDivElement>(1040);
  const [hovered, setHovered] = useState<number | null>(null);
  const isNarrow = width < NARROW_WIDTH;
  const height = isNarrow ? 300 : 380;
  const innerWidth = width - MARGIN.left - MARGIN.right;
  const innerHeight = height - MARGIN.top - MARGIN.bottom;
  const base = MARGIN.top + innerHeight;
  const band = innerWidth / weeks.length;
  const planWidth = Math.min(24, band * 0.72);
  const actualWidth = Math.min(12, band * 0.42);
  const y = (km: number) => base - (Math.min(km, SCALE_MAX_KM) / SCALE_MAX_KM) * innerHeight;
  const bandX = (index: number) => MARGIN.left + index * band;
  const centerX = (index: number) => bandX(index) + band / 2;

  const planPoints = weeks.map((week, index) => [centerX(index), y(week.plannedKm)] as [number, number]);
  const planLine = line().curve(curveMonotoneX)(planPoints) ?? '';
  const peakIndex = weeks.reduce((best, week, index) => (week.plannedKm > weeks[best].plannedKm ? index : best), 0);
  const currentIndex = weeks.findIndex((week) => week.isCurrent);
  const races = weeks.flatMap((week, index) => week.races.map((race) => ({ race, x: bandX(index) + ((race.dayIndex + 0.5) / 7) * band })));
  const directPlanLabels = isNarrow ? [peakIndex] : [0, peakIndex, weeks.length - 1];
  const hoveredWeek = hovered === null ? null : weeks[hovered];

  return (
    <div ref={ref} className="relative">
      <svg width={width} height={height} viewBox={`0 0 ${width} ${height}`} className="block max-w-full" role="img" aria-label="Weekvolume: plan tegenover gelopen km per week">
        <defs>
          <linearGradient id="volume-actual" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#ff7a3d" />
            <stop offset="100%" stopColor="#fc4c02" />
          </linearGradient>
          <filter id="volume-glow" x="-50%" y="-20%" width="200%" height="140%">
            <feGaussianBlur stdDeviation="3" result="blur" />
            <feMerge>
              <feMergeNode in="blur" />
              <feMergeNode in="SourceGraphic" />
            </feMerge>
          </filter>
        </defs>

        {Y_TICKS.map((tick) => (
          <g key={tick}>
            <line x1={MARGIN.left} x2={width - MARGIN.right} y1={y(tick)} y2={y(tick)} stroke={tick === 0 ? 'var(--hud-axis)' : 'var(--hud-hair)'} />
            <text x={MARGIN.left - 8} y={y(tick)} textAnchor="end" dominantBaseline="middle" fill="var(--muted)" fontSize={10} className="data">
              {tick}
            </text>
          </g>
        ))}

        {hovered === null ? null : <rect x={bandX(hovered)} y={MARGIN.top} width={band} height={innerHeight} fill="rgba(233, 233, 228, 0.05)" />}

        {weeks.map((week, index) => {
          const planX = centerX(index) - planWidth / 2;
          return <path key={week.start} d={columnPath(planX, planWidth, y(week.plannedKm), base)} fill={PLAN_INK} className="hud-grow" style={{ '--i': index } as CSSProperties} />;
        })}

        <path d={planLine} pathLength={1} fill="none" stroke="var(--ink)" strokeOpacity={0.55} strokeWidth={2} strokeLinecap="round" className="hud-draw" />

        {weeks.map((week, index) => {
          const hasActual = week.actualKm !== null && week.actualKm > 0.05;
          if (!hasActual) {
            return null;
          }
          const top = y(week.actualKm ?? 0);
          return (
            <path
              key={`actual-${week.start}`}
              d={columnPath(centerX(index) - actualWidth / 2, actualWidth, top, base)}
              fill="url(#volume-actual)"
              fillOpacity={week.isCurrent ? 0.6 : 1}
              filter={week.isCurrent ? undefined : 'url(#volume-glow)'}
              className="hud-grow"
              style={{ '--i': index + 4 } as CSSProperties}
            />
          );
        })}

        {directPlanLabels.map((index) => (
          <text key={`plan-label-${index}`} x={centerX(index)} y={y(weeks[index].plannedKm) - 8} textAnchor="middle" fill="var(--ink)" fontSize={10} className="data hud-fade">
            {weeks[index].plannedKm}
          </text>
        ))}
        {currentIndex >= 0 && (weeks[currentIndex].actualKm ?? 0) > 0 ? (
          <text x={centerX(currentIndex)} y={y(weeks[currentIndex].actualKm ?? 0) - 8} textAnchor="middle" fill="var(--ink)" fontSize={10} className="data hud-fade">
            {formatDecimal(weeks[currentIndex].actualKm ?? 0, 0)}
          </text>
        ) : null}

        {currentIndex >= 0 ? (
          <g>
            <line
              x1={bandX(currentIndex) + ((todayDayIndex + 0.5) / 7) * band}
              x2={bandX(currentIndex) + ((todayDayIndex + 0.5) / 7) * band}
              y1={MARGIN.top + 22}
              y2={base}
              stroke="var(--accent)"
              strokeOpacity={0.8}
            />
            <text x={bandX(currentIndex) + ((todayDayIndex + 0.5) / 7) * band + 4} y={MARGIN.top + 30} fill="var(--accent)" fontSize={9} letterSpacing="0.14em" className="data">
              NU
            </text>
          </g>
        ) : null}

        {races.map(({ race, x }, index) => {
          const labelY = index % 2 === 0 ? 14 : 28;
          const anchor = x > width - 70 ? 'end' : x < 70 ? 'start' : 'middle';
          return (
            <g key={race.name}>
              <line x1={x} x2={x} y1={labelY + 6} y2={base} stroke="var(--accent)" strokeOpacity={0.5} />
              <path d={`M ${x} ${MARGIN.top - 10} l 5 5 l -5 5 l -5 -5 Z`} fill="var(--accent)" />
              <text x={anchor === 'end' ? x + 4 : x} y={labelY} textAnchor={anchor} fill={race.isA ? 'var(--ink)' : 'var(--muted)'} fontSize={10} fontWeight={race.isA ? 600 : 400} className="data">
                {isNarrow ? race.short : race.name}
              </text>
            </g>
          );
        })}

        {weeks.map((week, index) => {
          const showDate = !isNarrow || index % 4 === 0;
          const showTag = !isNarrow || index % 2 === 1;
          return (
            <g key={`axis-${week.start}`}>
              {showTag ? (
                <text x={centerX(index)} y={base + 16} textAnchor="middle" fill={week.isCurrent ? 'var(--accent)' : 'var(--ink)'} fontSize={10} className="data">
                  {week.tag}
                </text>
              ) : null}
              {showDate ? (
                <text x={centerX(index)} y={base + 31} textAnchor="middle" fill="var(--muted)" fontSize={isNarrow ? 8 : 9} className="data">
                  {week.label}
                </text>
              ) : null}
            </g>
          );
        })}

        {weeks.map((week, index) => (
          <rect
            key={`hit-${week.start}`}
            x={bandX(index)}
            y={MARGIN.top}
            width={band}
            height={innerHeight + 20}
            fill="transparent"
            className="hud-hit"
            tabIndex={0}
            aria-label={`Week ${week.tag}, ${week.label}`}
            onPointerEnter={() => setHovered(index)}
            onPointerLeave={() => setHovered(null)}
            onFocus={() => setHovered(index)}
            onBlur={() => setHovered(null)}
          />
        ))}
      </svg>
      {hoveredWeek && hovered !== null ? (
        <ChartTooltip
          x={centerX(hovered)}
          y={MARGIN.top + 10}
          containerWidth={width}
          title={`Week ${hoveredWeek.tag} · ${hoveredWeek.label}`}
          rows={tooltipRows(hoveredWeek)}
        />
      ) : null}
    </div>
  );
}
