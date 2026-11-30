import { NextRequest, NextResponse } from 'next/server';
import { randomBytes } from 'crypto';
import { buildAuthorizeUrl } from '@/lib/strava/oauth';
import { NEXT_COOKIE, safeNextPath } from '@/lib/auth/next-path';

const STATE_COOKIE = 'dashboard_oauth_state';

export async function GET(req: NextRequest) {
  const state = randomBytes(16).toString('hex');
  const url = buildAuthorizeUrl(state);
  const next = safeNextPath(req.nextUrl.searchParams.get('next'));

  const cookieOptions = {
    httpOnly: true,
    sameSite: 'lax' as const,
    secure: process.env.NODE_ENV === 'production',
    path: '/',
    maxAge: 60 * 10,
  };
  const res = NextResponse.redirect(url);
  res.cookies.set(STATE_COOKIE, state, cookieOptions);
  res.cookies.set(NEXT_COOKIE, next, cookieOptions);
  return res;
}
