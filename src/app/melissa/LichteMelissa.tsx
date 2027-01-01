'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { alOpServer, groepeer, lokaalId, metWachtrij, vandaag, vinkInWachtrij, type Item, type Wijziging } from '@/lib/melissa/wachtrij';
import { isReachable } from '@/lib/ide-bereikbaar';

// Light Melissa: jot down a to-do in two taps, see today, tick things off. Works without the pc (talks to the
// to-do zone via /todo/api/items with the hub cookie) and without network (queue in localStorage, synced later).

const API = '/todo/api/items';
const OPSLAG_LIJST = 'melissa.lijst';
const OPSLAG_WACHTRIJ = 'melissa.wachtrij';
const OPSLAG_DAG = 'melissa.notitiedag';
const ELKE_MS = 30_000;

type Stand = 'ja' | 'nee' | 'onbekend';
type Sync = { internet: Stand; todo: Stand | 'login'; pc: Stand; bijgewerkt: string | null };

function lees<T>(sleutel: string, anders: T): T {
  try {
    const v = localStorage.getItem(sleutel);
    return v ? (JSON.parse(v) as T) : anders;
  } catch {
    return anders;
  }
}
const schrijf = (sleutel: string, v: unknown) => localStorage.setItem(sleutel, JSON.stringify(v));

class Login extends Error {}
class Weg extends Error {}

async function api(pad: string, init?: { method: string; body?: unknown }): Promise<Response> {
  let r: Response;
  try {
    r = await fetch(`${API}${pad}`, {
      method: init?.method ?? 'GET',
      headers: init?.body ? { 'content-type': 'application/json' } : undefined,
      body: init?.body ? JSON.stringify(init.body) : undefined,
      cache: 'no-store',
      signal: AbortSignal.timeout(10_000),
    });
  } catch {
    throw new Weg();
  }
  if (r.status === 401) throw new Login();
  if (r.status >= 500) throw new Weg();
  return r;
}

async function haalLijst(): Promise<Item[]> {
  const r = await api('');
  if (!r.ok) throw new Weg();
  return ((await r.json()) as { items: Item[] }).items;
}

type Herkenner = { lang: string; interimResults: boolean; continuous: boolean; start(): void; stop(): void; onresult: ((e: { results: ArrayLike<ArrayLike<{ transcript: string }> & { isFinal: boolean }> }) => void) | null; onend: (() => void) | null; onerror: ((e: { error: string }) => void) | null };
function maakHerkenner(): Herkenner | null {
  const w = window as unknown as { SpeechRecognition?: new () => Herkenner; webkitSpeechRecognition?: new () => Herkenner };
  const K = w.SpeechRecognition ?? w.webkitSpeechRecognition;
  return K && window.isSecureContext ? new K() : null;
}

