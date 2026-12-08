import { sql } from 'drizzle-orm';
import { db } from '@/lib/db/client';
import { guildId } from './discord';
import type { Listener } from './session';

export class AotwError extends Error {}

export type Member = { id: string; name: string; avatarUrl: string | null };
export type Members = Record<string, Member>;

export type PickRow = {
  id: number;
  userId: string;
  title: string;
  artist: string;
  round: number;
  scheduledAt: number;
  endedAt: number | null;
  isHistory: boolean;
  average: number | null;
  ratingCount: number;
};

export type Rating = { userId: string; score: number };
export type Comment = { id: number; userId: string; body: string; createdAt: number };

export type Week = {
  pick: PickRow;
  isCurrent: boolean;
  ratings: Rating[];
  comments: Comment[];
};

export type RotationRow = {
  userId: string;
  queued: number;
  picked: number;
  lastPickedAt: number | null;
  isEligible: boolean;
};

export type QueueRow = { id: number; title: string; artist: string };

export type Schedule = { round: number; nextRun: number | null; isEnabled: boolean };

const MAX_QUEUE = 5;
const MAX_COMMENT = 1000;

const cleanName = (value: string) => value.normalize('NFKC').trim().replace(/\s+/gu, ' ');

type PickSqlRow = {
  id: number; user_id: string; title: string; artist: string; round: number; scheduled_at: number; ended_at: number | null;
  is_history: number; average: number | null; rating_count: number;
};

const toPick = (row: PickSqlRow): PickRow => ({
  id: row.id,
  userId: row.user_id,
  title: row.title,
  artist: row.artist,
  round: row.round,
  scheduledAt: row.scheduled_at,
  endedAt: row.ended_at,
  isHistory: row.is_history === 1,
  average: row.average,
  ratingCount: row.rating_count,
});

export function isDevLoginEnabled(): boolean {
  return process.env.NODE_ENV === 'development' && process.env.AOTW_DEV_LOGIN === '1';
}

export async function listMembers(): Promise<Member[]> {
  const rows = await db.execute<{ user_id: string; name: string; avatar_url: string | null }>(sql`
    SELECT user_id, name, avatar_url FROM aotw.members ORDER BY name`);
  return rows.map((row) => ({ id: row.user_id, name: row.name, avatarUrl: row.avatar_url }));
}

export async function loadMembers(): Promise<Members> {
  return Object.fromEntries((await listMembers()).map((member) => [member.id, member]));
}

export async function rememberMember(listener: Listener): Promise<void> {
  await db.execute(sql`
    INSERT INTO aotw.members (user_id, name, avatar_url, updated_at)
    VALUES (${listener.id}, ${listener.name}, ${listener.avatarUrl}, ${Date.now()})
    ON CONFLICT (user_id) DO UPDATE SET name = excluded.name, avatar_url = excluded.avatar_url, updated_at = excluded.updated_at`);
}

export async function loadPicks(): Promise<PickRow[]> {
  const rows = await db.execute<PickSqlRow>(sql`
    SELECT p.id, p.user_id, p.title, p.artist, p.round, p.scheduled_at::float8 AS scheduled_at, p.ended_at::float8 AS ended_at, p.is_history,
      AVG(r.score)::float8 AS average, COUNT(r.user_id)::int AS rating_count
    FROM aotw.picks p LEFT JOIN aotw.ratings r ON r.pick_id = p.id
    WHERE p.guild_id = ${guildId()} AND p.status = 'sent'
    GROUP BY p.id
    ORDER BY p.scheduled_at DESC, p.id DESC`);
  return rows.map(toPick);
}

export function currentPickId(picks: PickRow[]): number | null {
  const live = picks.filter((pick) => !pick.isHistory).sort((a, b) => b.id - a.id)[0];
  return live?.id ?? null;
}

