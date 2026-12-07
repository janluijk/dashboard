export function minuteInAmsterdam(nowMs: number): number {
  const parts = new Intl.DateTimeFormat('en-GB', { timeZone: 'Europe/Amsterdam', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }).formatToParts(new Date(nowMs));
  const valueOf = (type: string) => Number(parts.find((part) => part.type === type)?.value ?? 0);
  return valueOf('hour') * 60 + valueOf('minute');
}

export function clockLabel(minute: number): string {
  const hours = Math.floor(minute / 60) % 24;
  return `${hours}:${String(minute % 60).padStart(2, '0')}`;
}
