const DISCORD_API = 'https://discord.com/api/v10';
const MAX_CLOCK_SKEW_SECONDS = 300;

export const MANAGE_GUILD = BigInt(1) << BigInt(5);
const ADMINISTRATOR = BigInt(1) << BigInt(3);

export class DiscordApiError extends Error {
  constructor(readonly status: number, readonly code: number | null, message: string) {
    super(message);
  }
}

export type DiscordUser = { id: string; username: string; global_name: string | null; avatar: string | null };

export type CommandOption = {
  name: string;
  type: number;
  value?: string | number | boolean;
  options?: CommandOption[];
  focused?: boolean;
};

export type Interaction = {
  type: number;
  token: string;
  guild_id?: string;
  member?: { user: DiscordUser; nick: string | null; avatar: string | null; permissions: string };
  data?: { name: string; options?: CommandOption[]; custom_id?: string };
};

export type MessageBody = {
  content?: string;
  embeds?: Embed[];
  allowed_mentions?: { parse: string[]; roles?: string[]; users?: string[] };
};

export type Embed = {
  title?: string;
  url?: string;
  description?: string;
  color?: number;
  fields?: { name: string; value: string; inline?: boolean }[];
  footer?: { text: string };
  timestamp?: string;
};

function botToken(): string {
  const token = process.env.DISCORD_BOT_TOKEN;
  const hasToken = !!token;
  if (!hasToken) {
    throw new Error('DISCORD_BOT_TOKEN is not set');
  }
  return token;
}

export function applicationId(): string {
  const id = process.env.DISCORD_CLIENT_ID;
  const hasId = !!id;
  if (!hasId) {
    throw new Error('DISCORD_CLIENT_ID is not set');
  }
  return id;
}

export async function discordRequest<T>(method: string, path: string, body?: unknown, withBotToken = true): Promise<T> {
  for (let attempt = 0; ; attempt++) {
    const res = await fetch(`${DISCORD_API}${path}`, {
      method,
      headers: {
        'Content-Type': 'application/json',
        ...(withBotToken ? { Authorization: `Bot ${botToken()}` } : {}),
      },
      body: body === undefined ? undefined : JSON.stringify(body),
    });
    const isRateLimited = res.status === 429 && attempt === 0;
    if (isRateLimited) {
      const limit = (await res.json().catch(() => null)) as { retry_after?: number } | null;
      await new Promise((resolve) => setTimeout(resolve, Math.min(5, limit?.retry_after ?? 1) * 1000));
      continue;
    }
    if (!res.ok) {
      const failure = (await res.json().catch(() => null)) as { code?: number; message?: string } | null;
      throw new DiscordApiError(res.status, failure?.code ?? null, `Discord ${method} ${path}: ${res.status} ${failure?.message ?? ''}`);
    }
    return res.status === 204 ? (undefined as T) : ((await res.json()) as T);
  }
}

export async function editOriginalReply(token: string, message: MessageBody): Promise<void> {
  await discordRequest('PATCH', `/webhooks/${applicationId()}/${token}/messages/@original`, message, false);
}

let publicKey: Promise<CryptoKey> | null = null;

function interactionKey(): Promise<CryptoKey> {
  const hex = process.env.DISCORD_PUBLIC_KEY;
  const hasKey = !!hex;
  if (!hasKey) {
    throw new Error('DISCORD_PUBLIC_KEY is not set');
  }
  publicKey ??= crypto.subtle.importKey('raw', Buffer.from(hex, 'hex'), { name: 'Ed25519' }, false, ['verify']);
  return publicKey;
}

export async function verifyInteraction(body: string, signature: string | null, timestamp: string | null): Promise<boolean> {
  const isWellFormed = !!signature && !!timestamp && /^[0-9a-f]{128}$/i.test(signature) && /^\d+$/.test(timestamp);
  if (!isWellFormed) {
    return false;
  }
  const isFresh = Math.abs(Date.now() / 1000 - Number(timestamp)) <= MAX_CLOCK_SKEW_SECONDS;
  if (!isFresh) {
    return false;
  }
  return crypto.subtle.verify('Ed25519', await interactionKey(), Buffer.from(signature, 'hex'), new TextEncoder().encode(timestamp + body));
}

export function canManageGuild(interaction: Interaction): boolean {
  const permissions = BigInt(interaction.member?.permissions ?? '0');
  return (permissions & (MANAGE_GUILD | ADMINISTRATOR)) !== BigInt(0);
}

export const escapeMarkdown = (text: string) => text.replace(/([\\*_~`|>[\]])/g, '\\$1');

export const albumText = (album: { title: string; artist: string }) => `**${escapeMarkdown(album.title)}** – ${escapeMarkdown(album.artist)}`;

export function siteUrl(path: string): string | null {
  const host = process.env.VERCEL_PROJECT_PRODUCTION_URL;
  return host ? `https://${host}${path}` : null;
}
