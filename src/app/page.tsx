import Link from 'next/link';
import { PROJECTS } from '@/lib/projects';

export default function Hub() {
  return (
    <main className="contours min-h-screen px-5 py-12 sm:px-10">
      <div className="mx-auto max-w-2xl">
        <p className="tracked text-xs font-bold">Index</p>
        <h1 className="mt-3 font-serif text-6xl leading-none sm:text-7xl">Hub</h1>
        <ul className="mt-12 border-t-2 border-forest">
          {PROJECTS.map((project, index) => (
            <li key={project.slug} className="border-b border-forest/30">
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
      <span className="w-8 shrink-0 text-sm font-bold text-trail">{String(index).padStart(2, '0')}</span>
      <div className="min-w-0 flex-1">
        <p className="font-serif text-2xl">{title}</p>
        <p className="mt-1 text-sm opacity-80">{description}</p>
      </div>
      <span className="tracked shrink-0 text-[10px] font-bold opacity-70">{isLive ? (isPrivate ? 'privé' : 'open') : 'binnenkort'}</span>
    </div>
  );
  if (!isLive) {
    return <div className="opacity-50">{body}</div>;
  }
  return (
    <Link href={`/${slug}`} className="block transition hover:bg-sand-deep/70">
      {body}
    </Link>
  );
}
