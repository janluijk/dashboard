'use client';

import { useState, type CSSProperties } from 'react';
import type { VolumeWeek } from '@/lib/trainingsplan/view';
import { ChartTooltip, type TooltipRow } from './ChartTooltip';
import { formatDecimal } from './CountUp';
import { useWidth } from './hooks';

const NARROW_WIDTH = 640;
const DAY_MS = 24 * 60 * 60 * 1000;
export const HEAT_LOW_KM = 100;
export const HEAT_HIGH_KM = 140;
const GAP = 2;
const LABEL_ROWS = 2;
const LIST_SCALE_KM = 150;

function heatOpacity(km: number | null): number {
  if (km === null) {
    return 0;
  }
  const share = Math.min(1, Math.max(0, (km - HEAT_LOW_KM) / (HEAT_HIGH_KM - HEAT_LOW_KM)));
  return 0.16 + share * 0.8;
}

function plannedOf(week: VolumeWeek): number | null {
  if (week.plannedKm !== null) {
    return week.plannedKm;
  }
  return week.rangeKm ? (week.rangeKm[0] + week.rangeKm[1]) / 2 : null;
}

function plannedText(week: VolumeWeek): string {
  if (week.plannedKm !== null) {
    return String(week.plannedKm);
  }
  return week.rangeKm ? `${week.rangeKm[0]}–${week.rangeKm[1]}` : '';
}

function daysAway(today: string, start: string, dayIndex: number): number {
  return Math.round((Date.parse(`${start}T00:00:00Z`) + dayIndex * DAY_MS - Date.parse(`${today}T00:00:00Z`)) / DAY_MS);
}

type Props = { weeks: VolumeWeek[]; focusStart: string | null; today: string; sessions: Record<string, string[]> };

