export const NEXT_COOKIE = 'dashboard_oauth_next';

export function safeNextPath(value: string | null | undefined): string {
  const isLocalPath = !!value && value.startsWith('/') && !value.startsWith('//');
  if (!isLocalPath) {
    return '/';
  }
  return value;
}
