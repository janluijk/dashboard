import { createHash, randomInt, randomUUID } from 'node:crypto';
import { CronExpressionParser } from 'cron-parser';
import { sql } from 'drizzle-orm';
import { db } from '@/lib/db/client';
import { DiscordApiError, albumText, discordRequest, siteUrl, type Embed } from './bot';
import { guildId } from './discord';
import { AotwError } from './store';

// The weekly draw, ported from the Discord bot (fork of Aliijjn/album-of-the-week) so the hub runs it on Vercel.
// Every change to the queue, rounds or picks holds the guild row lock, like the site's own writes.

type Tx = Parameters<Parameters<typeof db.transaction>[0]>[0];

export type Schedule = { weekday: number; hour: number; minute: number; timezone: string };

export type GuildRow = Schedule & {
  id: string;
  channel_id: string | null;
  role_id: string | null;
  enabled: number;
  round: number;
  next_run: number | null;
};

type PendingPick = {
  id: number;
  user_id: string;
  title: string;
  artist: string;
  round: number;
  scheduled_at: number;
  nonce: string;
  rerolled_by: string | null;
  reroll_notice_id: string | null;
  summary_json: string | null;
  summary_pages_sent: number;
};

type Summary = {
  title: string;
  artist: string;
  user_id: string;
  average: number | null;
  rating_count: number;
  ratings: { user_id: string; score: number }[];
};

const ACCENT = 0xfc4c02;
const RATINGS_PER_SUMMARY_PAGE = 30;
const NO_MENTIONS = { parse: [] as string[] };

export function nextRun(schedule: Schedule, after: number): number {
  return CronExpressionParser.parse(`0 ${schedule.minute} ${schedule.hour} * * ${schedule.weekday}`, {
    currentDate: new Date(after),
    tz: schedule.timezone,
  }).next().getTime();
}

const guildColumns = sql`id, channel_id, role_id, enabled, weekday, hour, minute, timezone, round, next_run::float8 AS next_run`;

export async function loadGuild(): Promise<GuildRow | null> {
  const [row] = await db.execute<GuildRow>(sql`SELECT ${guildColumns} FROM aotw.guilds WHERE id = ${guildId()}`);
  return row ?? null;
}

async function lockGuildRow(tx: Tx): Promise<GuildRow> {
  const id = guildId();
  await tx.execute(sql`INSERT INTO aotw.guilds (id) VALUES (${id}) ON CONFLICT DO NOTHING`);
  const [row] = await tx.execute<GuildRow>(sql`SELECT ${guildColumns} FROM aotw.guilds WHERE id = ${id} FOR UPDATE`);
  return row;
}

async function hasPending(tx: Tx): Promise<boolean> {
  const rows = await tx.execute(sql`SELECT 1 FROM aotw.picks WHERE guild_id = ${guildId()} AND status = 'pending'`);
  return rows.length > 0;
}

export async function configureGuild(channelId: string, roleId: string, schedule: Schedule, now = Date.now()): Promise<GuildRow> {
  const next = nextRun(schedule, now);
  return db.transaction(async (tx) => {
    const previous = await lockGuildRow(tx);
    const isNewChannel = previous.channel_id !== channelId;
    if (isNewChannel) {
      // Fragments already sent stay in the old channel; resend the whole announcement in the new one.
      await tx.execute(sql`
        UPDATE aotw.picks SET reroll_notice_id = NULL, summary_pages_sent = 0 WHERE guild_id = ${previous.id} AND status = 'pending'`);
    }
    await tx.execute(sql`
      UPDATE aotw.guilds SET channel_id = ${channelId}, role_id = ${roleId}, weekday = ${schedule.weekday}, hour = ${schedule.hour},
        minute = ${schedule.minute}, timezone = ${schedule.timezone}, enabled = 1, next_run = ${next}
      WHERE id = ${previous.id}`);
    return { ...previous, channel_id: channelId, role_id: roleId, ...schedule, enabled: 1, next_run: next };
  });
}

export async function pauseGuild(): Promise<void> {
  await db.execute(sql`UPDATE aotw.guilds SET enabled = 0 WHERE id = ${guildId()}`);
}

