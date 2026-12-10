import { albumText, canManageGuild, discordRequest, type CommandOption, type Interaction, type MessageBody } from './bot';
import { avatarUrl, guildId } from './discord';
import { configureGuild, loadGuild, pauseGuild, reroll } from './draw';
import { AotwError, addAlbum, currentPickId, loadPicks, loadQueue, rememberMember, removeAlbum, ratePick, type PickRow } from './store';

type Choice = { name: string; value: string };
type Parsed = { path: string; options: Map<string, CommandOption> };

const DAYS = ['zondag', 'maandag', 'dinsdag', 'woensdag', 'donderdag', 'vrijdag', 'zaterdag'];
const DEFAULT_ROLE_NAME = 'album-of-the-week';
const MAX_CHOICES = 25;
const MAX_CHOICE_NAME = 100;

// "/aotw queue add" → path "queue add" with its own options.
function parse(interaction: Interaction): Parsed {
  let path: string[] = [];
  let options = interaction.data?.options ?? [];
  for (;;) {
    const nested = options.find((option) => option.type === 1 || option.type === 2);
    if (!nested) {
      break;
    }
    path = [...path, nested.name];
    options = nested.options ?? [];
  }
  return { path: path.join(' '), options: new Map(options.map((option) => [option.name, option])) };
}

const text = (parsed: Parsed, name: string) => {
  const value = parsed.options.get(name)?.value;
  return typeof value === 'string' ? value : null;
};
const number = (parsed: Parsed, name: string) => {
  const value = parsed.options.get(name)?.value;
  return typeof value === 'number' ? value : null;
};

function entryId(value: string | null, kind: 'queue' | 'pick'): number {
  const match = value ? new RegExp(`^${kind}:([1-9]\\d*)$`).exec(value) : null;
  if (!match) {
    throw new AotwError('Kies een album uit de suggesties. Typ een stuk van de titel of artiest.');
  }
  return Number(match[1]);
}

const reply = (content: string): MessageBody => ({ content, allowed_mentions: { parse: [] } });

const ratingText = (pick: PickRow) =>
  pick.average === null ? 'nog geen cijfers' : `gemiddeld ${pick.average.toFixed(2)} (${pick.ratingCount} ${pick.ratingCount === 1 ? 'cijfer' : 'cijfers'})`;

function shortDate(timestamp: number, timezone: string): string {
  return new Intl.DateTimeFormat('nl-NL', { day: 'numeric', month: 'short', year: 'numeric', timeZone: timezone }).format(timestamp);
}

function clip(name: string, suffix = ''): string {
  const room = MAX_CHOICE_NAME - suffix.length;
  return (name.length <= room ? name : `${name.slice(0, room - 1)}…`) + suffix;
}

function matches(query: string, title: string, artist: string): boolean {
  const haystack = `${title} ${artist}`.toLowerCase();
  return query.toLowerCase().split(/\s+/u).filter(Boolean).every((term) => haystack.includes(term));
}

async function remember(interaction: Interaction): Promise<void> {
  const member = interaction.member;
  if (!member) {
    return;
  }
  const user = member.user;
  await rememberMember({ id: user.id, name: member.nick ?? user.global_name ?? user.username, avatarUrl: avatarUrl(user, member) });
}

async function defaultRoleId(): Promise<string | null> {
  const roles = await discordRequest<{ id: string; name: string }[]>('GET', `/guilds/${guildId()}/roles`);
  const named = roles.filter((role) => role.name === DEFAULT_ROLE_NAME);
  return named.length === 1 ? named[0].id : null;
}

