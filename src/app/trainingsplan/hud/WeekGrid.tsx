import type { SessionStatus, WeekCard, WeekCardState } from '@/lib/trainingsplan/view';
import { Reveal } from './Reveal';

const STATE_BADGE: Record<WeekCardState, string | null> = {
  past: 'Klaar',
  current: 'Nu',
  next: 'Volgende',
  future: null,
};

const STATUS_MARK: Record<SessionStatus, { mark: string; tone: string }> = {
  done: { mark: '✓', tone: 'text-ink' },
  missed: { mark: '✕', tone: 'text-muted' },
  today: { mark: '●', tone: 'text-accent' },
  upcoming: { mark: '', tone: 'text-muted' },
};

function formatKm(km: number): string {
  return km.toFixed(1).replace('.', ',');
}

function StrengthPips({ count, target }: { count: number | null; target: number }) {
  const filled = count ?? 0;
  const isMet = filled >= target;
  return (
    <div className="flex items-center gap-2" aria-label={`Kracht ${count ?? 0} van ${target}`}>
      <span className="hud-label">Kracht</span>
      <span className="flex gap-1">
        {Array.from({ length: Math.max(target, filled) }, (_, index) => (
          <span key={index} className={`inline-block h-2.5 w-2.5 ${index < filled ? 'bg-accent shadow-[0_0_8px_rgba(252,76,2,0.6)]' : 'border border-muted'}`} />
        ))}
      </span>
      <span className={`data text-[11px] ${isMet ? 'text-ink' : 'text-muted'}`}>{count === null ? `–/${target}` : `${count}/${target}`}</span>
    </div>
  );
}

function KmMeter({ actual, planned, maxKm }: { actual: number | null; planned: number; maxKm: number }) {
  const plannedLeft = (planned / maxKm) * 100;
  const actualWidth = actual === null ? 0 : Math.min(100, (actual / maxKm) * 100);
  return (
    <div className="relative mt-2 h-1.5 bg-[#262626]">
      <div className="h-1.5 bg-[rgba(233,233,228,0.12)]" style={{ width: `${plannedLeft}%` }} />
      <div className="absolute left-0 top-0 h-1.5 bg-accent shadow-[0_0_10px_rgba(252,76,2,0.5)]" style={{ width: `${actualWidth}%` }} />
      <div className="absolute top-[-4px] h-[14px] w-[2px] bg-ink" style={{ left: `${plannedLeft}%` }} />
    </div>
  );
}

function Card({ week, strengthTarget, maxKm }: { week: WeekCard; strengthTarget: number; maxKm: number }) {
  const isLit = week.state === 'current' || week.state === 'next';
  const badge = STATE_BADGE[week.state];
  const isPast = week.state === 'past';
  return (
    <article className={`hud-panel flex h-full flex-col p-4 ${isLit ? 'hud-lit' : ''} ${isPast ? 'opacity-80' : ''}`}>
      {isLit ? <span className="hud-lit-sweep" aria-hidden="true" /> : null}
      <header className="flex items-start justify-between gap-2">
        <div>
          <p className="hud-label">Week</p>
          <p className={`hud-figure mt-1 text-4xl ${isLit ? 'hud-glow-text text-accent' : 'text-ink'}`}>{String(week.number).padStart(2, '0')}</p>
        </div>
        <div className="text-right">
          {badge ? (
            <span className={`tracked inline-flex items-center gap-1.5 border px-1.5 py-0.5 text-[9px] ${isLit ? 'border-accent text-accent' : 'border-rule text-muted'}`}>
              {isLit ? <span className="hud-dot" /> : null}
              {badge}
            </span>
          ) : null}
          <p className="data mt-2 text-[11px] text-muted">{week.rangeLabel}</p>
        </div>
      </header>
      <div className="mt-4">
        <p className="data flex items-baseline justify-between text-sm">
          <span>
            <span className="text-ink">{week.actualKm === null ? '–' : formatKm(week.actualKm)}</span>
            <span className="text-muted">
              {' '}
              / {week.isApproximate ? '~' : ''}
              {week.plannedKm} km
            </span>
          </span>
        </p>
        <KmMeter actual={week.actualKm} planned={week.plannedKm} maxKm={maxKm} />
      </div>
      <ul className="mt-4 flex-1 space-y-2.5 border-t border-rule pt-3">
        {week.sessions.map((session) => {
          const status = STATUS_MARK[session.status];
          return (
            <li key={session.day} className="grid grid-cols-[1.75rem_1fr] gap-x-2">
              <span className={`data pt-[2px] text-[11px] uppercase ${session.isRace ? 'text-accent' : 'text-muted'}`}>
                {session.isRace ? '◆' : ''}
                {session.day}
              </span>
              <div>
                <p className={`text-[15px] leading-snug ${session.isRace ? 'text-accent' : 'text-ink'}`}>{session.text}</p>
                {session.result ? (
                  <p className="data mt-0.5 text-[11px] text-muted">
                    <span className={status.tone}>{status.mark}</span> {session.result}
                  </p>
                ) : session.status === 'missed' || session.status === 'today' ? (
                  <p className={`data mt-0.5 text-[11px] ${status.tone}`}>
                    {status.mark} {session.status === 'missed' ? 'niet gelopen' : 'vandaag'}
                  </p>
                ) : null}
              </div>
            </li>
          );
        })}
      </ul>
      <div className="mt-4 border-t border-rule pt-3">
        <StrengthPips count={week.strengthCount} target={strengthTarget} />
      </div>
    </article>
  );
}

export function WeekGrid({ weeks, strengthTarget, outlook }: { weeks: WeekCard[]; strengthTarget: number; outlook: string }) {
  const maxKm = Math.max(...weeks.map((week) => Math.max(week.plannedKm, week.actualKm ?? 0))) * 1.08;
  return (
    <div className="@container">
      <div className="grid gap-4 @2xl:grid-cols-2 @4xl:grid-cols-3 @6xl:grid-cols-4">
        {weeks.map((week, index) => (
          <Reveal key={week.number} stagger={index % 4} className="h-full">
            <Card week={week} strengthTarget={strengthTarget} maxKm={maxKm} />
          </Reveal>
        ))}
        <Reveal className="col-span-full" stagger={1}>
          <article className="hud-panel flex flex-col gap-3 p-5 sm:flex-row sm:items-center sm:gap-6">
            <div className="shrink-0">
              <p className="hud-label">Week 13 →</p>
              <p className="hud-figure mt-1 text-3xl text-accent">Daarna</p>
            </div>
            <p className="text-lg leading-snug text-ink">{outlook}</p>
          </article>
        </Reveal>
      </div>
    </div>
  );
}
