export const NEXT_COOKIE = 'dashboard_oauth_next';

export function safeNextPath(value: string | null | undefined): string {
  // Browsers read a backslash as a slash, so `/\\evil.com` would leave the site too.
  const isLocalPath = !!value && value.startsWith('/') && !value.startsWith('//') && !value.includes('\\');
  if (!isLocalPath) {
    return '/';
  }
  return value;
}
