import { SignJWT, jwtVerify } from 'jose';
import { cookies } from 'next/headers';

export const AOTW_COOKIE = 'aotw_session';
export const AOTW_SESSION_SECONDS = 60 * 60 * 24 * 90;

export type Listener = { id: string; name: string; avatarUrl: string | null };

function getSecret(): Uint8Array {
  const secret = process.env.SESSION_SECRET;
  const hasSecret = !!secret;
  if (!hasSecret) {
    throw new Error('SESSION_SECRET is not set');
  }
  return new TextEncoder().encode(secret);
}

export async function createListenerToken(listener: Listener): Promise<string> {
  return new SignJWT({ ...listener, scope: 'aotw' })
    .setProtectedHeader({ alg: 'HS256' })
    .setIssuedAt()
    .setExpirationTime(`${AOTW_SESSION_SECONDS}s`)
    .sign(getSecret());
}

export async function getListener(): Promise<Listener | null> {
  const jar = await cookies();
  const token = jar.get(AOTW_COOKIE)?.value;
  const hasToken = !!token;
  if (!hasToken) {
    return null;
  }
  const result = await jwtVerify(token, getSecret()).catch(() => null);
  const payload = result?.payload as { id?: unknown; name?: unknown; avatarUrl?: unknown; scope?: unknown } | undefined;
  const isValid = payload?.scope === 'aotw' && typeof payload.id === 'string' && typeof payload.name === 'string';
  if (!isValid) {
    return null;
  }
  return { id: payload.id as string, name: payload.name as string, avatarUrl: typeof payload.avatarUrl === 'string' ? payload.avatarUrl : null };
}

export async function requireListener(): Promise<Listener> {
  const listener = await getListener();
  const isAuthed = !!listener;
  if (!isAuthed) {
    throw new Error('Unauthorized');
  }
  return listener;
}
