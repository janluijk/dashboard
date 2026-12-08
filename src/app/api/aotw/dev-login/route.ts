import { NextRequest, NextResponse } from 'next/server';
import { AOTW_COOKIE, createListenerToken } from '@/lib/aotw/session';
import { isDevLoginEnabled, listMembers } from '@/lib/aotw/store';

export async function GET(req: NextRequest) {
  const isEnabled = isDevLoginEnabled();
  if (!isEnabled) {
    return new NextResponse(null, { status: 404 });
  }
  const userId = req.nextUrl.searchParams.get('as');
  const member = (await listMembers()).find((candidate) => candidate.id === userId);
  const isKnown = !!member;
  if (!isKnown) {
    return new NextResponse(null, { status: 404 });
  }
  const res = NextResponse.redirect(new URL('/album', req.url));
  res.cookies.set(AOTW_COOKIE, await createListenerToken(member), { httpOnly: true, sameSite: 'lax', path: '/' });
  return res;
}
