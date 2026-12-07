import { cookies } from 'next/headers';
import Link from 'next/link';
import type { CSSProperties, ReactNode } from 'react';
import { formatKm, formatPace } from '@/lib/stafkaart/card-data';
import { fetchActivities, fetchWellness, isIntervalsConfigured, type IcuActivity, type IcuWellness } from '@/lib/trainingsplan/intervals';
import { BLOCK_START, LTHR, OUTLOOK, PACES_SOURCE, PLAN, STRENGTH_DAYS, STRENGTH_ROUTINE, STRENGTH_TARGET, WEEK_TEMPLATE } from '@/lib/trainingsplan/plan';
import { RECOVERY_SIGNAL } from '@/lib/trainingsplan/nutrition';
import { addDays, blockEnd, groupByWeek, isRun, marathon, todayInAmsterdam } from '@/lib/trainingsplan/summary';
import {
  buildLoopIndex,
  LOOP_EASY_HR,
  LOOP_FAST_PART_SECONDS_PER_KM,
  LOOP_GAP_DAYS,
  LOOP_HISTORY_DAYS,
  LOOP_MAX_KM,
  LOOP_MIN_KM,
  LOOP_REFERENCE_HR,
  LOOP_WINDOW,
  loopDeltaText,
  type LoopIndex,
} from '@/lib/trainingsplan/loop';
import { buildThisWeek, buildToday, DINNER_BY_WEEKDAY, strengthSlots } from '@/lib/trainingsplan/today';
import {
  buildHero,
  buildKeySessions,
  buildPaceLadder,
  buildTelemetry,
  buildVolume,
  buildWeekCards,
  buildWeekRhythm,
  formatDate,
  LEAD_IN_WEEKS,
  WELLNESS_DAYS,
  weekdayIndex,
  type CountdownRace,
  type HeroData,
  type KeySessionView,
  type TelemetryWeek,
  type VolumeWeek,
} from '@/lib/trainingsplan/view';
import { BlockTimeline, HEAT_HIGH_KM, HEAT_LOW_KM } from './hud/BlockTimeline';
import { Countdown } from './hud/Countdown';
import { CountUp } from './hud/CountUp';
import { Disclosure } from './hud/Disclosure';
import { Estimate, InfoTip } from './hud/InfoTip';
import { LapChart, type LapScale } from './hud/LapChart';
import { LoopChart } from './hud/LoopChart';
import { NutritionContent, SleepRules } from './hud/Nutrition';
import { PaceLadder, WeekRhythm } from './hud/Paces';
import { Reveal } from './hud/Reveal';
import { ScrollProgress } from './hud/ScrollProgress';
import { SideNav, TabBar } from './hud/SectionNav';
import { StrengthDays, StrengthRings, StrengthRoutine, type StrengthWeek } from './hud/Strength';
import { Telemetry } from './hud/Telemetry';
import { DayList } from './hud/ThisWeek';
import { TodayPanels } from './hud/Today';
import { VolumeChart } from './hud/VolumeChart';
import { ViewToggle } from './hud/ViewToggle';
import { VolumeGauge } from './hud/VolumeGauge';
import { WeekBars } from './hud/WeekBars';
import { WeekGrid } from './hud/WeekGrid';
import { SECTIONS, sectionById } from './sections';
import { DEFAULT_VIEW_MODE, parseViewMode, VIEW_COOKIE, type ViewMode, type ViewParam } from './view-mode';
import { ZenView } from './ZenView';
import './hud.css';

const PACE_STEP_SECONDS = 30;
const SLOWEST_PACE_CAP = 390;
const RECENT_KEY_SESSION_DAYS = 7;
const QUALITY_NOTE = 'Elke kwaliteitssessie begint met 3–5 km rustig inlopen en is progressief. Donderdag met de groep op drempeltempo, niet sneller. Dagen boven 13 km als double.';

export type ShareInfo = { untilLabel: string };

function formatNumber(value: number | null, digits = 0): string {
  const isMissing = value === null || Number.isNaN(value);
  if (isMissing) {
    return '–';
  }
  return value.toFixed(digits).replace('.', ',');
}

type ChapterProps = {
  id: string;
  kicker?: ReactNode;
  figure?: ReactNode;
  figureLabel?: ReactNode;
  children: ReactNode;
};

function Chapter({ id, kicker, figure, figureLabel, children }: ChapterProps) {
  const spec = sectionById(id);
  const hasFigure = figure !== undefined;
  return (
    <section id={spec.id} tabIndex={-1} aria-labelledby={`${spec.id}-title`} className="hud-section hud-scrolly hud-chapter-section">
      <header className="hud-chapter">
        <span className="hud-chapter-ghost" aria-hidden="true">
          {spec.index}
        </span>
        <div className="hud-chapter-text">
          <p className="hud-chapter-index">
            <span>{spec.index}</span>
            <span className="hud-chapter-rule" />
          </p>
          <h2 id={`${spec.id}-title`} className="hud-chapter-title">
            {spec.label}
          </h2>
          {kicker ? <p className="hud-chapter-kicker">{kicker}</p> : null}
        </div>
        {hasFigure ? (
          <div className="hud-chapter-figure">
            <span className="hud-chapter-number">{figure}</span>
            {figureLabel ? <span className="hud-chapter-figure-label">{figureLabel}</span> : null}
          </div>
        ) : null}
      </header>
      <div className="hud-chapter-body">{children}</div>
    </section>
  );
}

