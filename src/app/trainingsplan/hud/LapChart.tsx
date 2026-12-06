'use client';

import { useState, type CSSProperties } from 'react';
import type { Lap } from '@/lib/trainingsplan/summary';
import { ChartTooltip } from './ChartTooltip';
import { formatDecimal } from './CountUp';
import { useWidth } from './hooks';

export type LapScale = { fastestSecondsPerKm: number; slowestSecondsPerKm: number; lowHr: number; highHr: number };

const MARGIN = { left: 38, right: 34, top: 8 };
const PACE_HEIGHT = 112;
const GAP = 14;
const HR_HEIGHT = 64;
const AXIS_HEIGHT = 22;
const LAP_GAP = 2;
const REST_COLOR = '#4b4b4b';
const REP_COLOR = 'rgba(233, 233, 228, 0.86)';

function formatPace(seconds: number): string {
  const rounded = Math.round(seconds);
  return `${Math.floor(rounded / 60)}:${String(rounded % 60).padStart(2, '0')}`;
}

function paceTicks(scale: LapScale): number[] {
  const step = scale.slowestSecondsPerKm - scale.fastestSecondsPerKm > 150 ? 60 : 30;
  const first = Math.ceil(scale.fastestSecondsPerKm / step) * step;
  return Array.from({ length: 8 }, (_, index) => first + index * step).filter((tick) => tick <= scale.slowestSecondsPerKm);
}

function kmTicks(totalKm: number): number[] {
  const step = totalKm > 24 ? 5 : totalKm > 10 ? 2 : 1;
  return Array.from({ length: Math.floor(totalKm / step) + 1 }, (_, index) => index * step);
}

export function lapColor(lap: Lap, lthr: number): string {
  const isOver = (lap.averageHr ?? 0) > lthr;
  return isOver ? 'var(--accent)' : lap.isRep ? REP_COLOR : REST_COLOR;
}

