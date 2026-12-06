import Link from 'next/link';
import { getCurrentUser } from '@/lib/auth/session';
import { LoginScreen } from '@/components/LoginScreen';
import { formatKm, formatPace } from '@/lib/stafkaart/card-data';
import { fetchActivities, fetchIntervals, fetchWellness, isIntervalsConfigured, type IcuActivity, type IcuWellness } from '@/lib/trainingsplan/intervals';
import { BLOCK_START, BLOCK_WEEKS, LTHR, PACES, PACES_SOURCE, PLAN, STRENGTH_TARGET, WEEK_TEMPLATE, type PlanWeek, type PlannedSession, type Race } from '@/lib/trainingsplan/plan';
import {
  addDays,
  blockEnd,
  currentPlanWeek,
  daysBetween,
  groupByWeek,
  isRun,
  marathon,
  mondayOf,
  nextRace,
  sessionDate,
  todayInAmsterdam,
  toLaps,
  wellnessByWeek,
  type DayRuns,
  type Lap,
  type WeekActual,
} from '@/lib/trainingsplan/summary';

const LEAD_IN_WEEKS = 6;
const KEY_SESSION_DAYS = 21;
const WELLNESS_DAYS = 42;
const DAILY_WELLNESS_DAYS = 14;
const KEY_WEEKDAYS = [2, 4, 6];

type KeySession = { day: DayRuns; laps: Lap[]; planned: PlannedSession | null };

function formatDate(date: string, options: Intl.DateTimeFormatOptions = { weekday: 'short', day: 'numeric', month: 'short' }): string {
  return new Date(`${date}T00:00:00Z`).toLocaleDateString('nl-NL', { ...options, timeZone: 'UTC' });
}

function formatNumber(value: number | null, digits = 0): string {
  const isMissing = value === null || Number.isNaN(value);
  if (isMissing) {
    return '–';
  }
  return value.toFixed(digits).replace('.', ',');
}

function runSummary(activity: IcuActivity): string {
  const km = (activity.distance ?? 0) / 1000;
  const hasPace = km > 0 && (activity.moving_time ?? 0) > 0;
  const pace = hasPace ? ` · ${formatPace((activity.moving_time ?? 0) / km)}` : '';
  const hr = activity.average_heartrate ? ` · hr ${Math.round(activity.average_heartrate)}` : '';
  return `${formatKm(km)} km${pace}${hr}`;
}

function plannedFor(date: string): PlannedSession | null {
  const week = PLAN.find((candidate) => candidate.start === mondayOf(date));
  if (!week) {
    return null;
  }
  return week.sessions.find((session) => sessionDate(week, session) === date) ?? null;
}

function Countdown({ label, race, today }: { label: string; race: Race | null; today: string }) {
  if (!race) {
    return null;
  }
  const days = daysBetween(today, race.date);
  return (
    <div className="border-t-2 border-accent pt-3">
      <p className="tracked text-[10px] text-muted">{label}</p>
      <p className="mt-1 font-serif text-2xl leading-tight">{race.name}</p>
      <p className="data mt-1 text-sm">
        <span className="text-accent">{days === 0 ? 'vandaag' : `${days} dagen`}</span>
        <span className="text-muted"> · {formatDate(race.date, { weekday: 'short', day: 'numeric', month: 'long' })} · {race.target}</span>
      </p>
    </div>
  );
}

function Header({ today }: { today: string }) {
  const week = currentPlanWeek(today);
  const daysToStart = daysBetween(today, BLOCK_START);
  const isBeforeBlock = daysToStart > 0;
  const status = isBeforeBlock
    ? `Blok start over ${daysToStart} ${daysToStart === 1 ? 'dag' : 'dagen'}`
    : week
      ? `Week ${week.number} van ${BLOCK_WEEKS}`
      : 'Blok afgelopen, tijd om te evalueren';
  const race = nextRace(today);
  const finalRace = marathon();
  const isMarathonNext = race?.date === finalRace.date;
  return (
    <header>
      <p className="tracked mt-8 text-xs text-muted">
        {formatDate(today, { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })} · {status}
      </p>
      <h1 className="mt-3 font-serif text-5xl leading-none sm:text-6xl">Trainingsplan</h1>
      <p className="mt-3 text-base text-muted">
        12 weken van {formatDate(BLOCK_START, { day: 'numeric', month: 'long' })} tot {formatDate(blockEnd(), { day: 'numeric', month: 'long' })}, daarna evalueren. Geen downweeks: bij vermoeidheid wordt een loop aangepast of geschrapt.
      </p>
      <div className="mt-8 grid gap-6 sm:grid-cols-2">
        <Countdown label="Volgende wedstrijd" race={race} today={today} />
        {isMarathonNext ? null : <Countdown label="A-doel" race={finalRace} today={today} />}
      </div>
    </header>
  );
}