export async function loadWeek(pickId: number, picks: PickRow[]): Promise<Week | null> {
  const pick = picks.find((candidate) => candidate.id === pickId);
  const isKnown = !!pick;
  if (!isKnown) {
    return null;
  }
  const [ratingRows, commentRows] = await Promise.all([
    db.execute<{ user_id: string; score: number }>(sql`
      SELECT user_id, score FROM aotw.ratings WHERE pick_id = ${pickId} ORDER BY score DESC, user_id`),
    db.execute<{ id: number; user_id: string; body: string; created_at: number }>(sql`
      SELECT id, user_id, body, created_at::float8 AS created_at FROM aotw.comments WHERE pick_id = ${pickId} ORDER BY created_at, id`),
  ]);
  return {
    pick,
    isCurrent: currentPickId(picks) === pickId,
    ratings: ratingRows.map((row) => ({ userId: row.user_id, score: row.score })),
    comments: commentRows.map((row) => ({ id: row.id, userId: row.user_id, body: row.body, createdAt: row.created_at })),
  };
}

export async function loadSchedule(): Promise<Schedule> {
  const [row] = await db.execute<{ round: number; next_run: number | null; enabled: number }>(sql`
    SELECT round, next_run::float8 AS next_run, enabled FROM aotw.guilds WHERE id = ${guildId()}`);
  return { round: row?.round ?? 1, nextRun: row?.next_run ?? null, isEnabled: row?.enabled === 1 };
}

export async function loadRotation(round: number): Promise<RotationRow[]> {
  const guild = guildId();
  const rows = await db.execute<{ user_id: string; last_round: number; queued: number; picked: number; last_picked_at: number | null }>(sql`
    WITH people AS (
      SELECT user_id FROM aotw.participants WHERE guild_id = ${guild}
      UNION SELECT user_id FROM aotw.picks WHERE guild_id = ${guild} AND status = 'sent'
    )
    SELECT people.user_id, COALESCE(pa.last_round, 0) AS last_round,
      (SELECT COUNT(*)::int FROM aotw.albums a WHERE a.guild_id = ${guild} AND a.user_id = people.user_id) AS queued,
      (SELECT COUNT(*)::int FROM aotw.picks p WHERE p.guild_id = ${guild} AND p.status = 'sent' AND p.user_id = people.user_id) AS picked,
      (SELECT MAX(p.scheduled_at)::float8 FROM aotw.picks p WHERE p.guild_id = ${guild} AND p.status = 'sent' AND p.user_id = people.user_id) AS last_picked_at
    FROM people LEFT JOIN aotw.participants pa ON pa.guild_id = ${guild} AND pa.user_id = people.user_id`);
  const isRoundComplete = !rows.some((row) => row.queued > 0 && row.last_round < round);
  return rows
    .map((row) => ({
      userId: row.user_id,
      queued: row.queued,
      picked: row.picked,
      lastPickedAt: row.last_picked_at,
      isEligible: row.queued > 0 && (isRoundComplete || row.last_round < round),
    }))
    .sort((a, b) => Number(b.isEligible) - Number(a.isEligible) || a.picked - b.picked || (a.lastPickedAt ?? 0) - (b.lastPickedAt ?? 0));
}

export async function loadQueue(listenerId: string): Promise<QueueRow[]> {
  const rows = await db.execute<QueueRow>(sql`
    SELECT id, title, artist FROM aotw.albums WHERE guild_id = ${guildId()} AND user_id = ${listenerId} ORDER BY id`);
  return [...rows];
}

async function lockGuild(tx: Parameters<Parameters<typeof db.transaction>[0]>[0], mode: 'update' | 'share'): Promise<number> {
  const guild = guildId();
  await tx.execute(sql`INSERT INTO aotw.guilds (id) VALUES (${guild}) ON CONFLICT DO NOTHING`);
  const [row] = mode === 'update'
    ? await tx.execute<{ round: number }>(sql`SELECT round FROM aotw.guilds WHERE id = ${guild} FOR UPDATE`)
    : await tx.execute<{ round: number }>(sql`SELECT round FROM aotw.guilds WHERE id = ${guild} FOR SHARE`);
  return row.round;
}

