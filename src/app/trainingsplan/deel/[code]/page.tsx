import { createHash, timingSafeEqual } from 'node:crypto';
import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { connection } from 'next/server';
import { todayInAmsterdam } from '@/lib/trainingsplan/summary';
import { formatDate } from '@/lib/trainingsplan/view';
import { TrainingsplanView } from '../../TrainingsplanView';
import type { ViewParam } from '../../view-mode';

const ISO_DATE = /^\d{4}-\d{2}-\d{2}$/;

export const metadata: Metadata = {
  title: 'Trainingsplan · gedeeld',
  robots: { index: false, follow: false },
};

function digest(value: string): Buffer {
  return createHash('sha256').update(value, 'utf8').digest();
}

function isCodeValid(code: string, expected: string): boolean {
  return timingSafeEqual(digest(code), digest(expected));
}

type SharedPageProps = {
  params: Promise<{ code: string }>;
  searchParams: Promise<{ view?: ViewParam }>;
};

export default async function SharedTrainingsplanPage({ params, searchParams }: SharedPageProps) {
  await connection();
  const { code } = await params;
  const expected = process.env.TRAININGSPLAN_SHARE_CODE ?? '';
  const until = process.env.TRAININGSPLAN_SHARE_UNTIL ?? '';
  const isConfigured = expected.length > 0 && ISO_DATE.test(until);
  if (!isConfigured) {
    notFound();
  }
  const isAllowed = isCodeValid(decodeURIComponent(code), expected) && todayInAmsterdam() <= until;
  if (!isAllowed) {
    notFound();
  }
  const untilLabel = formatDate(until, { day: 'numeric', month: 'long', year: 'numeric' });
  const { view } = await searchParams;
  return <TrainingsplanView share={{ untilLabel }} viewParam={view} />;
}
