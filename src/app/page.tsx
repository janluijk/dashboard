import Link from 'next/link';
import { getCurrentUser } from '@/lib/auth/session';
import { PROJECTS } from '@/lib/projects';
import { TodayZen } from './trainingsplan/TodayZen';

export default async function Hub() {
  const user = await getCurrentUser();
  const isAuthed = !!user;
  return (
    <main className="min-h-screen">
      {isAuthed && <TodayZen />}
      <div className="mx-auto max-w-2xl px-5 py-14 sm:px-10">
        {isAuthed ? (
          <p className="tracked text-xs text-muted">Projecten</p>
        ) : (
          <>
            <p className="tracked text-xs text-muted">Index</p>
            <h1 className="mt-3 font-serif text-6xl leading-none sm:text-7xl">Hub</h1>
          </>
        )}
        <ul className={`${isAuthed ? 'mt-4' : 'mt-12'} border-t-2 border-ink`}>
          {PROJECTS.map((project, index) => (
            <li key={project.slug} className="border-b border-rule last:border-b-2 last:border-ink">
              <ProjectRow index={index + 1} {...project} />
            </li>
          ))}
        </ul>
      </div>
    </main>
  );
}

function ProjectRow({ index, slug, title, description, isPrivate, isLive }: { index: number } & (typeof PROJECTS)[number]) {
  const body = (
    <div className="flex items-baseline gap-4 py-5">
      <span className="data w-8 shrink-0 text-sm text-accent">{String(index).padStart(2, '0')}</span>
      <div className="min-w-0 flex-1">
        <p className="font-serif text-2xl">{title}</p>
        <p className="mt-1 text-base text-muted">{description}</p>
      </div>
      <span className="tracked shrink-0 text-[10px] text-muted">{isLive ? (isPrivate ? 'privé' : 'open') : 'binnenkort'}</span>
    </div>
  );
  if (!isLive) {
    return <div className="opacity-50">{body}</div>;
  }
  return (
    <Link href={`/${slug}`} className="block transition hover:bg-paper-deep">
      {body}
    </Link>
  );
}
