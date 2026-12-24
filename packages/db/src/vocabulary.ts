import { CEFR_LEVELS, dayKey, pickCards, reviewCard, type CardAnswer, type EconomyConfig } from '@voyage/shared';
import { isKid } from './access';
import type { Db, Tx } from './client';
import { DomainError } from './errors';
import { lockUser, postLedger } from './ledger';
import { isPremium } from './payments';
import { postXp, trioTask } from './progress';

type Given = Record<string, CardAnswer>;
const answersOf = (session: { answers: unknown }) => session.answers as Given;

/** Words the student may learn now: their track, up to one level above their own. */
export const learnable = async (tx: Db | Tx, userId: string) => {
  const { cefr } = await tx.user.findUniqueOrThrow({ where: { id: userId }, select: { cefr: true } });
  const levels = CEFR_LEVELS.slice(0, CEFR_LEVELS.indexOf(cefr ?? 'A1') + 2);
  const track = (await isKid(tx, userId)) ? ('KIDS' as const) : ('GENERAL' as const);
  return { active: true, level: { in: levels }, deck: { active: true, track } };
};
const dueWords = (tx: Db | Tx, userId: string, day: string, take: number) =>
  tx.wordReview.findMany({
    where: { userId, dueDay: { lte: day }, word: { active: true } },
    orderBy: [{ dueDay: 'asc' }, { id: 'asc' }],
    take,
    select: { wordId: true },
  });
const capOf = async (tx: Db | Tx, userId: string, config: EconomyConfig, now: Date) =>
  config.srs.dailyCap + ((await isPremium(tx, userId, now)) ? config.premium.extraCards : 0);

/** The cards of the day are chosen once. A later visit continues the same list, so the cap holds. */
export const openReview = (db: Db, userId: string, config: EconomyConfig, now = new Date()) =>
  db.$transaction(async (tx) => {
    const day = dayKey(now);
    await lockUser(tx, userId);
    const saved = await tx.reviewSession.findUnique({ where: { userId_day: { userId, day } } });
    if (saved) return saved;
    const cap = await capOf(tx, userId, config, now);
    const due = (await dueWords(tx, userId, day, cap)).map((row) => row.wordId);
    const fresh = await tx.word.findMany({
      where: { ...(await learnable(tx, userId)), reviews: { none: { userId } } },
      orderBy: [{ level: 'asc' }, { deck: { slug: 'asc' } }, { order: 'asc' }],
      take: cap,
      select: { id: true },
    });
    const freshIds = fresh.map((word) => word.id);
    const wordIds = pickCards(due, freshIds, cap);
    return wordIds.length ? tx.reviewSession.create({ data: { userId, day, wordIds } }) : null;
  });

export const getReview = async (db: Db, userId: string, config: EconomyConfig, now = new Date()) => {
  const session = await openReview(db, userId, config, now);
  if (!session) return { cards: [], answered: 0, finished: true };
  const [words, reviews] = await Promise.all([
    db.word.findMany({ where: { id: { in: session.wordIds } } }),
    db.wordReview.findMany({ where: { userId, wordId: { in: session.wordIds } }, select: { wordId: true, box: true, streak: true } }),
  ]);
  const given = answersOf(session);
  return {
    finished: session.finishedAt !== null,
    answered: Object.keys(given).length,
    cards: session.wordIds.flatMap((id) => {
      const word = words.find((row) => row.id === id);
      if (!word) return [];
      const review = reviews.find((row) => row.wordId === id);
      return [{ ...word, box: review?.box ?? 0, streak: review?.streak ?? 0, answer: given[id] ?? null }];
    }),
  };
};
export type ReviewCard = Awaited<ReturnType<typeof getReview>>['cards'][number];

/** Each card is answered once a day. The reward belongs to the finished session, never to a card. */
export const answerCard = (db: Db, userId: string, wordId: string, answer: CardAnswer, config: EconomyConfig, now = new Date()) =>
  db.$transaction(async (tx) => {
    const day = dayKey(now);
    await lockUser(tx, userId);
    const session = await tx.reviewSession.findUnique({ where: { userId_day: { userId, day } } });
    if (!session?.wordIds.includes(wordId)) throw new DomainError('NOT_FOUND');
    const given = answersOf(session);
    const result = { left: session.wordIds.length - Object.keys(given).length, finished: session.finishedAt !== null, coins: 0, xp: 0 };
    if (given[wordId]) return result;

    const where = { userId_wordId: { userId, wordId } };
    const before = await tx.wordReview.findUnique({ where });
    const { learned, ...next } = reviewCard(before && { box: before.box, streak: before.streak, learned: before.learnedAt !== null }, answer, day, config);
    const data = { ...next, lastDay: day, learnedAt: learned ? (before?.learnedAt ?? now) : null };
    await tx.wordReview.upsert({ where, create: { userId, wordId, ...data }, update: data });

    const answers = { ...given, [wordId]: answer };
    const left = session.wordIds.length - Object.keys(answers).length;
    await tx.reviewSession.update({ where: { id: session.id }, data: { answers, ...(left === 0 && { finishedAt: now }) } });
    if (left > 0) return { ...result, left };
    const source = { userId, reason: 'VOCABULARY' as const, sourceType: 'ReviewSession', sourceId: session.id };
    await postLedger(tx, { ...source, currency: 'COIN', amount: config.srs.sessionCoin, key: `words:${userId}:${day}` });
    const xp = await postXp(tx, config, { ...source, amount: config.srs.sessionXp, key: `words-xp:${userId}:${day}` });
    const trio = await trioTask(tx, userId, 'WORDS', config, now);
    return { left: 0, finished: true, coins: config.srs.sessionCoin + trio.coins + trio.streakCoins, xp };
  });

export const getWordStats = async (db: Db, userId: string, config: EconomyConfig, now = new Date()) => {
  const day = dayKey(now);
  const [learned, started, due, session, cap] = await Promise.all([
    db.wordReview.count({ where: { userId, learnedAt: { not: null } } }),
    db.wordReview.count({ where: { userId } }),
    db.wordReview.count({ where: { userId, dueDay: { lte: day }, word: { active: true } } }),
    db.reviewSession.findUnique({ where: { userId_day: { userId, day } } }),
    capOf(db, userId, config, now),
  ]);
  const fresh = session ? 0 : await db.word.count({ where: { ...(await learnable(db, userId)), reviews: { none: { userId } } } });
  const planned = Math.min(cap, due + fresh);
  return {
    learned,
    started,
    left: session ? session.wordIds.length - Object.keys(answersOf(session)).length : planned,
    total: session?.wordIds.length ?? planned,
    finished: session?.finishedAt != null,
  };
};
