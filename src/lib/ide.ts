// Address of the IDE on Jan's pc: only reachable over Tailscale Serve (https://<pc>.<tailnet>.ts.net),
// never via Funnel or the open internet. Anything else in the env is ignored, so a typo can never
// point the hub at a public host. Read server-side and only rendered for a logged-in user.

export function parseIdeUrl(raw: string | undefined): string | null {
  const value = raw?.trim();
  if (!value) {
    return null;
  }
  try {
    const url = new URL(value);
    const isTailnet = url.protocol === 'https:' && url.hostname.endsWith('.ts.net') && !url.username && !url.password;
    return isTailnet ? url.origin : null;
  } catch {
    return null;
  }
}

export function ideUrlFromEnv(env: Record<string, string | undefined> = process.env): string | null {
  return parseIdeUrl(env.IDE_URL ?? env.NEXT_PUBLIC_IDE_URL);
}
