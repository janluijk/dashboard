import type { ReactNode } from 'react';

const STRIDE_SECONDS = 0.72;
const THIGH = [-38, -22, -5, 14, 28, 18, -8, -30];
const KNEE = [8, 22, 18, 28, 70, 105, 95, 40];
const ARM = THIGH.map((angle) => -angle * 0.9);
const ELBOW = ARM.map((angle) => -85 - angle * 0.4);
const HALF = THIGH.length / 2;

const THIGH_LENGTH = 17;
const SHIN_LENGTH = 17;
const UPPER_ARM_LENGTH = 12;
const FOREARM_LENGTH = 11;
const SHOULDER = { x: 5, y: -23 };

function shifted(angles: number[], isOpposite: boolean): number[] {
  return isOpposite ? [...angles.slice(HALF), ...angles.slice(0, HALF)] : angles;
}

function Swing({ angles, isAnimated, children }: { angles: number[]; isAnimated: boolean; children: ReactNode }) {
  if (!isAnimated) {
    return <g transform={`rotate(${angles[1]})`}>{children}</g>;
  }
  const loop = [...angles, angles[0]];
  return (
    <g>
      <animateTransform
        attributeName="transform"
        type="rotate"
        dur={`${STRIDE_SECONDS}s`}
        repeatCount="indefinite"
        calcMode="spline"
        values={loop.map((angle) => `${angle} 0 0`).join(';')}
        keyTimes={loop.map((_, index) => (index / angles.length).toFixed(3)).join(';')}
        keySplines={angles.map(() => '0.45 0 0.55 1').join(';')}
      />
      {children}
    </g>
  );
}

function Leg({ isFar, isAnimated }: { isFar: boolean; isAnimated: boolean }) {
  return (
    <g opacity={isFar ? 0.4 : 1}>
      <Swing angles={shifted(THIGH, isFar)} isAnimated={isAnimated}>
        <line x1={0} y1={0} x2={0} y2={THIGH_LENGTH} />
        <g transform={`translate(0 ${THIGH_LENGTH})`}>
          <Swing angles={shifted(KNEE, isFar)} isAnimated={isAnimated}>
            <line x1={0} y1={0} x2={0} y2={SHIN_LENGTH} />
            <line x1={0} y1={SHIN_LENGTH} x2={5} y2={SHIN_LENGTH + 1} />
          </Swing>
        </g>
      </Swing>
    </g>
  );
}

function Arm({ isFar, isAnimated }: { isFar: boolean; isAnimated: boolean }) {
  return (
    <g transform={`translate(${SHOULDER.x} ${SHOULDER.y})`} opacity={isFar ? 0.4 : 1}>
      <Swing angles={shifted(ARM, isFar)} isAnimated={isAnimated}>
        <line x1={0} y1={0} x2={0} y2={UPPER_ARM_LENGTH} />
        <g transform={`translate(0 ${UPPER_ARM_LENGTH})`}>
          <Swing angles={shifted(ELBOW, isFar)} isAnimated={isAnimated}>
            <line x1={0} y1={0} x2={0} y2={FOREARM_LENGTH} />
          </Swing>
        </g>
      </Swing>
    </g>
  );
}

function Figure({ isAnimated }: { isAnimated: boolean }) {
  return (
    <g stroke="currentColor" strokeWidth={4} strokeLinecap="round" fill="none">
      {isAnimated ? <animateTransform attributeName="transform" type="translate" dur={`${STRIDE_SECONDS}s`} repeatCount="indefinite" values="0 0;0 -2.5;0 0;0 -2.5;0 0" calcMode="spline" keyTimes="0;0.25;0.5;0.75;1" keySplines="0.4 0 0.6 1;0.4 0 0.6 1;0.4 0 0.6 1;0.4 0 0.6 1" /> : null}
      <Arm isFar isAnimated={isAnimated} />
      <Leg isFar isAnimated={isAnimated} />
      <line x1={0} y1={0} x2={SHOULDER.x} y2={SHOULDER.y} strokeWidth={5} />
      <circle cx={8.5} cy={-31.5} r={5.5} fill="currentColor" stroke="none" />
      <Leg isFar={false} isAnimated={isAnimated} />
      <Arm isFar={false} isAnimated={isAnimated} />
    </g>
  );
}

export function Runner({ className = '' }: { className?: string }) {
  return (
    <span className={`hud-runner ${className}`} aria-hidden="true">
      <span className="hud-runner-speed">
        <span />
        <span />
        <span />
      </span>
      <svg viewBox="-34 -40 68 76" className="hud-runner-moving">
        <Figure isAnimated />
      </svg>
      <svg viewBox="-34 -40 68 76" className="hud-runner-still">
        <Figure isAnimated={false} />
      </svg>
    </span>
  );
}
