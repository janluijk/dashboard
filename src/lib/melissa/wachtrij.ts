// Light Melissa (/melissa): to-do items from the to-do zone (/todo/api/items) plus an offline queue.
// Pure logic only, so it runs in node --test; the browser part lives in src/app/melissa/LichteMelissa.tsx.

export type Item = {
  id: string;
  tekst: string;
  af: boolean;
  afOp: string | null;
  /** YYYY-MM-DD, null = later. */
  dag: string | null;
  volgorde: number;
  tijd: string | null;
  kop: string | null;
  gewijzigd: string;
};

/** A change made on the phone that has not reached the to-do app yet. */
export type Wijziging =
  | { soort: 'nieuw'; lokaalId: string; tekst: string; dag: 'vandaag' | null; op: string; /** Sent before without a clear answer. */ verstuurd?: boolean }
  | { soort: 'af'; itemId: string; af: boolean; op: string };

/** "Today" is the date in Amsterdam, like the to-do app counts it. */
export function vandaag(nu: Date = new Date()): string {
  return new Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/Amsterdam', year: 'numeric', month: '2-digit', day: '2-digit' }).format(nu);
}

export function lokaalId(nu = Date.now(), r = Math.random()): string {
  return `lokaal-${nu.toString(36)}-${Math.floor(r * 1e9).toString(36)}`;
}

export const isLokaal = (id: string) => id.startsWith('lokaal-');

/** The list as the phone should show it: server items with queued changes applied on top. */
export function metWachtrij(items: Item[], wachtrij: Wijziging[], dag: string): Item[] {
  let uit = items.map((i) => ({ ...i }));
  for (const w of wachtrij) {
    if (w.soort === 'nieuw') {
      const maxVolgorde = Math.max(0, ...uit.filter((i) => i.dag === (w.dag ? dag : null)).map((i) => i.volgorde));
      uit.push({ id: w.lokaalId, tekst: w.tekst, af: false, afOp: null, dag: w.dag ? dag : null, volgorde: maxVolgorde + 1, tijd: null, kop: null, gewijzigd: w.op });
    } else {
      uit = uit.map((i) => (i.id === w.itemId ? { ...i, af: w.af, afOp: w.af ? w.op : null } : i));
    }
  }
  return uit;
}

/** Ticking off an item that only exists in the queue changes the queued item instead of queueing a second change. */
export function vinkInWachtrij(wachtrij: Wijziging[], itemId: string, af: boolean, op: string): Wijziging[] {
  if (isLokaal(itemId)) {
    // Ticking off something you just jotted down and never sent: it simply never needs to be sent.
    return af ? wachtrij.filter((w) => !(w.soort === 'nieuw' && w.lokaalId === itemId)) : wachtrij;
  }
  const zonder = wachtrij.filter((w) => !(w.soort === 'af' && w.itemId === itemId));
  return [...zonder, { soort: 'af', itemId, af, op }];
}

export type Groepen = { vandaag: Item[]; blijvenLiggen: Item[]; afVandaag: Item[]; later: number; gepland: number };

/** What the page shows: today's open items, older open items with a date, what was done today, and counts. */
export function groepeer(items: Item[], dag: string): Groepen {
  const open = items.filter((i) => !i.af);
  const opVolgorde = (a: Item, b: Item) => (a.dag ?? '').localeCompare(b.dag ?? '') || (a.tijd ?? '99').localeCompare(b.tijd ?? '99') || a.volgorde - b.volgorde;
  return {
    vandaag: open.filter((i) => i.dag === dag).sort(opVolgorde),
    blijvenLiggen: open.filter((i) => i.dag !== null && i.dag < dag).sort(opVolgorde),
    afVandaag: items.filter((i) => i.af && (i.dag === dag || (i.afOp !== null && vandaag(new Date(i.afOp)) === dag))).sort(opVolgorde),
    later: open.filter((i) => i.dag === null).length,
    gepland: open.filter((i) => i.dag !== null && i.dag > dag).length,
  };
}

/**
 * Was a queued "nieuw" already stored on an earlier try whose answer got lost? Then the server has an item
 * with the same text, created at or after the moment it was queued. Prevents doubles after a flaky connection.
 */
export function alOpServer(w: Extract<Wijziging, { soort: 'nieuw' }>, items: Item[]): boolean {
  const norm = (s: string) => s.trim().toLowerCase();
  // Two minutes of slack for a phone clock that runs ahead of the server.
  const vanaf = Date.parse(w.op) - 2 * 60_000;
  return items.some((i) => norm(i.tekst) === norm(w.tekst) && Date.parse(i.gewijzigd) >= vanaf);
}
