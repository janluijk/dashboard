import { sql } from 'drizzle-orm';
import { db } from '@/lib/db/client';
import { guildId } from './discord';
import type { Listener } from './session';

export class AotwError extends Error {}

export type Member = { id: string; name: string; avatarUrl: string | null };

export type PickRow = {
  id: number;
  userId: string;
  title: string;
  artist: string;
  round: number;
  scheduledAt: number;
  endedAt: number | null;
  isHistory: boolean;
  isRevealed: boolean;
  average: number | null;
  ratingCount: number;
  myScore: number | null;
};

export type RotationRow = {
  userId: string;
  lastRound: number;
  queued: number;
  picked: number;
  lastPickedAt: number | null;
  isEligible: boolean;
};

export type QueueRow = { id: number; title: string; artist: string };

export type Overview = {
  round: number;
  nextRun: number | null;
  isEnabled: boolean;
  isPending: boolean;
  current: PickRow | null;
  history: PickRow[];
  rotation: RotationRow[];
  myQueue: QueueRow[];
  members: Record<string, Member>;
};

const MAX_QUEUE = 5;

const cleanName = (value: string) => value.normalize('NFKC').trim().replace(/\s+/gu, ' ');

export async function rememberMember(listener: Listener): Promise<void> {
  await db.execute(sql`
    INSERT INTO aotw.members (user_id, name, avatar_url, updated_at)
    VALUES (${listener.id}, ${listener.name}, ${listener.avatarUrl}, ${Date.now()})
    ON CONFLICT (user_id) DO UPDATE SET name = excluded.name, avatar_url = excluded.avatar_url, updated_at = excluded.updated_at`);
}

export async function loadOverview(listenerId: string): Promise<Overview> {
  const guild = guildId();
  const [guildRows, pickRows, pendingRows, rotationRows, queueRows, memberRows] = await Promise.all([
    db.execute<{ round: number; next_run: number | null; enabled: number }>(sql`
      SELECT round, next_run::float8 AS next_run, enabled FROM aotw.guilds WHERE id = ${guild}`),
    db.execute<{
      id: number; user_id: string; title: string; artist: string; round: number; scheduled_at: number; ended_at: number | null;
      is_history: number; is_revealed: boolean; average: number | null; rating_count: number; my_score: number | null;
    }>(sql`
      SELECT p.id, p.user_id, p.title, p.artist, p.round, p.scheduled_at::float8 AS scheduled_at, p.ended_at::float8 AS ended_at, p.is_history,
        (p.ended_at IS NOT NULL OR EXISTS (SELECT 1 FROM aotw.picks newer WHERE newer.guild_id = p.guild_id AND newer.is_history = 0 AND newer.id > p.id)) AS is_revealed,
        AVG(r.score)::float8 AS average, COUNT(r.user_id)::int AS rating_count,
        MAX(CASE WHEN r.user_id = ${listenerId} THEN r.score END)::float8 AS my_score
      FROM aotw.picks p LEFT JOIN aotw.ratings r ON r.pick_id = p.id
      WHERE p.guild_id = ${guild} AND p.status = 'sent'
      GROUP BY p.id
      ORDER BY p.scheduled_at DESC, p.id DESC`),
    db.execute(sql`SELECT 1 FROM aotw.picks WHERE guild_id = ${guild} AND status = 'pending'`),
    db.execute<{ user_id: string; last_round: number; queued: number; picked: number; last_picked_at: number | null }>(sql`
      WITH people AS (
        SELECT user_id FROM aotw.participants WHERE guild_id = ${guild}
        UNION SELECT user_id FROM aotw.picks WHERE guild_id = ${guild} AND status = 'sent'
      )
      SELECT people.user_id, COALESCE(pa.last_round, 0) AS last_round,
        (SELECT COUNT(*)::int FROM aotw.albums a WHERE a.guild_id = ${guild} AND a.user_id = people.user_id) AS queued,
        (SELECT COUNT(*)::int FROM aotw.picks p WHERE p.guild_id = ${guild} AND p.status = 'sent' AND p.user_id = people.user_id) AS picked,
        (SELECT MAX(p.scheduled_at)::float8 FROM aotw.picks p WHERE p.guild_id = ${guild} AND p.status = 'sent' AND p.user_id = people.user_id) AS last_picked_at
      FROM people LEFT JOIN aotw.participants pa ON pa.guild_id = ${guild} AND pa.user_id = people.user_id`),
    db.execute<QueueRow>(sql`
      SELECT id, title, artist FROM aotw.albums WHERE guild_id = ${guild} AND user_id = ${listenerId} ORDER BY id`),
    db.execute<{ user_id: string; name: string; avatar_url: string | null }>(sql`SELECT user_id, name, avatar_url FROM aotw.members`),
  ]);

  const guildRow = guildRows[0];
  const round = guildRow?.round ?? 1;
  const picks: PickRow[] = pickRows.map((row) => ({
    id: row.id,
    userId: row.user_id,
    title: row.title,
    artist: row.artist,
    round: row.round,
    scheduledAt: row.scheduled_at,
    endedAt: row.ended_at,
    isHistory: row.is_history === 1,
    isRevealed: row.is_revealed,
    average: row.average,
    ratingCount: row.rating_count,
    myScore: row.my_score,
  }));
  const current = picks.filter((pick) => !pick.isHistory).sort((a, b) => b.id - a.id)[0] ?? null;
  const isRoundComplete = !rotationRows.some((row) => row.queued > 0 && row.last_round < round);
  const rotation: RotationRow[] = rotationRows
    .map((row) => ({
      userId: row.user_id,
      lastRound: row.last_round,
      queued: row.queued,
      picked: row.picked,
      lastPickedAt: row.last_picked_at,
      isEligible: row.queued > 0 && (isRoundComplete || row.last_round < round),
    }))
    .sort((a, b) => a.picked - b.picked || a.lastRound - b.lastRound || (a.lastPickedAt ?? 0) - (b.lastPickedAt ?? 0));
  const members = Object.fromEntries(memberRows.map((row) => [row.user_id, { id: row.user_id, name: row.name, avatarUrl: row.avatar_url }]));

  return {
    round: isRoundComplete ? round + 1 : round,
    nextRun: guildRow?.next_run ?? null,
    isEnabled: guildRow?.enabled === 1,
    isPending: pendingRows.length > 0,
    current,
    history: picks.filter((pick) => pick.id !== current?.id),
    rotation,
    myQueue: [...queueRows],
    members,
  };
}