function Section({ title, note, children }: { title: string; note?: string; children: React.ReactNode }) {
  return (
    <section className="mt-14">
      <h2 className="tracked border-b-2 border-accent pb-2 text-xs text-accent">{title}</h2>
      {note ? <p className="mt-2 text-sm text-muted">{note}</p> : null}
      <div className="mt-4">{children}</div>
    </section>
  );
}

function KmBar({ km, target, max }: { km: number; target: number | null; max: number }) {
  const width = Math.min(100, (km / max) * 100);
  const targetLeft = target ? Math.min(100, (target / max) * 100) : null;
  return (
    <div className="relative h-2 w-24 bg-paper-deep sm:w-40">
      <div className="h-2 bg-accent" style={{ width: `${width}%` }} />
      {targetLeft === null ? null : <div className="absolute top-[-3px] h-[14px] w-[2px] bg-ink" style={{ left: `${targetLeft}%` }} />}
    </div>
  );
}

function SessionCell({ week, session, actual, today }: { week: PlanWeek; session: PlannedSession; actual: WeekActual | undefined; today: string }) {
  const date = sessionDate(week, session);
  const day = actual?.days.get(date);
  const isPast = date < today;
  const isToday = date === today;
  return (
    <div className="min-w-[11rem]">
      <p className={session.isRace ? 'text-accent' : ''}>
        <span className="text-muted">{session.day} </span>
        {session.text}
      </p>
      {day ? (
        <p className="mt-1 text-muted">
          → {day.runs.length > 1 ? `${formatKm(day.km)} km, langste ` : ''}
          {runSummary(day.main)}
        </p>
      ) : isPast ? (
        <p className="mt-1 text-muted">→ niet gelopen</p>
      ) : isToday ? (
        <p className="mt-1 text-muted">→ vandaag</p>
      ) : null}
    </div>
  );
}

