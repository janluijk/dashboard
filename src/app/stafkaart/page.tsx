import Link from 'next/link';
import { getCurrentUser } from '@/lib/auth/session';
import { fetchRecentRuns, getStravaClient } from '@/lib/strava/client';
import { formatKm, formatPace } from '@/lib/stafkaart/card-data';
import { LoginScreen } from '@/components/LoginScreen';

export const dynamic = 'force-dynamic';

function shortDate(startLocal: string): string {
  return new Date(startLocal).toLocaleDateString('nl-NL', { weekday: 'short', day: 'numeric', month: 'short', timeZone: 'UTC' });
}

export default async function StafkaartPage() {
  const user = await getCurrentUser();
  const isAuthed = !!user;
  if (!isAuthed) {
    return <LoginScreen next="/stafkaart" />;
  }

  const client = await getStravaClient(user.id);
  const runs = await fetchRecentRuns(client, 15);

  return (
    <main className="min-h-screen px-5 py-10 sm:px-10">
      <div className="mx-auto max-w-2xl">
        <Link href="/" className="tracked text-xs text-muted hover:text-ink">
          ← Hub
        </Link>
        <h1 className="mt-4 font-serif text-5xl sm:text-6xl">Stafkaart</h1>
        <p className="mt-2 text-base text-muted">Kies een run.</p>
        <div className="tracked mt-8 flex gap-4 border-y-2 border-ink py-2 text-[10px] text-muted">
          <span className="w-24 shrink-0">Datum</span>
          <span className="flex-1">Run</span>
          <span className="shrink-0">Km</span>
          <span className="hidden w-16 shrink-0 text-right sm:block">Min/km</span>
        </div>
        <ul className="border-b-2 border-ink">
          {runs.map((run) => {
            const km = run.distance / 1000;
            return (
              <li key={run.id} className="border-b border-rule last:border-b-0">
                <Link href={`/stafkaart/${run.id}`} className="flex items-baseline gap-4 py-3 transition hover:bg-paper-deep">
                  <span className="data w-24 shrink-0 text-xs text-muted">{shortDate(run.start_date_local)}</span>
                  <span className="min-w-0 flex-1 truncate text-lg">{run.name}</span>
                  <span className="data shrink-0">{formatKm(km)}</span>
                  <span className="data hidden w-16 shrink-0 text-right text-muted sm:block">{formatPace(run.moving_time / km)}</span>
                </Link>
              </li>
            );
          })}
        </ul>
      </div>
    </main>
  );
}
