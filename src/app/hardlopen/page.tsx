import Link from 'next/link';
import { getCurrentUser } from '@/lib/auth/session';
import { LoginScreen } from '@/components/LoginScreen';
import { loadNotebook, type Claim } from '@/lib/hardlopen/notebook';

const STATUS_STYLE: Record<string, string> = {
  open: 'bg-surface-strong text-ink',
  gesteund: 'bg-accent/15 text-accent',
  verworpen: 'bg-surface text-muted line-through',
};

function Badge({ label, value, style }: { label: string; value: string; style: string }) {
  const isEmpty = value === '';
  if (isEmpty) {
    return null;
  }
  return (
    <span className={`inline-flex gap-1.5 rounded-full px-3 py-1 text-xs ${style}`}>
      <span className="opacity-60">{label}</span>
      <span>{value}</span>
    </span>
  );
}

function Overview({ claims }: { claims: Claim[] }) {
  const isEmpty = claims.length === 0;
  if (isEmpty) {
    return <p className="mt-10 rounded-2xl bg-surface p-5 text-sm text-muted">Nog geen stellingen.</p>;
  }
  return (
    <div className="article wide fx-rise mt-10 overflow-x-auto" style={{ '--delay': '120ms' } as React.CSSProperties}>
      <table>
        <thead>
          <tr>
            <th>#</th>
            <th>Stelling</th>
            <th>Status</th>
            <th>Zekerheid</th>
            <th className="hidden sm:table-cell">Herzien</th>
          </tr>
        </thead>
        <tbody>
          {claims.map((claim) => (
            <tr key={claim.id}>
              <td className="text-accent">{claim.id}</td>
              <td>
                <a href={`#${claim.id}`} className={claim.status === 'verworpen' ? 'line-through' : ''}>
                  {claim.title}
                </a>
              </td>
              <td>{claim.status}</td>
              <td>{claim.confidence || '–'}</td>
              <td className="hidden whitespace-nowrap sm:table-cell">{claim.revised || '–'}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

function ClaimSection({ claim }: { claim: Claim }) {
  const isRejected = claim.status === 'verworpen';
  return (
    <section id={claim.id} className="mt-20 scroll-mt-6">
      <span className="data rounded-full bg-accent px-2.5 py-1 text-xs text-white">{claim.id}</span>
      <h2 className={`serif mt-4 text-3xl leading-tight sm:text-4xl ${isRejected ? 'text-muted line-through' : ''}`}>{claim.title}</h2>
      <div className="mt-4 flex flex-wrap gap-2">
        <Badge label="Status" value={claim.status} style={STATUS_STYLE[claim.status] ?? STATUS_STYLE.open} />
        <Badge label="Zekerheid" value={claim.confidence} style="bg-surface text-muted" />
        <Badge label="Sinds" value={claim.since} style="bg-surface text-muted" />
        <Badge label="Herzien" value={claim.revised} style="bg-surface text-muted" />
      </div>
      <div className="article mt-6" dangerouslySetInnerHTML={{ __html: claim.html }} />
    </section>
  );
}

export default async function HardlopenPage() {
  const user = await getCurrentUser();
  const isAuthed = !!user;
  if (!isAuthed) {
    return <LoginScreen next="/hardlopen" />;
  }

  const notebook = await loadNotebook();
  return (
    <main className="min-h-screen px-5 py-12 sm:px-10">
      <div className="mx-auto max-w-3xl">
        <Link href="/" className="text-sm text-muted transition hover:text-ink">
          ← Hub
        </Link>
        <p className="tracked mt-10 text-muted">Werkdocument{notebook.lastRevised ? ` · herzien ${notebook.lastRevised}` : ''}</p>
        <h1 className="serif fx-rise mt-3 text-6xl leading-none sm:text-7xl">Hardlopen</h1>
        <div className="article fx-rise mt-6 text-muted" style={{ '--delay': '60ms' } as React.CSSProperties} dangerouslySetInnerHTML={{ __html: notebook.introHtml }} />
        <Overview claims={notebook.claims} />
        {notebook.claims.map((claim) => (
          <ClaimSection key={claim.id} claim={claim} />
        ))}
        {notebook.sections.map((section) => (
          <section key={section.title} className="mt-20 rounded-3xl bg-surface p-6">
            <h2 className="tracked text-muted">{section.title}</h2>
            <div className="article mt-4 text-base text-muted" dangerouslySetInnerHTML={{ __html: section.html }} />
          </section>
        ))}
      </div>
    </main>
  );
}