function helpText(origin: string): string {
  return [
    `Wachtrij, cijfers, reacties en eerdere weken staan op ${origin}/album.`,
    '',
    '`/aotw current`  het album van deze week',
    '`/aotw rate score:8.5`  cijfer geven, kies `album` voor een eerdere week',
    '`/aotw queue add`  album in je wachtrij (max 5, je oudste gaat eerst)',
    '`/aotw queue list`  je wachtrij',
    '`/aotw queue remove`  album uit je wachtrij',
    '`/aotw status`  wanneer de volgende trekking is',
    '',
    'Beheer (Server beheren): `/aotw admin setup`, `/aotw admin pause`, `/aotw admin reroll`.',
  ].join('\n');
}

async function adminCommand(parsed: Parsed, interaction: Interaction, userId: string): Promise<MessageBody> {
  if (!canManageGuild(interaction)) {
    throw new AotwError('Hiervoor heb je Server beheren nodig.');
  }
  if (parsed.path === 'admin pause') {
    await pauseGuild();
    return reply('Wekelijkse trekking gepauzeerd. Zet hem weer aan met /aotw admin setup.');
  }
  if (parsed.path === 'admin reroll') {
    await reroll(userId);
    return reply('Nieuw album getrokken en aangekondigd.');
  }
  const old = await loadGuild();
  const channelId = text(parsed, 'channel');
  const roleId = text(parsed, 'role') ?? old?.role_id ?? (await defaultRoleId());
  const hasRole = !!roleId && roleId !== guildId();
  if (!channelId || !hasRole) {
    throw new AotwError(`Kies een rol, of maak één rol met de naam ${DEFAULT_ROLE_NAME}. @everyone kan niet.`);
  }
  const time = text(parsed, 'time') ?? `${String(old?.hour ?? 12).padStart(2, '0')}:${String(old?.minute ?? 0).padStart(2, '0')}`;
  const isTime = /^([01]\d|2[0-3]):[0-5]\d$/.test(time);
  if (!isTime) {
    throw new AotwError('Geef een tijd als 12:00 of 18:30.');
  }
  const timezone = text(parsed, 'timezone') ?? old?.timezone ?? 'Europe/Amsterdam';
  const isZone = Intl.supportedValuesOf('timeZone').includes(timezone) || timezone === 'UTC';
  if (!isZone) {
    throw new AotwError('Kies een tijdzone uit de lijst, zoals Europe/Amsterdam.');
  }
  const weekday = number(parsed, 'day') ?? old?.weekday ?? 0;
  const guild = await configureGuild(channelId, roleId, { weekday, hour: Number(time.slice(0, 2)), minute: Number(time.slice(3)), timezone });
  return reply(`Trekking aan in <#${channelId}>, met ping naar <@&${roleId}>. Volgende: <t:${Math.floor(guild.next_run! / 1000)}:F>.`);
}

