import type { CardData } from './card-data';
import { formatPace } from './card-data';

export const CARD_WIDTH = 1080;
export const CARD_HEIGHT = 1350;

const SAND = '#ebe2cc';
const CONTOUR = '#b9946a';
const FOREST = '#1f3a2c';
const TRAIL = '#e4592a';

const PROFILE_WIDTH = 880;
const PROFILE_HEIGHT = 380;
const GROUND = 330;
const TOP = 70;

function seededRandom(seed: number): () => number {
  let state = seed;
  return () => {
    state = (state * 16807) % 2147483647;
    return state / 2147483647;
  };
}

function contourPaths(): string[] {
  const random = seededRandom(48271);
  const centers: [number, number][] = [
    [900, 230],
    [120, 1250],
  ];
  const paths: string[] = [];
  for (const [cx, cy] of centers) {
    const phase = random() * 6;
    for (let r = 40; r < 560; r += 30) {
      let d = '';
      for (let a = 0; a <= 72; a++) {
        const t = (a / 72) * Math.PI * 2;
        const rr = r * (1 + 0.16 * Math.sin(3 * t + phase + r / 90) + 0.09 * Math.cos(5 * t - phase));
        d += `${a ? 'L' : 'M'}${(cx + Math.cos(t) * rr * 1.25).toFixed(1)},${(cy + Math.sin(t) * rr).toFixed(1)}`;
      }
      paths.push(`${d}Z`);
    }
  }
  return paths;
}

type Peak = { x: number; y: number; pace: string; isBest: boolean };

function profileGeometry(data: CardData) {
  const totalKm = data.segments.reduce((sum, s) => sum + s.km, 0);
  const paces = data.segments.map((s) => s.paceS);
  const slow = Math.max(...paces) + 15;
  const fast = Math.min(...paces) - 5;
  const range = Math.max(slow - fast, 1);
  const points: [number, number][] = [];
  const peaks: Peak[] = [];
  let x = 0;
  data.segments.forEach((segment, index) => {
    const width = (segment.km / totalKm) * PROFILE_WIDTH;
    const y = GROUND - ((slow - segment.paceS) / range) * (GROUND - TOP);
    points.push([x + width * 0.15, y], [x + width * 0.85, y]);
    const isLabelled = data.labelled.includes(index);
    if (isLabelled) {
      peaks.push({ x: x + width / 2, y, pace: formatPace(segment.paceS), isBest: index === data.bestIndex });
    }
    x += width;
  });
  const line = points.map(([px, py]) => `${px.toFixed(1)},${py.toFixed(1)}`).join(' L');
  return { line, peaks };
}

function titleSize(title: string): number {
  const isShort = title.length <= 9;
  if (isShort) {
    return 170;
  }
  const isMedium = title.length <= 13;
  if (isMedium) {
    return 124;
  }
  return 92;
}

function Title({ title }: { title: string }) {
  const parts = title.split('×');
  return (
    <div style={{ display: 'flex', fontFamily: 'Young Serif', fontSize: titleSize(title), lineHeight: 0.95, marginTop: 26, letterSpacing: -2 }}>
      {parts.map((part, i) => (
        <div key={i} style={{ display: 'flex' }}>
          {i > 0 && <span style={{ color: TRAIL, margin: '0 6px' }}>×</span>}
          <span>{part.trim()}</span>
        </div>
      ))}
    </div>
  );
}

export function Card({ data }: { data: CardData }) {
  const { line, peaks } = profileGeometry(data);
  return (
    <div style={{ width: CARD_WIDTH, height: CARD_HEIGHT, display: 'flex', position: 'relative', background: SAND, color: FOREST, fontFamily: 'Overpass Mono' }}>
      <svg width={CARD_WIDTH} height={CARD_HEIGHT} style={{ position: 'absolute', left: 0, top: 0 }}>
        {contourPaths().map((d, i) => (
          <path key={i} d={d} fill="none" stroke={CONTOUR} strokeWidth={1.2} strokeOpacity={0.32} />
        ))}
      </svg>
      <div style={{ position: 'absolute', left: 40, top: 40, right: 40, bottom: 40, border: `2px solid ${FOREST}`, display: 'flex' }} />
      <div style={{ position: 'absolute', left: 100, top: 100, right: 100, bottom: 100, display: 'flex', flexDirection: 'column' }}>
        <div style={{ display: 'flex', fontSize: 20, fontWeight: 700, letterSpacing: 3.2, textTransform: 'uppercase' }}>{data.dateLabel}</div>
        <Title title={data.title} />
        <div style={{ display: 'flex', flex: 1 }} />
        <div style={{ display: 'flex', position: 'relative', width: PROFILE_WIDTH, height: PROFILE_HEIGHT }}>
          <svg width={PROFILE_WIDTH} height={PROFILE_HEIGHT} style={{ position: 'absolute', left: 0, top: 0 }}>
            <defs>
              <pattern id="hatch" width={10} height={10} patternUnits="userSpaceOnUse" patternTransform="rotate(45)">
                <line x1={0} y1={0} x2={0} y2={10} stroke={FOREST} strokeWidth={2} strokeOpacity={0.28} />
              </pattern>
            </defs>
            <path d={`M0,${GROUND} L${line} L${PROFILE_WIDTH},${GROUND} Z`} fill="url(#hatch)" />
            <path d={`M${line}`} fill="none" stroke={FOREST} strokeWidth={3.5} strokeLinejoin="round" />
            <line x1={0} x2={PROFILE_WIDTH} y1={GROUND} y2={GROUND} stroke={FOREST} strokeWidth={2} />
            {peaks.map((peak, i) => (
              <path key={i} d={`M${peak.x - 9},${peak.y - 20} L${peak.x},${peak.y - 36} L${peak.x + 9},${peak.y - 20} Z`} fill={peak.isBest ? TRAIL : FOREST} />
            ))}
          </svg>
          {peaks.map((peak, i) => (
            <div
              key={i}
              style={{ position: 'absolute', left: peak.x - 60, top: peak.y - 70, width: 120, display: 'flex', justifyContent: 'center', fontSize: 21, fontWeight: 700, color: peak.isBest ? TRAIL : FOREST }}
            >
              {peak.pace}
            </div>
          ))}
        </div>
        <div style={{ display: 'flex', justifyContent: 'space-between', borderTop: `2px solid ${FOREST}`, paddingTop: 22, marginTop: 28 }}>
          {data.stats.map((stat) => (
            <div key={stat.label} style={{ display: 'flex', flexDirection: 'column' }}>
              <span style={{ fontSize: 40, fontWeight: 700, color: stat.isAccent ? TRAIL : FOREST }}>{stat.value}</span>
              <span style={{ fontSize: 17, letterSpacing: 2.4, textTransform: 'uppercase', marginTop: 4 }}>{stat.label}</span>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
