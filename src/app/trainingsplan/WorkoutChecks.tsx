import type { CheckItem, WorkoutCheck } from '@/lib/trainingsplan/check';

function Chip({ item }: { item: CheckItem }) {
  const isWarn = item.tone === 'warn';
  const tone = isWarn ? 'bg-accent/15 text-accent' : item.tone === 'ok' ? 'bg-surface-strong text-ink' : 'bg-surface text-muted';
  const mark = isWarn ? '!' : item.tone === 'ok' ? '✓' : '·';
  return (
    <span className={`data rounded-full px-2.5 py-0.5 text-[11px] ${tone}`} title={item.target ? `doel ${item.target}` : undefined}>
      <span className={isWarn ? '' : 'text-accent'}>{mark}</span> {item.value}
      {isWarn && item.target ? <span className="text-muted"> / {item.target}</span> : null}
    </span>
  );
}

function StatusDot({ check }: { check: WorkoutCheck }) {
  const hasWarning = check.items.some((item) => item.tone === 'warn');
  if (check.verdict) {
    return <span className={`block h-2.5 w-2.5 rounded-full ${check.verdict.isGood ? 'bg-accent' : 'border border-muted'}`} aria-label={check.verdict.isGood ? 'goed genoeg' : 'niet goed'} />;
  }
  if (check.status === 'done') {
    return <span className={`block h-2.5 w-2.5 rounded-full ${hasWarning ? 'border border-accent bg-accent/30' : 'bg-accent'}`} aria-label={hasWarning ? 'gedaan, met punten' : 'gedaan'} />;
  }
  return <span className={`block h-2.5 w-2.5 rounded-full ${check.status === 'missed' ? 'bg-rule' : 'border border-rule'}`} aria-label={check.status === 'missed' ? 'niet gedaan' : 'open'} />;
}

export function WorkoutChecks({ checks }: { checks: WorkoutCheck[] }) {
  const hasChecks = checks.length > 0;
  if (!hasChecks) {
    return null;
  }
  return (
    <section aria-labelledby="week-checks">
      <p id="week-checks" className="tracked text-[10px] text-muted">
        Afvinken
      </p>
      <ol className="mt-4 space-y-2">
        {[...checks].reverse().map((check, index) => (
          <li
            key={check.id}
            className="fx-rise flex items-start gap-3 rounded-2xl border border-line bg-surface px-4 py-3"
            style={{ '--delay': `${index * 40}ms` } as React.CSSProperties}
          >
            <span className="data w-10 shrink-0 pt-0.5 text-xs text-muted">{check.dayLabel}</span>
            <span className="pt-1.5">
              <StatusDot check={check} />
            </span>
            <div className="min-w-0 flex-1">
              <p className={`truncate text-sm ${check.status === 'done' ? 'text-ink' : 'text-muted'}`}>{check.name}</p>
              {check.items.length > 0 ? (
                <div className="mt-2 flex flex-wrap gap-1.5">
                  {check.items.map((item) => (
                    <Chip key={item.key} item={item} />
                  ))}
                </div>
              ) : null}
              {check.verdict ? (
                <p className={`data mt-1.5 text-[11px] ${check.verdict.isGood ? 'text-ink' : 'text-muted'}`}>
                  {check.verdict.isGood ? '✓' : '~'} {check.verdict.note}
                </p>
              ) : check.status === 'missed' && check.items.length === 0 ? (
                <p className="data mt-1 text-[11px] text-muted">niet gedaan</p>
              ) : null}
            </div>
          </li>
        ))}
      </ol>
    </section>
  );
}
