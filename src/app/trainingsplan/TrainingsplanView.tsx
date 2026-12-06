import { cookies } from 'next/headers';
import Link from 'next/link';
import type { ReactNode } from 'react';
import { formatKm, formatPace } from '@/lib/stafkaart/card-data';
import { fetchActivities, fetchWellness, isIntervalsConfigured, type IcuActivity, type IcuWellness } from '@/lib/trainingsplan/intervals';
import { BLOCK_START, LTHR, OUTLOOK, PACES, PACES_SOURCE, PLAN, RACES, STRENGTH_DAYS, STRENGTH_ROUTINE, STRENGTH_TARGET, WEEK_TEMPLATE } from '@/lib/trainingsplan/plan';
import { addDays, blockEnd, daysBetween, groupByWeek, isRun, todayInAmsterdam } from '@/lib/trainingsplan/summary';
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
import { buildThisWeek, buildToday, DINNER_BY_WEEKDAY } from '@/lib/trainingsplan/today';
import {
  buildHero,
  buildKeySessions,
  buildTelemetry,
  buildVolume,
  buildWeekCards,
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
import { Countdown } from './hud/Countdown';
import { CountUp } from './hud/CountUp';
import { LapChart, type LapScale } from './hud/LapChart';
import { LoopChart } from './hud/LoopChart';
import { NutritionContent, SleepContent } from './hud/Nutrition';
import { Reveal } from './hud/Reveal';
import { ScrollProgress } from './hud/ScrollProgress';
import { SideNav, TabBar } from './hud/SectionNav';
import { Telemetry } from './hud/Telemetry';
import { ThisWeekPanel } from './hud/ThisWeek';
import { TodayPanels } from './hud/Today';
import { VolumeChart } from './hud/VolumeChart';
import { ViewToggle } from './hud/ViewToggle';
import { VolumeGauge } from './hud/VolumeGauge';
import { WeekGrid } from './hud/WeekGrid';
import { SECTIONS, sectionById } from './sections';
import { DEFAULT_VIEW_MODE, parseViewMode, VIEW_COOKIE, type ViewMode, type ViewParam } from './view-mode';
import { ZenView } from './ZenView';
import './hud.css';

const PACE_STEP_SECONDS = 30;
const SLOWEST_PACE_CAP = 390;
const RECENT_KEY_SESSION_DAYS = 7;

export type ShareInfo = { untilLabel: string };

function formatNumber(value: number | null, digits = 0): string {
  const isMissing = value === null || Number.isNaN(value);
  if (isMissing) {
    return '–';
  }
  return value.toFixed(digits).replace('.', ',');
}

function Section({ id, title, meta, children }: { id: string; title?: string; meta?: string; children: ReactNode }) {
  const spec = sectionById(id);
  return (
    <section id={spec.id} tabIndex={-1} aria-labelledby={`${spec.id}-title`} className="hud-section hud-scrolly mt-24 sm:mt-36">
      <Reveal>
        <div className="flex items-end gap-3 sm:gap-4">
          <span className="hud-figure text-3xl text-accent/40 sm:text-4xl">{spec.index}</span>
          <h2 id={`${spec.id}-title`} className="tracked pb-1 text-xs text-accent sm:text-sm">
            {title ?? spec.label}
          </h2>
          <span className="hud-section-rule mb-[7px] h-px flex-1 bg-gradient-to-r from-accent/70 via-rule to-transparent" />
          {meta ? <span className="data hidden pb-1 text-[10px] text-muted sm:inline">{meta}</span> : null}
        </div>
      </Reveal>
      <div className="mt-5">{children}</div>
    </section>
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
      <div className="mt-4">
        <Countdown targetMs={race.targetMs} nowMs={nowMs} size="fluid" />
      </div>
      <p className="data mt-3 text-xs text-muted">
        {race.dateLabel} · doel <span className="text-ink">{race.target}</span>
      </p>
    </div>
  );
}

function RaceManifest({ today }: { today: string }) {
  return (
    <div className="hud-panel @container p-4 sm:p-5">
      <p className="hud-label text-accent">Wedstrijden</p>
      <ol className="mt-3 grid gap-3 @xl:grid-cols-2 @4xl:grid-cols-4">
        {RACES.map((race) => {
          const days = daysBetween(today, race.date);
          const isPast = days < 0;
          return (
            <li key={race.date} className={`grid grid-cols-[3.25rem_1fr] gap-x-3 border-b border-rule pb-3 ${isPast ? 'opacity-50' : ''}`}>
              <span className="data text-right">
                <span className={`hud-figure block text-2xl ${race.isA ? 'text-accent' : 'text-ink'}`}>{isPast ? '✓' : days}</span>
                <span className="hud-label text-[8px]">{isPast ? 'voorbij' : days === 1 ? 'dag' : 'dagen'}</span>
              </span>
              <span>
                <span className="block font-serif text-lg leading-tight text-ink">
                  {race.isA ? <span className="mr-1 text-accent">◆</span> : null}
                  {race.name}
                </span>
                <span className="data block text-[11px] text-muted">{formatDate(race.date)}</span>
                <span className="data block text-[11px] text-ink">{race.target}</span>
              </span>
            </li>
          );
        })}
      </ol>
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
          <p className="data order-last flex basis-full items-center gap-2 text-[10px] uppercase tracking-[0.16em] text-muted sm:order-none sm:basis-auto">
            <span className={isLive ? 'hud-dot' : 'inline-block h-[7px] w-[7px] rounded-full bg-muted'} />
            {isLive ? 'Live · intervals.icu · ververst per 15 min' : 'Geen verbinding met intervals.icu'}
          </p>
          <ViewToggle mode="full" />
        </div>
      </Reveal>
      <Reveal stagger={1}>
        <div className="hud-depart mt-5 grid gap-x-10 gap-y-5 @4xl:grid-cols-[auto_minmax(0,32rem)] @4xl:items-end @4xl:justify-between">
          <div>
            <p className="hud-label">
              Sys/trainingsplan · <span className="text-ink">{hero.todayLabel}</span>
            </p>
            <h1 className="hud-title mt-2 font-serif text-5xl leading-none sm:text-6xl">Trainingsplan</h1>
            <p className="mt-2 text-[15px] text-muted">
              12 weken, {hero.rangeLabel}. <span className="text-accent">{hero.status}.</span>
            </p>
          </div>
          <BlockStrip hero={hero} today={today} />
        </div>
      </Reveal>
      <Reveal stagger={2}>
        <div className="hud-panel @container mt-5 p-5 sm:px-7 sm:py-5">
          <span className="hud-orbit" aria-hidden="true" />
          <div className={`grid gap-6 ${hasTwoClocks ? '@2xl:grid-cols-[minmax(0,1fr)_minmax(0,1.06fr)] @2xl:gap-10' : ''}`}>
            {hasTwoClocks && hero.nextRace ? <RaceClock label="Volgende wedstrijd" race={hero.nextRace} nowMs={hero.nowMs} /> : null}
            <div className={hasTwoClocks ? 'border-t border-rule pt-6 @2xl:border-l @2xl:border-t-0 @2xl:pl-10 @2xl:pt-0' : ''}>
              <RaceClock label="Marathon" race={hero.marathon} nowMs={hero.nowMs} />
            </div>
          </div>
        </div>
      </Reveal>
    </header>
  );
}

function LegendSwatch({ tone, label }: { tone: string; label: string }) {
  return (
    <span className="flex items-center gap-2">
      <span className={`inline-block ${tone}`} />
      {label}
    </span>
  );
}

function VolumeTable({ weeks }: { weeks: VolumeWeek[] }) {
  return (
    <details className="hud-details mt-4">
      <summary className="hud-label inline-flex items-center gap-2 hover:text-ink">
        <span className="hud-caret">▸</span> Tabel
      </summary>
      <div className="article wide mt-3 overflow-x-auto">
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
    </details>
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
    <article className="hud-panel @container h-full p-4 sm:p-5">
      <header className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
        <span className="hud-figure text-xl text-accent">{session.dateLabel}</span>
        <span className="data text-[11px] text-muted">{session.name}</span>
      </header>
      {session.plannedText ? <p className="mt-2 text-sm text-muted">Plan: {session.plannedText}</p> : null}
      <dl className="mt-3 grid grid-cols-2 gap-2 border-y border-rule py-2 @sm:grid-cols-4">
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
      <p className="data mt-2 flex flex-wrap gap-x-4 text-[11px]">
        <span className="text-muted">{session.repCount} snelle stukken</span>
        <span className={session.overThresholdCount > 0 ? 'text-accent' : 'text-muted'}>
          {session.overThresholdCount > 0 ? '▲ ' : ''}
          {session.overThresholdCount} laps boven LTHR {LTHR}
        </span>
      </p>
      <div className="mt-3">{hasLaps ? <LapChart laps={session.laps} scale={scale} lthr={LTHR} /> : <p className="data text-xs text-muted">Geen laps.</p>}</div>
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
    { label: 'Sessies', value: <CountUp value={sessions.length} /> },
    { label: 'Km snel', value: <CountUp value={repMeters / 1000} digits={1} /> },
    { label: 'Snelste stuk', value: fastestRep ? formatPace(fastestRep) : '–' },
    { label: 'Hoogste lap-hr', value: highestLapHr > 0 ? <CountUp value={highestLapHr} /> : '–' },
    { label: `Laps > ${LTHR}`, value: <CountUp value={overThreshold} />, isAlert: overThreshold > 0 },
  ];
  return (
    <div className="@container">
      <dl className="hud-panel grid grid-cols-2 gap-px @3xl:grid-cols-5">
        {tiles.map((tile) => (
          <div key={tile.label} className="p-4">
            <dt className="hud-label">{tile.label}</dt>
            <dd className={`hud-figure mt-2 text-3xl ${tile.isAlert ? 'hud-glow-text text-accent' : 'text-ink'}`}>{tile.value}</dd>
          </div>
        ))}
      </dl>
    </div>
  );
}

function KeySessions({ sessions }: { sessions: KeySessionView[] }) {
  const isEmpty = sessions.length === 0;
  if (isEmpty) {
    return <p className="data mt-4 text-sm text-muted">Geen di-, do- of za-runs in de laatste {RECENT_KEY_SESSION_DAYS} dagen.</p>;
  }
  const scale = lapScaleFor(sessions);
  return (
    <div className="mt-4">
      <div className="data mb-4 flex flex-wrap gap-x-5 gap-y-2 text-[11px] text-muted">
        <LegendSwatch tone="h-3 w-2.5 rounded-t-[2px] bg-[rgba(233,233,228,0.86)]" label="snel stuk" />
        <LegendSwatch tone="h-3 w-2.5 rounded-t-[2px] bg-[#4b4b4b]" label="overige lap" />
        <LegendSwatch tone="h-3 w-2.5 rounded-t-[2px] bg-accent" label={`lap boven LTHR ${LTHR}`} />
        <LegendSwatch tone="h-[2px] w-4 bg-ink/75" label="hartslag per lap" />
        <LegendSwatch tone="h-px w-4 bg-accent" label={`LTHR ${LTHR}`} />
        <span>Staafbreedte = lapafstand, hoogte = tempo.</span>
      </div>
      <KeySummary sessions={sessions} />
      <div className="@container mt-4">
        <div className="grid gap-4 @4xl:grid-cols-2">
          {sessions.map((session, index) => {
            const isLoneLast = index === sessions.length - 1 && sessions.length % 2 === 1;
            return (
              <Reveal key={session.id} stagger={index % 2} className={`h-full ${isLoneLast ? '@4xl:col-span-2' : ''}`}>
                <KeySessionCard session={session} scale={scale} />
              </Reveal>
            );
          })}
        </div>
      </div>
    </div>
  );
}

function WellnessTable({ weeks }: { weeks: TelemetryWeek[] }) {
  return (
    <details className="hud-details mt-4">
      <summary className="hud-label inline-flex items-center gap-2 hover:text-ink">
        <span className="hud-caret">▸</span> Tabel per week
      </summary>
      <div className="article wide mt-3 overflow-x-auto">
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
    </details>
  );
}

function LoopTable({ index }: { index: LoopIndex }) {
  return (
    <details className="hud-details mt-4">
      <summary className="hud-label inline-flex items-center gap-2 hover:text-ink">
        <span className="hud-caret">▸</span> Tabel per rondje
      </summary>
      <div className="article wide mt-3 overflow-x-auto">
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
    </details>
  );
}

function LoopPanel({ index }: { index: LoopIndex }) {
  const runCount = index.runs.length;
  const hasRuns = runCount > 0;
  const latest = index.latestSecondsPerKm;
  const delta = index.deltaSecondsPerKm;
  const trend = delta !== null ? `${loopDeltaText(delta)} dan ${LOOP_WINDOW} rondjes eerder` : latest !== null ? `nog geen vergelijking, ${runCount} rondjes` : `te weinig rondjes voor een gemiddelde (${runCount})`;
  return (
    <div className="hud-panel p-4 sm:p-6">
      <div className="flex flex-wrap items-start justify-between gap-x-8 gap-y-3">
        <div className="max-w-[34rem]">
          <p className="hud-label text-accent">Rondje-index</p>
          <p className="mt-2 text-[15px] leading-snug text-muted">
            Tempo op het vaste rustige rondje, omgerekend naar hr {LOOP_REFERENCE_HR}. Sneller bij dezelfde hartslag over weken is fitter; een paar dagen trager is vermoeidheid.
          </p>
        </div>
        <div>
          <div className="flex items-end gap-2">
            <span className="hud-figure text-4xl text-ink">{latest === null ? '–' : formatPace(latest)}</span>
            <span className="data mb-1 text-[10px] leading-tight text-muted">
              /km bij hr {LOOP_REFERENCE_HR}
              <br />
              gem. laatste {LOOP_WINDOW}, schatting
            </span>
          </div>
          <p className="data mt-1.5 text-[11px] text-muted">{trend}</p>
        </div>
      </div>
      {hasRuns ? (
        <>
          <div className="data mb-2 mt-5 flex flex-wrap gap-x-5 gap-y-2 text-[11px] text-muted">
            <LegendSwatch tone="h-2 w-2 rounded-full bg-[rgba(233,233,228,0.62)]" label="één rondje" />
            <LegendSwatch tone="h-[2px] w-4 bg-accent" label={`gemiddelde laatste ${LOOP_WINDOW} rondjes`} />
            {index.hasGap ? <LegendSwatch tone="h-0 w-4 border-t border-dashed border-accent/60" label={`meer dan ${LOOP_GAP_DAYS} dagen geen rondje`} /> : null}
            <span>laatste {LOOP_HISTORY_DAYS / 7} weken</span>
          </div>
          <LoopChart index={index} referenceHr={LOOP_REFERENCE_HR} windowRuns={LOOP_WINDOW} />
        </>
      ) : (
        <p className="data mt-5 text-sm text-muted">Geen rondjes gevonden in de laatste {LOOP_HISTORY_DAYS / 7} weken.</p>
      )}
      <p className="mt-4 border-l-2 border-accent pl-3 text-sm leading-snug text-muted">
        Rondje: eerste run van de dag op ma, wo, vr of zo, {formatKm(LOOP_MIN_KM)}–{formatKm(LOOP_MAX_KM)} km, gem. hr hoogstens {LOOP_EASY_HR}, geen stuk van een minuut of langer sneller dan {formatPace(LOOP_FAST_PART_SECONDS_PER_KM)}/km. Index = tempo × gem. hr / {LOOP_REFERENCE_HR}. Een schatting: wind, warmte en een afwijkende route zitten er nog in.
      </p>
      {hasRuns ? <LoopTable index={index} /> : null}
    </div>
  );
}

function StrengthPanel() {
  return (
    <div className="hud-panel @container p-5 sm:p-6">
      <div className="grid gap-5 @2xl:grid-cols-[minmax(0,1fr)_minmax(0,2fr)]">
        <div>
          <p className="hud-label text-accent">Kracht</p>
          <p className="hud-figure mt-2 text-5xl text-ink">
            {STRENGTH_TARGET}
            <span className="data ml-2 text-sm font-normal text-muted">× per week</span>
          </p>
          <p className="mt-3 text-base text-muted">{STRENGTH_DAYS}</p>
        </div>
        <ol className="grid gap-x-6 gap-y-2 @xl:grid-cols-2">
          {STRENGTH_ROUTINE.map((exercise, index) => (
            <li key={exercise} className="grid grid-cols-[1.75rem_1fr] border-b border-rule pb-2 text-[15px] leading-snug">
              <span className="data text-xs text-accent">{String(index + 1).padStart(2, '0')}</span>
              <span>{exercise}</span>
            </li>
          ))}
        </ol>
      </div>
    </div>
  );
}

function Reference() {
  return (
    <div className="@container">
      <div className="grid gap-4 @3xl:grid-cols-2">
        <Reveal>
          <div className="hud-panel p-5">
            <p className="hud-label mb-3 text-accent">Tempo&apos;s</p>
            <div className="article wide">
              <table>
                <thead>
                  <tr>
                    <th>Soort</th>
                    <th>Min/km</th>
                  </tr>
                </thead>
                <tbody>
                  {PACES.map((pace) => (
                    <tr key={pace.label}>
                      <td>{pace.label}</td>
                      <td>{pace.pace}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
              <p className="text-sm text-muted">{PACES_SOURCE}</p>
            </div>
          </div>
        </Reveal>
        <Reveal stagger={1}>
          <div className="hud-panel p-5">
            <p className="hud-label mb-3 text-accent">Vaste week</p>
            <div className="article wide">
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
              <p className="text-sm text-muted">Elke kwaliteitssessie begint met 3–5 km rustig inlopen en is progressief. Donderdag met de groep op drempeltempo, niet sneller. Dagen boven 13 km als double.</p>
            </div>
          </div>
        </Reveal>
      </div>
    </div>
  );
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
  return (
    <ZenView
      hero={buildHero(groupByWeek(allActivities), today, Date.now())}
      today={buildToday(allActivities, wellness ?? [], today)}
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
  const hero = buildHero(weeks, today, Date.now());
  const volume = buildVolume(weeks, today);
  const telemetry = buildTelemetry(wellness ?? []);
  const cards = buildWeekCards(weeks, today);
  const todayView = buildToday(allActivities, wellness ?? [], today);
  const thisWeek = buildThisWeek(allActivities, today);
  const loop = buildLoopIndex(allActivities, today);
  const tonight = DINNER_BY_WEEKDAY[todayView.food.weekday];
  const isUnavailable = activities === null;

  return (
    <main className="hud min-h-screen px-4 pb-10 sm:px-8 xl:pt-6">
      <div className="hud-backdrop" aria-hidden="true">
        <span className="hud-backdrop-layer is-coarse" />
        <span className="hud-backdrop-layer" />
      </div>
      <ScrollProgress />
      <div className="hud-scanlines" aria-hidden="true" />
      <div className="hud-vignette" aria-hidden="true" />
      <div className="relative mx-auto max-w-[90rem] xl:grid xl:grid-cols-[12rem_minmax(0,1fr)] xl:gap-10">
        <aside className="hidden xl:block">
          <SideNav sections={SECTIONS} />
        </aside>
        <div className="min-w-0">
          <TabBar sections={SECTIONS} />
          <section id="vandaag" tabIndex={-1} aria-label="Vandaag" className="hud-section pt-5 xl:pt-0">
            <Hero hero={hero} today={today} isLive={!isUnavailable} share={share} />
            {isUnavailable ? (
              <p className="data mt-4 border-y-2 border-accent py-3 text-sm text-accent">
                {isIntervalsConfigured() ? 'intervals.icu gaf geen data terug.' : 'INTERVALS_API_KEY of INTERVALS_ATHLETE_ID ontbreekt.'} Alleen het plan wordt getoond.
              </p>
            ) : null}
            <TodayPanels view={todayView} hasWellness={telemetry.days.length > 0} />
          </section>

          <Section id="week" meta="plan tegenover gelopen · ma–zo">
            <div className="@container">
              <div className="grid gap-4 @5xl:grid-cols-[minmax(0,1.75fr)_minmax(0,1fr)]">
                <Reveal className="h-full">
                  <ThisWeekPanel week={thisWeek} />
                </Reveal>
                <Reveal stagger={1} className="h-full">
                  <div className="hud-panel h-full p-5 sm:p-6">
                    <div className="flex items-baseline justify-between">
                      <span className="hud-label text-accent">Volume</span>
                      <span className="data text-[10px] text-muted">schaal 0–150 km</span>
                    </div>
                    <div className="mt-2">
                      <VolumeGauge
                        km={hero.weekKm}
                        planKm={hero.weekPlanKm}
                        planLabel={hero.weekPlanLabel}
                        weekLabel={hero.weekLabel}
                        days={hero.weekDays}
                        longestKm={hero.weekLongestKm}
                        runCount={hero.weekRunCount}
                        recentAverageKm={hero.recentAverageKm}
                      />
                    </div>
                  </div>
                </Reveal>
              </div>
            </div>
          </Section>

          <Section id="volume" meta={`${LEAD_IN_WEEKS} weken aanloop · 12 weken blok · vooruitblik`}>
            <Reveal>
              <div className="hud-panel p-4 sm:p-6">
                <div className="data mb-4 flex flex-wrap gap-x-5 gap-y-2 text-[11px] text-muted">
                  <LegendSwatch tone="h-3 w-3 rounded-t-[2px] bg-[rgba(233,233,228,0.16)]" label="plan" />
                  <LegendSwatch tone="h-3 w-2 rounded-t-[2px] bg-accent" label="gelopen" />
                  <LegendSwatch tone="h-2 w-3 bg-[rgba(233,233,228,0.3)]" label="vooruitblik, bandbreedte" />
                  <span className="flex items-center gap-2">
                    <span className="text-accent">◆</span> wedstrijd
                  </span>
                  <span>km per week, ma–zo</span>
                </div>
                <VolumeChart weeks={volume} todayDayIndex={weekdayIndex(today)} />
                <p className="mt-4 border-l-2 border-accent pl-3 text-base text-ink">{OUTLOOK}</p>
                <VolumeTable weeks={volume} />
              </div>
            </Reveal>
          </Section>

          <Section id="weken" meta="gelopen / plan in km · kracht per week">
            <div className="space-y-4">
              <Reveal>
                <RaceManifest today={today} />
              </Reveal>
              <WeekGrid weeks={cards} strengthTarget={STRENGTH_TARGET} outlook={OUTLOOK} />
            </div>
          </Section>

          <Section id="eten" meta="3500 kcal · 145 g eiwit · vaste dag">
            <NutritionContent tonight={tonight} />
          </Section>

          <Section id="slaap" meta={`slaapregels · herstel · laatste ${WELLNESS_DAYS} dagen wellness`}>
            <SleepContent />
            <div className="mt-4">
              {telemetry.days.length === 0 ? (
                <p className="data text-sm text-muted">Geen wellnessdata.</p>
              ) : (
                <Reveal>
                  <Telemetry days={telemetry.days} />
                  <WellnessTable weeks={telemetry.weeks} />
                </Reveal>
              )}
            </div>
            <Reveal className="mt-4">
              <LoopPanel index={loop} />
            </Reveal>
          </Section>

          <Section id="kracht" meta={`${STRENGTH_TARGET}× per week`}>
            <Reveal>
              <StrengthPanel />
            </Reveal>
          </Section>

          <Section id="tempo" title="Tempo's en vaste week">
            <Reference />
          </Section>

          <Section id="sleutelsessies" meta={`di, do en za · laatste ${RECENT_KEY_SESSION_DAYS} dagen`}>
            <details className="hud-details hud-panel p-4 sm:p-5">
              <summary className="hud-label inline-flex items-center gap-2 hover:text-ink">
                <span className="hud-caret">▸</span> Laps en hartslag van de sleutelsessies ({keySessions.length})
              </summary>
              <KeySessions sessions={keySessions} />
            </details>
          </Section>

          <footer className="data mt-28 flex flex-wrap justify-between gap-2 border-t border-rule pt-4 text-[10px] uppercase tracking-[0.16em] text-muted">
            <span>Einde transmissie</span>
            <span>
              LTHR {LTHR} · kracht {STRENGTH_TARGET}×/wk
            </span>
          </footer>
        </div>
      </div>
    </main>
  );
}
