import { defaultTelegramAuth, telegramChannel, type TelegramMessage } from 'eve/channels/telegram';

/**
 * Sunny on Telegram (bot created with BotFather).
 *
 * Env (Vercel, Production): TELEGRAM_BOT_TOKEN, TELEGRAM_WEBHOOK_SECRET_TOKEN,
 * TELEGRAM_BOT_USERNAME. Without them the route answers 401 and nothing runs.
 * Webhook: https://www.sundayproperties.co/eve/v1/telegram (register with
 * setWebhook and the same secret_token; eve does not call setWebhook).
 */
export const TELEGRAM_CONTEXT =
  'Esta conversación llegó por Telegram. Trátala como un visitante público de la web: mismas restricciones (sin direcciones, propietarios, oferta mínima, depósito ni notas internas). Escribe en texto plano corto, sin tablas. Para agendar una visita, comparte el link de la propiedad en www.sundayproperties.co.';

const botUsername = process.env.TELEGRAM_BOT_USERNAME?.trim().replace(/^@/, '') || undefined;

/** Private chats always; in groups only commands or an explicit @mention. */
export function shouldAnswerTelegram(message: TelegramMessage, username = botUsername): boolean {
  if (message.chat.type === 'private') return true;
  const text = (message.text || message.caption || '').trim();
  if (text.startsWith('/')) return true;
  return Boolean(username && text.toLowerCase().includes(`@${username.toLowerCase()}`));
}

export default telegramChannel({
  botUsername,
  turnPolicy: 'queue',
  onMessage(_ctx, message) {
    if (!shouldAnswerTelegram(message)) return null;
    return { auth: defaultTelegramAuth(message), context: [TELEGRAM_CONTEXT] };
  },
});
