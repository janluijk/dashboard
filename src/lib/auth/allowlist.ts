// Only the Strava athletes listed in ALLOWED_STRAVA_ATHLETE_IDS (comma separated)
// may log in. Unset or empty means nobody gets in: the hub fails closed.

export function parseAllowedAthleteIds(raw: string | undefined): Set<number> {
  const ids = (raw ?? '')
    .split(',')
    .map((part) => part.trim())
    .filter((part) => /^\d+$/.test(part))
    .map(Number)
    .filter((id) => Number.isSafeInteger(id) && id > 0);
  return new Set(ids);
}

export function isAllowedAthlete(athleteId: unknown, raw: string | undefined = process.env.ALLOWED_STRAVA_ATHLETE_IDS): boolean {
  const isId = typeof athleteId === 'number' && Number.isSafeInteger(athleteId);
  if (!isId) {
    return false;
  }
  return parseAllowedAthleteIds(raw).has(athleteId);
}

export const DENIED_COOKIE = 'dashboard_denied_athlete';
