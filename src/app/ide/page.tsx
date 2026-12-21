import type { Metadata } from 'next';
import Link from 'next/link';
import { getCurrentUser } from '@/lib/auth/session';
import { LoginScreen } from '@/components/LoginScreen';
import { ideUrlFromEnv } from '@/lib/ide';
import { IdeStatus } from './IdeStatus';

export const metadata: Metadata = {
  title: 'IDE',
};

export default async function IdePage() {
  const user = await getCurrentUser();
  if (!user) {
    return <LoginScreen next="/ide" />;
  }
  const ideUrl = ideUrlFromEnv();
  return (
    <main className="relative flex min-h-screen flex-col items-center justify-center overflow-hidden p-6">
      <div className="fx-glow pointer-events-none absolute h-[34rem] w-[34rem] rounded-full bg-accent/15 blur-[130px]" />
      <div className="relative w-full max-w-md">
        <IdeStatus ideUrl={ideUrl} />
        <Link href="/" className="mt-8 block text-center text-sm text-muted transition hover:text-ink">
          ← Hub
        </Link>
      </div>
    </main>
  );
}