async function command(interaction: Interaction, origin: string): Promise<MessageBody> {
  const parsed = parse(interaction);
  const userId = interaction.member!.user.id;
  if (parsed.path.startsWith('admin ')) {
    return adminCommand(parsed, interaction, userId);
  }
  switch (parsed.path) {
    case 'help':
      return reply(helpText(origin));
    case 'current': {
      const picks = await loadPicks();
      const pick = picks.find((candidate) => candidate.id === currentPickId(picks));
      if (!pick) {
        return reply('Er is nog geen album getrokken.');
      }
      return reply(`${albumText(pick)}\nIngediend door <@${pick.userId}>, ${ratingText(pick)}.\n${origin}/album`);
    }
    case 'rate': {
      const score = number(parsed, 'score') ?? -1;
      const album = text(parsed, 'album');
      const picks = await loadPicks();
      const pickId = album === null ? currentPickId(picks) : entryId(album, 'pick');
      if (pickId === null) {
        throw new AotwError('Er is nog geen album om te beoordelen.');
      }
      await ratePick(userId, pickId, score);
      const pick = (await loadPicks()).find((candidate) => candidate.id === pickId)!;
      return reply(`Je cijfer voor ${albumText(pick)}: ${score}. Nu ${ratingText(pick)}.`);
    }
    case 'status': {
      const guild = await loadGuild();
      const isOn = guild?.enabled === 1 && guild.next_run !== null;
      if (!guild || !isOn) {
        return reply('De trekking staat uit. Zet hem aan met /aotw admin setup.');
      }
      const time = `${String(guild.hour).padStart(2, '0')}:${String(guild.minute).padStart(2, '0')}`;
      return reply(`Elke ${DAYS[guild.weekday]} om ${time} (${guild.timezone}) in <#${guild.channel_id}>.\nVolgende: <t:${Math.floor(guild.next_run! / 1000)}:F>. Ronde ${guild.round}.\nWie er in de pot zit: ${origin}/album/queue`);
    }
    case 'queue add': {
      await addAlbum(userId, text(parsed, 'title') ?? '', text(parsed, 'artist') ?? '');
      const queue = await loadQueue(userId);
      return reply(`Toegevoegd. Je hebt ${queue.length}/5 albums in de wachtrij.`);
    }
    case 'queue list': {
      const queue = await loadQueue(userId);
      const lines = queue.map((album, index) => `${index + 1}. ${albumText(album)}`).join('\n');
      return reply(queue.length ? `Je wachtrij (${queue.length}/5), bovenste gaat eerst:\n${lines}` : 'Je wachtrij is leeg. Voeg iets toe met /aotw queue add.');
    }
    case 'queue remove': {
      await removeAlbum(userId, entryId(text(parsed, 'album'), 'queue'));
      return reply('Uit je wachtrij gehaald.');
    }
    default:
      return reply('Dit commando bestaat niet meer. Kijk bij /aotw help.');
  }
}

export async function handleCommand(interaction: Interaction, origin: string): Promise<MessageBody> {
  const isOurGuild = interaction.guild_id === guildId() && !!interaction.member;
  if (!isOurGuild) {
    return reply('Deze bot werkt alleen op de server van album van de week.');
  }
  await remember(interaction).catch((error: unknown) => console.error('Remember member failed', error));
  return command(interaction, origin).catch((error: unknown) => {
    const isExpected = error instanceof AotwError;
    if (!isExpected) {
      console.error('Bot command failed', error);
    }
    return reply(isExpected ? error.message : 'Er ging iets mis. Probeer het opnieuw.');
  });
}

export async function handleAutocomplete(interaction: Interaction): Promise<Choice[]> {
  const isOurGuild = interaction.guild_id === guildId() && !!interaction.member;
  if (!isOurGuild) {
    return [];
  }
  const parsed = parse(interaction);
  const focused = [...parsed.options.values()].find((option) => option.focused);
  const query = String(focused?.value ?? '');
  if (focused?.name === 'timezone') {
    return ['UTC', ...Intl.supportedValuesOf('timeZone')]
      .filter((zone) => zone.toLowerCase().replaceAll('_', ' ').includes(query.toLowerCase().replaceAll('_', ' ').trim()))
      .slice(0, MAX_CHOICES)
      .map((zone) => ({ name: zone.replaceAll('_', ' '), value: zone }));
  }
  if (focused?.name !== 'album') {
    return [];
  }
  if (parsed.path === 'queue remove') {
    const queue = await loadQueue(interaction.member!.user.id);
    return queue
      .filter((album) => matches(query, album.title, album.artist))
      .map((album) => ({ name: clip(`${album.title} – ${album.artist}`), value: `queue:${album.id}` }));
  }
  if (parsed.path === 'rate') {
    const [picks, guild] = await Promise.all([loadPicks(), loadGuild()]);
    const timezone = guild?.timezone ?? 'Europe/Amsterdam';
    return picks
      .filter((pick) => matches(query, pick.title, pick.artist))
      .slice(0, MAX_CHOICES)
      .map((pick) => ({ name: clip(`${pick.title} – ${pick.artist}`, ` [${shortDate(pick.scheduledAt, timezone)}]`), value: `pick:${pick.id}` }));
  }
  return [];
}
