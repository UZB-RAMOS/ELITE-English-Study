import { timingSafeEqual } from 'node:crypto';
import { claimDeliveries, createTelegramToken, linkTelegram, releaseDeliveries, saveChannelPost, unlinkTelegram, type Delivery } from '@voyage/db';
import type { Locale } from '@voyage/shared';
import { createTranslator } from 'next-intl';
import { z } from 'zod';
import { db } from './db';
import { env } from './env';
import { log } from './log';
import { notificationText, type NotificationTranslator } from './notification-text';
import { webhookSecret } from './telegram-secret';

export const telegramReady = (): boolean => Boolean(env().TELEGRAM_BOT_TOKEN && env().TELEGRAM_BOT_USERNAME);
/** `https://t.me/name` → `name`. */
export const channelName = (): string | null => env().TELEGRAM_CHANNEL_URL?.split('/').at(-1) ?? null;
export const botUrl = (start: string): string => `https://t.me/${env().TELEGRAM_BOT_USERNAME}?start=${start}`;

type Reply<T> = { ok: true; result: T } | { ok: false; code: number; retryAfter?: number };
/** The address contains the bot token, so only the method name and the error code are ever logged. */
const callBot = async <T>(method: string, body: Record<string, unknown>): Promise<Reply<T>> => {
  const { TELEGRAM_API_URL, TELEGRAM_BOT_TOKEN } = env();
  try {
    const response = await fetch(`${TELEGRAM_API_URL}/bot${TELEGRAM_BOT_TOKEN}/${method}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
      signal: AbortSignal.timeout(10_000),
      redirect: 'error',
    });
    const reply = (await response.json()) as { ok: boolean; result: T; error_code?: number; parameters?: { retry_after?: number } };
    if (reply.ok) return { ok: true, result: reply.result };
    log.warn('Telegram refused a call', { method, code: reply.error_code });
    return { ok: false, code: reply.error_code ?? response.status, retryAfter: reply.parameters?.retry_after };
  } catch (error) {
    log.warn('Telegram is not reachable', { method, reason: error instanceof Error ? error.name : 'unknown' });
    return { ok: false, code: 0 };
  }
};
const send = (chatId: string, text: string) =>
  callBot('sendMessage', { chat_id: chatId, text: text.slice(0, 4096), link_preview_options: { is_disabled: true } });

const translator = async (locale: Locale) => {
  const messages = (await import(`../messages/${locale}.json`)).default;
  return {
    bot: createTranslator({ locale, messages, namespace: 'telegram' }),
    notify: createTranslator({ locale, messages, namespace: 'notify' }) as unknown as NotificationTranslator,
  };
};

/** Member, administrator, owner, or restricted but still inside. Reliable only when the bot is an administrator of the channel. */
export const isChannelMember = async (telegramId: string): Promise<boolean | null> => {
  const reply = await callBot<{ status: string; is_member?: boolean }>('getChatMember', { chat_id: `@${channelName()}`, user_id: Number(telegramId) });
  if (!reply.ok) return reply.code === 400 ? false : null;
  return ['creator', 'administrator', 'member'].includes(reply.result.status) || (reply.result.status === 'restricted' && reply.result.is_member === true);
};

const deliver = async (item: Delivery): Promise<'DONE' | 'RETRY'> => {
  const { title, body } = notificationText((await translator(item.locale)).notify, item, item.locale);
  const reply = await send(item.telegramId, [title, body, item.href && `${env().APP_URL}${item.href}`].filter(Boolean).join('\n'));
  if (reply.ok) return 'DONE';
  // 403: the person blocked the bot or deleted the account.
  if (reply.code === 403) await db().user.updateMany({ where: { telegramId: item.telegramId }, data: { telegramId: null } });
  return reply.code === 0 || reply.code === 429 || reply.code >= 500 ? 'RETRY' : 'DONE';
};
/** Sends a batch one by one; stops at the first failure that is worth repeating and puts the rest back. */
export const deliverNotifications = async (): Promise<void> => {
  const items = await claimDeliveries(db());
  for (const [index, item] of items.entries()) {
    if ((await deliver(item)) === 'RETRY')
      return releaseDeliveries(
        db(),
        items.slice(index).map((row) => row.id),
      );
  }
};

const channelPost = z.object({
  message_id: z.number().int(),
  date: z.number().int(),
  text: z.string().optional(),
  caption: z.string().optional(),
  chat: z.object({ username: z.string().optional() }),
});
const update = z.object({
  message: z.object({ text: z.string().optional(), from: z.object({ id: z.number().int() }).optional(), chat: z.object({ type: z.string() }) }).optional(),
  channel_post: channelPost.optional(),
  edited_channel_post: channelPost.optional(),
});

export const isFromTelegram = (header: string | null): boolean => {
  const expected = Buffer.from(webhookSecret(env().SESSION_SECRET));
  const given = Buffer.from(header ?? '');
  return given.length === expected.length && timingSafeEqual(given, expected);
};

/** Commands: `/start <token>` links an account, `/start login` and `/login` give a one-time sign-in link, `/stop` unlinks. */
const answer = async (telegramId: string, text: string) => {
  const [command = '', argument = ''] = text.trim().split(/\s+/);
  const owner = await db().user.findUnique({ where: { telegramId }, select: { id: true, active: true, locale: true } });
  const { bot } = await translator(owner?.locale ?? env().DEFAULT_LOCALE);
  if (command === '/start' && argument && argument !== 'login') {
    const outcome = await linkTelegram(db(), argument, telegramId);
    if (outcome.state !== 'LINKED') return send(telegramId, bot(outcome.state === 'TAKEN' ? 'reply.taken' : 'reply.expired'));
    return send(telegramId, (await translator(outcome.locale)).bot('reply.linked', { name: outcome.name }));
  }
  if (!owner?.active) return send(telegramId, bot('reply.unknown', { url: env().APP_URL }));
  if (command === '/login' || argument === 'login') {
    const token = await createTelegramToken(db(), owner.id, 'login');
    // After the # the token never reaches server logs, and a link preview cannot use it up.
    return send(telegramId, `${bot('reply.login')}\n${env().APP_URL}/login/telegram#${token}`);
  }
  if (command === '/stop') {
    await unlinkTelegram(db(), owner.id);
    return send(telegramId, bot('reply.stopped'));
  }
  return send(telegramId, bot('reply.help'));
};

/** Returns the sender for rate limiting, or null when the update is of no interest. */
export const readUpdate = (body: unknown) => {
  const { data } = update.safeParse(body);
  if (data?.message?.chat.type === 'private' && data.message.from && data.message.text)
    return { from: String(data.message.from.id), text: data.message.text.slice(0, 200) };
  const post = data?.channel_post ?? data?.edited_channel_post;
  const text = post?.text ?? post?.caption;
  if (post && text && post.chat.username?.toLowerCase() === channelName()?.toLowerCase())
    return { post: { messageId: post.message_id, text, postedAt: new Date(post.date * 1000) } };
  return null;
};
export const handleUpdate = async (event: NonNullable<ReturnType<typeof readUpdate>>): Promise<void> => {
  if (event.post) await saveChannelPost(db(), event.post);
  else await answer(event.from, event.text);
};
