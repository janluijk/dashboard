'use client';

import { useEffect, useState } from 'react';

const SECOND_MS = 1000;

const SCALES = {
  large: 'text-[2.6rem] sm:text-6xl lg:text-7xl',
  medium: 'text-[2.1rem] sm:text-5xl',
  fluid: 'text-[clamp(2rem,11.5cqi,4.75rem)]',
  small: 'text-[1.6rem] sm:text-[2rem]',
};

type CountdownProps = {
  targetMs: number;
  nowMs: number;
  size: keyof typeof SCALES;
  tone?: 'hud' | 'calm';
};

function split(remainingMs: number) {
  const totalSeconds = Math.max(0, Math.floor(remainingMs / SECOND_MS));
  return {
    days: Math.floor(totalSeconds / 86_400),
    hours: Math.floor((totalSeconds % 86_400) / 3600),
    minutes: Math.floor((totalSeconds % 3600) / 60),
    seconds: totalSeconds % 60,
  };
}

function Cell({ value, unit, digits, isTicking }: { value: number; unit: string; digits: number; isTicking?: boolean }) {
  const text = String(value).padStart(digits, '0');
  return (
    <span className="inline-flex flex-col items-start">
      <span key={isTicking ? text : undefined} className={isTicking ? 'hud-tick' : ''}>
        {text}
      </span>
      <span className="hud-label mt-2 text-[9px]">{unit}</span>
    </span>
  );
}

export function Countdown({ targetMs, nowMs, size, tone = 'hud' }: CountdownProps) {
  const [now, setNow] = useState(nowMs);
  useEffect(() => {
    const timer = window.setInterval(() => setNow(Date.now()), SECOND_MS);
    return () => window.clearInterval(timer);
  }, []);
  const parts = split(targetMs - now);
  const scale = SCALES[size];
  const isCalm = tone === 'calm';
  const separator = <span className="self-start text-rule">:</span>;
  return (
    <div
      className={`flex items-start ${isCalm ? 'zen-figure gap-2' : 'hud-figure gap-2 sm:gap-3'} ${scale}`}
      role="timer"
      aria-label={`${parts.days} dagen, ${parts.hours} uur, ${parts.minutes} minuten`}
    >
      <span className={isCalm ? 'text-accent' : 'hud-glow-text text-accent'}>
        <Cell value={parts.days} unit="dagen" digits={2} />
      </span>
      {separator}
      <Cell value={parts.hours} unit="uur" digits={2} />
      {separator}
      <Cell value={parts.minutes} unit="min" digits={2} />
      {separator}
      <span className="text-muted">
        <Cell value={parts.seconds} unit="sec" digits={2} isTicking />
      </span>
    </div>
  );
}
