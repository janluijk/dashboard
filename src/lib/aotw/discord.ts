import type { Listener } from './session';

const DISCORD_API = 'https://discord.com/api/v10';

export const AOTW_STATE_COOKIE = 'aotw_oauth_state';

type DiscordUser = { id: string; username: string; global_name: string | null; avatar: string | null };
type DiscordMember = { nick: string | null; avatar: string | null; user?: DiscordUser };

export function guildId(): string {
  const id = process.env.AOTW_GUILD_ID;
  const hasId = !!id;
  if (!hasId) {
    throw new Error('AOTW_GUILD_ID is not set');
  }
  return id;
}

export function redirectUri(origin: string): string {
  return `${origin}/api/aotw/callback`;
}

export function buildDiscordAuthorizeUrl(state: string, origin: string): string {
  const params = new URLSearchParams({
    client_id: process.env.DISCORD_CLIENT_ID ?? '',
    response_type: 'code',
    redirect_uri: redirectUri(origin),
    scope: 'identify guilds.members.read',
    state,
    prompt: 'none',
  });
  return `https://discord.com/oauth2/authorize?${params}`;
}

async function exchangeCode(code: string, origin: string): Promise<string> {
  const res = await fetch(`${DISCORD_API}/oauth2/token`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({
      client_id: process.env.DISCORD_CLIENT_ID ?? '',
      client_secret: process.env.DISCORD_CLIENT_SECRET ?? '',
      grant_type: 'authorization_code',
      code,
      redirect_uri: redirectUri(origin),
    }),
  });
  if (!res.ok) {
    throw new Error(`Discord token exchange failed: ${res.status}`);
  }
  const body = (await res.json()) as { access_token: string };
  return body.access_token;
}

function avatarUrl(user: DiscordUser, member: DiscordMember): string | null {
  const hasMemberAvatar = !!member.avatar;
  if (hasMemberAvatar) {
    return `https://cdn.discordapp.com/guilds/${guildId()}/users/${user.id}/avatars/${member.avatar}.png?size=128`;
  }
  const hasUserAvatar = !!user.avatar;
  if (!hasUserAvatar) {
    return null;
  }
  return `https://cdn.discordapp.com/avatars/${user.id}/${user.avatar}.png?size=128`;
}

export async function fetchGuildListener(code: string, origin: string): Promise<Listener | null> {
  const token = await exchangeCode(code, origin);
  const headers = { Authorization: `Bearer ${token}` };
  const res = await fetch(`${DISCORD_API}/users/@me/guilds/${guildId()}/member`, { headers });
  const isMember = res.ok;
  if (!isMember) {
    return null;
  }
  const member = (await res.json()) as DiscordMember;
  const user = member.user ?? ((await (await fetch(`${DISCORD_API}/users/@me`, { headers })).json()) as DiscordUser);
  return {
    id: user.id,
    name: member.nick ?? user.global_name ?? user.username,
    avatarUrl: avatarUrl(user, member),
  };
}
