import { NextRequest, NextResponse } from 'next/server';
import { requireUser } from '@/lib/auth/session';
import { buildCardData } from '@/lib/stafkaart/card-data';
import { loadRun } from '@/lib/stafkaart/source';
import { renderCard } from '@/lib/stafkaart/render';

export async function GET(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const user = await requireUser().catch(() => null);
  const isAuthed = !!user;
  if (!isAuthed) {
    return NextResponse.json({ error: 'unauthorized' }, { status: 401 });
  }

  const { id } = await params;
  const run = await loadRun(id);
  if (!run) {
    return NextResponse.json({ error: 'not found' }, { status: 404 });
  }
  const data = buildCardData(run.card, req.nextUrl.searchParams.get('title'));
  return renderCard(data);
}
