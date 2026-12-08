'use client';

import { useEffect } from 'react';
import { useRouter } from 'next/navigation';

export function LiveRefresh({ seconds = 15 }: { seconds?: number }) {
  const router = useRouter();
  useEffect(() => {
    const refresh = () => {
      const isVisible = document.visibilityState === 'visible';
      if (isVisible) {
        router.refresh();
      }
    };
    const timer = setInterval(refresh, seconds * 1000);
    document.addEventListener('visibilitychange', refresh);
    return () => {
      clearInterval(timer);
      document.removeEventListener('visibilitychange', refresh);
    };
  }, [router, seconds]);
  return null;
}
