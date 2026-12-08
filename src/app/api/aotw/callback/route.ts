import { NextRequest, NextResponse } from 'next/server';
import { AOTW_STATE_COOKIE, fetchGuildListener } from '@/lib/aotw/discord';
import { AOTW_COOKIE, AOTW_SESSION_SECONDS, createListenerToken } from '@/lib/aotw/session';
import { rememberMember } from '@/lib/aotw/store';

export async function GET(req: NextRequest) {
  const code = req.nextUrl.searchParams.get('code');
  const state = req.nextUrl.searchParams.get('state');
  const page = new URL('/album', req.url);

  const expectedState = req.cookies.get(AOTW_STATE_COOKIE)?.value;
  const isValid = !!code && !!expectedState && expectedState === state;
  if (!isValid) {
    page.searchParams.set('login', 'mislukt');
    return NextResponse.redirect(page);
  }

  const listener = await fetchGuildListener(code, req.nextUrl.origin).catch((error) => {
    console.error('Discord login failed', error);
    return undefined;
  });
  const hasFailed = listener === undefined;
  if (hasFailed) {
    page.searchParams.set('login', 'mislukt');
    return NextResponse.redirect(page);
  }
  const isMember = listener !== null;
  if (!isMember) {
    page.searchParams.set('login', 'geen-lid');
    return NextResponse.redirect(page);
  }

  await rememberMember(listener);
  const res = NextResponse.redirect(page);
  res.cookies.delete(AOTW_STATE_COOKIE);
  res.cookies.set(AOTW_COOKIE, await createListenerToken(listener), {
    httpOnly: true,
    sameSite: 'lax',
    secure: process.env.NODE_ENV === 'production',
    path: '/',
    maxAge: AOTW_SESSION_SECONDS,
  });
  return res;
}