async function draw(tx: Tx, guild: GuildRow, start: number): Promise<number | null> {
  const participants = await tx.execute<{ user_id: string; last_round: number }>(sql`
    SELECT p.user_id, p.last_round FROM aotw.participants p
    WHERE p.guild_id = ${guild.id} AND EXISTS (SELECT 1 FROM aotw.albums a WHERE a.guild_id = p.guild_id AND a.user_id = p.user_id)
    ORDER BY p.user_id COLLATE "C"`);
  const hasParticipants = participants.length > 0;
  if (!hasParticipants) {
    return null;
  }
  let round = guild.round;
  let eligible = participants.filter((participant) => participant.last_round < round);
  const isRoundDone = eligible.length === 0;
  if (isRoundDone) {
    round++;
    await tx.execute(sql`UPDATE aotw.guilds SET round = ${round} WHERE id = ${guild.id}`);
    eligible = [...participants];
  }
  // First a person, then their oldest album, so a longer queue does not mean better odds.
  const user = eligible[randomInt(eligible.length)];
  const [album] = await tx.execute<{ id: number; title: string; artist: string }>(sql`
    SELECT id, title, artist FROM aotw.albums WHERE guild_id = ${guild.id} AND user_id = ${user.user_id} ORDER BY id LIMIT 1`);
  await tx.execute(sql`UPDATE aotw.participants SET last_round = ${round} WHERE guild_id = ${guild.id} AND user_id = ${user.user_id}`);
  await tx.execute(sql`DELETE FROM aotw.albums WHERE id = ${album.id}`);

  // Freeze the outgoing album's final scores in the same transaction as the draw.
  const [previous] = await tx.execute<{ id: number; title: string; artist: string; user_id: string; average: number | null; rating_count: number }>(sql`
    SELECT p.id, p.title, p.artist, p.user_id, AVG(r.score)::float8 AS average, COUNT(r.user_id)::int AS rating_count
    FROM aotw.picks p LEFT JOIN aotw.ratings r ON r.pick_id = p.id
    WHERE p.id = (SELECT id FROM aotw.picks WHERE guild_id = ${guild.id} AND is_history = 0 AND status = 'sent' ORDER BY id DESC LIMIT 1)
    GROUP BY p.id`);
  let summary: Summary | null = null;
  if (previous) {
    const ratings = await tx.execute<{ user_id: string; score: number }>(sql`
      SELECT user_id, score FROM aotw.ratings WHERE pick_id = ${previous.id} ORDER BY score DESC, user_id COLLATE "C"`);
    summary = { ...previous, ratings: [...ratings] };
  }
  let scheduledAt = start;
  while ((await tx.execute(sql`SELECT 1 FROM aotw.picks WHERE guild_id = ${guild.id} AND scheduled_at = ${scheduledAt}`)).length > 0) {
    scheduledAt++;
  }
  if (previous) {
    await tx.execute(sql`UPDATE aotw.picks SET ended_at = ${scheduledAt} WHERE id = ${previous.id}`);
  }
  const nonce = randomUUID().replaceAll('-', '').slice(0, 24);
  const [pick] = await tx.execute<{ id: number }>(sql`
    INSERT INTO aotw.picks (guild_id, user_id, title, artist, round, scheduled_at, nonce, summary_json)
    VALUES (${guild.id}, ${user.user_id}, ${album.title}, ${album.artist}, ${round}, ${scheduledAt}, ${nonce}, ${summary ? JSON.stringify(summary) : null})
    RETURNING id`);
  return pick.id;
}

async function reserveDue(now: number): Promise<void> {
  await db.transaction(async (tx) => {
    const guild = await lockGuildRow(tx);
    const isDue = guild.enabled === 1 && guild.next_run !== null && guild.next_run <= now;
    if (!isDue || (await hasPending(tx))) {
      return;
    }
    // One catch-up after downtime, never a burst of missed weeks.
    await tx.execute(sql`UPDATE aotw.guilds SET next_run = ${nextRun(guild, now)} WHERE id = ${guild.id}`);
    await draw(tx, guild, guild.next_run!);
  });
}

async function reserveNow(now: number, rerolledBy: string): Promise<void> {
  await db.transaction(async (tx) => {
    const guild = await lockGuildRow(tx);
    const isConfigured = guild.enabled === 1 && !!guild.channel_id && !!guild.role_id;
    if (!isConfigured) {
      throw new AotwError('Zet eerst de aankondigingen aan met /aotw admin setup.');
    }
    if (await hasPending(tx)) {
      throw new AotwError('Er wordt al een album aangekondigd. Probeer het zo opnieuw.');
    }
    const pickId = await draw(tx, guild, now);
    const isDrawn = pickId !== null;
    if (!isDrawn) {
      throw new AotwError('Niemand heeft een album in de wachtrij.');
    }
    await tx.execute(sql`UPDATE aotw.picks SET rerolled_by = ${rerolledBy} WHERE id = ${pickId}`);
    const isSlotDue = guild.next_run !== null && guild.next_run <= now;
    if (isSlotDue) {
      await tx.execute(sql`UPDATE aotw.guilds SET next_run = ${nextRun(guild, now)} WHERE id = ${guild.id}`);
    }
  });
}

async function pruneLeftMembers(): Promise<void> {
  const guild = guildId();
  const rows = await db.execute<{ user_id: string }>(sql`SELECT DISTINCT user_id FROM aotw.albums WHERE guild_id = ${guild}`);
  for (const { user_id: userId } of rows) {
    const hasLeft = await discordRequest('GET', `/guilds/${guild}/members/${userId}`).then(
      () => false,
      (error: unknown) => {
        const isUnknownMember = error instanceof DiscordApiError && error.code === 10007;
        if (!isUnknownMember) {
          throw error;
        }
        return true;
      },
    );
    if (hasLeft) {
      // Keep their round: leaving and rejoining must not earn another turn.
      await db.transaction(async (tx) => {
        await lockGuildRow(tx);
        await tx.execute(sql`DELETE FROM aotw.albums WHERE guild_id = ${guild} AND user_id = ${userId}`);
      });
    }
  }
}

