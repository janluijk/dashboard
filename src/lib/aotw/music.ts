import { unstable_cache } from 'next/cache';

export type AlbumLinks = { spotifyUrl: string; coverUrl: string | null };

type SpotifySearch = {
  albums?: { items: { external_urls: { spotify: string }; images: { url: string; width: number }[] }[] };
};

type ItunesSearch = { results: { collectionName: string; artistName: string; artworkUrl100?: string }[] };

let spotifyToken: { value: string; expiresAt: number } | null = null;

const WEEK_SECONDS = 60 * 60 * 24 * 7;

const normalize = (value: string) => value.toLowerCase().replace(/\s*[([].*?[)\]]/g, '').replace(/[^\p{L}\p{N}]+/gu, ' ').trim();

function spotifySearchUrl(title: string, artist: string): string {
  return `https://open.spotify.com/search/${encodeURIComponent(`${title} ${artist}`)}`;
}

async function accessToken(): Promise<string | null> {
  const clientId = process.env.SPOTIFY_CLIENT_ID;
  const clientSecret = process.env.SPOTIFY_CLIENT_SECRET;
  const isConfigured = !!clientId && !!clientSecret;
  if (!isConfigured) {
    return null;
  }
  const isFresh = !!spotifyToken && spotifyToken.expiresAt > Date.now() + 60_000;
  if (isFresh) {
    return spotifyToken!.value;
  }
  const res = await fetch('https://accounts.spotify.com/api/token', {
    method: 'POST',
    headers: {
      Authorization: `Basic ${Buffer.from(`${clientId}:${clientSecret}`).toString('base64')}`,
      'Content-Type': 'application/x-www-form-urlencoded',
    },
    body: new URLSearchParams({ grant_type: 'client_credentials' }),
  });
  if (!res.ok) {
    throw new Error(`Spotify token failed: ${res.status}`);
  }
  const body = (await res.json()) as { access_token: string; expires_in: number };
  spotifyToken = { value: body.access_token, expiresAt: Date.now() + body.expires_in * 1000 };
  return spotifyToken.value;
}

async function searchSpotify(title: string, artist: string): Promise<{ url: string; coverUrl: string | null } | null> {
  const bearer = await accessToken();
  const hasToken = !!bearer;
  if (!hasToken) {
    return null;
  }
  const params = new URLSearchParams({ q: `album:${title} artist:${artist}`, type: 'album', limit: '1' });
  const res = await fetch(`https://api.spotify.com/v1/search?${params}`, { headers: { Authorization: `Bearer ${bearer}` } });
  if (!res.ok) {
    throw new Error(`Spotify search failed: ${res.status}`);
  }
  const item = ((await res.json()) as SpotifySearch).albums?.items[0];
  const hasMatch = !!item;
  if (!hasMatch) {
    return null;
  }
  const cover = [...item.images].sort((a, b) => b.width - a.width)[0];
  return { url: item.external_urls.spotify, coverUrl: cover?.url ?? null };
}

async function searchItunesCover(title: string, artist: string): Promise<string | null> {
  const params = new URLSearchParams({ term: `${artist} ${title}`, entity: 'album', limit: '10', country: 'NL' });
  const res = await fetch(`https://itunes.apple.com/search?${params}`);
  if (!res.ok) {
    throw new Error(`iTunes search failed: ${res.status}`);
  }
  const results = ((await res.json()) as ItunesSearch).results.filter((result) => !!result.artworkUrl100);
  const wanted = normalize(title);
  const ranked = [...results].sort((a, b) => rank(normalize(a.collectionName), wanted) - rank(normalize(b.collectionName), wanted));
  const best = ranked[0];
  const hasMatch = !!best && rank(normalize(best.collectionName), wanted) < 3;
  if (!hasMatch) {
    return null;
  }
  return best.artworkUrl100!.replace('100x100bb', '600x600bb');
}

function rank(name: string, wanted: string): number {
  const isExact = name === wanted;
  if (isExact) {
    return 0;
  }
  const isPrefix = name.startsWith(wanted);
  if (isPrefix) {
    return 1;
  }
  const isPartial = name.includes(wanted) || wanted.includes(name);
  return isPartial ? 2 : 3;
}

async function lookup(title: string, artist: string, hasSpotify: boolean): Promise<AlbumLinks> {
  const spotify = hasSpotify ? await searchSpotify(title, artist) : null;
  const hasSpotifyCover = !!spotify?.coverUrl;
  const coverUrl = hasSpotifyCover ? spotify!.coverUrl : await searchItunesCover(title, artist);
  return { spotifyUrl: spotify?.url ?? spotifySearchUrl(title, artist), coverUrl };
}

const cachedLookup = unstable_cache(lookup, ['aotw-album-links-v2'], { revalidate: WEEK_SECONDS });

export async function findAlbum(title: string, artist: string): Promise<AlbumLinks> {
  const hasSpotify = !!process.env.SPOTIFY_CLIENT_ID && !!process.env.SPOTIFY_CLIENT_SECRET;
  return cachedLookup(title, artist, hasSpotify).catch((error) => {
    console.error('Album lookup failed', error);
    return { spotifyUrl: spotifySearchUrl(title, artist), coverUrl: null };
  });
}
