import { notFound } from 'next/navigation';
import { getListener } from '@/lib/aotw/session';
import { DiscordLogin } from '../login';
import { WeekPage } from '../week';

export const dynamic = 'force-dynamic';

export default async function AlbumWeekPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const listener = await getListener();
  const isAuthed = !!listener;
  if (!isAuthed) {
    return <DiscordLogin />;
  }
  const pickId = Number(id);
  const isValidId = Number.isSafeInteger(pickId) && pickId > 0;
  if (!isValidId) {
    notFound();
  }
  return <WeekPage listener={listener} pickId={pickId} />;
}
