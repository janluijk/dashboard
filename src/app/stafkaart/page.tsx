import Link from 'next/link';
import { getCurrentUser } from '@/lib/auth/session';
import { formatKm, formatPace } from '@/lib/stafkaart/card-data';
import { fetchRecentRuns } from '@/lib/stafkaart/source';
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

  const runs = await fetchRecentRuns(15);

  return (
    <main className="min-h-screen px-5 py-10 sm:px-10">
      <div className="mx-auto max-w-2xl">
        <Link href="/" className="text-sm text-muted transition hover:text-ink">
          ← Hub
        </Link>
        <h1 className="serif fx-rise mt-6 text-5xl sm:text-6xl">Stafkaart</h1>
        {runs === null ? <p className="mt-8 text-sm text-muted">Geen verbinding met intervals.icu.</p> : null}
        <ul className="mt-8 space-y-2">
          {(runs ?? []).map((run, index) => {
            const km = run.distance / 1000;
            return (
              <li key={run.id} className="fx-rise" style={{ '--delay': `${index * 35}ms` } as React.CSSProperties}>
                <Link
                  href={`/stafkaart/${run.id}`}
                  className="group flex items-center gap-4 rounded-2xl border border-line bg-surface px-4 py-3 transition duration-300 hover:-translate-y-0.5 hover:border-accent/40 hover:bg-surface-strong"
                >
                  <span className="w-24 shrink-0 text-xs text-muted">{shortDate(run.start_date_local)}</span>
                  <span className="min-w-0 flex-1 truncate">{run.name ?? 'Run'}</span>
                  <span className="data shrink-0 text-accent">{formatKm(km)}</span>
                  <span className="data hidden w-14 shrink-0 text-right text-sm text-muted sm:block">{formatPace(run.movingTime / km)}</span>
                  <span className="text-muted transition group-hover:translate-x-1 group-hover:text-accent">→</span>
                </Link>
              </li>
            );
          })}
        </ul>
      </div>
    </main>
  );
}
