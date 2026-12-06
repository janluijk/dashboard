import type { CSSProperties } from 'react';
import type { StrengthSlot } from '@/lib/trainingsplan/today';

export type StrengthWeek = { start: string; tag: string; label: string; count: number | null; isCurrent: boolean; isBlock: boolean };

const SIZE = 52;
const RADIUS = 20;
const STROKE = 4;
const GAP_DEGREES = 14;

function arc(fromDegrees: number, toDegrees: number): string {
  const point = (degrees: number) => {
    const radians = ((degrees - 90) * Math.PI) / 180;
    return [SIZE / 2 + RADIUS * Math.cos(radians), SIZE / 2 + RADIUS * Math.sin(radians)].map((value) => value.toFixed(2)).join(' ');
  };
  const isLarge = toDegrees - fromDegrees > 180 ? 1 : 0;
  return `M ${point(fromDegrees)} A ${RADIUS} ${RADIUS} 0 ${isLarge} 1 ${point(toDegrees)}`;
}

function Ring({ week, target, index }: { week: StrengthWeek; target: number; index: number }) {
  const segment = 360 / target;
  const isFuture = week.count === null;
  const count = week.count ?? 0;
  const isMet = count >= target;
  return (
    <li className={`hud-ring ${week.isCurrent ? 'is-current' : ''} ${isFuture ? 'is-future' : ''}`} title={`${week.label}: ${isFuture ? 'nog niet begonnen' : `${count} van ${target}`}`}>
      <svg width={SIZE} height={SIZE} viewBox={`0 0 ${SIZE} ${SIZE}`} aria-hidden="true">
        {Array.from({ length: target }, (_, part) => {
          const from = part * segment + GAP_DEGREES / 2;
          const to = (part + 1) * segment - GAP_DEGREES / 2;
          const isFilled = part < count;
          return (
            <g key={part}>
              <path d={arc(from, to)} fill="none" stroke="var(--hud-axis)" strokeOpacity={isFuture ? 0.5 : 1} strokeWidth={STROKE} strokeLinecap="round" />
              {isFilled ? (
                <path d={arc(from, to)} pathLength={1} fill="none" stroke="var(--accent)" strokeWidth={STROKE} strokeLinecap="round" className="hud-draw" style={{ '--d': index * 60 + part * 200 } as CSSProperties} />
              ) : null}
            </g>
          );
        })}
        <text x={SIZE / 2} y={SIZE / 2} textAnchor="middle" dominantBaseline="central" fontSize={13} fontWeight={600} fill={isFuture ? 'var(--muted)' : isMet ? 'var(--ink)' : 'var(--muted)'} className="data">
          {isFuture ? '·' : count}
        </text>
      </svg>
      <span className={`data text-[10px] ${week.isCurrent ? 'text-accent' : week.isBlock ? 'text-ink' : 'text-muted'}`}>{week.tag}</span>
    </li>
  );
}

export function StrengthRings({ weeks, target }: { weeks: StrengthWeek[]; target: number }) {
  return (
    <ol className="hud-rings" aria-label={`Kracht per week, doel ${target}`}>
      {weeks.map((week, index) => (
        <Ring key={week.start} week={week} target={target} index={index} />
      ))}
    </ol>
  );
}

function splitExercise(line: string): { name: string; sets: number; dose: string } {
  const separator = line.lastIndexOf(':');
  const name = separator > 0 ? line.slice(0, separator).trim() : line;
  const prescription = separator > 0 ? line.slice(separator + 1).trim() : '';
  const match = /^(\d+)×(.*)$/.exec(prescription);
  return match ? { name, sets: Number(match[1]), dose: match[2].trim() } : { name, sets: 0, dose: prescription };
}

export function StrengthRoutine({ routine }: { routine: string[] }) {
  return (
    <ol className="hud-routine">
      {routine.map((line, index) => {
        const exercise = splitExercise(line);
        return (
          <li key={line} className="hud-routine-row" style={{ '--i': index } as CSSProperties}>
            <span className="data text-[11px] text-accent">{String(index + 1).padStart(2, '0')}</span>
            <span className="text-[17px] leading-snug text-ink">{exercise.name}</span>
            <span className="flex items-center gap-3">
              <span className="flex gap-1" aria-label={`${exercise.sets} sets`}>
                {Array.from({ length: exercise.sets }, (_, set) => (
                  <span key={set} className="hud-set hud-grow" style={{ '--i': index * 3 + set } as CSSProperties} />
                ))}
              </span>
              <span className="data whitespace-nowrap text-[12px] text-muted">
                <span className="text-ink">{exercise.sets}×</span> {exercise.dose}
              </span>
            </span>
          </li>
        );
      })}
    </ol>
  );
}

export function StrengthDays({ slots }: { slots: StrengthSlot[] }) {
  return (
    <ol className="flex gap-1.5" aria-label="Krachtdagen">
      {slots.map((slot) => (
        <li key={slot.weekday} className={`hud-slot ${slot.kind ? `is-${slot.kind}` : ''}`}>
          {slot.weekday}
        </li>
      ))}
    </ol>
  );
}
