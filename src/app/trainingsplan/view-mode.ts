export type ViewMode = 'zen' | 'full';

export const DEFAULT_VIEW_MODE: ViewMode = 'zen';
export const VIEW_COOKIE = 'trainingsplan_view';
export const VIEW_COOKIE_PATH = '/trainingsplan';
export const VIEW_COOKIE_MAX_AGE_SECONDS = 60 * 60 * 24 * 365;

export type ViewParam = string | string[] | undefined;

export function parseViewMode(value: ViewParam): ViewMode | null {
  const single = Array.isArray(value) ? value[0] : value;
  const isMode = single === 'zen' || single === 'full';
  return isMode ? single : null;
}
