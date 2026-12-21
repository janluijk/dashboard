import type { Metadata } from 'next';
import Link from 'next/link';
import { cookies } from 'next/headers';
import { DENIED_COOKIE } from '@/lib/auth/allowlist';

export const metadata: Metadata = {
  title: 'Geen toegang',
};

export default async function Geweigerd() {
  const jar = await cookies();
  const raw = jar.get(DENIED_COOKIE)?.value ?? '';
  const athleteId = /^\d+$/.test(raw) ? raw : null;
  return (
    <main className="relative flex min-h-screen items-center justify-center overflow-hidden p-6">
      <div className="fx-glow absolute h-[34rem] w-[34rem] rounded-full bg-accent/10 blur-[120px]" />
      <div className="fx-rise relative w-full max-w-sm text-center">
        <h1 className="serif text-5xl leading-none">Geen toegang</h1>
        <p className="mt-4 text-muted">Dit Strava-account mag niet inloggen op deze hub.</p>
        {athleteId && (
          <p className="mt-6 text-sm text-muted">
            Strava-id <span className="data text-ink">{athleteId}</span>
          </p>
        )}
        <Link href="/" className="pill mt-10 border border-line bg-surface px-6 py-3 transition hover:text-ink">
          ← Hub
        </Link>
      </div>
    </main>
  );
}
