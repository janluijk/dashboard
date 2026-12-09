import { runDue } from '@/lib/aotw/draw';

// Hit every 15 minutes by the Vercel schedule "aotw-draw" (vercel.json); draws and announces once the weekly slot is due.
export async function GET(request: Request): Promise<Response> {
  const secret = process.env.CRON_SECRET;
  const isAuthorized = !!secret && request.headers.get('authorization') === `Bearer ${secret}`;
  if (!isAuthorized) {
    return new Response('Unauthorized', { status: 401 });
  }
  await runDue();
  return new Response(null, { status: 204 });
}
