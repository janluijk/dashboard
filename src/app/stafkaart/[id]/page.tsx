import Link from 'next/link';
import { notFound } from 'next/navigation';
import { getCurrentUser } from '@/lib/auth/session';
import { fetchActivity, getStravaClient } from '@/lib/strava/client';
import { buildCardData } from '@/lib/stafkaart/card-data';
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

  const activityId = Number(id);
  const isValidId = Number.isSafeInteger(activityId);
  if (!isValidId) {
    notFound();
  }

  const client = await getStravaClient(user.id);
  const activity = await fetchActivity(client, activityId);
  const data = buildCardData(activity);

  return (
    <main className="min-h-screen px-5 py-8 sm:px-10">
      <div className="mx-auto max-w-md">
        <Link href="/stafkaart" className="text-sm text-muted transition hover:text-ink">
          ← Runs
        </Link>
        <CardEditor activityId={id} initialTitle={data.title} fileName={`stafkaart-${activity.start_date_local.slice(0, 10)}.png`} />
      </div>
    </main>
  );
}
