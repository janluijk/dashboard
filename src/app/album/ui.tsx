import Link from 'next/link';
import type { Listener } from '@/lib/aotw/session';
import type { Member, Members } from '@/lib/aotw/store';

export const scoreText = (score: number) => score.toLocaleString('nl-NL', { minimumFractionDigits: 1, maximumFractionDigits: 1 });

export const shortDate = new Intl.DateTimeFormat('nl-NL', { timeZone: 'Europe/Amsterdam', day: 'numeric', month: 'short' });

export function memberOf(members: Members, userId: string): Member {
  return members[userId] ?? { id: userId, name: `lid ${userId.slice(-4)}`, avatarUrl: null };
}

function hue(seed: string): number {
  return [...seed].reduce((sum, char) => (sum * 31 + char.charCodeAt(0)) % 360, 7);
}

export function Avatar({ member, size = 32, className = '' }: { member: Member; size?: number; className?: string }) {
  const style = { width: size, height: size };
  const hasImage = !!member.avatarUrl;
  if (hasImage) {
    return <img src={member.avatarUrl!} alt="" style={style} className={`shrink-0 rounded-full object-cover ${className}`} />;
  }
  return (
    <span
      style={{ ...style, background: `hsl(${hue(member.id)} 45% 30%)`, fontSize: size * 0.42 }}
      className={`inline-flex shrink-0 items-center justify-center rounded-full font-semibold text-white/90 ${className}`}
    >
      {member.name.slice(0, 1).toUpperCase()}
    </span>
  );
}

export function Cover({ url, seed, className = '' }: { url: string | null; seed: string; className?: string }) {
  const hasCover = !!url;
  if (hasCover) {
    return <img src={url!} alt="" className={`aspect-square w-full object-cover ${className}`} />;
  }
  const base = hue(seed);
  return (
    <div
      className={`aspect-square w-full ${className}`}
      style={{ background: `linear-gradient(135deg, hsl(${base} 60% 35%), hsl(${(base + 60) % 360} 70% 15%))` }}
    />
  );
}

export function Shell({ listener, active, children }: { listener: Listener; active: 'week' | 'queue'; children: React.ReactNode }) {
  const tab = (href: string, label: string, isActive: boolean) => (
    <Link
      href={href}
      className={`rounded-full px-4 py-1.5 text-sm transition ${isActive ? 'bg-ink text-paper' : 'text-muted hover:bg-white/10 hover:text-ink'}`}
    >
      {label}
    </Link>
  );
  return (
    <>
      <header className="sticky top-0 z-20 border-b border-white/5 bg-paper/70 backdrop-blur-xl">
        <div className="mx-auto flex max-w-5xl items-center justify-between gap-4 px-5 py-3">
          <Link href="/" className="text-sm text-muted transition hover:text-ink" aria-label="Hub">
            ←
          </Link>
          <nav className="flex gap-1 rounded-full bg-white/5 p-1">
            {tab('/album', 'Deze week', active === 'week')}
            {tab('/album/queue', 'Queue', active === 'queue')}
          </nav>
          <form action="/api/aotw/logout" method="post">
            <button type="submit" title="Uitloggen" className="rounded-full transition hover:opacity-70">
              <Avatar member={{ id: listener.id, name: listener.name, avatarUrl: listener.avatarUrl }} size={30} />
            </button>
          </form>
        </div>
      </header>
      {children}
    </>
  );
}

const relative = new Intl.RelativeTimeFormat('nl-NL', { numeric: 'auto' });

export function timeAgo(timestamp: number, now = Date.now()): string {
  const minutes = Math.round((timestamp - now) / 60_000);
  const isRecent = Math.abs(minutes) < 1;
  if (isRecent) {
    return 'nu';
  }
  const isWithinHour = Math.abs(minutes) < 60;
  if (isWithinHour) {
    return relative.format(minutes, 'minute');
  }
  const hours = Math.round(minutes / 60);
  const isWithinDay = Math.abs(hours) < 24;
  if (isWithinDay) {
    return relative.format(hours, 'hour');
  }
  const days = Math.round(hours / 24);
  const isWithinWeek = Math.abs(days) < 7;
  if (isWithinWeek) {
    return relative.format(days, 'day');
  }
  return shortDate.format(timestamp);
}
