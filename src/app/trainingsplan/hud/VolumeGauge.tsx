'use client';

import { CountUp, formatDecimal } from './CountUp';

const SIZE = 260;
const CENTER = SIZE / 2;
const RADIUS = 104;
const SWEEP = 270;
const SCALE_MAX_KM = 150;
const TICK_STEP_KM = 10;
const LABEL_STEP_KM = 50;

type GaugeProps = {
  km: number;
  planKm: number | null;
  planLabel: string;
  weekLabel: string;
  longestKm: number;
  runCount: number;
  recentAverageKm: number | null;
};

function angleFor(km: number): number {
  return -SWEEP / 2 + (Math.min(km, SCALE_MAX_KM) / SCALE_MAX_KM) * SWEEP;
}

function pointAt(angle: number, radius: number): [number, number] {
  const radians = (angle * Math.PI) / 180;
  const round = (value: number) => Math.round(value * 100) / 100;
  return [round(CENTER + radius * Math.sin(radians)), round(CENTER - radius * Math.cos(radians))];
}

function arcPath(fromKm: number, toKm: number, radius: number): string {
  const from = angleFor(fromKm);
  const to = angleFor(toKm);
  const [x0, y0] = pointAt(from, radius);
  const [x1, y1] = pointAt(to, radius);
  const isLarge = to - from > 180 ? 1 : 0;
  return `M ${x0.toFixed(2)} ${y0.toFixed(2)} A ${radius} ${radius} 0 ${isLarge} 1 ${x1.toFixed(2)} ${y1.toFixed(2)}`;
}

function Ticks() {
  const values = Array.from({ length: SCALE_MAX_KM / TICK_STEP_KM + 1 }, (_, index) => index * TICK_STEP_KM);
  return (
    <g>
      {values.map((value) => {
        const isMajor = value % LABEL_STEP_KM === 0;
        const angle = angleFor(value);
        const [x0, y0] = pointAt(angle, RADIUS + 9);
        const [x1, y1] = pointAt(angle, RADIUS + (isMajor ? 17 : 13));
        const [lx, ly] = pointAt(angle, RADIUS + 27);
        return (
          <g key={value}>
            <line x1={x0} y1={y0} x2={x1} y2={y1} stroke={isMajor ? 'var(--muted)' : 'var(--hud-axis)'} strokeWidth={1} />
            {isMajor ? (
              <text x={lx} y={ly} textAnchor="middle" dominantBaseline="middle" fill="var(--muted)" fontSize={9} className="data">
                {value}
              </text>
            ) : null}
          </g>
        );
      })}
    </g>
  );
}

export function VolumeGauge({ km, planKm, planLabel, weekLabel, longestKm, runCount, recentAverageKm }: GaugeProps) {
  const planAngle = planKm === null ? null : angleFor(planKm);
  const planInner = planAngle === null ? null : pointAt(planAngle, RADIUS - 14);
  const planOuter = planAngle === null ? null : pointAt(planAngle, RADIUS + 8);
  const planText = planAngle === null ? null : pointAt(planAngle, RADIUS - 26);
  const hasDistance = km > 0.05;
  return (
    <div>
      <div className="relative mx-auto w-full max-w-[300px]">
        <svg viewBox={`-20 -14 ${SIZE + 40} ${SIZE + 10}`} className="w-full overflow-visible" role="img" aria-label={`${formatDecimal(km, 1)} km deze week${planKm ? `, ${planLabel} ${planKm} km` : ''}`}>
          <defs>
            <filter id="gauge-glow" x="-30%" y="-30%" width="160%" height="160%">
              <feGaussianBlur stdDeviation="4" result="blur" />
              <feMerge>
                <feMergeNode in="blur" />
                <feMergeNode in="SourceGraphic" />
              </feMerge>
            </filter>
          </defs>
          <Ticks />
          <path d={arcPath(0, SCALE_MAX_KM, RADIUS)} fill="none" stroke="#262626" strokeWidth={10} strokeLinecap="round" />
          <path d={arcPath(0, SCALE_MAX_KM, RADIUS - 16)} fill="none" stroke="var(--hud-hair)" strokeWidth={1} />
          {hasDistance ? (
            <path
              d={arcPath(0, Math.max(km, 0.5), RADIUS)}
              pathLength={1}
              fill="none"
              stroke="var(--accent)"
              strokeWidth={10}
              strokeLinecap="round"
              filter="url(#gauge-glow)"
              className="hud-draw"
            />
          ) : null}
          {planInner && planOuter && planText ? (
            <g>
              <line x1={planInner[0]} y1={planInner[1]} x2={planOuter[0]} y2={planOuter[1]} stroke="var(--ink)" strokeWidth={2} />
              <text x={planText[0]} y={planText[1]} textAnchor="middle" dominantBaseline="middle" fill="var(--ink)" fontSize={10} className="data">
                {planKm}
              </text>
            </g>
          ) : null}
        </svg>
        <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center pt-2">
          <span className="hud-label">Deze week</span>
          <CountUp value={km} digits={1} className="hud-figure hud-glow-text mt-2 text-6xl text-ink" />
          <span className="hud-label mt-2">km · {weekLabel}</span>
        </div>
      </div>
      <dl className="mt-6 grid grid-cols-3 border-t border-rule pt-5 text-center">
        <div>
          <dt className="hud-label">Langste</dt>
          <dd className="data mt-1 text-sm">{formatDecimal(longestKm, 1)}</dd>
        </div>
        <div>
          <dt className="hud-label">Runs</dt>
          <dd className="data mt-1 text-sm">{runCount}</dd>
        </div>
        <div>
          <dt className="hud-label">Gem. 4 wk</dt>
          <dd className="data mt-1 text-sm">{recentAverageKm === null ? '–' : formatDecimal(recentAverageKm, 0)}</dd>
        </div>
      </dl>
    </div>
  );
}
