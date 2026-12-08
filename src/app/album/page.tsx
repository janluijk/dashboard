import Link from 'next/link';
import { getListener } from '@/lib/aotw/session';
import { loadOverview, type Member, type Overview, type PickRow } from '@/lib/aotw/store';
import { findAlbum, type SpotifyAlbum } from '@/lib/aotw/spotify';
import { InlineRating, RatingControl } from './RatingControl';
import { QueueEditor } from './QueueEditor';

export const dynamic = 'force-dynamic';

const LOGIN_ERRORS: Record<string, string> = {
  mislukt: 'Inloggen bij Discord lukte niet. Probeer het opnieuw.',
  'geen-lid': 'Dit Discord-account zit niet in de server van het album van de week.',
};

const dateFormat = new Intl.DateTimeFormat('nl-NL', { timeZone: 'Europe/Amsterdam', day: 'numeric', month: 'short', year: 'numeric' });
const dateTimeFormat = new Intl.DateTimeFormat('nl-NL', { timeZone: 'Europe/Amsterdam', weekday: 'long', day: 'numeric', month: 'long', hour: '2-digit', minute: '2-digit' });
const scoreFormat = (score: number) => score.toLocaleString('nl-NL', { minimumFractionDigits: 1, maximumFractionDigits: 1 });

function memberName(members: Record<string, Member>, userId: string): string {
  return members[userId]?.name ?? `lid …${userId.slice(-4)}`;
}

function DiscordLogin({ error }: { error: string | null }) {
  return (
    <main className="flex min-h-screen items-center justify-center p-6">
      <div className="w-full max-w-sm border-y-2 border-ink py-8">
        <p className="tracked text-xs text-muted">Voor de vijf</p>
        <h1 className="mt-2 font-serif text-4xl">Album van de week</h1>
        <p className="mt-3 text-base text-muted">Log in met het Discord-account waarmee je in de server zit.</p>
        {error && <p className="data mt-4 text-sm text-accent">{error}</p>}
        <a href="/api/aotw/login" className="tracked mt-6 block bg-accent px-4 py-3 text-center text-sm text-white transition hover:bg-accent-deep">
          Log in met Discord
        </a>
        <Link href="/" className="tracked mt-4 block text-center text-xs text-muted hover:text-ink">
          ← Hub
        </Link>
      </div>
    </main>
  );
}

function SectionTitle({ index, title }: { index: string; title: string }) {
  return (
    <h2 className="mt-14 flex items-baseline gap-3 border-t-2 border-accent pt-3 font-serif text-3xl">
      <span className="data text-sm text-accent">{index}</span>
      {title}
    </h2>
  );
}

function CurrentAlbum({ overview, spotify }: { overview: Overview; spotify: SpotifyAlbum | null }) {
  const current = overview.current;
  const hasCurrent = !!current && !!spotify;
  if (!hasCurrent) {
    return <p className="data mt-8 border-y-2 border-rule py-6 text-sm text-muted">Nog geen album gekozen. Zet iets in je queue hieronder.</p>;
  }
  return (
    <section className="mt-8 grid gap-8 sm:grid-cols-[minmax(0,18rem)_1fr]">
      <a href={spotify.url} target="_blank" rel="noreferrer" className="block aspect-square border border-rule bg-paper-deep">
        {spotify.coverUrl ? (
          <img src={spotify.coverUrl} alt={`Hoes van ${current.title}`} className="h-full w-full object-cover" />
        ) : (
          <span className="data flex h-full items-center justify-center text-sm text-muted">geen hoes</span>
        )}
      </a>
      <div className="flex flex-col">
        <p className="tracked text-[10px] text-muted">
          Ronde {current.round} · sinds {dateFormat.format(current.scheduledAt)}
        </p>
        <h1 className="mt-2 font-serif text-5xl leading-[1.05]">{current.title}</h1>
        <p className="mt-2 text-2xl text-muted">{current.artist}</p>
        <p className="data mt-4 text-sm">
          Ingebracht door <span className="text-accent">{memberName(overview.members, current.userId)}</span>
        </p>
        <a
          href={spotify.url}
          target="_blank"
          rel="noreferrer"
          className="tracked mt-5 inline-block self-start border border-accent px-4 py-2 text-xs text-accent transition hover:bg-accent hover:text-white"
        >
          {spotify.isExact ? 'Open in Spotify ↗' : 'Zoek op Spotify ↗'}
        </a>
        <div className="mt-auto pt-6">
          <RatingControl pickId={current.id} myScore={current.myScore} />
          <p className="data mt-2 text-xs text-muted">
            {current.ratingCount} {current.ratingCount === 1 ? 'stem' : 'stemmen'} binnen. Het gemiddelde blijft verborgen tot het volgende album.
          </p>
        </div>
      </div>
    </section>
  );
}

