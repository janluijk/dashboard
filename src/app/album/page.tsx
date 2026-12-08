import { getListener } from '@/lib/aotw/session';
import { DiscordLogin } from './login';
import { WeekPage } from './week';

export const dynamic = 'force-dynamic';

export default async function AlbumPage({ searchParams }: { searchParams: Promise<{ login?: string }> }) {
  const { login } = await searchParams;
  const listener = await getListener();
  const isAuthed = !!listener;
  if (!isAuthed) {
    return <DiscordLogin error={login} />;
  }
  return <WeekPage listener={listener} pickId={null} />;
}