export function BlockTimeline({ weeks, focusStart, today, sessions }: Props) {
  const [ref, width] = useWidth<HTMLDivElement>(1040);
  const [hovered, setHovered] = useState<number | null>(null);
  const isNarrow = width < NARROW_WIDTH;
  const stripTop = isNarrow ? 64 : 78;
  const stripHeight = isNarrow ? 64 : 96;
  const stripBase = stripTop + stripHeight;
  const height = stripBase + (isNarrow ? 40 : 46);
  const band = width / weeks.length;
  const races = weeks.flatMap((week, index) => week.races.map((race) => ({ race, x: index * band + ((race.dayIndex + 0.5) / 7) * band, days: daysAway(today, week.start, race.dayIndex) })));
  const hoveredWeek = hovered === null ? null : weeks[hovered];

  const rowsFor = (week: VolumeWeek): TooltipRow[] => {
    const rows: TooltipRow[] = [];
    const planned = plannedText(week);
    if (planned) {
      rows.push({ key: 'plan', value: `${week.isApproximate && week.plannedKm !== null ? '~' : ''}${planned} km`, label: week.kind === 'outlook' ? 'vooruitblik' : 'plan', swatch: 'var(--accent)' });
    }
    if (week.actualKm !== null) {
      rows.push({ key: 'run', value: `${formatDecimal(week.actualKm, 1)} km`, label: week.isCurrent ? 'gelopen, loopt nog' : 'gelopen', swatch: 'var(--ink)' });
    }
    for (const race of week.races) {
      rows.push({ key: race.name, value: `◆ ${race.name}`, label: race.dateLabel });
    }
    return rows;
  };

  if (isNarrow) {
    return (
      <div ref={ref}>
        <ol className="hud-weekbars" aria-label="Blok per week">
          {weeks.map((week, index) => {
            const planned = plannedOf(week);
            const label = plannedText(week);
            const share = planned === null ? 0 : Math.min(1, planned / LIST_SCALE_KM);
            const actualShare = week.actualKm === null ? 0 : Math.min(1, week.actualKm / LIST_SCALE_KM);
            const isFocus = week.start === focusStart;
            return (
              <li key={week.start} className={`hud-weekbar ${isFocus ? 'is-focus' : ''}`}>
                <span className={`data text-[12px] ${isFocus ? 'text-accent' : week.kind === 'plan' ? 'text-ink' : 'text-muted'}`}>{week.tag}</span>
                <span className="data text-[10px] text-muted">{week.label}</span>
                <span className="hud-weekbar-track">
                  {planned === null ? null : <span className="hud-weekbar-fill hud-grow-x" style={{ width: `${share * 100}%`, opacity: heatOpacity(planned) + 0.04, '--i': index } as CSSProperties} />}
                  {actualShare > 0 ? <span className="hud-weekbar-actual" style={{ width: `${actualShare * 100}%` }} /> : null}
                </span>
                <span className="data text-right text-[12px] text-ink">{label || <span className="text-muted">taper</span>}</span>
                {week.races.map((race) => {
                  const days = daysAway(today, week.start, race.dayIndex);
                  return (
                    <span key={race.name} className="hud-weekbar-race data">
                      <span className="text-accent">◆</span> <span className="text-ink">{race.name}</span> · {race.dateLabel} · {days < 0 ? 'gelopen' : `over ${days} d`}
                    </span>
                  );
                })}
              </li>
            );
          })}
        </ol>
      </div>
    );
  }

  return (
    <div ref={ref} className="relative">
      <svg width={width} height={height} viewBox={`0 0 ${width} ${height}`} className="block max-w-full overflow-visible" role="img" aria-label="Blok per week: geplande km als warmte, wedstrijden als ruit">
        {races.map(({ race, x, days }, index) => {
          const row = index % LABEL_ROWS;
          const labelY = 14 + row * (isNarrow ? 22 : 30);
          const anchor = x > width - 90 ? 'end' : x < 90 ? 'start' : 'middle';
          const isPast = days < 0;
          return (
            <g key={race.name} className="hud-fade" style={{ '--d': 300 + index * 140 } as CSSProperties} opacity={isPast ? 0.45 : 1}>
              <line x1={x} x2={x} y1={labelY + (isNarrow ? 16 : 18)} y2={stripBase} stroke="var(--accent)" strokeOpacity={0.55} />
              <text x={anchor === 'end' ? x + 5 : anchor === 'start' ? x - 5 : x} y={labelY} textAnchor={anchor} fill="var(--ink)" fontSize={isNarrow ? 11 : 13} fontWeight={race.isA ? 600 : 400} className="data">
                {isNarrow ? race.short : race.name}
              </text>
              <text x={anchor === 'end' ? x + 5 : anchor === 'start' ? x - 5 : x} y={labelY + (isNarrow ? 12 : 14)} textAnchor={anchor} fill="var(--muted)" fontSize={isNarrow ? 9 : 10} className="data">
                {isPast ? 'gelopen' : `over ${days} d`}
              </text>
              <path d={`M ${x} ${stripTop - 12} l 6 6 l -6 6 l -6 -6 Z`} fill="var(--accent)" stroke="var(--paper)" strokeWidth={2} />
            </g>
          );
        })}

        {weeks.map((week, index) => {
          const planned = plannedOf(week);
          const opacity = heatOpacity(planned);
          const x = index * band + GAP / 2;
          const cellWidth = band - GAP;
          const isFocus = week.start === focusStart;
          const isDark = opacity > 0.55;
          const actualShare = week.actualKm !== null && planned ? Math.min(1, week.actualKm / planned) : 0;
          const label = plannedText(week);
          return (
            <g key={week.start}>
              <rect
                x={x}
                y={stripTop}
                width={cellWidth}
                height={stripHeight}
                rx={4}
                fill={planned === null ? 'transparent' : 'var(--accent)'}
                fillOpacity={opacity}
                stroke={planned === null ? 'var(--hud-axis)' : 'none'}
                className="hud-grow"
                style={{ '--i': index } as CSSProperties}
              />
              {isFocus ? <rect x={x - 3} y={stripTop - 3} width={cellWidth + 6} height={stripHeight + 6} rx={6} fill="none" stroke="var(--ink)" strokeWidth={1.5} className="hud-ring-pulse" /> : null}
              {actualShare > 0 ? <rect x={x + 4} y={stripBase - 8} width={Math.max(2, (cellWidth - 8) * actualShare)} height={3} rx={1.5} fill={isDark ? '#121212' : 'var(--ink)'} /> : null}
              <text
                x={x + cellWidth / 2}
                y={stripTop + (isNarrow ? 18 : 24)}
                textAnchor="middle"
                fill={isDark ? '#121212' : planned === null ? 'var(--muted)' : 'var(--ink)'}
                fontSize={isNarrow ? (label.length > 3 ? 7 : 10) : label.length > 3 ? 12 : 15}
                fontWeight={600}
                className="data hud-fade"
                style={{ '--d': 200 + index * 50 } as CSSProperties}
              >
                {label || (isNarrow ? '' : 'taper')}
              </text>
              <text x={x + cellWidth / 2} y={stripBase + 18} textAnchor="middle" fill={isFocus ? 'var(--accent)' : week.kind === 'plan' ? 'var(--ink)' : 'var(--muted)'} fontSize={isNarrow ? 9 : 11} className="data">
                {isNarrow && week.kind === 'outlook' ? week.tag.slice(0, 1) : week.tag}
              </text>
              {!isNarrow || index % 4 === 0 ? (
                <text x={x + cellWidth / 2} y={stripBase + 34} textAnchor="middle" fill="var(--muted)" fontSize={isNarrow ? 8 : 9} className="data">
                  {week.label}
                </text>
              ) : null}
              <rect
                x={index * band}
                y={stripTop - 14}
                width={band}
                height={stripHeight + 50}
                fill="transparent"
                className="hud-hit"
                tabIndex={0}
                aria-label={`${week.kind === 'plan' ? `Week ${week.tag}` : week.tag}, ${week.label}${label ? `, ${label} km` : ''}`}
                onPointerEnter={() => setHovered(index)}
                onPointerLeave={() => setHovered(null)}
                onFocus={() => setHovered(index)}
                onBlur={() => setHovered(null)}
              />
            </g>
          );
        })}
      </svg>
      {hoveredWeek && hovered !== null ? (
        <ChartTooltip
          x={(hovered + 0.5) * band}
          y={stripBase + 8}
          containerWidth={width}
          title={`${hoveredWeek.kind === 'plan' ? `Week ${hoveredWeek.tag}` : hoveredWeek.tag} · ${hoveredWeek.label}`}
          rows={rowsFor(hoveredWeek)}
          footer={
            (sessions[hoveredWeek.start] ?? []).length > 0 ? (
              <span className="mt-1 grid max-w-[15rem] gap-0.5 whitespace-normal">
                {(sessions[hoveredWeek.start] ?? []).map((line) => (
                  <span key={line}>{line}</span>
                ))}
              </span>
            ) : null
          }
        />
      ) : null}
    </div>
  );
}