export function LapChart({ laps, scale, lthr }: { laps: Lap[]; scale: LapScale; lthr: number }) {
  const [ref, width] = useWidth<HTMLDivElement>(520);
  const [hovered, setHovered] = useState<number | null>(null);
  const totalMeters = laps.reduce((sum, lap) => sum + lap.meters, 0);
  const innerWidth = width - MARGIN.left - MARGIN.right;
  const paceBase = MARGIN.top + PACE_HEIGHT;
  const hrTop = paceBase + GAP;
  const hrBase = hrTop + HR_HEIGHT;
  const height = hrBase + AXIS_HEIGHT;
  const x = (meters: number) => MARGIN.left + (meters / Math.max(1, totalMeters)) * innerWidth;
  const paceY = (seconds: number) => {
    const clamped = Math.min(scale.slowestSecondsPerKm, Math.max(scale.fastestSecondsPerKm, seconds));
    const share = (scale.slowestSecondsPerKm - clamped) / (scale.slowestSecondsPerKm - scale.fastestSecondsPerKm);
    return paceBase - Math.max(0.03, share) * PACE_HEIGHT;
  };
  const hrY = (hr: number) => {
    const clamped = Math.min(scale.highHr, Math.max(scale.lowHr, hr));
    return hrBase - ((clamped - scale.lowHr) / (scale.highHr - scale.lowHr)) * HR_HEIGHT;
  };
  const segments = laps.reduce<{ start: number; end: number; lap: Lap }[]>((list, lap) => {
    const start = list.length === 0 ? 0 : list[list.length - 1].end;
    return [...list, { start, end: start + lap.meters, lap }];
  }, []);
  const hrSegments = segments.filter((segment) => segment.lap.averageHr !== null);
  const hrPath = hrSegments
    .map((segment, index) => `${index === 0 ? 'M' : 'L'} ${x(segment.start).toFixed(1)} ${hrY(segment.lap.averageHr ?? 0).toFixed(1)} H ${x(segment.end).toFixed(1)}`)
    .join(' ');
  const hrArea = hrSegments.length === 0 ? '' : `${hrPath} V ${hrBase} H ${x(hrSegments[0].start).toFixed(1)} Z`;
  const lthrY = hrY(lthr);
  const hoveredSegment = hovered === null ? null : segments[hovered];
  const clipId = `lthr-clip-${laps.length}-${Math.round(totalMeters)}`;

  return (
    <div ref={ref} className="relative">
      <svg width={width} height={height} viewBox={`0 0 ${width} ${height}`} className="block max-w-full" role="img" aria-label="Laps: tempo als staven, hartslag als lijn met LTHR-grens">
        <defs>
          <clipPath id={clipId}>
            <rect x={MARGIN.left} y={hrTop} width={innerWidth} height={Math.max(0, lthrY - hrTop)} />
          </clipPath>
        </defs>

        {paceTicks(scale).map((tick) => (
          <g key={tick}>
            <line x1={MARGIN.left} x2={width - MARGIN.right} y1={paceY(tick)} y2={paceY(tick)} stroke="var(--hud-hair)" />
            <text x={MARGIN.left - 6} y={paceY(tick)} textAnchor="end" dominantBaseline="middle" fill="var(--muted)" fontSize={9} className="data">
              {formatPace(tick)}
            </text>
          </g>
        ))}
        <line x1={MARGIN.left} x2={width - MARGIN.right} y1={paceBase} y2={paceBase} stroke="var(--hud-axis)" />
        <text x={width - MARGIN.right + 4} y={MARGIN.top + 8} fill="var(--muted)" fontSize={9} className="data">
          /km
        </text>

        {segments.map((segment, index) => {
          const left = x(segment.start) + LAP_GAP / 2;
          const barWidth = Math.max(1, x(segment.end) - x(segment.start) - LAP_GAP);
          const top = paceY(segment.lap.secondsPerKm);
          const radius = Math.min(3, barWidth / 2);
          return (
            <path
              key={index}
              d={`M ${left} ${paceBase} V ${top + radius} Q ${left} ${top} ${left + radius} ${top} H ${left + barWidth - radius} Q ${left + barWidth} ${top} ${left + barWidth} ${top + radius} V ${paceBase} Z`}
              fill={lapColor(segment.lap, lthr)}
              opacity={hovered === null || hovered === index ? 1 : 0.45}
              className="hud-grow"
              style={{ '--i': Math.min(index, 30) } as CSSProperties}
            />
          );
        })}

        <rect x={MARGIN.left} y={hrTop} width={innerWidth} height={HR_HEIGHT} fill="rgba(233, 233, 228, 0.015)" />
        <line x1={MARGIN.left} x2={width - MARGIN.right} y1={hrBase} y2={hrBase} stroke="var(--hud-axis)" />
        <path d={hrArea} fill="rgba(233, 233, 228, 0.06)" className="hud-fade" />
        <path d={hrPath} pathLength={1} fill="none" stroke="var(--ink)" strokeOpacity={0.75} strokeWidth={2} strokeLinejoin="round" className="hud-draw" />
        <path d={hrPath} fill="none" stroke="var(--accent)" strokeWidth={2.5} clipPath={`url(#${clipId})`} className="hud-fade" />
        <line x1={MARGIN.left} x2={width - MARGIN.right} y1={lthrY} y2={lthrY} stroke="var(--accent)" strokeOpacity={0.8} />
        <text x={width - MARGIN.right + 4} y={lthrY} dominantBaseline="middle" fill="var(--accent)" fontSize={9} className="data">
          {lthr}
        </text>
        <text x={MARGIN.left - 6} y={hrTop + 6} textAnchor="end" dominantBaseline="middle" fill="var(--muted)" fontSize={9} className="data">
          hr
        </text>
        <text x={MARGIN.left - 6} y={hrBase - 4} textAnchor="end" fill="var(--muted)" fontSize={9} className="data">
          {scale.lowHr}
        </text>

        {kmTicks(totalMeters / 1000).map((km) => (
          <text key={km} x={x(km * 1000)} y={hrBase + 14} textAnchor={km === 0 ? 'start' : 'middle'} fill="var(--muted)" fontSize={9} className="data">
            {km}
            {km === 0 ? ' km' : ''}
          </text>
        ))}

        {segments.map((segment, index) => (
          <rect
            key={`hit-${index}`}
            x={x(segment.start)}
            y={MARGIN.top}
            width={Math.max(1, x(segment.end) - x(segment.start))}
            height={hrBase - MARGIN.top}
            fill="transparent"
            className="hud-hit"
            tabIndex={0}
            aria-label={`Lap ${index + 1}: ${Math.round(segment.lap.meters)} m op ${formatPace(segment.lap.secondsPerKm)} per km, hartslag ${segment.lap.averageHr ? Math.round(segment.lap.averageHr) : 'onbekend'}`}
            onPointerEnter={() => setHovered(index)}
            onPointerLeave={() => setHovered(null)}
            onFocus={() => setHovered(index)}
            onBlur={() => setHovered(null)}
          />
        ))}
        {hoveredSegment ? (
          <line x1={x((hoveredSegment.start + hoveredSegment.end) / 2)} x2={x((hoveredSegment.start + hoveredSegment.end) / 2)} y1={MARGIN.top} y2={hrBase} stroke="var(--ink)" strokeOpacity={0.35} pointerEvents="none" />
        ) : null}
      </svg>
      {hoveredSegment && hovered !== null ? (
        <ChartTooltip
          x={x((hoveredSegment.start + hoveredSegment.end) / 2)}
          y={MARGIN.top}
          containerWidth={width}
          title={`Lap ${hovered + 1} · ${formatDecimal(hoveredSegment.start / 1000, 1)}–${formatDecimal(hoveredSegment.end / 1000, 1)} km`}
          rows={[
            { key: 'pace', value: `${formatPace(hoveredSegment.lap.secondsPerKm)}/km`, label: `${Math.round(hoveredSegment.lap.meters)} m`, swatch: lapColor(hoveredSegment.lap, lthr) },
            { key: 'hr', value: hoveredSegment.lap.averageHr ? String(Math.round(hoveredSegment.lap.averageHr)) : '–', label: (hoveredSegment.lap.averageHr ?? 0) > lthr ? `hr, boven LTHR ${lthr}` : 'hr gemiddeld', swatch: 'var(--ink)' },
          ]}
          footer={hoveredSegment.lap.isRep ? 'snel stuk' : null}
        />
      ) : null}
    </div>
  );
}
