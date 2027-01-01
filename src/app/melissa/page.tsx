import type { Metadata, Viewport } from 'next';
import { getCurrentUser } from '@/lib/auth/session';
import { LoginScreen } from '@/components/LoginScreen';
import { ideUrlFromEnv } from '@/lib/ide';
import { LichteMelissa } from './LichteMelissa';

export const metadata: Metadata = {
  title: 'Melissa',
  manifest: '/melissa/manifest.webmanifest',
  appleWebApp: { capable: true, title: 'Melissa', statusBarStyle: 'black-translucent' },
  icons: { apple: '/melissa/icoon.svg' },
};

export const viewport: Viewport = {
  themeColor: '#111111',
  width: 'device-width',
  initialScale: 1,
  viewportFit: 'cover',
};

// Light Melissa: to-do and today's list from the phone, also when the pc is off. See src/lib/melissa/wachtrij.ts.
export default async function MelissaPage() {
  const user = await getCurrentUser();
  if (!user) {
    return <LoginScreen next="/melissa" />;
  }
  return (
    <main className="relative min-h-screen overflow-hidden px-4 pb-10 pt-[max(1.5rem,env(safe-area-inset-top))]">
      <div className="fx-glow pointer-events-none absolute -top-40 left-1/2 h-[30rem] w-[30rem] -translate-x-1/2 rounded-full bg-accent/10 blur-[130px]" />
      <div className="relative mx-auto w-full max-w-md">
        <LichteMelissa ideUrl={ideUrlFromEnv()} />
      </div>
    </main>
  );
}