export async function addAlbum(listenerId: string, rawTitle: string, rawArtist: string): Promise<void> {
  const guild = guildId();
  const title = cleanName(rawTitle);
  const artist = cleanName(rawArtist);
  const isValid = !!title && !!artist && title.length <= 150 && artist.length <= 150;
  if (!isValid) {
    throw new AotwError('Titel en artiest: 1 tot 150 tekens.');
  }
  await db.transaction(async (tx) => {
    const round = await lockGuild(tx, 'update');
    const queue = await tx.execute<{ title: string; artist: string }>(sql`
      SELECT title, artist FROM aotw.albums WHERE guild_id = ${guild} AND user_id = ${listenerId}`);
    const isFull = queue.length >= MAX_QUEUE;
    if (isFull) {
      throw new AotwError(`Max ${MAX_QUEUE} albums.`);
    }
    const isDuplicate = queue.some((album) => album.title.toLowerCase() === title.toLowerCase() && album.artist.toLowerCase() === artist.toLowerCase());
    if (isDuplicate) {
      throw new AotwError('Staat er al in.');
    }
    await tx.execute(sql`
      INSERT INTO aotw.participants (guild_id, user_id, last_round) VALUES (${guild}, ${listenerId}, ${round - 1})
      ON CONFLICT DO NOTHING`);
    await tx.execute(sql`
      INSERT INTO aotw.albums (guild_id, user_id, title, artist, title_key, artist_key)
      VALUES (${guild}, ${listenerId}, ${title}, ${artist}, ${title.toLowerCase()}, ${artist.toLowerCase()})`);
  });
}

export async function removeAlbum(listenerId: string, albumId: number): Promise<void> {
  await db.transaction(async (tx) => {
    await lockGuild(tx, 'update');
    await tx.execute(sql`DELETE FROM aotw.albums WHERE guild_id = ${guildId()} AND user_id = ${listenerId} AND id = ${albumId}`);
  });
}

async function requireSentPick(tx: Parameters<Parameters<typeof db.transaction>[0]>[0], pickId: number): Promise<void> {
  const rows = await tx.execute(sql`SELECT 1 FROM aotw.picks WHERE guild_id = ${guildId()} AND id = ${pickId} AND status = 'sent'`);
  const isKnownPick = rows.length > 0;
  if (!isKnownPick) {
    throw new AotwError('Album niet gevonden.');
  }
}

export async function ratePick(listenerId: string, pickId: number, score: number): Promise<void> {
  const isValidScore = Number.isFinite(score) && score >= 0 && score <= 10;
  if (!isValidScore) {
    throw new AotwError('Cijfer van 0 tot 10.');
  }
  await db.transaction(async (tx) => {
    await lockGuild(tx, 'share');
    await requireSentPick(tx, pickId);
    await tx.execute(sql`
      INSERT INTO aotw.ratings (pick_id, user_id, score) VALUES (${pickId}, ${listenerId}, ${score})
      ON CONFLICT (pick_id, user_id) DO UPDATE SET score = excluded.score`);
  });
}

export async function addComment(listenerId: string, pickId: number, rawBody: string): Promise<void> {
  const body = rawBody.trim();
  const isValid = body.length > 0 && body.length <= MAX_COMMENT;
  if (!isValid) {
    throw new AotwError(`1 tot ${MAX_COMMENT} tekens.`);
  }
  await db.transaction(async (tx) => {
    await requireSentPick(tx, pickId);
    await tx.execute(sql`
      INSERT INTO aotw.comments (pick_id, user_id, body, created_at) VALUES (${pickId}, ${listenerId}, ${body}, ${Date.now()})`);
  });
}

export async function deleteComment(listenerId: string, commentId: number): Promise<void> {
  await db.execute(sql`DELETE FROM aotw.comments WHERE id = ${commentId} AND user_id = ${listenerId}`);
}