function summaryEmbeds(summary: Summary): Embed[] {
  const pages = Math.max(1, Math.ceil(summary.ratings.length / RATINGS_PER_SUMMARY_PAGE));
  const average = summary.average === null ? 'geen cijfers' : `${summary.average.toFixed(2)} (${summary.rating_count} ${summary.rating_count === 1 ? 'cijfer' : 'cijfers'})`;
  return Array.from({ length: pages }, (_, page) => {
    const ratings = summary.ratings.slice(page * RATINGS_PER_SUMMARY_PAGE, (page + 1) * RATINGS_PER_SUMMARY_PAGE);
    const lines = ratings.map((rating) => `<@${rating.user_id}>: ${rating.score}`).join('\n') || 'Niemand gaf een cijfer.';
    return {
      title: 'Vorig album, eindcijfers',
      description: `${albumText(summary)}\nIngediend door <@${summary.user_id}>\nGemiddeld: ${average}\n\n${lines}`,
      color: ACCENT,
      footer: { text: `Pagina ${page + 1} van ${pages}` },
    };
  });
}

async function postMessage(channelId: string, body: object): Promise<string> {
  const message = await discordRequest<{ id: string }>('POST', `/channels/${channelId}/messages`, { ...body, enforce_nonce: true });
  return message.id;
}

export async function deliverPending(): Promise<void> {
  const guild = guildId();
  await db.transaction(async (tx) => {
    // Only one delivery at a time; Discord nonces catch a resend within a few minutes as well.
    const [lock] = await tx.execute<{ locked: boolean }>(sql`SELECT pg_try_advisory_xact_lock(hashtext('aotw-delivery'), hashtext(${guild})) AS locked`);
    if (!lock.locked) {
      return;
    }
    const [pick] = await tx.execute<PendingPick>(sql`
      SELECT id, user_id, title, artist, round, scheduled_at::float8 AS scheduled_at, nonce, rerolled_by, reroll_notice_id, summary_json, summary_pages_sent
      FROM aotw.picks WHERE guild_id = ${guild} AND status = 'pending'`);
    const [settings] = await tx.execute<{ channel_id: string | null; role_id: string | null; enabled: number }>(sql`
      SELECT channel_id, role_id, enabled FROM aotw.guilds WHERE id = ${guild}`);
    const canDeliver = !!pick && settings?.enabled === 1 && !!settings.channel_id && !!settings.role_id;
    if (!canDeliver) {
      return;
    }
    const channelId = settings.channel_id!;
    const roleId = settings.role_id!;
    // Progress is saved outside this transaction, so a crash halfway does not resend finished parts.
    const isRerollNoticeDue = !!pick.rerolled_by && !pick.reroll_notice_id;
    if (isRerollNoticeDue) {
      const noticeId = await postMessage(channelId, {
        content: `<@${pick.rerolled_by}> trok opnieuw…`,
        allowed_mentions: NO_MENTIONS,
        nonce: `r${pick.nonce}`,
      });
      await db.execute(sql`UPDATE aotw.picks SET reroll_notice_id = ${noticeId} WHERE id = ${pick.id}`);
    }
    if (pick.summary_json) {
      const pages = summaryEmbeds(JSON.parse(pick.summary_json) as Summary);
      for (let page = pick.summary_pages_sent; page < pages.length; page++) {
        await postMessage(channelId, {
          embeds: [pages[page]],
          allowed_mentions: NO_MENTIONS,
          nonce: createHash('sha256').update(`${pick.nonce}:summary:${page}`).digest('hex').slice(0, 24),
        });
        await db.execute(sql`UPDATE aotw.picks SET summary_pages_sent = ${page + 1} WHERE id = ${pick.id}`);
      }
    }
    const link = siteUrl('/album');
    const messageId = await postMessage(channelId, {
      content: `<@&${roleId}> het album van deze week is er!`,
      embeds: [{
        title: 'Album van de week',
        ...(link ? { url: link } : {}),
        description: `${albumText(pick)}${link ? `\n\nCijfers en reacties: ${link}` : ''}`,
        color: ACCENT,
        fields: [{ name: 'Ingediend door', value: `<@${pick.user_id}>` }],
        footer: { text: `Ronde ${pick.round}` },
        timestamp: new Date(pick.scheduled_at).toISOString(),
      }],
      allowed_mentions: { parse: [], roles: [roleId] },
      nonce: pick.nonce,
    });
    await db.execute(sql`
      UPDATE aotw.picks SET status = 'sent', message_id = ${messageId}, message_channel_id = ${channelId} WHERE id = ${pick.id}`);
  });
}

// Called every 15 minutes by a Vercel schedule and after each bot command; does nothing when no draw is due.
export async function runDue(now = Date.now()): Promise<void> {
  const guild = await loadGuild();
  const isDue = guild?.enabled === 1 && guild.next_run !== null && guild.next_run <= now;
  if (isDue) {
    await pruneLeftMembers();
    await reserveDue(now);
  }
  await deliverPending();
}

export async function reroll(userId: string, now = Date.now()): Promise<void> {
  await pruneLeftMembers();
  await reserveNow(now, userId);
  await deliverPending();
}
