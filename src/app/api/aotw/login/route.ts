import { NextRequest, NextResponse } from 'next/server';
import { randomBytes } from 'crypto';
import { AOTW_STATE_COOKIE, buildDiscordAuthorizeUrl } from '@/lib/aotw/discord';

export async function GET(req: NextRequest) {
  const state = randomBytes(16).toString('hex');
  const res = NextResponse.redirect(buildDiscordAuthorizeUrl(state, req.nextUrl.origin));
  res.cookies.set(AOTW_STATE_COOKIE, state, {
    httpOnly: true,
    sameSite: 'lax',
    secure: process.env.NODE_ENV === 'production',
    path: '/',
    maxAge: 60 * 10,
  });
  return res;
}
