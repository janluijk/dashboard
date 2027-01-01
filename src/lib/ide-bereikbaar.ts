'use client';

const TIMEOUT_MS = 4000;

/**
 * Is the pc reachable from this browser? A `no-cors` GET of /health: the browser sends no Origin
 * header with it, so the IDE's Host/Origin/Tailscale checks stay exactly as they are and nothing
 * on the IDE side needs to allow the hub. The response is opaque; we only learn "something
 * answered" (pc on, Tailscale on in this browser's device) or "network error" (pc off or no
 * Tailscale). Vercel never talks to the pc; this runs in Jan's browser only.
 */
export async function isReachable(ideUrl: string): Promise<boolean> {
  try {
    await fetch(`${ideUrl}/health`, {
      mode: 'no-cors',
      cache: 'no-store',
      credentials: 'omit',
      referrerPolicy: 'no-referrer',
      signal: AbortSignal.timeout(TIMEOUT_MS),
    });
    return true;
  } catch {
    return false;
  }
}
