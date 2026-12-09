import type { CSSProperties } from 'react';
import { formatKm, formatPace } from '@/lib/stafkaart/card-data';
import type { ThisWeek, WeekDayRow, WeekDayStatus } from '@/lib/trainingsplan/today';

const STATUS: Record<WeekDayStatus, { mark: string; label: string; tone: string }> = {
  done: { mark: '✓', label: 'gelopen', tone: 'text-ink' },
  poor: { mark: '~', label: 'matig', tone: 'text-muted' },
  missed: { mark: '✕', label: 'niet gelopen', tone: 'text-muted' },
  today: { mark: '●', label: 'vandaag', tone: 'text-accent' },
  upcoming: { mark: '·', label: 'nog te gaan', tone: 'text-muted' },
};

function DayRow({ day, maxKm }: { day: WeekDayRow; maxKm: number }) {
  const status = STATUS[day.status];
  const actual = day.actual;
  const hasRun = !!actual && actual.runCount > 0;
  const barShare = hasRun ? Math.min(100, ((actual?.km ?? 0) / maxKm) * 100) : 0;
  return (
    <li
      className={`hud-day grid grid-cols-[3.25rem_minmax(0,1fr)] gap-x-3 gap-y-1.5 border border-transparent border-b-rule px-2 py-2.5 @2xl:grid-cols-[3.75rem_minmax(0,1fr)_13rem] @2xl:items-center ${day.isToday ? 'is-today' : ''}`}
    >
      <span className="data leading-tight">
        <span className={`block text-sm uppercase ${day.isToday ? 'text-accent' : 'text-ink'}`}>{day.plan.weekday}</span>
        <span className="block text-[10px] text-muted">{day.plan.label.replace(/^\S+\s/, '')}</span>
      </span>
      <span className="min-w-0">
        <span className={`block text-[15px] leading-snug ${day.plan.isRace ? 'text-accent' : 'text-ink'}`}>
          {day.plan.isRace ? '◆ ' : ''}
          {day.plan.text}
        </span>
        <span className="data mt-0.5 flex flex-wrap gap-x-3 text-[10px] text-muted">
          {day.plan.strength ? <span className={actual?.hasStrength ? 'text-accent' : ''}>{actual?.hasStrength ? '✓ kracht' : '+ kracht'}</span> : actual?.hasStrength ? <span className="text-accent">✓ kracht</span> : null}
          {day.plan.double ? <span>{day.plan.double.toLowerCase()}</span> : null}
          {day.note ? <span>~ {day.note}</span> : null}
        </span>
      </span>
      <span className="col-start-2 @2xl:col-start-auto">
        <span className="data flex items-baseline justify-between gap-2 text-[11px]">
          <span className={status.tone}>
            {status.mark} {hasRun ? `${formatKm(actual?.km ?? 0)} km` : status.label}
          </span>
          {hasRun ? (
            <span className="text-muted">
              {actual?.secondsPerKm ? formatPace(actual.secondsPerKm) : '–'}/km · hr {actual?.averageHr ? Math.round(actual.averageHr) : '–'}
            </span>
          ) : null}
        </span>
        <span className="mt-1 block h-1 bg-[#262626]">
          <span className="hud-grow-x block h-1 bg-accent shadow-[0_0_8px_rgba(252,76,2,0.5)]" style={{ width: `${barShare}%` } as CSSProperties} />
        </span>
      </span>
    </li>
  );
}

export function DayList({ week }: { week: ThisWeek }) {
  const maxKm = Math.max(20, ...week.days.map((day) => day.actual?.km ?? 0));
  return (
    <ol className="@container mt-4">
      {week.days.map((day) => (
        <DayRow key={day.plan.date} day={day} maxKm={maxKm} />
      ))}
    </ol>
  );
}
