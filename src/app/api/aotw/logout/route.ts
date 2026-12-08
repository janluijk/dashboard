import { NextRequest, NextResponse } from 'next/server';
import { AOTW_COOKIE } from '@/lib/aotw/session';

export async function POST(req: NextRequest) {
  const res = NextResponse.redirect(new URL('/album', req.url), { status: 303 });
  res.cookies.delete(AOTW_COOKIE);
  return res;
}
