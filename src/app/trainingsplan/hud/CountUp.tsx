'use client';

import { useEffect, useState } from 'react';
import { useInView, useReducedMotion } from './hooks';

const DURATION_MS = 1600;

export function formatDecimal(value: number, digits: number): string {
  return value.toFixed(digits).replace('.', ',');
}

function easeOutExpo(progress: number): number {
  return progress >= 1 ? 1 : 1 - Math.pow(2, -10 * progress);
}

export function CountUp({ value, digits = 0, className = '' }: { value: number; digits?: number; className?: string }) {
  const [ref, isInView] = useInView<HTMLSpanElement>();
  const isReduced = useReducedMotion();
  const [progress, setProgress] = useState(0);
  const isAnimating = isInView && !isReduced;

  useEffect(() => {
    if (!isAnimating) {
      return;
    }
    const startedAt = performance.now();
    let frame = 0;
    const step = (now: number) => {
      const next = Math.min(1, (now - startedAt) / DURATION_MS);
      setProgress(next);
      if (next < 1) {
        frame = requestAnimationFrame(step);
      }
    };
    frame = requestAnimationFrame(step);
    return () => cancelAnimationFrame(frame);
  }, [isAnimating]);

  const shown = isAnimating ? value * easeOutExpo(progress) : value;
  return (
    <span ref={ref} className={className} aria-label={formatDecimal(value, digits)}>
      <span aria-hidden="true">{formatDecimal(shown, digits)}</span>
    </span>
  );
}
