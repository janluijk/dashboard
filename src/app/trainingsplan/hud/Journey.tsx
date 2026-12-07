import type { CSSProperties } from 'react';
import { formatKm } from '@/lib/stafkaart/card-data';
import type { Journey as JourneyData } from '@/lib/trainingsplan/view';
import { Runner } from './Runner';

export function Journey({ journey, tone = 'loud' }: { journey: JourneyData; tone?: 'loud' | 'calm' }) {
  const progress = journey.progressPct;
  const weekWidth = (7 / journey.totalDays) * 100;
  return (
    <div className={`hud-journey is-${tone}`} style={{ '--progress': `${progress}%` } as CSSProperties}>
      <div className="hud-journey-stage">
        {journey.races.map((race, index) => (
          <div key={race.label} className={`hud-journey-race ${race.isFinish ? 'is-finish' : ''} ${race.isPast ? 'is-past' : ''}`} style={{ left: `${race.pct}%`, '--row': index % 2 } as CSSProperties}>
            <span className={`hud-journey-race-label ${race.isA ? 'text-accent' : 'text-ink'}`}>{race.label}</span>
            <span className="hud-journey-race-line" />
            <span className="hud-journey-race-mark" />
          </div>
        ))}
        <div className="hud-journey-track">
          <div className="hud-journey-fill" />
        </div>
        <Runner className="hud-journey-runner" />
        <ol className="hud-journey-weeks" aria-hidden="true">
          {journey.weeks.map((week) => (
            <li key={`${week.tag}-${week.pct}`} className={week.isCurrent ? 'is-current' : ''} style={{ left: `${week.pct}%`, width: `${Math.min(weekWidth, 100 - week.pct)}%` }}>
              {week.tag}
            </li>
          ))}
        </ol>
      </div>
      <p className="data mt-3 flex flex-wrap justify-between gap-x-6 gap-y-1 text-[11px] text-muted">
        <span>
          Dag <span className="text-ink">{journey.day}</span> van {journey.totalDays}
        </span>
        <span>
          <span className="text-ink">{formatKm(journey.blockKm)}</span> km in het blok · <span className="text-ink">{Math.round(progress)}%</span> naar de marathon
        </span>
      </p>
    </div>
  );
}
