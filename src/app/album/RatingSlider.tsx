'use client';

import { useState, useTransition } from 'react';
import { rateAction } from './actions';

const scoreText = (score: number) => score.toLocaleString('nl-NL', { minimumFractionDigits: 1, maximumFractionDigits: 1 });

export function RatingSlider({ pickId, myScore }: { pickId: number; myScore: number | null }) {
  const [score, setScore] = useState(myScore ?? 5);
  const [saved, setSaved] = useState(myScore);
  const [error, setError] = useState<string | null>(null);
  const [isSaving, startTransition] = useTransition();
  const isTouched = saved !== null || score !== 5;

  function commit() {
    const isUnchanged = score === saved;
    if (isUnchanged) {
      return;
    }
    startTransition(async () => {
      const result = await rateAction(pickId, score);
      setError(result.error);
      const isSaved = result.error === null;
      if (isSaved) {
        setSaved(score);
      }
    });
  }

  const status = error ?? (isSaving ? 'opslaan…' : saved === null ? 'sleep om te stemmen' : saved === score ? 'opgeslagen ✓' : '');

  return (
    <div className="rounded-3xl border border-white/10 bg-white/[0.03] p-5">
      <div className="flex items-baseline justify-between">
        <span className="text-sm text-muted">Jij</span>
        <span className={`data text-5xl tabular-nums transition-colors ${isTouched ? 'text-accent' : 'text-muted'}`}>{scoreText(score)}</span>
      </div>
      <input
        type="range"
        min={0}
        max={10}
        step={0.5}
        value={score}
        onChange={(event) => setScore(Number(event.target.value))}
        onPointerUp={commit}
        onKeyUp={commit}
        onBlur={commit}
        style={{ '--fill': `${score * 10}%` } as React.CSSProperties}
        className="score-range mt-4"
        aria-label="Jouw cijfer"
      />
      <p className={`mt-3 h-4 text-xs ${error ? 'text-accent' : 'text-muted'}`}>{status}</p>
    </div>
  );
}
