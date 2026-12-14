import { describe, expect, it } from 'vitest';

import { shouldAnswerTelegram } from '../../../agent/channels/telegram';

const msg = (type: string, text: string) =>
  ({ chat: { id: '1', type }, text, caption: '', attachments: [], messageId: 1 }) as never;

describe('Sunny channels', () => {
  it('answers every Telegram private chat', () => {
    expect(shouldAnswerTelegram(msg('private', 'hola'), 'SunnyBot')).toBe(true);
  });

  it('answers Telegram groups only on commands or @mention', () => {
    expect(shouldAnswerTelegram(msg('group', 'hola a todos'), 'SunnyBot')).toBe(false);
    expect(shouldAnswerTelegram(msg('group', '/start'), 'SunnyBot')).toBe(true);
    expect(shouldAnswerTelegram(msg('supergroup', 'hey @sunnybot precio?'), 'SunnyBot')).toBe(true);
  });

  it('loads the Messenger channel without Meta credentials', async () => {
    delete process.env.FACEBOOK_APP_SECRET;
    delete process.env.FACEBOOK_PAGE_ACCESS_TOKEN;
    delete process.env.FACEBOOK_VERIFY_TOKEN;
    const mod = await import('../../../agent/channels/messenger');
    expect(mod.default).toBeTruthy();
    expect(mod.bot).toBeTruthy();
  });
});
