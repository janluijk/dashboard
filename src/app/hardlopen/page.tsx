import Link from 'next/link';
import { getCurrentUser } from '@/lib/auth/session';
import { LoginScreen } from '@/components/LoginScreen';
import { loadNotebook, type Claim } from '@/lib/hardlopen/notebook';

const STATUS_STYLE: Record<string, string> = {
  open: 'border-muted text-muted',
  gesteund: 'border-accent text-accent',
  verworpen: 'border-rule bg-paper-deep text-muted line-through',
};

function Badge({ label, value, style }: { label: string; value: string; style: string }) {
  const isEmpty = value === '';
  if (isEmpty) {
    return null;
  }
  return (
    <span className={`tracked inline-flex gap-1.5 border px-2 py-1 text-[10px] ${style}`}>
      <span className="opacity-70">{label}</span>
      <span>{value}</span>
    </span>
  );
}

function Overview({ claims }: { claims: Claim[] }) {
  const isEmpty = claims.length === 0;
  if (isEmpty) {
    return <p className="data mt-10 border-y-2 border-rule py-4 text-sm text-muted">Nog geen stellingen.</p>;
  }
  return (
    <div className="article wide mt-10 overflow-x-auto">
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
    <section id={claim.id} className="mt-16 scroll-mt-6 border-t-2 border-accent pt-5">
      <p className="data text-sm text-accent">{claim.id}</p>
      <h2 className={`mt-1 font-serif text-3xl leading-tight ${isRejected ? 'text-muted line-through' : ''}`}>{claim.title}</h2>
      <div className="mt-3 flex flex-wrap gap-2">
        <Badge label="Status" value={claim.status} style={STATUS_STYLE[claim.status] ?? STATUS_STYLE.open} />
        <Badge label="Zekerheid" value={claim.confidence} style="border-rule text-muted" />
        <Badge label="Sinds" value={claim.since} style="border-rule text-muted" />
        <Badge label="Herzien" value={claim.revised} style="border-rule text-muted" />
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
        <Link href="/" className="tracked text-xs text-muted hover:text-ink">
          ← Hub
        </Link>
        <p className="tracked mt-8 text-xs text-muted">Werkdocument{notebook.lastRevised ? ` · herzien ${notebook.lastRevised}` : ''}</p>
        <h1 className="mt-3 font-serif text-5xl leading-none sm:text-6xl">Hardlopen</h1>
        <div className="article mt-6 text-muted" dangerouslySetInnerHTML={{ __html: notebook.introHtml }} />
        <Overview claims={notebook.claims} />
        {notebook.claims.map((claim) => (
          <ClaimSection key={claim.id} claim={claim} />
        ))}
        {notebook.sections.map((section) => (
          <section key={section.title} className="mt-16 border-t-2 border-rule pt-5">
            <h2 className="tracked text-xs text-muted">{section.title}</h2>
            <div className="article mt-4 text-base text-muted" dangerouslySetInnerHTML={{ __html: section.html }} />
          </section>
        ))}
      </div>
    </main>
  );
}
