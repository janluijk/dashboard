import { after } from 'next/server';
import { editOriginalReply, verifyInteraction, type Interaction } from '@/lib/aotw/bot';
import { handleAutocomplete, handleCommand } from '@/lib/aotw/bot-commands';
import { runDue } from '@/lib/aotw/draw';

// Discord's Interactions Endpoint URL: slash commands arrive here as signed HTTP requests, no gateway connection.
const PING = 1;
const COMMAND = 2;
const COMPONENT = 3;
const AUTOCOMPLETE = 4;

const PONG = 1;
const MESSAGE = 4;
const DEFERRED_MESSAGE = 5;
const AUTOCOMPLETE_RESULT = 8;
const EPHEMERAL = 64;

export async function POST(request: Request): Promise<Response> {
  const body = await request.text();
  const isSigned = await verifyInteraction(body, request.headers.get('x-signature-ed25519'), request.headers.get('x-signature-timestamp'));
  if (!isSigned) {
    return new Response('invalid request signature', { status: 401 });
  }
  const interaction = JSON.parse(body) as Interaction;
  switch (interaction.type) {
    case PING:
      return Response.json({ type: PONG });
    case AUTOCOMPLETE: {
      const choices = await handleAutocomplete(interaction).catch((error: unknown) => {
        console.error('Bot autocomplete failed', error);
        return [];
      });
      return Response.json({ type: AUTOCOMPLETE_RESULT, data: { choices } });
    }
    case COMMAND: {
      const origin = new URL(request.url).origin;
      // Discord wants an answer within 3 s; answer "thinking…" now and fill in the reply after.
      after(async () => {
        const message = await handleCommand(interaction, origin);
        await editOriginalReply(interaction.token, message).catch((error: unknown) => console.error('Bot reply failed', error));
        await runDue().catch((error: unknown) => console.error('Album draw failed', error));
      });
      return Response.json({ type: DEFERRED_MESSAGE, data: { flags: EPHEMERAL } });
    }
    case COMPONENT:
      return Response.json({ type: MESSAGE, data: { content: 'Deze knop werkt niet meer. Kijk op de site of gebruik /aotw.', flags: EPHEMERAL } });
    default:
      return new Response('unknown interaction type', { status: 400 });
  }
}
