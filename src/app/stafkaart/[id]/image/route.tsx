import { NextRequest, NextResponse } from 'next/server';
import { requireUser } from '@/lib/auth/session';
import { fetchActivity, getStravaClient } from '@/lib/strava/client';
import { buildCardData } from '@/lib/stafkaart/card-data';
import { renderCard } from '@/lib/stafkaart/render';

export async function GET(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const user = await requireUser().catch(() => null);
  const isAuthed = !!user;
  if (!isAuthed) {
    return NextResponse.json({ error: 'unauthorized' }, { status: 401 });
  }

  const { id } = await params;
  const activityId = Number(id);
  const isValidId = Number.isSafeInteger(activityId);
  if (!isValidId) {
    return NextResponse.json({ error: 'bad id' }, { status: 400 });
  }

  const client = await getStravaClient(user.id);
  const activity = await fetchActivity(client, activityId);
  const data = buildCardData(activity, req.nextUrl.searchParams.get('title'));
  return renderCard(data);
}