function Rotation({ overview }: { overview: Overview }) {
  const isEmpty = overview.rotation.length === 0;
  if (isEmpty) {
    return <p className="data mt-6 text-sm text-muted">Nog niemand heeft een album ingebracht.</p>;
  }
  return (
    <div className="article wide mt-6 overflow-x-auto">
      <table>
        <thead>
          <tr>
            <th>Wie</th>
            <th>Gekozen</th>
            <th className="hidden sm:table-cell">Laatst</th>
            <th>Queue</th>
            <th>Ronde {overview.round}</th>
          </tr>
        </thead>
        <tbody>
          {overview.rotation.map((row) => (
            <tr key={row.userId}>
              <td>{memberName(overview.members, row.userId)}</td>
              <td>{row.picked}×</td>
              <td className="hidden whitespace-nowrap sm:table-cell">{row.lastPickedAt ? dateFormat.format(row.lastPickedAt) : '–'}</td>
              <td>{row.queued}/5</td>
              <td className={row.isEligible ? 'text-accent' : 'text-muted'}>
                {row.queued === 0 ? 'geen albums' : row.isEligible ? 'kan gekozen worden' : 'wacht op volgende ronde'}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

function averageText(pick: PickRow): string {
  const isHidden = !pick.isRevealed;
  if (isHidden) {
    return 'verborgen';
  }
  return pick.average === null ? '–' : scoreFormat(pick.average);
}

function History({ overview, links }: { overview: Overview; links: Map<number, SpotifyAlbum> }) {
  const isEmpty = overview.history.length === 0;
  if (isEmpty) {
    return <p className="data mt-6 text-sm text-muted">Nog geen eerdere albums.</p>;
  }
  return (
    <div className="article wide mt-6 overflow-x-auto">
      <table>
        <thead>
          <tr>
            <th>Week</th>
            <th>Album</th>
            <th className="hidden sm:table-cell">Door</th>
            <th>Gem.</th>
            <th>Jij</th>
          </tr>
        </thead>
        <tbody>
          {overview.history.map((pick) => (
            <tr key={pick.id}>
              <td className="whitespace-nowrap">{dateFormat.format(pick.scheduledAt)}</td>
              <td>
                <a href={links.get(pick.id)?.url} target="_blank" rel="noreferrer">
                  {pick.title}
                </a>
                <span className="block text-muted">{pick.artist}</span>
              </td>
              <td className="hidden sm:table-cell">{memberName(overview.members, pick.userId)}</td>
              <td className={pick.isRevealed ? 'text-accent' : 'text-muted'}>
                {averageText(pick)}
                {pick.isRevealed && pick.ratingCount > 0 && <span className="block text-[10px] text-muted">{pick.ratingCount}×</span>}
              </td>
              <td>
                <InlineRating pickId={pick.id} myScore={pick.myScore} />
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

function Leaderboard({ overview }: { overview: Overview }) {
  const ranked = overview.history
    .filter((pick) => pick.isRevealed && pick.average !== null)
    .sort((a, b) => b.average! - a.average! || b.ratingCount - a.ratingCount)
    .slice(0, 5);
  const isEmpty = ranked.length === 0;
  if (isEmpty) {
    return null;
  }
  return (
    <ol className="mt-6 border-t-2 border-ink">
      {ranked.map((pick, index) => (
        <li key={pick.id} className="flex items-baseline gap-4 border-b border-rule py-3">
          <span className="data w-6 shrink-0 text-sm text-accent">{index + 1}</span>
          <div className="min-w-0 flex-1">
            <p className="text-lg leading-tight">{pick.title}</p>
            <p className="text-sm text-muted">
              {pick.artist} · {memberName(overview.members, pick.userId)}
            </p>
          </div>
          <span className="data text-2xl text-accent">{scoreFormat(pick.average!)}</span>
        </li>
      ))}
    </ol>
  );
}

export default async function AlbumPage({ searchParams }: { searchParams: Promise<{ login?: string }> }) {
  const { login } = await searchParams;
  const listener = await getListener();
  const isAuthed = !!listener;
  if (!isAuthed) {
    return <DiscordLogin error={LOGIN_ERRORS[login ?? ''] ?? null} />;
  }

  const overview = await loadOverview(listener.id);
  const allPicks = overview.current ? [overview.current, ...overview.history] : overview.history;
  const found = await Promise.all(allPicks.map(async (pick) => [pick.id, await findAlbum(pick.title, pick.artist)] as const));
  const links = new Map(found);
  const spotify = overview.current ? links.get(overview.current.id) ?? null : null;
  const hasLeaderboard = overview.history.some((pick) => pick.isRevealed && pick.average !== null);

  return (
    <main className="min-h-screen px-5 py-8 sm:px-10">
      <div className="mx-auto max-w-4xl">
        <div className="flex items-baseline justify-between gap-4">
          <Link href="/" className="tracked text-xs text-muted hover:text-ink">
            ← Hub
          </Link>
          <form action="/api/aotw/logout" method="post" className="flex items-baseline gap-3">
            <span className="data text-xs text-muted">{listener.name}</span>
            <button type="submit" className="tracked text-[10px] text-muted hover:text-accent">
              Uitloggen
            </button>
          </form>
        </div>
        <p className="tracked mt-8 text-xs text-accent">Album van de week</p>

        <CurrentAlbum overview={overview} spotify={spotify} />

        <SectionTitle index="01" title="Wie is er aan de beurt" />
        <p className="mt-3 max-w-[60ch] text-muted">
          Elke week trekt de bot iemand die deze ronde nog niet geweest is, en van die persoon het oudste album uit de queue. Pas als
          iedereen met albums geweest is, begint een nieuwe ronde.
          {overview.isEnabled && overview.nextRun && <> Volgende trekking: <span className="text-ink">{dateTimeFormat.format(overview.nextRun)}</span>.</>}
        </p>
        <Rotation overview={overview} />

        <SectionTitle index="02" title="Jouw queue" />
        <p className="mt-3 text-muted">Ben jij aan de beurt, dan gaat nummer 1 de week in. Je kunt ook in Discord met /aotw queue werken.</p>
        <div className="mt-6">
          <QueueEditor queue={overview.myQueue} />
        </div>

        {hasLeaderboard && (
          <>
            <SectionTitle index="03" title="Hoogst gewaardeerd" />
            <Leaderboard overview={overview} />
          </>
        )}

        <SectionTitle index={hasLeaderboard ? '04' : '03'} title="Eerdere albums" />
        <p className="mt-3 text-muted">Vul je cijfer in en druk op Enter. Gemiddelden verschijnen zodra het volgende album gekozen is.</p>
        <History overview={overview} links={links} />
      </div>
    </main>
  );
}
