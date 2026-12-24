import { createHash, randomBytes } from 'node:crypto';
import type { Db, Tx } from './client';
import { DomainError } from './errors';
import type { LocaleKey, NotificationType } from './generated/prisma/enums';
import { postLedger } from './ledger';

/** `link` joins a Telegram account to a school account, `login` opens a session. One can never be used as the other. */
export type TelegramTokenKind = 'link' | 'login';
export const TELEGRAM_TOKEN_MINUTES = 10;
const MINUTE = 60_000;
const hashToken = (kind: TelegramTokenKind, token: string) => createHash('sha256').update(`${kind}:${token}`).digest('hex');

/** Only the hash is stored. 32 characters fit the 64-character limit of a Telegram deep link. */
export const createTelegramToken = async (db: Db, userId: string, kind: TelegramTokenKind, now = new Date()): Promise<string> => {
  const token = randomBytes(24).toString('base64url');
  await db.telegramLink.create({ data: { userId, tokenHash: hashToken(kind, token), expiresAt: new Date(now.getTime() + TELEGRAM_TOKEN_MINUTES * MINUTE) } });
  return token;
};

/** Marks the token as used and returns its owner. A second use, an expired or unknown token and a closed account give null. */
export const spendTelegramToken = async (tx: Db | Tx, token: string, kind: TelegramTokenKind, now = new Date()) => {
  const tokenHash = hashToken(kind, token);
  const used = await tx.telegramLink.updateMany({ where: { tokenHash, usedAt: null, expiresAt: { gt: now }, user: { active: true } }, data: { usedAt: now } });
  if (used.count === 0) return null;
  const { user } = await tx.telegramLink.findUniqueOrThrow({
    where: { tokenHash },
    select: { user: { select: { id: true, name: true, surname: true, locale: true, theme: true, reduceMotion: true, telegramId: true } } },
  });
  return user;
};

export type LinkOutcome = { state: 'LINKED'; name: string; locale: LocaleKey } | { state: 'EXPIRED' } | { state: 'TAKEN' };
/** One Telegram account belongs to one school account. */
export const linkTelegram = (db: Db, token: string, telegramId: string): Promise<LinkOutcome> =>
  db.$transaction(async (tx) => {
    const user = await spendTelegramToken(tx, token, 'link');
    if (!user) return { state: 'EXPIRED' };
    const owner = await tx.user.findUnique({ where: { telegramId }, select: { id: true } });
    if (owner && owner.id !== user.id) return { state: 'TAKEN' };
    await tx.user.update({ where: { id: user.id }, data: { telegramId } });
    return { state: 'LINKED', name: user.name, locale: user.locale };
  });

export const unlinkTelegram = async (db: Db | Tx, userId: string): Promise<void> => {
  await db.user.update({ where: { id: userId }, data: { telegramId: null } });
};

export interface Delivery {
  id: string;
  telegramId: string;
  locale: LocaleKey;
  type: NotificationType;
  params: Record<string, string | number>;
  href: string | null;
}
/**
 * Takes fresh notifications of linked accounts and marks them as sent, so several web instances never send one twice.
 * Anything older than an hour is not worth a late message.
 */
export const claimDeliveries = (db: Db, limit = 25): Promise<Delivery[]> => db.$queryRaw<Delivery[]>`
  WITH picked AS (
    SELECT n."id", u."telegramId", u."locale"::text AS "locale" FROM "Notification" n JOIN "User" u ON u."id" = n."userId"
    WHERE n."sentAt" IS NULL AND n."createdAt" > (now() AT TIME ZONE 'UTC') - interval '1 hour' AND n."readAt" IS NULL AND u."telegramId" IS NOT NULL AND u."active"
    ORDER BY n."createdAt" LIMIT ${limit} FOR UPDATE OF n SKIP LOCKED
  )
  UPDATE "Notification" n SET "sentAt" = (now() AT TIME ZONE 'UTC') FROM picked WHERE n."id" = picked."id"
  RETURNING n."id", picked."telegramId", picked."locale", n."type"::text AS "type", n."params", n."href"`;
/** Puts undelivered notifications back, for example after a network failure. */
export const releaseDeliveries = async (db: Db, ids: string[]): Promise<void> => {
  await db.notification.updateMany({ where: { id: { in: ids } }, data: { sentAt: null } });
};

/** The membership itself is checked by the caller with Telegram. Paid once per student, ever. */
export const payChannelReward = (db: Db, userId: string, coins: number): Promise<void> =>
  db.$transaction(async (tx) => {
    const paid = await postLedger(tx, { userId, currency: 'COIN', amount: coins, reason: 'CHANNEL', key: `channel:${userId}` });
    if (!paid) throw new DomainError('ALREADY_DONE');
  });
export const hasChannelReward = async (db: Db, userId: string): Promise<boolean> => (await db.ledgerEntry.count({ where: { key: `channel:${userId}` } })) > 0;

const KEPT_POSTS = 20;
export const saveChannelPost = async (db: Db, post: { messageId: number; text: string; postedAt: Date }): Promise<void> => {
  const text = post.text.slice(0, 1000);
  await db.channelPost.upsert({ where: { messageId: post.messageId }, update: { text }, create: { ...post, text } });
  const old = await db.channelPost.findMany({ orderBy: { messageId: 'desc' }, skip: KEPT_POSTS, select: { id: true } });
  if (old.length) await db.channelPost.deleteMany({ where: { id: { in: old.map((row) => row.id) } } });
};
