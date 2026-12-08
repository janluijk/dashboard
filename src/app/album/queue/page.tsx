import Link from 'next/link';
import { getListener } from '@/lib/aotw/session';
import { findAlbum } from '@/lib/aotw/music';
import { loadMembers, loadPicks, loadQueue, loadRotation, loadSchedule, type Members, type RotationRow } from '@/lib/aotw/store';
import { DiscordLogin } from '../login';
import { Avatar, Cover, Shell, memberOf, scoreText, timeAgo } from '../ui';
import { QueueEditor } from '../QueueEditor';
import { LiveRefresh } from '../LiveRefresh';

export const dynamic = 'force-dynamic';

const drawFormat = new Intl.DateTimeFormat('nl-NL', { timeZone: 'Europe/Amsterdam', weekday: 'long', day: 'numeric', month: 'long', hour: '2-digit', minute: '2-digit' });

const WEEK_MS = 7 * 24 * 60 * 60 * 1000;

const delay = (ms: number) => ({ '--delay': `${ms}ms` }) as React.CSSProperties;

function Person({ row, members, index }: { row: RotationRow; members: Members; index: number }) {
  const member = memberOf(members, row.userId);
  return (
    <li
      className={`aotw-rise flex flex-col items-center gap-2 rounded-3xl p-4 text-center transition ${row.isEligible ? 'bg-white/[0.05]' : 'opacity-40'}`}
      style={delay(index * 60)}
    >
      <Avatar member={member} size={56} className={row.isEligible ? 'ring-2 ring-accent ring-offset-4 ring-offset-paper' : ''} />
      <span className="mt-1 text-sm">{member.name}</span>
      <span className="data text-xs text-muted">{row.picked}× gekozen</span>
      <span className="flex gap-1" aria-label={`${row.queued} in queue`}>
        {Array.from({ length: 5 }, (_, slot) => (
          <span key={slot} className={`h-1.5 w-1.5 rounded-full ${slot < row.queued ? 'bg-accent' : 'bg-white/15'}`} />
        ))}
      </span>
    </li>
  );
}

export default async function QueuePage() {
  const listener = await getListener();
  const isAuthed = !!listener;
  if (!isAuthed) {
    return <DiscordLogin />;
  }
  const [schedule, members, queue, picks] = await Promise.all([loadSchedule(), loadMembers(), loadQueue(listener.id), loadPicks()]);
  const rotation = await loadRotation(schedule.round);
  const top = picks
    .filter((pick) => pick.average !== null)
    .sort((a, b) => b.average! - a.average! || b.ratingCount - a.ratingCount)
    .slice(0, 5);
  const [queueLinks, topLinks] = await Promise.all([
    Promise.all(queue.map((album) => findAlbum(album.title, album.artist))),
    Promise.all(top.map((pick) => findAlbum(pick.title, pick.artist))),
  ]);
  const hasNextDraw = schedule.isEnabled && !!schedule.nextRun;

  return (
    <Shell listener={listener} active="queue">
      <LiveRefresh seconds={30} />
      <main className="mx-auto max-w-5xl space-y-16 px-5 py-12">
        {hasNextDraw && (
          <section className="aotw-rise">
            <p className="text-sm text-muted">Volgende trekking</p>
            <p className="serif mt-1 text-4xl first-letter:uppercase sm:text-5xl">{drawFormat.format(schedule.nextRun!)}</p>
            {schedule.nextRun! - Date.now() < WEEK_MS && <p className="mt-1 text-accent">{timeAgo(schedule.nextRun!)}</p>}
          </section>
        )}

        <section>
          <h2 className="text-sm text-muted">In de pot</h2>
          <ul className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-5">
            {rotation.map((row, index) => (
              <Person key={row.userId} row={row} members={members} index={index} />
            ))}
          </ul>
        </section>

        <section className="grid gap-16 sm:grid-cols-2">
          <div>
            <h2 className="text-sm text-muted">Jouw queue</h2>
            <div className="mt-4">
              <QueueEditor
                queue={queue.map((album, index) => ({
                  ...album,
                  cover: <Cover url={queueLinks[index].coverUrl} seed={album.title} />,
                }))}
              />
            </div>
          </div>
          {top.length > 0 && (
            <div>
              <h2 className="text-sm text-muted">Top 5</h2>
              <ol className="mt-4 space-y-2">
                {top.map((pick, index) => (
                  <li key={pick.id} className="aotw-rise" style={delay(index * 50)}>
                    <Link href={`/album/${pick.id}`} className="flex items-center gap-4 rounded-2xl p-2 pr-4 transition hover:bg-white/[0.05]">
                      <span className="data w-4 text-sm text-muted">{index + 1}</span>
                      <div className="w-12 shrink-0 overflow-hidden rounded-lg">
                        <Cover url={topLinks[index].coverUrl} seed={pick.title} />
                      </div>
                      <div className="min-w-0 flex-1">
                        <p className="truncate">{pick.title}</p>
                        <p className="truncate text-sm text-muted">{memberOf(members, pick.userId).name}</p>
                      </div>
                      <span className="data text-2xl text-accent">{scoreText(pick.average!)}</span>
                    </Link>
                  </li>
                ))}
              </ol>
            </div>
          )}
        </section>
      </main>
    </Shell>
  );
}
