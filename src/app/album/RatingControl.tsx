'use client';

import { useState, useTransition } from 'react';
import { rateAction } from './actions';

const formatScore = (score: number) => score.toLocaleString('nl-NL', { minimumFractionDigits: 1, maximumFractionDigits: 1 });

export function RatingControl({ pickId, myScore }: { pickId: number; myScore: number | null }) {
  const [score, setScore] = useState(myScore ?? 7);
  const [saved, setSaved] = useState(myScore);
  const [error, setError] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();
  const isDirty = saved !== score;

  function save() {
    startTransition(async () => {
      const result = await rateAction(pickId, score);
      setError(result.error);
      const isSaved = result.error === null;
      if (isSaved) {
        setSaved(score);
      }
    });
  }

  return (
    <div className="border-y-2 border-ink py-4">
      <div className="flex items-baseline justify-between">
        <p className="tracked text-[10px] text-muted">Jouw cijfer</p>
        <p className="data text-4xl text-accent">{formatScore(score)}</p>
      </div>
      <input
        type="range"
        min={0}
        max={10}
        step={0.5}
        value={score}
        onChange={(event) => setScore(Number(event.target.value))}
        className="mt-3 w-full accent-[var(--accent)]"
        aria-label="Cijfer van 0 tot 10"
      />
      <div className="data mt-1 flex justify-between text-[10px] text-muted">
        <span>0</span>
        <span>5</span>
        <span>10</span>
      </div>
      <div className="mt-4 flex items-center justify-between gap-4">
        <p className="data text-xs text-muted">
          {error ?? (saved === null ? 'Nog niet beoordeeld.' : `Opgeslagen: ${formatScore(saved)}`)}
        </p>
        <button
          type="button"
          onClick={save}
          disabled={!isDirty || isPending}
          className="tracked bg-accent px-4 py-2 text-xs text-white transition hover:bg-accent-deep disabled:bg-paper-deep disabled:text-muted"
        >
          {isPending ? 'Bezig' : saved === null ? 'Beoordeel' : 'Wijzig'}
        </button>
      </div>
    </div>
  );
}

export function InlineRating({ pickId, myScore }: { pickId: number; myScore: number | null }) {
  const [value, setValue] = useState(myScore === null ? '' : String(myScore));
  const [isPending, startTransition] = useTransition();
  const [hasError, setHasError] = useState(false);

  function commit() {
    const score = Number(value.replace(',', '.'));
    const isEmpty = value.trim() === '';
    const isUnchanged = score === myScore;
    if (isEmpty || isUnchanged) {
      return;
    }
    startTransition(async () => {
      const result = await rateAction(pickId, score);
      setHasError(result.error !== null);
    });
  }

  return (
    <input
      inputMode="decimal"
      value={value}
      placeholder="–"
      onChange={(event) => setValue(event.target.value)}
      onBlur={commit}
      onKeyDown={(event) => event.key === 'Enter' && event.currentTarget.blur()}
      disabled={isPending}
      className={`data w-12 border-b bg-transparent text-right outline-none focus:border-accent ${hasError ? 'border-accent text-accent' : 'border-rule'}`}
      aria-label="Jouw cijfer"
    />
  );
}