function Panel({ children, className = '' }: { children: ReactNode; className?: string }) {
  return <div className={`hud-panel @container p-6 sm:p-10 ${className}`}>{children}</div>;
}

function PanelHead({ label, children }: { label: ReactNode; children?: ReactNode }) {
  return (
    <div className="flex flex-wrap items-center justify-between gap-x-6 gap-y-3">
      <p className="hud-label flex items-center gap-3 text-accent">{label}</p>
      {children}
    </div>
  );
}

function RaceClock({ label, race, nowMs }: { label: string; race: CountdownRace; nowMs: number }) {
  return (
    <div className="@container min-w-0">
      <div className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
        <span className="hud-label text-accent">{label}</span>
        <span className="font-serif text-2xl leading-none text-ink">{race.name}</span>
        {race.isA ? <span className="tracked border border-accent px-1.5 py-0.5 text-[9px] text-accent">A-doel</span> : null}
      </div>
      <div className="mt-5">
        <Countdown targetMs={race.targetMs} nowMs={nowMs} size="fluid" />
      </div>
      <p className="data mt-4 text-xs text-muted">
        {race.dateLabel} · doel <span className="text-ink">{race.target}</span>
      </p>
    </div>
  );
}

function BlockStrip({ hero, today }: { hero: HeroData; today: string }) {
  const raceWeeks = new Set(PLAN.filter((week) => week.sessions.some((session) => session.isRace)).map((week) => week.number));
  const label = hero.blockWeek === 0 ? `T−${hero.daysToBlock} ${hero.daysToBlock === 1 ? 'dag' : 'dagen'}` : hero.status;
  return (
    <div>
      <div className="flex items-baseline justify-between gap-3">
        <span className="hud-label">
          Blok <span className="text-ink">{hero.rangeLabel}</span>
        </span>
        <span className="data text-[11px] text-accent">
          wk {hero.blockWeek}/{hero.blockWeeks} · {label}
        </span>
      </div>
      <div className="mt-3 grid grid-cols-12 gap-1">
        {PLAN.map((week) => {
          const isCurrent = week.number === hero.blockWeek;
          const isNext = hero.blockWeek === 0 && week.number === 1;
          const isPast = addDays(week.start, 6) < today;
          const tone = isCurrent ? 'hud-segment-lit' : isNext ? 'hud-segment-next' : isPast ? 'bg-ink/50' : 'bg-[#262626]';
          return (
            <div key={week.number} className="flex flex-col items-center gap-1">
              <span className={`h-2 text-[8px] leading-none ${raceWeeks.has(week.number) ? 'text-accent' : 'text-transparent'}`}>◆</span>
              <span className={`block h-2.5 w-full ${tone}`} />
              <span className={`data text-[9px] ${isCurrent || isNext ? 'text-accent' : 'text-muted'}`}>{week.number}</span>
            </div>
          );
        })}
      </div>
    </div>
  );
}

function Hero({ hero, today, isLive, share }: { hero: HeroData; today: string; isLive: boolean; share: ShareInfo | null }) {
  const isMarathonNext = hero.nextRace?.name === hero.marathon.name && hero.nextRace?.targetMs === hero.marathon.targetMs;
  const hasTwoClocks = !!hero.nextRace && !isMarathonNext;
  return (
    <header className="@container">
      <Reveal>
        <div className="flex flex-wrap items-center gap-x-5 gap-y-3 border-b border-rule pb-3">
          {share ? (
            <span className="tracked me-auto border border-accent px-2 py-0.5 text-[10px] text-accent">Gedeeld, alleen lezen, geldig tot {share.untilLabel}</span>
          ) : (
            <Link href="/" className="tracked me-auto text-xs text-muted hover:text-ink">
              ← Hub
            </Link>
          )}
          <p className="data flex items-center gap-2 text-[10px] uppercase tracking-[0.16em] text-muted" title={isLive ? 'intervals.icu, ververst per 15 min' : undefined}>
            <span className={isLive ? 'hud-dot' : 'inline-block h-[7px] w-[7px] rounded-full bg-muted'} />
            {isLive ? 'Live' : 'Offline'}
          </p>
          <ViewToggle mode="full" />
        </div>
      </Reveal>
      <Reveal stagger={1}>
        <div className="hud-depart mt-10 grid gap-x-12 gap-y-8 sm:mt-16 @4xl:grid-cols-[auto_minmax(0,30rem)] @4xl:items-end @4xl:justify-between">
          <div>
            <p className="hud-label">{hero.todayLabel}</p>
            <h1 className="hud-title mt-3 font-serif text-[clamp(3.4rem,10vw,8.5rem)] leading-[0.9] tracking-[-0.02em]">Trainingsplan</h1>
            <p className="data mt-5 text-sm text-accent">{hero.status}</p>
          </div>
          <BlockStrip hero={hero} today={today} />
        </div>
      </Reveal>
      <Reveal stagger={2}>
        <div className="hud-panel @container mt-10 p-6 sm:mt-14 sm:px-10 sm:py-9">
          <span className="hud-orbit" aria-hidden="true" />
          <div className={`grid gap-8 ${hasTwoClocks ? '@2xl:grid-cols-[minmax(0,1fr)_minmax(0,1.06fr)] @2xl:gap-12' : ''}`}>
            {hasTwoClocks && hero.nextRace ? <RaceClock label="Volgende wedstrijd" race={hero.nextRace} nowMs={hero.nowMs} /> : null}
            <div className={hasTwoClocks ? 'border-t border-rule pt-8 @2xl:border-l @2xl:border-t-0 @2xl:pl-12 @2xl:pt-0' : ''}>
              <RaceClock label="Marathon" race={hero.marathon} nowMs={hero.nowMs} />
            </div>
          </div>
        </div>
      </Reveal>
    </header>
  );
}

