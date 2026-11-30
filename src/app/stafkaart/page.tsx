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
    <main className="contours min-h-screen px-5 py-10 sm:px-10">
      <div className="mx-auto max-w-2xl">
        <Link href="/" className="tracked text-xs font-bold opacity-70">
          ← Hub
        </Link>
        <h1 className="mt-4 font-serif text-5xl sm:text-6xl">Stafkaart</h1>
        <p className="mt-2 text-sm opacity-80">Kies een run.</p>
        <ul className="mt-8 border-t-2 border-forest">
          {runs.map((run) => {
            const km = run.distance / 1000;
            return (
              <li key={run.id} className="border-b border-forest/30">
                <Link href={`/stafkaart/${run.id}`} className="flex items-baseline gap-4 py-4 transition hover:bg-sand-deep/70">
                  <span className="tracked w-24 shrink-0 text-xs font-bold">{shortDate(run.start_date_local)}</span>
                  <span className="min-w-0 flex-1 truncate">{run.name}</span>
                  <span className="shrink-0 font-bold">{formatKm(km)} km</span>
                  <span className="hidden w-16 shrink-0 text-right opacity-70 sm:block">{formatPace(run.moving_time / km)}</span>
                </Link>
              </li>
            );
          })}
        </ul>
      </div>
    </main>
  );
}
