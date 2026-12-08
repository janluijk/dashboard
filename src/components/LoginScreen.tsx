import Link from 'next/link';

export function LoginScreen({ next }: { next: string }) {
  return (
    <main className="relative flex min-h-screen items-center justify-center overflow-hidden p-6">
      <div className="fx-glow absolute h-[34rem] w-[34rem] rounded-full bg-accent/20 blur-[120px]" />
      <div className="fx-rise relative w-full max-w-sm text-center">
        <h1 className="serif text-5xl leading-none">Even inloggen</h1>
        <p className="mt-4 text-muted">Dit deel leest je runs uit Strava.</p>
        <a href={`/api/auth/login?next=${encodeURIComponent(next)}`} className="pill mt-10 bg-accent px-6 py-3 text-white hover:bg-accent-deep">
          Verbind Strava
        </a>
        <Link href="/" className="mt-6 block text-sm text-muted transition hover:text-ink">
          ← Hub
        </Link>
      </div>
    </main>
  );
}
