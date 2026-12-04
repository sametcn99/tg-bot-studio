import { expect, test } from 'bun:test';
import { Bot } from 'grammy';
import type { Update } from 'grammy/types';
import { CaptchaRuntime } from '../modules/moderation/captcha.runtime';

test('join requests approve a verified member and bind a private challenge to its requester', async () => {
  const bot = new Bot('42:test', {
    botInfo: { id: 42, username: 'StudioSandboxBot', is_bot: true } as never,
  });
  const calls: { method: string; payload: Record<string, unknown> }[] = [];
  const verified = new Set([100]);
  bot.api.config.use(async (_, method, payload) => {
    calls.push({ method, payload: payload as unknown as Record<string, unknown> });
    return {
      ok: true,
      result: method === 'sendMessage' ? { message_id: 51 } : true,
    } as never;
  });
  const runtime = new CaptchaRuntime(
    {
      chatMemberState: {
        findUnique: async ({
          where,
        }: {
          where: { botId_chatId_telegramId: { telegramId: number } };
        }) =>
          verified.has(where.botId_chatId_telegramId.telegramId) ? { captchaVerified: 1 } : null,
        upsert: async ({
          create,
        }: {
          create: { telegramId: number; captchaVerified?: number };
        }) => {
          if (create.captchaVerified) verified.add(create.telegramId);
        },
      },
    } as never,
    {
      getEffectiveConfig: async () => ({
        targetChats: ['-10042'],
        joinRequestIntegration: true,
        timeoutSeconds: 30,
      }),
    } as never,
    {} as never,
    { emit: () => undefined } as never,
    { getChatLanguage: async () => 'en', t: () => 'Verify' } as never,
    { register: () => undefined } as never,
  );
  runtime.register({ bot, botId: 'test', config: {}, sandbox: true });
  const chat = { id: -10042, type: 'supergroup', title: 'Test group' } as const;
  const member = (id: number) => ({ id, is_bot: false, first_name: 'Tester' });
  try {
    await bot.handleUpdate({
      update_id: 1,
      chat_join_request: { chat, from: member(100), user_chat_id: 5100, date: 1 },
    });
    expect(calls.find((call) => call.method === 'approveChatJoinRequest')?.payload).toMatchObject({
      chat_id: chat.id,
      user_id: 100,
    });

    await bot.handleUpdate({
      update_id: 2,
      chat_join_request: { chat, from: member(101), user_chat_id: 5101, date: 1 },
    });
    const message = calls.find((call) => call.method === 'sendMessage');
    expect(message?.payload.chat_id).toBe(5101);
    const keyboard = message?.payload.reply_markup as {
      inline_keyboard: [[{ callback_data: string }]];
    };
    const data = keyboard.inline_keyboard[0][0].callback_data;
    const callback = (updateId: number, user: number, privateChat: number) =>
      ({
        update_id: updateId,
        callback_query: {
          id: String(updateId),
          from: member(user),
          chat_instance: 'test',
          data,
          message: {
            message_id: 51,
            date: 1,
            chat: { id: privateChat, type: 'private', first_name: 'Tester' },
            text: 'Verify',
          },
        },
      }) satisfies Update;

    await bot.handleUpdate(callback(3, 101, 5102));
    expect(verified.has(101)).toBe(false);
    await bot.handleUpdate(callback(4, 101, 5101));
    expect(verified.has(101)).toBe(true);
    expect(
      calls.filter((call) => call.method === 'deleteMessage').map((call) => call.payload),
    ).toEqual([{ chat_id: 5101, message_id: 51 }]);
    await bot.handleUpdate(callback(5, 101, 5101));
    expect(calls.filter((call) => call.method === 'approveChatJoinRequest')).toHaveLength(2);
  } finally {
    runtime.onModuleDestroy();
  }
});
