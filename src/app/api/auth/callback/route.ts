import { NextRequest, NextResponse } from 'next/server';
import { exchangeCodeForToken } from '@/lib/strava/oauth';
import { createSessionToken, SESSION_COOKIE } from '@/lib/auth/session';
import { db } from '@/lib/db/client';
import { users } from '@/lib/db/schema';
import { sql } from 'drizzle-orm';
import { NEXT_COOKIE, safeNextPath } from '@/lib/auth/next-path';
import { DENIED_COOKIE, isAllowedAthlete } from '@/lib/auth/allowlist';

const STATE_COOKIE = 'dashboard_oauth_state';

export async function GET(req: NextRequest) {
  const code = req.nextUrl.searchParams.get('code');
  const state = req.nextUrl.searchParams.get('state');
  const error = req.nextUrl.searchParams.get('error');

  const home = new URL('/', req.url);

  const wasDenied = !!error || !code;
  if (wasDenied) {
    home.searchParams.set('auth', 'denied');
    return NextResponse.redirect(home);
  }

  const expectedState = req.cookies.get(STATE_COOKIE)?.value;
  const stateMatches = !!expectedState && expectedState === state;
  if (!stateMatches) {
    home.searchParams.set('auth', 'state_mismatch');
    return NextResponse.redirect(home);
  }

  const token = await exchangeCodeForToken(code).catch((e) => {
    console.error('OAuth exchange failed', e);
    return null;
  });

  const isExchanged = !!token;
  if (!isExchanged) {
    home.searchParams.set('auth', 'exchange_failed');
    return NextResponse.redirect(home);
  }

  // Refuse before anything is stored: no user row, no tokens, no session.
  const athleteId = token.athlete?.id;
  const isAllowed = isAllowedAthlete(athleteId);
  if (!isAllowed) {
    console.warn('Login refused for Strava athlete', athleteId);
    const denied = NextResponse.redirect(new URL('/geweigerd', req.url));
    denied.cookies.delete(STATE_COOKIE);
    denied.cookies.delete(NEXT_COOKIE);
    denied.cookies.delete(SESSION_COOKIE);
    denied.cookies.set(DENIED_COOKIE, String(athleteId ?? ''), {
      httpOnly: true,
      sameSite: 'lax',
      secure: process.env.NODE_ENV === 'production',
      path: '/geweigerd',
      maxAge: 60 * 10,
    });
    return denied;
  }

  const avatarUrl = token.athlete.profile_medium || token.athlete.profile || null;
  const tokenExpiresAt = new Date(token.expires_at * 1000);

  const [row] = await db
    .insert(users)
    .values({
      stravaAthleteId: token.athlete.id,
      firstname: token.athlete.firstname,
      lastname: token.athlete.lastname,
      avatarUrl,
      accessToken: token.access_token,
      refreshToken: token.refresh_token,
      tokenExpiresAt,
    })
    .onConflictDoUpdate({
      target: users.stravaAthleteId,
      set: {
        firstname: token.athlete.firstname,
        lastname: token.athlete.lastname,
        avatarUrl,
        accessToken: token.access_token,
        refreshToken: token.refresh_token,
        tokenExpiresAt,
        lastLoginAt: sql`now()`,
      },
    })
    .returning({ id: users.id });

  const sessionToken = await createSessionToken({ userId: row.id, athleteId: token.athlete.id });
  const next = new URL(safeNextPath(req.cookies.get(NEXT_COOKIE)?.value), req.url);

  const res = NextResponse.redirect(next);
  res.cookies.delete(STATE_COOKIE);
  res.cookies.delete(NEXT_COOKIE);
  res.cookies.set(SESSION_COOKIE, sessionToken, {
    httpOnly: true,
    sameSite: 'lax',
    secure: process.env.NODE_ENV === 'production',
    path: '/',
    maxAge: 60 * 60 * 24 * 30,
  });
  return res;
}
