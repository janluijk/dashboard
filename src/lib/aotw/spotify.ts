import { unstable_cache } from 'next/cache';

export type SpotifyAlbum = { url: string; coverUrl: string | null; isExact: boolean };

type SpotifySearch = {
  albums?: { items: { external_urls: { spotify: string }; images: { url: string; width: number }[] }[] };
};

let token: { value: string; expiresAt: number } | null = null;

export function spotifySearchUrl(title: string, artist: string): string {
  return `https://open.spotify.com/search/${encodeURIComponent(`${title} ${artist}`)}`;
}

async function accessToken(): Promise<string | null> {
  const clientId = process.env.SPOTIFY_CLIENT_ID;
  const clientSecret = process.env.SPOTIFY_CLIENT_SECRET;
  const isConfigured = !!clientId && !!clientSecret;
  if (!isConfigured) {
    return null;
  }
  const isFresh = !!token && token.expiresAt > Date.now() + 60_000;
  if (isFresh) {
    return token!.value;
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
    console.error('Spotify token failed', res.status);
    return null;
  }
  const body = (await res.json()) as { access_token: string; expires_in: number };
  token = { value: body.access_token, expiresAt: Date.now() + body.expires_in * 1000 };
  return token.value;
}

async function search(title: string, artist: string): Promise<SpotifyAlbum | null> {
  const bearer = await accessToken();
  const hasToken = !!bearer;
  if (!hasToken) {
    throw new Error('Spotify is not configured');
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
  return { url: item.external_urls.spotify, coverUrl: cover?.url ?? null, isExact: true };
}

const cachedSearch = unstable_cache(search, ['aotw-spotify'], { revalidate: 60 * 60 * 24 * 7 });

export async function findAlbum(title: string, artist: string): Promise<SpotifyAlbum> {
  const found = await cachedSearch(title, artist).catch(() => null);
  return found ?? { url: spotifySearchUrl(title, artist), coverUrl: null, isExact: false };
}
