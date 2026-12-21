'use client';

import { useCallback, useEffect, useState } from 'react';

type State = 'checking' | 'on' | 'off';

const TIMEOUT_MS = 4000;
const RECHECK_MS = 30_000;
// Fixed window name: opening the IDE twice jumps to the tab that is already open.
const IDE_WINDOW = 'melissa-ide';

/**
 * Is the pc reachable from this browser? A `no-cors` GET of /health: the browser sends no Origin
 * header with it, so the IDE's Host/Origin/Tailscale checks stay exactly as they are and nothing
 * on the IDE side needs to allow the hub. The response is opaque; we only learn "something
 * answered" (pc on, Tailscale on in this browser's device) or "network error" (pc off or no
 * Tailscale). Vercel never talks to the pc; this runs in Jan's browser only.
 */
async function isReachable(ideUrl: string): Promise<boolean> {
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

export function IdeStatus({ ideUrl }: { ideUrl: string | null }) {
  const [state, setState] = useState<State>('checking');

  const check = useCallback(async () => {
    if (!ideUrl) {
      return;
    }
    setState('checking');
    setState((await isReachable(ideUrl)) ? 'on' : 'off');
  }, [ideUrl]);

  useEffect(() => {
    if (!ideUrl) {
      return;
    }
    void check();
    const onFocus = () => void check();
    window.addEventListener('focus', onFocus);
    const timer = window.setInterval(() => {
      if (document.visibilityState === 'visible') {
        void check();
      }
    }, RECHECK_MS);
    return () => {
      window.removeEventListener('focus', onFocus);
      window.clearInterval(timer);
    };
  }, [ideUrl, check]);

  if (!ideUrl) {
    return (
      <Card eyebrow="IDE" title="Geen adres">
        <p className="mt-3 text-muted">
          Zet <span className="data text-ink">IDE_URL</span> in Vercel op het Tailscale-adres van je pc.
        </p>
      </Card>
    );
  }

  if (state === 'on') {
    return (
      <Card eyebrow={<Dot on>pc staat aan</Dot>} title="De IDE">
        <a href={ideUrl} target={IDE_WINDOW} rel="noreferrer" className="pill mt-8 bg-accent px-6 py-3 text-white hover:bg-accent-deep">
          Open de IDE ↗
        </a>
      </Card>
    );
  }

  return (
    <div className="flex flex-col gap-3">
      <Card eyebrow={<Dot on={false}>{state === 'checking' ? 'even kijken' : 'niet bereikbaar'}</Dot>} title={state === 'checking' ? 'Pc zoeken…' : 'Pc staat uit'}>
        {state === 'off' && (
          <>
            <p className="mt-3 text-sm text-muted">Of Tailscale staat uit op dit apparaat.</p>
            <div className="mt-6 flex flex-wrap items-center justify-center gap-3">
              <button type="button" onClick={() => void check()} className="pill border border-line bg-surface px-5 py-2 text-sm transition hover:text-ink">
                Opnieuw
              </button>
              <a href={ideUrl} target={IDE_WINDOW} rel="noreferrer" className="text-sm text-muted transition hover:text-ink">
                Toch openen ↗
              </a>
            </div>
          </>
        )}
      </Card>
      {state === 'off' && (
        // Placeholder for the light Melissa (/melissa, step 4 of previews/vercel-hybride).
        <div className="fx-rise rounded-3xl border border-dashed border-line p-5 text-center" style={{ '--delay': '120ms' } as React.CSSProperties}>
          <p className="tracked text-muted">Lichte Melissa</p>
          <p className="mt-1 text-sm text-muted">Komt hier: praten zonder pc.</p>
        </div>
      )}
    </div>
  );
}

function Card({ eyebrow, title, children }: { eyebrow: React.ReactNode; title: string; children?: React.ReactNode }) {
  return (
    <section className="fx-rise rounded-3xl border border-line bg-surface p-8 text-center">
      <div className="tracked flex justify-center text-muted">{eyebrow}</div>
      <h1 className="serif mt-3 text-5xl leading-none">{title}</h1>
      {children}
    </section>
  );
}

function Dot({ on, children }: { on: boolean; children: React.ReactNode }) {
  return (
    <span className="inline-flex items-center gap-2">
      <span className={`h-2 w-2 rounded-full ${on ? 'bg-accent shadow-[0_0_12px_rgb(252_76_2/0.8)]' : 'bg-muted/50'}`} />
      {children}
    </span>
  );
}
