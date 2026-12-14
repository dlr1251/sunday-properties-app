import { randomUUID } from 'node:crypto';

import { createMessengerAdapter } from '@chat-adapter/messenger';
import { createMemoryState } from '@chat-adapter/state-memory';
import type { Message, Thread } from 'chat';
import { chatSdkChannel } from 'eve/channels/chat-sdk';

/**
 * Sunny on Facebook Messenger (página Sunday Properties).
 *
 * Env (Vercel, Production): FACEBOOK_APP_SECRET, FACEBOOK_PAGE_ACCESS_TOKEN,
 * FACEBOOK_VERIFY_TOKEN. Webhook (Meta app → Messenger API settings):
 * https://www.sundayproperties.co/eve/v1/messenger with the same verify token.
 *
 * The adapter throws when a credential is missing, which would take the whole
 * agent down. Until the Meta app exists we pass random per-process values, so
 * the route rejects every request (bad signature / verify token) instead.
 */
export const MESSENGER_CONTEXT =
  'Esta conversación llegó por Facebook Messenger (página Sunday Properties). Trátala como un visitante público de la web: mismas restricciones (sin direcciones, propietarios, oferta mínima, depósito ni notas internas). Responde en menos de 2000 caracteres, en texto plano, sin tablas. Para agendar una visita, comparte el link de la propiedad en www.sundayproperties.co.';

function envOrUnusable(name: string): string {
  return process.env[name]?.trim() || `unset-${randomUUID()}`;
}

export const { bot, channel, send } = chatSdkChannel({
  userName: 'Sunny',
  adapters: {
    messenger: createMessengerAdapter({
      appSecret: envOrUnusable('FACEBOOK_APP_SECRET'),
      pageAccessToken: envOrUnusable('FACEBOOK_PAGE_ACCESS_TOKEN'),
      verifyToken: envOrUnusable('FACEBOOK_VERIFY_TOKEN'),
      userName: 'Sunny',
    }),
  },
  // Messenger is DM-only: every inbound message is a new mention, so no
  // subscription has to survive a cold start. Move to Redis if that changes.
  state: createMemoryState(),
  streaming: false,
  turnPolicy: 'queue',
});

async function forward(thread: Thread, message: Message) {
  if (message.author.isMe) return;
  await send(message.text, {
    thread,
    idempotencyKey: message.id,
    context: [MESSENGER_CONTEXT],
  });
}

bot.onNewMention(forward);
bot.onSubscribedMessage(forward);

export default channel;
