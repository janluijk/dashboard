import type { Metadata } from 'next';
import { getCurrentUser } from '@/lib/auth/session';
import { LoginScreen } from '@/components/LoginScreen';
import { TrainingsplanView } from './TrainingsplanView';
import type { ViewParam } from './view-mode';

export const metadata: Metadata = {
  title: 'Trainingsplan',
};

export default async function TrainingsplanPage({ searchParams }: { searchParams: Promise<{ view?: ViewParam }> }) {
  const user = await getCurrentUser();
  const isAuthed = !!user;
  if (!isAuthed) {
    return <LoginScreen next="/trainingsplan" />;
  }
  const { view } = await searchParams;
  return <TrainingsplanView share={null} viewParam={view} />;
}
