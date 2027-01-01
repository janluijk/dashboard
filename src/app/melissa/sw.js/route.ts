// Service worker for /melissa: the page opens without network (last version from the cache), the to-do queue
// in localStorage does the rest. Served from /melissa/sw.js with scope /melissa (Service-Worker-Allowed).

const SW = `
const CACHE = 'melissa-v1';
const PAGINA = '/melissa';
self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', (e) => e.waitUntil(self.clients.claim()));
self.addEventListener('fetch', (e) => {
  const r = e.request;
  if (r.method !== 'GET') return;
  const url = new URL(r.url);
  if (url.origin !== location.origin) return;
  if (r.mode === 'navigate' && url.pathname === PAGINA) {
    // Network first (fresh page), but after 4 s or without network the cached one.
    e.respondWith((async () => {
      const uitCache = () => caches.match(PAGINA);
      try {
        const res = await Promise.race([fetch(r), new Promise((_, nee) => setTimeout(() => nee(new Error('traag')), 4000))]);
        if (res.ok && !res.redirected) {
          const kopie = res.clone();
          caches.open(CACHE).then((c) => c.put(PAGINA, kopie));
        }
        return res;
      } catch {
        return (await uitCache()) || Response.error();
      }
    })());
    return;
  }
  if (url.pathname.startsWith('/_next/static/') || url.pathname.startsWith('/melissa/icoon') || url.pathname === '/melissa/manifest.webmanifest') {
    // Immutable assets: cache first.
    e.respondWith(caches.match(r).then((hit) => hit || fetch(r).then((res) => {
      if (res.ok) { const kopie = res.clone(); caches.open(CACHE).then((c) => c.put(r, kopie)); }
      return res;
    })));
  }
});
`;

export function GET() {
  return new Response(SW, {
    headers: {
      'content-type': 'text/javascript; charset=utf-8',
      'cache-control': 'no-cache',
      'service-worker-allowed': '/melissa',
    },
  });
}
