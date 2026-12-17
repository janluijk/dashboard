import type { CSSProperties } from 'react';
import Link from 'next/link';
import { getCurrentUser } from '@/lib/auth/session';
import { LoginScreen } from '@/components/LoginScreen';
import { loadNotebook, type Claim } from '@/lib/hardlopen/notebook';

const STATUS_STYLE: Record<string, string> = {
  open: 'bg-surface-strong text-ink',
  gesteund: 'bg-accent/15 text-accent',
  verworpen: 'bg-surface-strong text-muted',
};

function ClaimCard({ claim, index }: { claim: Claim; index: number }) {
  const isRejected = claim.status === 'verworpen';
  return (
    <section className="fx-rise rounded-3xl border border-line bg-surface p-6 transition hover:-translate-y-0.5 sm:p-8" style={{ '--delay': `${80 + index * 50}ms` } as CSSProperties}>
      <span className={`inline-flex rounded-full px-3 py-1 text-xs ${STATUS_STYLE[claim.status] ?? STATUS_STYLE.open}`}>{claim.status}</span>
      <h2 className={`serif mt-4 text-2xl leading-tight sm:text-3xl ${isRejected ? 'text-muted' : ''}`}>{claim.title}</h2>
      <div className="article mt-4" dangerouslySetInnerHTML={{ __html: claim.html }} />
    </section>
  );
}

export default async function HardlopenPage() {
  const user = await getCurrentUser();
  if (!user) {
    return <LoginScreen next="/hardlopen" />;
  }

  const notebook = await loadNotebook();
  return (
    <main className="min-h-screen px-5 py-12 sm:px-10">
      <div className="mx-auto max-w-3xl">
        <Link href="/" className="text-sm text-muted transition hover:text-ink">
          ← Hub
        </Link>
        <h1 className="serif fx-rise mt-10 text-6xl leading-none sm:text-7xl">Hardlopen</h1>
        <div className="article fx-rise mt-6 text-muted" style={{ '--delay': '40ms' } as CSSProperties} dangerouslySetInnerHTML={{ __html: notebook.introHtml }} />
        <div className="mt-10 flex flex-col gap-5">
          {notebook.claims.map((claim, index) => (
            <ClaimCard key={claim.title} claim={claim} index={index} />
          ))}
        </div>
        {notebook.sections.map((section) => (
          <details key={section.title} className="mt-12 rounded-3xl border border-line bg-surface p-6">
            <summary className="tracked cursor-pointer text-muted">{section.title}</summary>
            <div className="article mt-4 text-base text-muted" dangerouslySetInnerHTML={{ __html: section.html }} />
          </details>
        ))}
      </div>
    </main>
  );
}
