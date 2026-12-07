import type { Metadata } from 'next';
import { getCurrentUser } from '@/lib/auth/session';
import { LoginScreen } from '@/components/LoginScreen';
import { TrainingsplanView } from './TrainingsplanView';

export const metadata: Metadata = {
  title: 'Trainingsplan',
};

export default async function TrainingsplanPage() {
  const user = await getCurrentUser();
  const isAuthed = !!user;
  if (!isAuthed) {
    return <LoginScreen next="/trainingsplan" />;
  }
  return <TrainingsplanView share={null} />;
}
