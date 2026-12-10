// Registers the /aotw slash commands on the album server (server-scoped, so changes show up right away).
// Run: node --env-file=.env.local scripts/aotw-register.mjs
// Needs DISCORD_BOT_TOKEN, DISCORD_CLIENT_ID (the application id) and AOTW_GUILD_ID.

const STRING = 3;
const INTEGER = 4;
const CHANNEL = 7;
const ROLE = 8;
const NUMBER = 10;
const SUB = 1;
const GROUP = 2;
const GUILD_TEXT = 0;
const GUILD_ANNOUNCEMENT = 5;

const days = ['zondag', 'maandag', 'dinsdag', 'woensdag', 'donderdag', 'vrijdag', 'zaterdag'];

const album = (description, required = true) => ({ type: STRING, name: 'album', description, required, autocomplete: true });

const commands = [{
  name: 'aotw',
  description: 'Album van de week',
  contexts: [0],
  options: [
    { type: SUB, name: 'help', description: 'Wat de bot kan' },
    { type: SUB, name: 'current', description: 'Het album van deze week' },
    {
      type: SUB, name: 'rate', description: 'Geef een cijfer, of pas je cijfer aan',
      options: [
        { type: NUMBER, name: 'score', description: 'Cijfer van 0 tot 10', required: true, min_value: 0, max_value: 10 },
        album('Eerdere week; leeg laten voor deze week', false),
      ],
    },
    { type: SUB, name: 'status', description: 'Wanneer de volgende trekking is' },
    {
      type: GROUP, name: 'queue', description: 'Je wachtrij',
      options: [
        {
          type: SUB, name: 'add', description: 'Album in je wachtrij (max 5)',
          options: [
            { type: STRING, name: 'title', description: 'Albumtitel', required: true, max_length: 150 },
            { type: STRING, name: 'artist', description: 'Artiest', required: true, max_length: 150 },
          ],
        },
        { type: SUB, name: 'list', description: 'Je wachtrij bekijken' },
        { type: SUB, name: 'remove', description: 'Album uit je wachtrij halen', options: [album('Zoek in je wachtrij')] },
      ],
    },
    {
      type: GROUP, name: 'admin', description: 'Beheer (Server beheren nodig)',
      options: [
        {
          type: SUB, name: 'setup', description: 'Trekking aanzetten of instellen',
          options: [
            { type: CHANNEL, name: 'channel', description: 'Kanaal voor de aankondiging', required: true, channel_types: [GUILD_TEXT, GUILD_ANNOUNCEMENT] },
            { type: ROLE, name: 'role', description: 'Rol om te pingen; standaard album-of-the-week' },
            { type: INTEGER, name: 'day', description: 'Dag; standaard de huidige', choices: days.map((name, value) => ({ name, value })) },
            { type: STRING, name: 'time', description: 'Tijd als 12:00; standaard de huidige', min_length: 5, max_length: 5 },
            { type: STRING, name: 'timezone', description: 'Tijdzone; standaard de huidige', max_length: 80, autocomplete: true },
          ],
        },
        { type: SUB, name: 'pause', description: 'Trekking pauzeren, alles blijft bewaard' },
        { type: SUB, name: 'reroll', description: 'Nu een nieuw album trekken en aankondigen' },
      ],
    },
  ],
}];

for (const name of ['DISCORD_BOT_TOKEN', 'DISCORD_CLIENT_ID', 'AOTW_GUILD_ID']) {
  if (!process.env[name]) {
    console.error(`${name} is not set`);
    process.exit(1);
  }
}

const url = `https://discord.com/api/v10/applications/${process.env.DISCORD_CLIENT_ID}/guilds/${process.env.AOTW_GUILD_ID}/commands`;
const res = await fetch(url, {
  method: 'PUT',
  headers: { Authorization: `Bot ${process.env.DISCORD_BOT_TOKEN}`, 'Content-Type': 'application/json' },
  body: JSON.stringify(commands),
});
if (!res.ok) {
  console.error(`Registering failed: ${res.status}`, await res.text());
  process.exit(1);
}
console.log(`Registered ${commands[0].options.length} /aotw subcommands on server ${process.env.AOTW_GUILD_ID}.`);
