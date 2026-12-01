import Link from 'next/link';

export function LoginScreen({ next }: { next: string }) {
  return (
    <main className="flex min-h-screen items-center justify-center p-6">
      <div className="w-full max-w-sm border-y-2 border-ink py-8">
        <p className="tracked text-xs text-muted">Privé</p>
        <h1 className="mt-2 font-serif text-4xl">Even inloggen</h1>
        <p className="mt-3 text-base text-muted">Dit deel leest je runs uit Strava.</p>
        <a
          href={`/api/auth/login?next=${encodeURIComponent(next)}`}
          className="tracked mt-6 block bg-accent px-4 py-3 text-center text-sm text-white transition hover:bg-accent-deep"
        >
          Verbind Strava
        </a>
        <Link href="/" className="tracked mt-4 block text-center text-xs text-muted hover:text-ink">
          ← Hub
        </Link>
      </div>
    </main>
  );
}
