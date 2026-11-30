import Link from 'next/link';

export function LoginScreen({ next }: { next: string }) {
  return (
    <main className="contours flex min-h-screen items-center justify-center p-6">
      <div className="w-full max-w-sm border-2 border-forest bg-sand p-8">
        <p className="tracked text-xs font-bold">Privé</p>
        <h1 className="mt-2 font-serif text-4xl">Even inloggen</h1>
        <p className="mt-3 text-sm opacity-80">Dit deel leest je runs uit Strava.</p>
        <a
          href={`/api/auth/login?next=${encodeURIComponent(next)}`}
          className="tracked mt-6 block bg-trail px-4 py-3 text-center text-sm font-bold text-sand transition hover:opacity-90"
        >
          Verbind Strava
        </a>
        <Link href="/" className="tracked mt-4 block text-center text-xs opacity-70">
          ← Hub
        </Link>
      </div>
    </main>
  );
}
