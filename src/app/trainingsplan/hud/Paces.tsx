import type { CSSProperties } from 'react';
import { formatPace } from '@/lib/stafkaart/card-data';
import type { PaceRung, RhythmDay, RhythmKind } from '@/lib/trainingsplan/view';

const TICK_SECONDS = 10;

function domainOf(rungs: PaceRung[]): { fast: number; slow: number } {
  const seconds = rungs.flatMap((rung) => rung.marks.flatMap((mark) => [mark.from, mark.to]));
  const fast = Math.floor((Math.min(...seconds) - 10) / TICK_SECONDS) * TICK_SECONDS;
  const slow = Math.ceil((Math.max(...seconds) + 10) / TICK_SECONDS) * TICK_SECONDS;
  return { fast, slow };
}

export function PaceLadder({ rungs }: { rungs: PaceRung[] }) {
  const { fast, slow } = domainOf(rungs);
  const span = slow - fast;
  const share = (seconds: number) => ((slow - seconds) / span) * 100;
  const ticks = Array.from({ length: span / TICK_SECONDS + 1 }, (_, index) => slow - index * TICK_SECONDS);
  return (
    <div className="hud-ladder" role="list" aria-label="Tempo's van rustig naar snel">
      <div className="hud-ladder-row is-axis" aria-hidden="true">
        <span />
        <span className="hud-ladder-track">
          {ticks.map((tick, index) => (
            <span key={tick} className={`hud-ladder-tick ${index % 2 === 1 ? 'is-minor' : ''}`} style={{ left: `${share(tick)}%` }}>
              <span>{formatPace(tick)}</span>
            </span>
          ))}
        </span>
        <span className="hud-label text-right">sneller →</span>
      </div>
      {rungs.map((rung, index) => (
        <div key={rung.label} className="hud-ladder-row" role="listitem" aria-label={`${rung.label}: ${rung.text} per km`}>
          <span className="hud-ladder-label">{rung.label}</span>
          <span className="hud-ladder-track">
            <span className="hud-ladder-rail" />
            {rung.marks.map((mark) => {
              const isPoint = mark.to - mark.from < 2;
              const isSecondary = rung.marks.length > 1 && mark.note !== '' && !/doel/i.test(mark.note);
              const style = { '--i': index, left: `${share(mark.to)}%`, width: isPoint ? undefined : `${share(mark.from) - share(mark.to)}%` } as CSSProperties;
              return (
                <span key={`${mark.from}-${mark.to}`} className={`hud-ladder-mark ${isPoint ? 'is-point' : 'hud-grow-x'} ${isSecondary ? 'is-secondary' : ''}`} style={style} title={mark.note || undefined}>
                  {mark.note ? <span className="hud-ladder-note">{mark.note}</span> : null}
                </span>
              );
            })}
          </span>
          <span className="hud-ladder-value">{rung.marks.map((mark) => (mark.to - mark.from < 2 ? formatPace(mark.from) : `${formatPace(mark.from)}–${formatPace(mark.to)}`)).join(' · ')}</span>
        </div>
      ))}
    </div>
  );
}

const RHYTHM_LABEL: Record<RhythmKind, string> = { easy: 'rustig', quality: 'kwaliteit', long: 'lang' };

export function WeekRhythm({ days }: { days: RhythmDay[] }) {
  return (
    <div>
      <ol className="hud-rhythm" aria-label="Vaste week">
        {days.map((day, index) => (
          <li key={day.day} className={`hud-rhythm-day is-${day.kind}`} title={day.text} style={{ '--i': index } as CSSProperties}>
            <span className="hud-rhythm-bar hud-grow-x" style={{ '--i': index } as CSSProperties} />
            <span className="data text-sm uppercase text-ink">{day.day}</span>
            <span className="hud-rhythm-short">{day.short}</span>
          </li>
        ))}
      </ol>
      <p className="data mt-5 flex flex-wrap gap-x-5 gap-y-2 text-[11px] text-muted">
        {(Object.keys(RHYTHM_LABEL) as RhythmKind[]).map((kind) => (
          <span key={kind} className="flex items-center gap-2">
            <span className={`hud-rhythm-key is-${kind}`} />
            {RHYTHM_LABEL[kind]}
          </span>
        ))}
      </p>
    </div>
  );
}
