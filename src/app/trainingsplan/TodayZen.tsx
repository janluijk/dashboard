import { fetchActivities } from '@/lib/trainingsplan/intervals';
import { minuteInAmsterdam } from '@/lib/trainingsplan/clock';
import { addDays, todayInAmsterdam } from '@/lib/trainingsplan/summary';
import { buildThisWeek, buildToday } from '@/lib/trainingsplan/today';
import { formatDate } from '@/lib/trainingsplan/view';
import { ZenView } from './ZenView';

const HISTORY_DAYS = 14;

export async function TodayZen() {
  const today = todayInAmsterdam();
  const nowMs = Date.now();
  const activities = await fetchActivities(addDays(today, -HISTORY_DAYS), today);
  const allActivities = activities ?? [];
  return (
    <ZenView
      todayLabel={formatDate(today, { weekday: 'long', day: 'numeric', month: 'long' })}
      today={buildToday(allActivities, [], today, nowMs)}
      week={buildThisWeek(allActivities, today)}
      initialMinute={minuteInAmsterdam(nowMs)}
      isUnavailable={activities === null}
    />
  );
}