function LegendSwatch({ tone, label }: { tone: string; label: ReactNode }) {
  return (
    <span className="flex items-center gap-2">
      <span className={`inline-block ${tone}`} />
      {label}
    </span>
  );
}

function VolumeTable({ weeks }: { weeks: VolumeWeek[] }) {
  return (
    <div className="article wide mt-4 overflow-x-auto">
      <table>
        <thead>
          <tr>
            <th>Week</th>
            <th>Start</th>
            <th>Plan</th>
            <th>Gelopen</th>
            <th>Runs</th>
            <th>Langste</th>
            <th>Kracht</th>
          </tr>
        </thead>
        <tbody>
          {weeks.map((week) => (
            <tr key={week.start}>
              <td className={week.kind === 'plan' ? 'text-accent' : 'text-muted'}>{week.tag}</td>
              <td className="whitespace-nowrap">{week.label}</td>
              <td>{week.plannedKm !== null ? `${week.isApproximate ? '~' : ''}${week.plannedKm}` : week.rangeKm ? `${week.rangeKm[0]}–${week.rangeKm[1]}` : '–'}</td>
              <td>{week.actualKm === null ? '–' : formatKm(week.actualKm)}</td>
              <td>{week.actualKm === null ? '–' : week.runCount}</td>
              <td>{week.actualKm === null ? '–' : formatKm(week.longestKm)}</td>
              <td>{week.actualKm === null ? '–' : `${week.strengthCount}/${STRENGTH_TARGET}`}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

type VolumeStep = { label: string; value: string; unit: string; note: string };

function volumeSteps(weeks: VolumeWeek[], marathonLabel: string): VolumeStep[] {
  const leadIn = weeks.filter((week) => week.kind === 'lead-in' && week.actualKm !== null && !week.isCurrent);
  const leadAverage = leadIn.length > 0 ? leadIn.reduce((sum, week) => sum + (week.actualKm ?? 0), 0) / leadIn.length : null;
  const planned = PLAN.map((week) => week.km);
  const peak = weeks.find((week) => week.rangeKm !== null)?.rangeKm ?? null;
  return [
    { label: 'Aanloop', value: leadAverage === null ? '–' : formatNumber(leadAverage), unit: 'km gem.', note: `${leadIn.length} weken gelopen` },
    { label: 'Blok', value: `${planned[0]}→${Math.max(...planned)}`, unit: 'km', note: `${PLAN.length} weken plan` },
    { label: 'Piek', value: peak ? `${peak[0]}–${peak[1]}` : '–', unit: 'km', note: `taper naar ${marathonLabel}` },
  ];
}

function VolumeStory({ weeks, todayDayIndex, marathonLabel }: { weeks: VolumeWeek[]; todayDayIndex: number; marathonLabel: string }) {
  const steps = volumeSteps(weeks, marathonLabel);
  return (
    <>
      <div className="hud-pin">
        <div className="hud-pin-stage">
          <Panel>
            <div className="flex flex-wrap items-end justify-between gap-x-10 gap-y-6">
              <ol className="hud-steps">
                {steps.map((step, index) => (
                  <li key={step.label} className={`hud-step ${index === steps.length - 1 ? 'is-last' : ''}`} style={{ '--n': index } as CSSProperties}>
                    <span className="hud-label">{step.label}</span>
                    <span className="mt-2 flex items-baseline gap-1.5">
                      <span className="hud-figure text-[clamp(1.6rem,3.4vw,2.6rem)] text-ink">{step.value}</span>
                      <span className="data text-[10px] text-muted">{step.unit}</span>
                    </span>
                    <span className="data mt-1.5 block text-[10px] text-muted">{step.note}</span>
                  </li>
                ))}
              </ol>
              <div className="data flex flex-wrap items-center gap-x-5 gap-y-2 text-[11px] text-muted">
                <LegendSwatch tone="h-3 w-3 rounded-t-[2px] bg-[rgba(233,233,228,0.16)]" label="plan" />
                <LegendSwatch tone="h-3 w-2 rounded-t-[2px] bg-accent" label="gelopen" />
                <span className="flex items-center gap-2">
                  <span className="text-accent">◆</span> wedstrijd
                </span>
                <InfoTip label="Vooruitblik" align="end">
                  {OUTLOOK}
                </InfoTip>
              </div>
            </div>
            <div className="mt-8">
              <VolumeChart weeks={weeks} todayDayIndex={todayDayIndex} />
            </div>
            <span className="hud-pin-progress" aria-hidden="true" />
          </Panel>
        </div>
      </div>
      <Disclosure label="Tabel" className="mt-6">
        <VolumeTable weeks={weeks} />
      </Disclosure>
    </>
  );
}

function lapScaleFor(sessions: KeySessionView[]): LapScale {
  const laps = sessions.flatMap((session) => session.laps);
  const paces = laps.map((lap) => lap.secondsPerKm);
  const heartRates = laps.flatMap((lap) => (lap.averageHr ? [lap.averageHr] : []));
  const fastest = paces.length > 0 ? Math.min(...paces) : 210;
  const slowest = paces.length > 0 ? Math.max(...paces) : 360;
  const fastestSecondsPerKm = Math.floor((fastest - 10) / PACE_STEP_SECONDS) * PACE_STEP_SECONDS;
  const slowestSecondsPerKm = Math.max(fastestSecondsPerKm + 90, Math.min(SLOWEST_PACE_CAP, Math.ceil(slowest / PACE_STEP_SECONDS) * PACE_STEP_SECONDS));
  const lowHr = Math.min(130, Math.floor(((heartRates.length > 0 ? Math.min(...heartRates) : 130) - 5) / 10) * 10);
  const highHr = Math.max(LTHR + 10, Math.ceil(((heartRates.length > 0 ? Math.max(...heartRates) : LTHR) + 5) / 10) * 10);
  return { fastestSecondsPerKm, slowestSecondsPerKm, lowHr, highHr };
}

function KeySessionCard({ session, scale }: { session: KeySessionView; scale: LapScale }) {
  const hasLaps = session.laps.length > 0;
  return (
    <article className="hud-panel @container h-full p-5 sm:p-7">
      <header className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
        <span className="hud-figure text-xl text-accent">{session.dateLabel}</span>
        <span className="data text-[11px] text-muted">{session.name}</span>
      </header>
      {session.plannedText ? <p className="mt-2 text-sm text-muted">Plan: {session.plannedText}</p> : null}
      <dl className="mt-4 grid grid-cols-2 gap-2 border-y border-rule py-3 @sm:grid-cols-4">
        {[
          ['Km', formatKm(session.km)],
          ['Tempo', session.secondsPerKm ? formatPace(session.secondsPerKm) : '–'],
          ['Gem. hr', session.averageHr ? String(Math.round(session.averageHr)) : '–'],
          ['Max hr', session.maxHr ? String(Math.round(session.maxHr)) : '–'],
        ].map(([label, value]) => (
          <div key={label}>
            <dt className="hud-label text-[9px]">{label}</dt>
            <dd className="data mt-0.5 text-base text-ink">{value}</dd>
          </div>
        ))}
      </dl>
      <div className="mt-4">{hasLaps ? <LapChart laps={session.laps} scale={scale} lthr={LTHR} /> : <p className="data text-xs text-muted">Geen laps.</p>}</div>
    </article>
  );
}

function KeySummary({ sessions }: { sessions: KeySessionView[] }) {
  const laps = sessions.flatMap((session) => session.laps);
  const reps = laps.filter((lap) => lap.isRep);
  const overThreshold = laps.filter((lap) => (lap.averageHr ?? 0) > LTHR).length;
  const fastestRep = reps.length > 0 ? Math.min(...reps.map((lap) => lap.secondsPerKm)) : null;
  const highestLapHr = Math.max(0, ...laps.map((lap) => lap.averageHr ?? 0));
  const repMeters = reps.reduce((sum, lap) => sum + lap.meters, 0);
  const tiles: { label: string; value: ReactNode; isAlert?: boolean }[] = [
    { label: 'Km snel', value: <CountUp value={repMeters / 1000} digits={1} /> },
    { label: 'Snelste stuk', value: fastestRep ? formatPace(fastestRep) : '–' },
    { label: 'Hoogste lap-hr', value: highestLapHr > 0 ? <CountUp value={highestLapHr} /> : '–' },
    { label: `Laps > ${LTHR}`, value: <CountUp value={overThreshold} />, isAlert: overThreshold > 0 },
  ];
  return (
    <div className="@container">
      <dl className="hud-panel grid grid-cols-2 @3xl:grid-cols-4">
        {tiles.map((tile) => (
          <div key={tile.label} className="p-6 sm:p-8">
            <dt className="hud-label">{tile.label}</dt>
            <dd className={`hud-figure mt-3 text-[clamp(2rem,4vw,3.25rem)] ${tile.isAlert ? 'hud-glow-text text-accent' : 'text-ink'}`}>{tile.value}</dd>
          </div>
        ))}
      </dl>
    </div>
  );
}

function KeySessions({ sessions }: { sessions: KeySessionView[] }) {
  const isEmpty = sessions.length === 0;
  if (isEmpty) {
    return <p className="data text-sm text-muted">Geen di-, do- of za-runs in de laatste {RECENT_KEY_SESSION_DAYS} dagen.</p>;
  }
  const scale = lapScaleFor(sessions);
  return (
    <div>
      <Reveal>
        <KeySummary sessions={sessions} />
      </Reveal>
      <Disclosure label={`Laps per sessie (${sessions.length})`} className="mt-8">
        <div className="data mb-6 mt-5 flex flex-wrap gap-x-5 gap-y-2 text-[11px] text-muted">
          <LegendSwatch tone="h-3 w-2.5 rounded-t-[2px] bg-[rgba(233,233,228,0.86)]" label="snel stuk" />
          <LegendSwatch tone="h-3 w-2.5 rounded-t-[2px] bg-[#4b4b4b]" label="overige lap" />
          <LegendSwatch tone="h-3 w-2.5 rounded-t-[2px] bg-accent" label={`boven LTHR ${LTHR}`} />
          <LegendSwatch tone="h-[2px] w-4 bg-ink/75" label="hartslag" />
          <InfoTip label="Hoe lees je dit">Staafbreedte is lapafstand, hoogte is tempo. LTHR {LTHR} is een schatting.</InfoTip>
        </div>
        <div className="@container">
          <div className="grid gap-6 @4xl:grid-cols-2">
            {sessions.map((session, index) => {
              const isLoneLast = index === sessions.length - 1 && sessions.length % 2 === 1;
              return (
                <div key={session.id} className={`h-full ${isLoneLast ? '@4xl:col-span-2' : ''}`}>
                  <KeySessionCard session={session} scale={scale} />
                </div>
              );
            })}
          </div>
        </div>
      </Disclosure>
    </div>
  );
}

function WellnessTable({ weeks }: { weeks: TelemetryWeek[] }) {
  return (
    <div className="article wide mt-4 overflow-x-auto">
      <table>
        <thead>
          <tr>
            <th>Week</th>
            <th>Rust-HR</th>
            <th>HRV</th>
            <th>Slaap</th>
            <th>CTL</th>
            <th>ATL</th>
            <th>Vorm</th>
          </tr>
        </thead>
        <tbody>
          {weeks.map((week) => (
            <tr key={week.start}>
              <td className="whitespace-nowrap">{week.label}</td>
              <td>{formatNumber(week.restingHr)}</td>
              <td>{formatNumber(week.hrv)}</td>
              <td>{formatNumber(week.sleepHours, 1)}</td>
              <td>{formatNumber(week.ctl)}</td>
              <td>{formatNumber(week.atl)}</td>
              <td>{formatNumber(week.form)}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

function LoopTable({ index }: { index: LoopIndex }) {
  return (
    <div className="article wide mt-4 overflow-x-auto">
      <table>
        <thead>
          <tr>
            <th>Datum</th>
            <th>Km</th>
            <th>Tempo</th>
            <th>Gem. hr</th>
            <th>Bij hr {LOOP_REFERENCE_HR}</th>
            <th>Gem. {LOOP_WINDOW}</th>
          </tr>
        </thead>
        <tbody>
          {[...index.runs].reverse().map((run) => (
            <tr key={run.id}>
              <td className="whitespace-nowrap">{run.label}</td>
              <td>{formatKm(run.km)}</td>
              <td>{formatPace(run.secondsPerKm)}</td>
              <td>{Math.round(run.averageHr)}</td>
              <td>{formatPace(run.normalizedSecondsPerKm)}</td>
              <td>{run.rollingSecondsPerKm === null ? '–' : formatPace(run.rollingSecondsPerKm)}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

function LoopPanel({ index }: { index: LoopIndex }) {
  const runCount = index.runs.length;
  const hasRuns = runCount > 0;
  const delta = index.deltaSecondsPerKm;
  const trend = delta !== null ? `${loopDeltaText(delta)} dan ${LOOP_WINDOW} rondjes eerder` : `${runCount} rondjes, nog geen vergelijking`;
  return (
    <Panel>
      <PanelHead
        label={
          <>
            Rondje-index <Estimate />
            <InfoTip label="Hoe de rondje-index werkt">
              Tempo op het vaste rustige rondje, omgerekend naar hr {LOOP_REFERENCE_HR}. Sneller bij dezelfde hartslag over weken is fitter. Rondje: eerste run van de dag op ma, wo, vr of zo, {formatKm(LOOP_MIN_KM)}–{formatKm(LOOP_MAX_KM)} km, gem. hr hoogstens {LOOP_EASY_HR}, geen stuk van een minuut of langer sneller dan {formatPace(LOOP_FAST_PART_SECONDS_PER_KM)}/km. Index = tempo × gem. hr / {LOOP_REFERENCE_HR}. Wind, warmte en route zitten er nog in.
            </InfoTip>
          </>
        }
      >
        <p className="data text-[11px] text-ink">{trend}</p>
      </PanelHead>
      {hasRuns ? (
        <>
          <div className="data mb-3 mt-8 flex flex-wrap gap-x-5 gap-y-2 text-[11px] text-muted">
            <LegendSwatch tone="h-2 w-2 rounded-full bg-[rgba(233,233,228,0.62)]" label="rondje" />
            <LegendSwatch tone="h-[2px] w-4 bg-accent" label={`gem. ${LOOP_WINDOW} rondjes`} />
            {index.hasGap ? <LegendSwatch tone="h-0 w-4 border-t border-dashed border-accent/60" label={`> ${LOOP_GAP_DAYS} dagen geen rondje`} /> : null}
          </div>
          <LoopChart index={index} referenceHr={LOOP_REFERENCE_HR} windowRuns={LOOP_WINDOW} />
          <Disclosure label="Tabel per rondje" className="mt-6">
            <LoopTable index={index} />
          </Disclosure>
        </>
      ) : (
        <p className="data mt-8 text-sm text-muted">Geen rondjes in de laatste {LOOP_HISTORY_DAYS / 7} weken.</p>
      )}
    </Panel>
  );
}

function strengthWeeks(weeks: VolumeWeek[]): StrengthWeek[] {
  return weeks
    .filter((week) => week.kind !== 'outlook')
    .map((week) => ({
      start: week.start,
      tag: week.tag,
      label: `${week.kind === 'plan' ? `Week ${week.tag}` : `Aanloop ${week.tag}`} · ${week.label}`,
      count: week.actualKm === null ? null : week.strengthCount,
      isCurrent: week.isCurrent,
      isBlock: week.kind === 'plan',
    }));
}

function TemplateTable() {
  return (
    <div className="article wide mt-4 overflow-x-auto">
      <table>
        <thead>
          <tr>
            <th>Dag</th>
            <th>Sessie</th>
          </tr>
        </thead>
        <tbody>
          {WEEK_TEMPLATE.map((session) => (
            <tr key={session.day}>
              <td>{session.day}</td>
              <td>{session.text}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

function weekSessions(): Record<string, string[]> {
  return Object.fromEntries(PLAN.map((week) => [week.start, week.sessions.map((session) => `${session.day} · ${session.text}`)]));
}

type Source = {
  today: string;
  activities: IcuActivity[] | null;
  wellness: IcuWellness[] | null;
  share: ShareInfo | null;
};

async function resolveViewMode(param: ViewParam): Promise<ViewMode> {
  const fromParam = parseViewMode(param);
  if (fromParam) {
    return fromParam;
  }
  const jar = await cookies();
  return parseViewMode(jar.get(VIEW_COOKIE)?.value) ?? DEFAULT_VIEW_MODE;
}

async function loadSource(share: ShareInfo | null): Promise<Source> {
  const today = todayInAmsterdam();
  const newest = today < blockEnd() ? today : blockEnd();
  const oldest = [addDays(BLOCK_START, -LEAD_IN_WEEKS * 7), addDays(today, -LOOP_HISTORY_DAYS + 1)].sort()[0];
  const [activities, wellness] = await Promise.all([
    fetchActivities(oldest, newest),
    fetchWellness(addDays(today, -WELLNESS_DAYS + 1), today),
  ]);
  return { today, activities, wellness, share };
}

function Zen({ today, activities, wellness, share }: Source) {
  const allActivities = activities ?? [];
  const nowMs = Date.now();
  return (
    <ZenView
      hero={buildHero(groupByWeek(allActivities), today, nowMs)}
      today={buildToday(allActivities, wellness ?? [], today, nowMs)}
      week={buildThisWeek(allActivities, today)}
      loop={buildLoopIndex(allActivities, today)}
      hasWellness={(wellness ?? []).length > 0}
      isUnavailable={activities === null}
      share={share}
    />
  );
}

export async function TrainingsplanView({ share, viewParam }: { share: ShareInfo | null; viewParam: ViewParam }) {
  const [mode, source] = await Promise.all([resolveViewMode(viewParam), loadSource(share)]);
  return mode === 'zen' ? <Zen {...source} /> : <FullView {...source} />;
}

async function FullView({ today, activities, wellness, share }: Source) {
  const allActivities = activities ?? [];
  const weeks = groupByWeek(allActivities);
  const runs = allActivities.filter(isRun);
  const keySessions = await buildKeySessions(runs, today, RECENT_KEY_SESSION_DAYS);
  const nowMs = Date.now();
  const hero = buildHero(weeks, today, nowMs);
  const volume = buildVolume(weeks, today);
  const telemetry = buildTelemetry(wellness ?? []);
  const cards = buildWeekCards(weeks, today);
  const todayView = buildToday(allActivities, wellness ?? [], today, nowMs);
  const thisWeek = buildThisWeek(allActivities, today);
  const loop = buildLoopIndex(allActivities, today);
  const ladder = buildPaceLadder();
  const tonight = DINNER_BY_WEEKDAY[todayView.food.weekday];
  const isUnavailable = activities === null;
  const timelineWeeks = volume.filter((week) => week.kind !== 'lead-in');
  const focusStart = timelineWeeks.find((week) => week.isCurrent)?.start ?? (today < BLOCK_START ? PLAN[0].start : null);
  const marathonRace = marathon();
  const marathonLabel = formatDate(marathonRace.date, { day: 'numeric', month: 'short' });
  const marathonPace = ladder.find((rung) => /marathon/i.test(rung.label))?.marks[0] ?? null;

  return (
    <main className="hud min-h-screen px-5 pb-16 sm:px-10 xl:pt-6">
      <div className="hud-backdrop" aria-hidden="true">
        <span className="hud-backdrop-layer is-coarse" />
        <span className="hud-backdrop-layer" />
      </div>
      <ScrollProgress />
      <div className="hud-scanlines" aria-hidden="true" />
      <div className="hud-vignette" aria-hidden="true" />
      <div className="relative mx-auto max-w-[90rem] xl:grid xl:grid-cols-[12rem_minmax(0,1fr)] xl:gap-14">
        <aside className="hidden xl:block">
          <SideNav sections={SECTIONS} />
        </aside>
        <div className="min-w-0">
          <TabBar sections={SECTIONS} />
          <section id="vandaag" tabIndex={-1} aria-label="Vandaag" className="hud-section pt-5 xl:pt-0">
            <Hero hero={hero} today={today} isLive={!isUnavailable} share={share} />
            {isUnavailable ? (
              <p className="data mt-6 border-y-2 border-accent py-3 text-sm text-accent">
                {isIntervalsConfigured() ? 'intervals.icu gaf geen data terug.' : 'INTERVALS_API_KEY of INTERVALS_ATHLETE_ID ontbreekt.'} Alleen het plan wordt getoond.
              </p>
            ) : null}
            <TodayPanels view={todayView} hasWellness={telemetry.days.length > 0} />
          </section>

          <Chapter id="week" kicker={`${thisWeek.weekNumber ? `Week ${thisWeek.weekNumber}` : 'Aanloop'} · ${thisWeek.rangeLabel}`}>
            <div className="@container">
              <div className="grid gap-6 sm:gap-8 @5xl:grid-cols-[minmax(0,1.8fr)_minmax(0,1fr)]">
                <Reveal className="h-full">
                  <Panel className="h-full">
                    <PanelHead
                      label={
                        <>
                          Per dag
                          <InfoTip label="Over het plan per dag">Plan-km komt uit de sessietekst. Kwaliteitsdagen zonder afstand tonen alleen het soort sessie.</InfoTip>
                        </>
                      }
                    >
                      <div className="data flex flex-wrap items-center gap-x-5 gap-y-2 text-[11px] text-muted">
                        <LegendSwatch tone="h-3 w-3 rounded-t-[2px] bg-[rgba(233,233,228,0.18)]" label="plan" />
                        <LegendSwatch tone="h-3 w-2 rounded-t-[2px] bg-accent" label="gelopen" />
                        <span>
                          kracht{' '}
                          <span className="text-ink">
                            {thisWeek.strengthCount}/{thisWeek.strengthTarget}
                          </span>
                        </span>
                      </div>
                    </PanelHead>
                    <div className="mt-8">
                      <WeekBars days={thisWeek.days} />
                    </div>
                    <Disclosure label="Sessies" className="mt-6">
                      <DayList week={thisWeek} />
                    </Disclosure>
                  </Panel>
                </Reveal>
                <Reveal stagger={1} className="h-full">
                  <Panel className="h-full">
                    <PanelHead label="Volume">
                      <span className="data text-[10px] text-muted">{hero.weekPlanKm ? `${hero.weekPlanLabel}: ${hero.weekPlanKm} km` : ''}</span>
                    </PanelHead>
                    <div className="mt-6">
                      <VolumeGauge
                        km={hero.weekKm}
                        planKm={hero.weekPlanKm}
                        planLabel={hero.weekPlanLabel}
                        weekLabel={hero.weekLabel}
                        longestKm={hero.weekLongestKm}
                        runCount={hero.weekRunCount}
                        recentAverageKm={hero.recentAverageKm}
                      />
                    </div>
                  </Panel>
                </Reveal>
              </div>
            </div>
          </Chapter>

          <Chapter
            id="volume"
            kicker={`${LEAD_IN_WEEKS} weken aanloop, ${PLAN.length} weken blok, dan de piek`}
            figure={hero.recentAverageKm === null ? '–' : <CountUp value={hero.recentAverageKm} />}
            figureLabel="km per week, gem. 4 wk"
          >
            <VolumeStory weeks={volume} todayDayIndex={weekdayIndex(today)} marathonLabel={marathonLabel} />
          </Chapter>

          <Chapter id="weken" kicker={hero.rangeLabel} figure={<CountUp value={PLAN.length} />} figureLabel={`weken · ${timelineWeeks.reduce((sum, week) => sum + week.races.length, 0)} wedstrijden`}>
            <Reveal>
              <Panel>
                <PanelHead label="Km per week">
                  <span className="data flex items-center gap-3 text-[11px] text-muted">
                    {HEAT_LOW_KM}
                    <span className="hud-heat-legend" aria-hidden="true" />
                    {HEAT_HIGH_KM} km
                  </span>
                </PanelHead>
                <div className="mt-10">
                  <BlockTimeline weeks={timelineWeeks} focusStart={focusStart} today={today} sessions={weekSessions()} />
                </div>
              </Panel>
            </Reveal>
            <Disclosure label="Sessies per week" className="mt-6">
              <WeekGrid weeks={cards} strengthTarget={STRENGTH_TARGET} />
            </Disclosure>
          </Chapter>

          <Chapter id="eten" figure={<CountUp value={todayView.food.totalKcal} />} figureLabel={<>kcal per dag <Estimate /></>}>
            <NutritionContent tonight={tonight} nextMoment={todayView.food.nextMeal.moment} />
          </Chapter>

          <Chapter id="slaap" figure={loop.latestSecondsPerKm === null ? '–' : formatPace(loop.latestSecondsPerKm)} figureLabel={<>/km rondje bij hr {LOOP_REFERENCE_HR} <Estimate /></>}>
            <Reveal>
              <p className="hud-statement">{RECOVERY_SIGNAL}</p>
            </Reveal>
            <Reveal className="mt-14 sm:mt-20">
              <LoopPanel index={loop} />
            </Reveal>
            <div className="mt-6 sm:mt-8">
              {telemetry.days.length === 0 ? (
                <p className="data text-sm text-muted">Geen wellnessdata.</p>
              ) : (
                <Reveal>
                  <Telemetry days={telemetry.days} />
                </Reveal>
              )}
            </div>
            <div className="mt-8 grid gap-6 sm:grid-cols-2">
              <SleepRules />
              {telemetry.days.length === 0 ? null : (
                <Disclosure label={`Wellness per week (${WELLNESS_DAYS} dagen)`}>
                  <WellnessTable weeks={telemetry.weeks} />
                </Disclosure>
              )}
            </div>
          </Chapter>

          <Chapter
            id="kracht"
            figure={
              <>
                <CountUp value={thisWeek.strengthCount} />
                <span className="text-muted">/{STRENGTH_TARGET}</span>
              </>
            }
            figureLabel="sessies deze week"
          >
            <Reveal>
              <Panel>
                <PanelHead label="Per week">
                  <span className="flex items-center gap-3">
                    <StrengthDays slots={strengthSlots()} />
                    <InfoTip label="Wanneer" align="end">
                      {STRENGTH_DAYS}
                    </InfoTip>
                  </span>
                </PanelHead>
                <div className="mt-10">
                  <StrengthRings weeks={strengthWeeks(volume)} target={STRENGTH_TARGET} />
                </div>
              </Panel>
            </Reveal>
            <Reveal className="mt-6 sm:mt-8">
              <Panel>
                <PanelHead label="Routine" />
                <div className="mt-8">
                  <StrengthRoutine routine={STRENGTH_ROUTINE} />
                </div>
              </Panel>
            </Reveal>
          </Chapter>

          <Chapter id="tempo" figure={marathonPace ? formatPace(marathonPace.from) : '–'} figureLabel={<>/km marathontempo <Estimate /></>}>
            <Reveal>
              <Panel>
                <PanelHead
                  label={
                    <>
                      Van rustig naar snel <Estimate />
                      <InfoTip label="Bron">{PACES_SOURCE}</InfoTip>
                    </>
                  }
                />
                <div className="mt-10">
                  <PaceLadder rungs={ladder} />
                </div>
              </Panel>
            </Reveal>
            <Reveal className="mt-6 sm:mt-8">
              <Panel>
                <PanelHead
                  label={
                    <>
                      Vaste week
                      <InfoTip label="Kwaliteit">{QUALITY_NOTE}</InfoTip>
                    </>
                  }
                />
                <div className="mt-8">
                  <WeekRhythm days={buildWeekRhythm()} />
                </div>
                <Disclosure label="Per dag" className="mt-6">
                  <TemplateTable />
                </Disclosure>
              </Panel>
            </Reveal>
          </Chapter>

          <Chapter id="sleutelsessies" kicker={`di, do en za · laatste ${RECENT_KEY_SESSION_DAYS} dagen`} figure={<CountUp value={keySessions.length} />} figureLabel="sessies">
            <KeySessions sessions={keySessions} />
          </Chapter>

          <footer className="data mt-40 flex flex-wrap justify-between gap-2 border-t border-rule pt-5 text-[10px] uppercase tracking-[0.16em] text-muted">
            <span>Einde transmissie</span>
            <span>
              LTHR {LTHR} ≈ · kracht {STRENGTH_TARGET}×/wk
            </span>
          </footer>
        </div>
      </div>
    </main>
  );
}
