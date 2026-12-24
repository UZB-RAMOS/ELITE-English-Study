import { dayStart, type EconomyConfig } from '@voyage/shared';
import { assertClean } from './blog';
import type { Db, Tx } from './client';
import { DomainError } from './errors';
import { lockUser } from './ledger';
import { isPremium } from './payments';

/** Messages shown in the panel and messages sent to the model as context. */
const SHOWN = 50;
const CONTEXT = 12;
const usage = async (db: Db | Tx, userId: string, config: EconomyConfig, now: Date) => {
  const [used, premium] = await Promise.all([
    db.aiMessage.count({ where: { userId, fromUser: true, createdAt: { gte: dayStart(now) } } }),
    isPremium(db, userId, now),
  ]);
  return { used, limit: premium ? config.tutor.premiumPerDay : config.tutor.freePerDay };
};
/** A row with an empty body was removed by the student or refused by the model. It only keeps the daily count right. */
const recent = async (db: Db | Tx, userId: string, take: number) =>
  (
    await db.aiMessage.findMany({
      where: { userId, body: { not: '' } },
      orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
      take,
      select: { id: true, fromUser: true, body: true, demo: true },
    })
  ).reverse();

export const getAssistant = async (db: Db, userId: string, config: EconomyConfig, now = new Date()) => {
  const [messages, counts] = await Promise.all([recent(db, userId, SHOWN), usage(db, userId, config, now)]);
  return { messages, ...counts };
};

/** Stores the question and counts it. Returns the conversation that the model receives, oldest first. */
export const askAssistant = (db: Db, userId: string, body: string, config: EconomyConfig, now = new Date()) =>
  db.$transaction(async (tx) => {
    // Phone numbers, e-mail addresses, unknown links and rude words never leave the school.
    await assertClean(tx, body);
    await lockUser(tx, userId);
    const { used, limit } = await usage(tx, userId, config, now);
    if (used >= limit) throw new DomainError('DAILY_LIMIT');
    const question = await tx.aiMessage.create({ data: { userId, fromUser: true, body, createdAt: now }, select: { id: true } });
    const context = await recent(tx, userId, CONTEXT);
    return { questionId: question.id, messages: context.slice(context.findIndex((message) => message.fromUser)) };
  });
export const saveAnswer = (db: Db, userId: string, body: string, demo: boolean) =>
  db.aiMessage.create({ data: { userId, fromUser: false, body, demo }, select: { id: true } });
/** The service failed, so the question does not count. */
export const dropQuestion = (db: Db, id: string) => db.aiMessage.deleteMany({ where: { id } });
/** The model refused: the question counts but is never sent again as context. */
export const hideQuestion = (db: Db, id: string) => db.aiMessage.updateMany({ where: { id }, data: { body: '' } });

/** Deletes every text. Today's questions stay as empty rows, otherwise clearing the history would reset the limit. */
export const clearAssistant = (db: Db, userId: string, now = new Date()) =>
  db.$transaction([
    db.aiMessage.deleteMany({ where: { userId, OR: [{ fromUser: false }, { createdAt: { lt: dayStart(now) } }] } }),
    db.aiMessage.updateMany({ where: { userId }, data: { body: '' } }),
  ]);

/** Teachers see how much a student asks, never what. */
export const getTutorUsage = async (db: Db, userIds: string[], since: Date): Promise<Map<string, number>> => {
  const rows = await db.aiMessage.groupBy({
    by: ['userId'],
    where: { userId: { in: userIds }, fromUser: true, createdAt: { gte: since } },
    _count: { _all: true },
  });
  return new Map(rows.map((row) => [row.userId, row._count._all]));
};
