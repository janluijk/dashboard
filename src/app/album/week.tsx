import { notFound } from 'next/navigation';
import { findAlbum } from '@/lib/aotw/music';
import type { Listener } from '@/lib/aotw/session';
import { currentPickId, loadMembers, loadPicks, loadWeek } from '@/lib/aotw/store';
import { Shell } from './ui';
import { WeekView } from './WeekView';

export async function WeekPage({ listener, pickId }: { listener: Listener; pickId: number | null }) {
  const [picks, members] = await Promise.all([loadPicks(), loadMembers()]);
  const id = pickId ?? currentPickId(picks);
  const hasPick = id !== null;
  if (!hasPick) {
    return (
      <Shell listener={listener} active="week">
        <main className="flex min-h-[70vh] items-center justify-center text-muted">Nog geen album.</main>
      </Shell>
    );
  }
  const week = await loadWeek(id, picks);
  const isKnown = !!week;
  if (!isKnown) {
    notFound();
  }
  const others = picks.filter((pick) => pick.id !== id);
  const [links, ...otherLinks] = await Promise.all([week.pick, ...others].map((pick) => findAlbum(pick.title, pick.artist)));
  return (
    <Shell listener={listener} active="week">
      <WeekView
        week={week}
        links={links}
        members={members}
        listener={listener}
        others={others.map((pick, index) => ({ pick, links: otherLinks[index] }))}
      />
    </Shell>
  );
}