export function LichteMelissa({ ideUrl }: { ideUrl: string | null }) {
  const [items, setItems] = useState<Item[]>([]);
  const [wachtrij, setWachtrij] = useState<Wijziging[]>([]);
  const [tekst, setTekst] = useState('');
  const [opVandaag, setOpVandaag] = useState(true);
  const [sync, setSync] = useState<Sync>({ internet: 'onbekend', todo: 'onbekend', pc: 'onbekend', bijgewerkt: null });
  const [luistert, setLuistert] = useState(false);
  const [kanPraten, setKanPraten] = useState(false);
  const [dag, setDag] = useState(() => vandaag());
  const [geladen, setGeladen] = useState(false);
  const veld = useRef<HTMLInputElement>(null);
  const herkenner = useRef<Herkenner | null>(null);
  const bezig = useRef(false);
  const wachtrijRef = useRef<Wijziging[]>([]);

  const zetWachtrij = useCallback((w: Wijziging[]) => {
    wachtrijRef.current = w;
    schrijf(OPSLAG_WACHTRIJ, w);
    setWachtrij(w);
  }, []);

  /** Send the queue in order, then fetch the fresh list. Stops at the first network error; the rest waits. */
  const synchroniseer = useCallback(async () => {
    if (bezig.current) return;
    if (!navigator.onLine) {
      setSync((s) => ({ ...s, internet: 'nee', todo: 'onbekend' }));
      return;
    }
    bezig.current = true;
    try {
      let lijst: Item[] | null = null;
      while (wachtrijRef.current.length) {
        const w = wachtrijRef.current[0];
        if (w.soort === 'nieuw') {
          if (w.verstuurd) {
            lijst = await haalLijst();
            if (alOpServer(w, lijst)) {
              zetWachtrij(wachtrijRef.current.slice(1));
              continue;
            }
          }
          zetWachtrij([{ ...w, verstuurd: true }, ...wachtrijRef.current.slice(1)]);
          await api('', { method: 'POST', body: { tekst: w.tekst, dag: w.dag } });
        } else {
          // 404 (gone meanwhile) or 400: nothing to retry.
          await api(`/${w.itemId}`, { method: 'PATCH', body: { af: w.af } });
        }
        zetWachtrij(wachtrijRef.current.slice(1));
      }
      lijst = await haalLijst();
      schrijf(OPSLAG_LIJST, { items: lijst, tijd: new Date().toISOString() });
      setItems(lijst);
      setSync((s) => ({ ...s, internet: 'ja', todo: 'ja', bijgewerkt: new Date().toISOString() }));
    } catch (e) {
      if (e instanceof Login) setSync((s) => ({ ...s, internet: 'ja', todo: 'login' }));
      else setSync((s) => ({ ...s, internet: navigator.onLine ? s.internet : 'nee', todo: 'nee' }));
    } finally {
      bezig.current = false;
      setDag(vandaag());
    }
  }, [zetWachtrij]);

  const kijkPc = useCallback(async () => {
    if (!ideUrl || !navigator.onLine) return setSync((s) => ({ ...s, pc: 'nee' }));
    const aan = await isReachable(ideUrl);
    setSync((s) => ({ ...s, pc: aan ? 'ja' : 'nee' }));
  }, [ideUrl]);

  // Start: show what we had, then sync. Re-sync on focus, when the network returns, and every 30 s.
  useEffect(() => {
    const opgeslagen = lees<{ items: Item[]; tijd: string } | null>(OPSLAG_LIJST, null);
    if (opgeslagen) {
      setItems(opgeslagen.items);
      setSync((s) => ({ ...s, bijgewerkt: opgeslagen.tijd }));
    }
    wachtrijRef.current = lees<Wijziging[]>(OPSLAG_WACHTRIJ, []);
    setWachtrij(wachtrijRef.current);
    setOpVandaag(lees(OPSLAG_DAG, true));
    setKanPraten(Boolean(maakHerkenner()));
    setGeladen(true);
    void synchroniseer();
    void kijkPc();

    const online = () => {
      setSync((s) => ({ ...s, internet: 'onbekend' }));
      void synchroniseer();
      void kijkPc();
    };
    const offline = () => setSync((s) => ({ ...s, internet: 'nee', todo: 'onbekend', pc: 'nee' }));
    const zichtbaar = () => {
      if (document.visibilityState !== 'visible') return;
      void synchroniseer();
      void kijkPc();
    };
    window.addEventListener('online', online);
    window.addEventListener('offline', offline);
    document.addEventListener('visibilitychange', zichtbaar);
    const timer = window.setInterval(zichtbaar, ELKE_MS);
    if ('serviceWorker' in navigator) navigator.serviceWorker.register('/melissa/sw.js', { scope: '/melissa' }).catch(() => {});
    return () => {
      window.removeEventListener('online', online);
      window.removeEventListener('offline', offline);
      document.removeEventListener('visibilitychange', zichtbaar);
      clearInterval(timer);
    };
  }, [synchroniseer, kijkPc]);

  function noteer(e?: React.FormEvent) {
    e?.preventDefault();
    const t = tekst.trim();
    if (!t) return;
    zetWachtrij([...wachtrijRef.current, { soort: 'nieuw', lokaalId: lokaalId(), tekst: t, dag: opVandaag ? 'vandaag' : null, op: new Date().toISOString() }]);
    setTekst('');
    veld.current?.focus();
    void synchroniseer();
  }

  function vink(item: Item) {
    zetWachtrij(vinkInWachtrij(wachtrijRef.current, item.id, !item.af, new Date().toISOString()));
    void synchroniseer();
  }

  function wisselDag() {
    setOpVandaag((v) => (schrijf(OPSLAG_DAG, !v), !v));
  }

  function praat() {
    if (luistert) return herkenner.current?.stop();
    const h = maakHerkenner();
    if (!h) return;
    herkenner.current = h;
    h.lang = 'nl-NL';
    h.interimResults = true;
    h.continuous = false;
    const begin = tekst.trim() ? `${tekst.trim()} ` : '';
    h.onresult = (e) => {
      const zin = Array.from(e.results, (r) => r[0]?.transcript ?? '').join('');
      setTekst(begin + zin.charAt(0).toUpperCase() + zin.slice(1));
    };
    h.onend = () => {
      setLuistert(false);
      veld.current?.focus();
    };
    h.onerror = (e) => {
      setLuistert(false);
      if (e.error === 'network') setSync((s) => ({ ...s, internet: 'nee' }));
    };
    setLuistert(true);
    h.start();
  }

  const zichtbaar = metWachtrij(items, wachtrij, dag);
  const g = groepeer(zichtbaar, dag);
  const wacht = new Set(wachtrij.map((w) => (w.soort === 'nieuw' ? w.lokaalId : w.itemId)));
  const datum = new Intl.DateTimeFormat('nl-NL', { weekday: 'long', day: 'numeric', month: 'long', timeZone: 'Europe/Amsterdam' }).format(new Date(`${dag}T12:00:00Z`));

  return (
    <div className="flex flex-col gap-4">
      <header className="flex items-end justify-between gap-3">
        <div>
          <p className="tracked text-muted">Lichte Melissa</p>
          <h1 className="serif mt-1 text-4xl leading-none first-letter:uppercase">{datum}</h1>
        </div>
        <a href="/" className="text-sm text-muted transition hover:text-ink">
          Hub
        </a>
      </header>

      <Verbinding sync={sync} wachtend={wachtrij.length} ideUrl={ideUrl} />

      <form onSubmit={noteer} className="fx-rise rounded-3xl border border-line bg-surface p-3">
        <div className="flex items-center gap-2">
          <input
            ref={veld}
            value={tekst}
            onChange={(e) => setTekst(e.target.value)}
            placeholder={luistert ? 'Ik luister…' : 'Oja, ik moet nog…'}
            autoFocus
            enterKeyHint="done"
            autoComplete="off"
            aria-label="Nieuwe to-do"
            className="min-w-0 flex-1 rounded-2xl bg-transparent px-3 py-3 text-lg outline-none placeholder:text-muted"
          />
          {kanPraten && (
            <button type="button" onClick={praat} aria-label={luistert ? 'Stop met luisteren' : 'Inspreken'} aria-pressed={luistert} className={`pill h-11 w-11 justify-center border border-line text-lg ${luistert ? 'bg-accent text-white' : 'bg-surface'}`}>
              {luistert ? '■' : '🎙'}
            </button>
          )}
          <button type="submit" disabled={!tekst.trim()} aria-label="Noteer" className="pill h-11 w-11 justify-center bg-accent text-xl text-white transition disabled:opacity-40">
            +
          </button>
        </div>
        <div className="mt-2 flex items-center gap-2 px-2 text-sm">
          <span className="text-muted">Op</span>
          <button type="button" onClick={wisselDag} className={`pill px-3 py-1 ${opVandaag ? 'bg-surface-strong text-ink' : 'text-muted'}`} aria-pressed={opVandaag}>
            vandaag
          </button>
          <button type="button" onClick={wisselDag} className={`pill px-3 py-1 ${!opVandaag ? 'bg-surface-strong text-ink' : 'text-muted'}`} aria-pressed={!opVandaag}>
            later
          </button>
        </div>
      </form>

      <Lijst titel="Vandaag" items={g.vandaag} wacht={wacht} onVink={vink} leeg={geladen ? 'Niets meer voor vandaag.' : 'Laden…'} />
      {g.blijvenLiggen.length > 0 && <Lijst titel="Blijven liggen" items={g.blijvenLiggen} wacht={wacht} onVink={vink} toonDag />}
      {g.afVandaag.length > 0 && <Lijst titel="Af" items={g.afVandaag} wacht={wacht} onVink={vink} gedempt />}

      <a href="/todo" className="rounded-3xl border border-line p-4 text-center text-sm text-muted transition hover:text-ink">
        Later {g.later} · gepland {g.gepland} · hele planning ↗
      </a>
    </div>
  );
}