export async function addAlbum(listenerId: string, rawTitle: string, rawArtist: string): Promise<void> {
  const guild = guildId();
  const title = cleanName(rawTitle);
  const artist = cleanName(rawArtist);
  const isValid = !!title && !!artist && title.length <= 150 && artist.length <= 150;
  if (!isValid) {
    throw new AotwError('Titel en artiest moeten elk 1 tot 150 tekens zijn.');
  }
  await db.transaction(async (tx) => {
    await tx.execute(sql`INSERT INTO aotw.guilds (id) VALUES (${guild}) ON CONFLICT DO NOTHING`);
    const [locked] = await tx.execute<{ round: number }>(sql`SELECT round FROM aotw.guilds WHERE id = ${guild} FOR UPDATE`);
    const queue = await tx.execute<{ title: string; artist: string }>(sql`
      SELECT title, artist FROM aotw.albums WHERE guild_id = ${guild} AND user_id = ${listenerId}`);
    const isFull = queue.length >= MAX_QUEUE;
    if (isFull) {
      throw new AotwError(`Je hebt al ${MAX_QUEUE} albums in je queue. Haal er eerst een weg.`);
    }
    const isDuplicate = queue.some((album) => album.title.toLowerCase() === title.toLowerCase() && album.artist.toLowerCase() === artist.toLowerCase());
    if (isDuplicate) {
      throw new AotwError('Dat album staat al in je queue.');
    }
    await tx.execute(sql`
      INSERT INTO aotw.participants (guild_id, user_id, last_round) VALUES (${guild}, ${listenerId}, ${locked.round - 1})
      ON CONFLICT DO NOTHING`);
    await tx.execute(sql`
      INSERT INTO aotw.albums (guild_id, user_id, title, artist, title_key, artist_key)
      VALUES (${guild}, ${listenerId}, ${title}, ${artist}, ${title.toLowerCase()}, ${artist.toLowerCase()})`);
  });
}

export async function removeAlbum(listenerId: string, albumId: number): Promise<void> {
  const guild = guildId();
  await db.transaction(async (tx) => {
    await tx.execute(sql`SELECT id FROM aotw.guilds WHERE id = ${guild} FOR UPDATE`);
    await tx.execute(sql`DELETE FROM aotw.albums WHERE guild_id = ${guild} AND user_id = ${listenerId} AND id = ${albumId}`);
  });
}

export async function ratePick(listenerId: string, pickId: number, score: number): Promise<void> {
  const guild = guildId();
  const isValidScore = Number.isFinite(score) && score >= 0 && score <= 10;
  if (!isValidScore) {
    throw new AotwError('Kies een cijfer van 0 tot 10.');
  }
  await db.transaction(async (tx) => {
    await tx.execute(sql`SELECT 1 FROM aotw.guilds WHERE id = ${guild} FOR SHARE`);
    const rows = await tx.execute(sql`SELECT 1 FROM aotw.picks WHERE guild_id = ${guild} AND id = ${pickId} AND status = 'sent'`);
    const isKnownPick = rows.length > 0;
    if (!isKnownPick) {
      throw new AotwError('Dat album staat niet in de geschiedenis.');
    }
    await tx.execute(sql`
      INSERT INTO aotw.ratings (pick_id, user_id, score) VALUES (${pickId}, ${listenerId}, ${score})
      ON CONFLICT (pick_id, user_id) DO UPDATE SET score = excluded.score`);
  });
}
