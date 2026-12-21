import Link from 'next/link';
import { getCurrentUser } from '@/lib/auth/session';
import { PROJECTS, type Project } from '@/lib/projects';
import { ZONES, zoneUrl } from '@/lib/zones';
import { TodayZen } from './trainingsplan/TodayZen';

const delay = (ms: number) => ({ '--delay': `${ms}ms` }) as React.CSSProperties;

export default async function Hub() {
  const user = await getCurrentUser();
  const isAuthed = !!user;
  return (
    <main className="relative min-h-screen overflow-x-clip">
      <div className="fx-glow pointer-events-none absolute -top-48 left-1/2 -z-10 h-[32rem] w-[48rem] -translate-x-1/2 rounded-full bg-accent/15 blur-[140px]" />
      {isAuthed && <TodayZen />}
      <div className={`mx-auto px-6 pb-16 sm:px-10 ${isAuthed ? 'max-w-[45rem] pt-4' : 'max-w-2xl pt-24'}`}>
        {isAuthed ? (
          <p className="tracked text-muted">Projecten</p>
        ) : (
          <h1 className="serif fx-rise text-7xl leading-none sm:text-8xl">Hub</h1>
        )}
        <ul className={`${isAuthed ? 'mt-4' : 'mt-12'} grid gap-3 sm:grid-cols-2`}>
          {PROJECTS.map((project, index) => (
            <li key={project.slug} className="fx-rise" style={delay(80 + index * 60)}>
              <ProjectTile index={index + 1} project={project} />
            </li>
          ))}
        </ul>
      </div>
    </main>
  );
}

function isZoneLive(slug: string): boolean {
  const zone = ZONES.find((z) => z.path === `/${slug}`);
  return !!zone && !!zoneUrl(zone);
}

function ProjectTile({ index, project }: { index: number; project: Project }) {
  const isLive = project.isLive && (!project.isZone || isZoneLive(project.slug));
  const body = (
    <div className="flex h-full flex-col gap-6 p-5">
      <div className="flex items-center justify-between">
        <span className="data text-sm text-accent">{String(index).padStart(2, '0')}</span>
        <span className="text-xs text-muted">{isLive ? (project.isPrivate ? 'privé' : 'open') : 'binnenkort'}</span>
      </div>
      <div>
        <p className="serif text-2xl leading-tight">{project.title}</p>
        <p className="mt-1 text-sm text-muted">{project.description}</p>
      </div>
    </div>
  );
  const tileClass = 'block h-full rounded-3xl border border-line bg-surface';
  if (!isLive) {
    return <div className={`${tileClass} opacity-40`}>{body}</div>;
  }
  const liveClass = `${tileClass} group transition duration-300 hover:-translate-y-1 hover:border-accent/40 hover:bg-surface-strong hover:shadow-[0_24px_60px_-30px_rgb(252_76_2/0.6)]`;
  // Another zone is another Next.js app: a full page load, not client-side navigation.
  if (project.isZone) {
    return (
      <a href={`/${project.slug}`} className={liveClass}>
        {body}
      </a>
    );
  }
  return (
    <Link href={`/${project.slug}`} className={liveClass}>
      {body}
    </Link>
  );
}
