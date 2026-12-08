import Link from 'next/link';
import type { AlbumLinks } from '@/lib/aotw/music';
import type { Listener } from '@/lib/aotw/session';
import type { Members, PickRow, Week } from '@/lib/aotw/store';
import { Avatar, Cover, memberOf, scoreText, shortDate, timeAgo } from './ui';
import { RatingSlider } from './RatingSlider';
import { Comments, type CommentView } from './Comments';
import { LiveRefresh } from './LiveRefresh';

type Props = {
  week: Week;
  links: AlbumLinks;
  members: Members;
  listener: Listener;
  others: { pick: PickRow; links: AlbumLinks }[];
};

const delay = (ms: number) => ({ '--delay': `${ms}ms` }) as React.CSSProperties;

function Hero({ week, links, members }: Pick<Props, 'week' | 'links' | 'members'>) {
  const { pick } = week;
  const owner = memberOf(members, pick.userId);
  return (
    <section className="relative isolate overflow-hidden">
      {links.coverUrl && <div className="backdrop -z-10" style={{ backgroundImage: `url(${links.coverUrl})` }} />}
      <div className="absolute inset-x-0 bottom-0 -z-10 h-40 bg-gradient-to-b from-transparent to-paper" />
      <div className="mx-auto grid max-w-5xl items-end gap-8 px-5 pt-10 pb-12 grid-cols-[minmax(0,1fr)] sm:grid-cols-[minmax(0,20rem)_minmax(0,1fr)] sm:gap-12 sm:pt-16">
        <a href={links.spotifyUrl} target="_blank" rel="noreferrer" className="record aotw-rise mx-auto block w-64 sm:w-full">
          <div className="disc">
            <div className="disc-spin" />
          </div>
          <div className="sleeve overflow-hidden rounded-2xl shadow-[0_30px_80px_-20px_rgb(0_0_0/0.8)]">
            <Cover url={links.coverUrl} seed={pick.title} />
          </div>
        </a>
        <div className="aotw-rise" style={delay(120)}>
          <p className="text-sm text-muted">
            {week.isCurrent ? 'Deze week' : `Week van ${shortDate.format(pick.scheduledAt)}`}
          </p>
          <h1 className="serif mt-2 text-5xl leading-[1.02] sm:text-6xl">{pick.title}</h1>
          <p className="mt-2 text-xl text-ink/70">{pick.artist}</p>
          <div className="mt-6 flex flex-wrap items-center gap-3">
            <a
              href={links.spotifyUrl}
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center gap-2 rounded-full bg-[#1db954] px-5 py-2.5 text-sm font-semibold text-black transition hover:scale-105"
            >
              ▶ Spotify
            </a>
            <span className="inline-flex items-center gap-2 rounded-full bg-white/5 py-1 pr-4 pl-1 text-sm">
              <Avatar member={owner} size={28} />
              {owner.name}
            </span>
          </div>
        </div>
      </div>
    </section>
  );
}

function Scores({ week, members, listener }: Pick<Props, 'week' | 'members' | 'listener'>) {
  const { pick, ratings } = week;
  const rated = new Set(ratings.map((rating) => rating.userId));
  const waiting = Object.values(members).filter((member) => !rated.has(member.id) && member.id !== pick.userId);
  const myScore = ratings.find((rating) => rating.userId === listener.id)?.score ?? null;
  return (
    <div className="space-y-6">
      <div className="aotw-rise flex items-end gap-4" style={delay(200)}>
        <span className="data text-7xl leading-none text-accent">{pick.average === null ? '–' : scoreText(pick.average)}</span>
        <span className="pb-2 text-sm text-muted">{pick.ratingCount} {pick.ratingCount === 1 ? 'stem' : 'stemmen'}</span>
      </div>
      <div className="aotw-rise" style={delay(260)}>
        <RatingSlider key={pick.id} pickId={pick.id} myScore={myScore} />
      </div>
      <ul className="space-y-3">
        {ratings.map((rating, index) => {
          const member = memberOf(members, rating.userId);
          return (
            <li key={rating.userId} className="aotw-rise flex items-center gap-3" style={delay(320 + index * 50)}>
              <Avatar member={member} size={28} />
              <span className="w-20 truncate text-sm">{member.name}</span>
              <span className="relative h-1.5 flex-1 overflow-hidden rounded-full bg-white/10">
                <span className="aotw-grow absolute inset-y-0 left-0 rounded-full bg-accent" style={{ width: `${rating.score * 10}%`, ...delay(400 + index * 50) }} />
              </span>
              <span className="data w-8 text-right text-sm">{scoreText(rating.score)}</span>
            </li>
          );
        })}
        {waiting.map((member) => (
          <li key={member.id} className="flex items-center gap-3 opacity-35">
            <Avatar member={member} size={28} />
            <span className="w-20 truncate text-sm">{member.name}</span>
            <span className="h-1.5 flex-1 rounded-full border border-dashed border-white/20" />
            <span className="data w-8 text-right text-sm">–</span>
          </li>
        ))}
      </ul>
    </div>
  );
}

function Earlier({ others }: Pick<Props, 'others'>) {
  const isEmpty = others.length === 0;
  if (isEmpty) {
    return null;
  }
  return (
    <section className="mx-auto max-w-5xl px-5 pt-16 pb-20">
      <h2 className="text-sm text-muted">Eerder</h2>
      <div className="no-scrollbar -mx-5 mt-4 flex snap-x gap-4 overflow-x-auto px-5 pb-2">
        {others.map(({ pick, links }, index) => (
          <Link
            key={pick.id}
            href={`/album/${pick.id}`}
            className="aotw-rise group w-36 shrink-0 snap-start sm:w-44"
            style={delay(index * 40)}
          >
            <div className="relative overflow-hidden rounded-xl transition duration-300 group-hover:-translate-y-1 group-hover:shadow-[0_20px_40px_-15px_rgb(0_0_0/0.8)]">
              <Cover url={links.coverUrl} seed={pick.title} className="transition duration-500 group-hover:scale-105" />
              {pick.average !== null && (
                <span className="data absolute top-2 right-2 rounded-full bg-black/70 px-2 py-0.5 text-xs text-accent backdrop-blur">
                  {scoreText(pick.average)}
                </span>
              )}
            </div>
            <p className="mt-2 truncate text-sm">{pick.title}</p>
            <p className="truncate text-xs text-muted">{pick.artist}</p>
          </Link>
        ))}
      </div>
    </section>
  );
}

export function WeekView({ week, links, members, listener, others }: Props) {
  const scores = new Map(week.ratings.map((rating) => [rating.userId, rating.score]));
  const comments: CommentView[] = week.comments.map((comment) => {
    const member = memberOf(members, comment.userId);
    const score = scores.get(comment.userId);
    return {
      id: comment.id,
      userId: comment.userId,
      name: member.name,
      avatar: <Avatar member={member} size={36} />,
      body: comment.body,
      when: timeAgo(comment.createdAt),
      score: score === undefined ? null : scoreText(score),
    };
  });
  return (
    <main>
      <LiveRefresh />
      <Hero week={week} links={links} members={members} />
      <section className="mx-auto grid max-w-5xl grid-cols-[minmax(0,1fr)] gap-12 px-5 sm:grid-cols-[minmax(0,20rem)_minmax(0,1fr)]">
        <Scores week={week} members={members} listener={listener} />
        <div className="aotw-rise" style={delay(300)}>
          <Comments pickId={week.pick.id} comments={comments} listenerId={listener.id} />
        </div>
      </section>
      <Earlier others={others} />
    </main>
  );
}