function PlanGrid({ weeks, today }: { weeks: Map<string, WeekActual>; today: string }) {
  const current = currentPlanWeek(today);
  const maxKm = Math.max(...PLAN.map((week) => week.km), ...[...weeks.values()].map((week) => week.km));
  return (
    <div className="article wide overflow-x-auto">
      <table>
        <thead>
          <tr>
            <th>Wk</th>
            <th>Ma</th>
            <th>Km</th>
            <th>Di</th>
            <th>Do</th>
            <th>Weekend</th>
            <th>Kracht</th>
          </tr>
        </thead>
        <tbody>
          {PLAN.map((week) => {
            const actual = weeks.get(week.start);
            const isCurrent = current?.number === week.number;
            const hasStarted = week.start <= today;
            const byDay = (days: string[]) => week.sessions.filter((session) => days.includes(session.day));
            return (
              <tr key={week.number} className={isCurrent ? 'bg-paper-deep' : ''}>
                <td className={isCurrent ? 'border-l-4 border-l-accent text-accent' : 'text-accent'}>{week.number}</td>
                <td className="whitespace-nowrap">{formatDate(week.start, { day: 'numeric', month: 'short' })}</td>
                <td className="whitespace-nowrap">
                  <p>
                    {hasStarted ? formatKm(actual?.km ?? 0) : '–'}
                    <span className="text-muted"> / {week.isApproximate ? '~' : ''}{week.km}</span>
                  </p>
                  {hasStarted ? (
                    <div className="mt-2">
                      <KmBar km={actual?.km ?? 0} target={week.km} max={maxKm} />
                    </div>
                  ) : null}
                </td>
                {[['di'], ['do'], ['za', 'zo']].map((days) => (
                  <td key={days.join()}>
                    <div className="space-y-2">
                      {byDay(days).map((session) => (
                        <SessionCell key={session.day} week={week} session={session} actual={actual} today={today} />
                      ))}
                    </div>
                  </td>
                ))}
                <td className="whitespace-nowrap">
                  {hasStarted ? (
                    <span className={(actual?.strengthCount ?? 0) >= STRENGTH_TARGET ? '' : 'text-muted'}>
                      {actual?.strengthCount ?? 0}/{STRENGTH_TARGET}
                    </span>
                  ) : (
                    <span className="text-muted">–</span>
                  )}
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}

function LeadIn({ weeks, today }: { weeks: Map<string, WeekActual>; today: string }) {
  const starts = Array.from({ length: LEAD_IN_WEEKS }, (_, index) => addDays(BLOCK_START, (index - LEAD_IN_WEEKS) * 7));
  const maxKm = Math.max(1, ...starts.map((start) => weeks.get(start)?.km ?? 0));
  return (
    <div className="article wide overflow-x-auto">
      <table>
        <thead>
          <tr>
            <th>Week</th>
            <th>Km</th>
            <th>Runs</th>
            <th>Langste</th>
            <th>Kracht</th>
          </tr>
        </thead>
        <tbody>
          {starts.map((start) => {
            const week = weeks.get(start);
            const isRunning = start <= today && today < addDays(start, 7);
            return (
              <tr key={start}>
                <td className="whitespace-nowrap">
                  {formatDate(start, { day: 'numeric', month: 'short' })}
                  {isRunning ? <span className="text-muted"> (loopt)</span> : null}
                </td>
                <td>
                  <div className="flex items-center gap-3">
                    <span className="w-12">{formatKm(week?.km ?? 0)}</span>
                    <KmBar km={week?.km ?? 0} target={null} max={maxKm} />
                  </div>
                </td>
                <td>{week?.runCount ?? 0}</td>
                <td>{week ? formatKm(week.longestKm) : '–'}</td>
                <td className={(week?.strengthCount ?? 0) >= STRENGTH_TARGET ? '' : 'text-muted'}>
                  {week?.strengthCount ?? 0}/{STRENGTH_TARGET}
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}

function LapStrip({ laps }: { laps: Lap[] }) {
  const isEmpty = laps.length === 0;
  if (isEmpty) {
    return <p className="data text-xs text-muted">Geen laps.</p>;
  }
  return (
    <div className="flex flex-wrap gap-1">
      {laps.map((lap, index) => {
        const isOverThreshold = (lap.averageHr ?? 0) > LTHR;
        const tone = isOverThreshold ? 'border-accent text-accent' : lap.isRep ? 'border-ink text-ink' : 'border-rule text-muted';
        return (
          <span key={index} className={`data border px-1.5 py-0.5 text-[11px] leading-tight ${tone}`} title={`${Math.round(lap.meters)} m`}>
            <span className="block">{formatPace(lap.secondsPerKm)}</span>
            <span className="block opacity-80">
              {lap.meters < 950 ? `${Math.round(lap.meters / 10) * 10}m ` : ''}
              {lap.averageHr ? Math.round(lap.averageHr) : '–'}
            </span>
          </span>
        );
      })}
    </div>
  );
}

function KeySessions({ sessions }: { sessions: KeySession[] }) {
  const isEmpty = sessions.length === 0;
  if (isEmpty) {
    return <p className="data text-sm text-muted">Geen di-, do- of za-runs in de laatste {KEY_SESSION_DAYS} dagen.</p>;
  }
  return (
    <ul className="border-t border-rule">
      {sessions.map(({ day, laps, planned }) => {
        const repLaps = laps.filter((lap) => lap.isRep);
        const overThreshold = laps.filter((lap) => (lap.averageHr ?? 0) > LTHR).length;
        return (
          <li key={day.main.id} className="border-b border-rule py-4">
            <div className="flex flex-wrap items-baseline gap-x-4 gap-y-1">
              <span className="data w-28 shrink-0 text-sm text-accent">{formatDate(day.date)}</span>
              <span className="data text-sm">{runSummary(day.main)}</span>
              {day.main.max_heartrate ? <span className="data text-sm text-muted">max {Math.round(day.main.max_heartrate)}</span> : null}
              {repLaps.length > 0 ? (
                <span className={`data text-sm ${overThreshold > 0 ? 'text-accent' : 'text-muted'}`}>
                  {repLaps.length} snelle stukken, {overThreshold} laps boven {LTHR}
                </span>
              ) : null}
            </div>
            {planned ? <p className="mt-1 text-sm text-muted">Plan: {planned.text}</p> : null}
            <div className="mt-3">
              <LapStrip laps={laps} />
            </div>
          </li>
        );
      })}
    </ul>
  );
}

function WellnessTables({ days }: { days: IcuWellness[] }) {
  const isEmpty = days.length === 0;
  if (isEmpty) {
    return <p className="data text-sm text-muted">Geen wellnessdata.</p>;
  }
  const weeks = wellnessByWeek(days);
  const recent = days.slice(-DAILY_WELLNESS_DAYS).reverse();
  const form = (ctl: number | null, atl: number | null) => (ctl === null || atl === null ? null : ctl - atl);
  return (
    <div className="grid gap-8 lg:grid-cols-2">
      <div className="article wide overflow-x-auto">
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
                <td className="whitespace-nowrap">{formatDate(week.start, { day: 'numeric', month: 'short' })}</td>
                <td>{formatNumber(week.restingHr)}</td>
                <td>{formatNumber(week.hrv)}</td>
                <td>{formatNumber(week.sleepHours, 1)}</td>
                <td>{formatNumber(week.ctl)}</td>
                <td>{formatNumber(week.atl)}</td>
                <td>{formatNumber(form(week.ctl, week.atl))}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <div className="article wide overflow-x-auto">
        <table>
          <thead>
            <tr>
              <th>Dag</th>
              <th>Rust-HR</th>
              <th>HRV</th>
              <th>Slaap</th>
              <th>Vorm</th>
            </tr>
          </thead>
          <tbody>
            {recent.map((day) => (
              <tr key={day.id}>
                <td className="whitespace-nowrap">{formatDate(day.id)}</td>
                <td>{formatNumber(day.restingHR)}</td>
                <td>{formatNumber(day.hrv)}</td>
                <td>{day.sleepSecs ? formatNumber(day.sleepSecs / 3600, 1) : '–'}</td>
                <td>{formatNumber(form(day.ctl, day.atl))}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

function Reference() {
  return (
    <div className="grid gap-8 sm:grid-cols-2">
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
      <div className="article wide">
        <table>
          <thead>
            <tr>
              <th>Dag</th>
              <th>Vaste week</th>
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
        <p className="text-sm text-muted">Elke kwaliteitssessie begint met 3–5 km rustig inlopen en is progressief. Baan op 10–15 km-tempo, niet sneller.</p>
      </div>
    </div>
  );
}

async function loadKeySessions(activities: IcuActivity[], today: string): Promise<KeySession[]> {
  const from = addDays(today, -KEY_SESSION_DAYS);
  const days = [...groupByWeek(activities).values()]
    .flatMap((week) => [...week.days.values()])
    .filter((day) => day.date > from && KEY_WEEKDAYS.includes(new Date(`${day.date}T00:00:00Z`).getUTCDay()))
    .sort((a, b) => b.date.localeCompare(a.date));
  return Promise.all(
    days.map(async (day) => ({ day, laps: toLaps(await fetchIntervals(day.main.id)), planned: plannedFor(day.date) })),
  );
}

export default async function TrainingsplanPage() {
  const user = await getCurrentUser();
  const isAuthed = !!user;
  if (!isAuthed) {
    return <LoginScreen next="/trainingsplan" />;
  }

  const today = todayInAmsterdam();
  const newest = today < blockEnd() ? today : blockEnd();
  const oldest = addDays(BLOCK_START, -LEAD_IN_WEEKS * 7);
  const [activities, wellness] = await Promise.all([
    fetchActivities(oldest, newest),
    fetchWellness(addDays(today, -WELLNESS_DAYS + 1), today),
  ]);
  const weeks = groupByWeek(activities ?? []);
  const runs = (activities ?? []).filter(isRun);
  const keySessions = await loadKeySessions(runs, today);
  const wellnessDays = (wellness ?? []).slice().sort((a, b) => a.id.localeCompare(b.id));
  const isUnavailable = activities === null;

  return (
    <main className="min-h-screen px-5 py-12 sm:px-10">
      <div className="mx-auto max-w-6xl">
        <Link href="/" className="tracked text-xs text-muted hover:text-ink">
          ← Hub
        </Link>
        <Header today={today} />
        {isUnavailable ? (
          <p className="data mt-8 border-y-2 border-accent py-3 text-sm text-accent">
            {isIntervalsConfigured() ? 'intervals.icu gaf geen data terug.' : 'INTERVALS_API_KEY of INTERVALS_ATHLETE_ID ontbreekt.'} Alleen het plan wordt getoond.
          </p>
        ) : null}
        <Section title="12 weken" note="Gelopen / plan in km. Onder elke sessie wat er die dag echt gelopen is: km, gemiddeld tempo, gemiddelde hartslag.">
          <PlanGrid weeks={weeks} today={today} />
        </Section>
        <Section title="Aanloop" note={`De ${LEAD_IN_WEEKS} weken voor het blok.`}>
          <LeadIn weeks={weeks} today={today} />
        </Section>
        <Section
          title="Sleutelsessies"
          note={`Di, do en za van de laatste ${KEY_SESSION_DAYS} dagen. Per lap tempo en gemiddelde hartslag; wit is een snel stuk, oranje een lap boven LTHR ${LTHR}.`}
        >
          <KeySessions sessions={keySessions} />
        </Section>
        <Section title="Herstel" note={`Laatste ${WELLNESS_DAYS / 7} weken per week (gemiddelden, CTL en ATL op de laatste dag) en de laatste ${DAILY_WELLNESS_DAYS} dagen. Vorm = CTL − ATL.`}>
          <WellnessTables days={wellnessDays} />
        </Section>
        <Section title="Tempo's en vaste week">
          <Reference />
        </Section>
      </div>
    </main>
  );
}
