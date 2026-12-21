import { SignJWT, jwtVerify } from 'jose';
import { cookies } from 'next/headers';
import { eq } from 'drizzle-orm';
import { db } from '@/lib/db/client';
import { users, type User } from '@/lib/db/schema';
import { isAllowedAthlete } from './allowlist';

const SESSION_COOKIE = 'dashboard_session';
const SESSION_DURATION_SECONDS = 60 * 60 * 24 * 30;

export type Session = { userId: number; athleteId: number };

function getSecret(): Uint8Array {
  const secret = process.env.SESSION_SECRET;
  const hasSecret = !!secret;
  if (!hasSecret) {
    throw new Error('SESSION_SECRET is not set');
  }
  return new TextEncoder().encode(secret);
}

export async function createSessionToken(session: Session): Promise<string> {
  return new SignJWT({ ...session })
    .setProtectedHeader({ alg: 'HS256' })
    .setIssuedAt()
    .setExpirationTime(`${SESSION_DURATION_SECONDS}s`)
    .sign(getSecret());
}

export async function verifySessionToken(token: string): Promise<Session | null> {
  const result = await jwtVerify(token, getSecret()).catch(() => null);
  const isValid = !!result;
  if (!isValid) {
    return null;
  }
  const payload = result.payload as { userId?: unknown; athleteId?: unknown };
  const hasIds = typeof payload.userId === 'number' && typeof payload.athleteId === 'number';
  if (!hasIds) {
    return null;
  }
  return { userId: payload.userId as number, athleteId: payload.athleteId as number };
}

export async function getSession(): Promise<Session | null> {
  const jar = await cookies();
  const token = jar.get(SESSION_COOKIE)?.value;
  const hasToken = !!token;
  if (!hasToken) {
    return null;
  }
  return verifySessionToken(token);
}

export async function getCurrentUser(): Promise<User | null> {
  const session = await getSession();
  // Checked on every request, so sessions of athletes off the allowlist stop working at once.
  const isAllowed = !!session && isAllowedAthlete(session.athleteId);
  if (!isAllowed) {
    return null;
  }
  const rows = await db.select().from(users).where(eq(users.id, session.userId)).limit(1);
  const user = rows[0];
  const isSameAthlete = !!user && user.stravaAthleteId === session.athleteId && isAllowedAthlete(user.stravaAthleteId);
  return isSameAthlete ? user : null;
}

export async function requireUser(): Promise<User> {
  const user = await getCurrentUser();
  const isAuthed = !!user;
  if (!isAuthed) {
    throw new Error('Unauthorized');
  }
  return user;
}

export { SESSION_COOKIE };
