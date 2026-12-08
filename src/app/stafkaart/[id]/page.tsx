import Link from 'next/link';
import { notFound } from 'next/navigation';
import { getCurrentUser } from '@/lib/auth/session';
import { buildCardData } from '@/lib/stafkaart/card-data';
import { loadRun } from '@/lib/stafkaart/source';
import { LoginScreen } from '@/components/LoginScreen';
import { CardEditor } from './CardEditor';

export const dynamic = 'force-dynamic';

export default async function StafkaartRunPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const user = await getCurrentUser();
  const isAuthed = !!user;
  if (!isAuthed) {
    return <LoginScreen next={`/stafkaart/${id}`} />;
  }

  const run = await loadRun(id);
  if (!run) {
    notFound();
  }
  const data = buildCardData(run.card);

  return (
    <main className="min-h-screen px-5 py-8 sm:px-10">
      <div className="mx-auto max-w-md">
        <Link href="/stafkaart" className="text-sm text-muted transition hover:text-ink">
          ← Runs
        </Link>
        <CardEditor activityId={id} initialTitle={data.title} fileName={`stafkaart-${run.date}.png`} />
      </div>
    </main>
  );
}