function Lijst({ titel, items, wacht, onVink, leeg, toonDag, gedempt }: { titel: string; items: Item[]; wacht: Set<string>; onVink: (i: Item) => void; leeg?: string; toonDag?: boolean; gedempt?: boolean }) {
  return (
    <section className={`fx-rise rounded-3xl border border-line bg-surface p-4 ${gedempt ? 'opacity-70' : ''}`}>
      <h2 className="tracked px-1 text-muted">
        {titel} {items.length > 0 && <span className="data">{items.length}</span>}
      </h2>
      {items.length === 0 ? (
        <p className="mt-2 px-1 text-sm text-muted">{leeg}</p>
      ) : (
        <ul className="mt-2 flex flex-col">
          {items.map((i) => (
            <li key={i.id}>
              <button type="button" onClick={() => onVink(i)} className="flex w-full items-center gap-3 rounded-2xl px-1 py-2.5 text-left transition hover:bg-surface-strong" aria-pressed={i.af}>
                <span className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-full border-2 text-xs ${i.af ? 'border-accent bg-accent text-white' : 'border-muted/60'}`}>{i.af ? '✓' : ''}</span>
                <span className={`min-w-0 flex-1 ${i.af ? 'text-muted line-through' : ''}`}>{i.tekst}</span>
                {i.tijd && <span className="data text-sm text-muted">{i.tijd}</span>}
                {toonDag && i.dag && <span className="data text-sm text-muted">{Number(i.dag.slice(8))}-{Number(i.dag.slice(5, 7))}</span>}
                {wacht.has(i.id) && <span className="text-xs text-accent" title="Nog niet verstuurd">wacht</span>}
              </button>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

/** Always visible: internet on this device, to-do app reachable, pc on (then a link to the full IDE). */
function Verbinding({ sync, wachtend, ideUrl }: { sync: Sync; wachtend: number; ideUrl: string | null }) {
  const bijgewerkt = sync.bijgewerkt ? new Intl.DateTimeFormat('nl-NL', { hour: '2-digit', minute: '2-digit', timeZone: 'Europe/Amsterdam' }).format(new Date(sync.bijgewerkt)) : null;
  return (
    <div className="flex flex-wrap items-center gap-1.5 text-xs" role="status" aria-live="polite">
      <Chip stand={sync.internet}>{sync.internet === 'nee' ? 'geen internet' : 'internet'}</Chip>
      {sync.todo === 'login' ? (
        <a href="/api/auth/login?next=/melissa" className="pill border border-accent px-2.5 py-0.5 text-accent">
          to-do: log opnieuw in
        </a>
      ) : (
        <Chip stand={sync.internet === 'nee' ? 'nee' : sync.todo}>{sync.todo === 'nee' || sync.internet === 'nee' ? 'to-do weg' : 'to-do'}</Chip>
      )}
      {sync.pc === 'ja' && ideUrl ? (
        <a href={ideUrl} target="melissa-ide" rel="noreferrer" className="pill border border-line bg-surface px-2.5 py-0.5 transition hover:text-ink">
          <Stip stand="ja" /> pc aan · volle IDE ↗
        </a>
      ) : (
        <Chip stand={sync.pc === 'onbekend' ? 'onbekend' : 'uit'}>{sync.pc === 'onbekend' ? 'pc…' : 'pc uit'}</Chip>
      )}
      {wachtend > 0 && <span className="text-accent">{wachtend} wacht op verbinding</span>}
      {wachtend === 0 && sync.todo !== 'ja' && bijgewerkt && <span className="text-muted">lijst van {bijgewerkt}</span>}
    </div>
  );
}

function Chip({ stand, children }: { stand: Stand | 'login' | 'uit'; children: React.ReactNode }) {
  return (
    <span className={`pill border px-2.5 py-0.5 ${stand === 'nee' ? 'border-accent/60 text-ink' : 'border-line text-muted'}`}>
      <Stip stand={stand} /> {children}
    </span>
  );
}

function Stip({ stand }: { stand: Stand | 'login' | 'uit' }) {
  const kleur = stand === 'ja' ? 'bg-emerald-400' : stand === 'nee' || stand === 'login' ? 'bg-accent animate-pulse' : 'bg-muted/50';
  return <span className={`inline-block h-2 w-2 rounded-full ${kleur}`} />;
}
