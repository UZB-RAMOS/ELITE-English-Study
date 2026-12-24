import { randomInt } from 'node:crypto';
import { dayKey, dayStart, type EconomyConfig, type Locale, type WordGameKey } from '@voyage/shared';
import type { QuizQuestion } from '@voyage/shared/games/quiz';
import { playWords, startWords, viewWords, type WordState, type WordView } from '@voyage/shared/games/words';
import type { Db, Tx } from './client';
import { DomainError } from './errors';
import { lockUser } from './ledger';
import { pay, trioTask } from './progress';
import { learnable } from './vocabulary';

/** End of the lesson the student should be in right now. Games stay closed until then. */
export const getClassLock = async (db: Db, userId: string, now = new Date()): Promise<Date | null> =>
  (
    await db.lessonSession.findFirst({
      where: { startsAt: { lte: now }, endsAt: { gt: now }, group: { enrollments: { some: { userId, active: true } } } },
      orderBy: { endsAt: 'desc' },
      select: { endsAt: true },
    })
  )?.endsAt ?? null;
const assertFree = async (db: Db, userId: string, now: Date) => {
  if (await getClassLock(db, userId, now)) throw new DomainError('CLASS_TIME');
};

export interface SavedGame {
  id: string;
  view: WordView;
}
const stateOf = (row: { state: unknown }) => row.state as WordState;
const asJson = (state: WordState) => state as unknown as object;

export const getSavedGame = async (db: Db, userId: string, game: WordGameKey): Promise<SavedGame | null> => {
  const row = await db.gameSession.findFirst({ where: { userId, game, finished: false }, orderBy: { createdAt: 'desc' } });
  return row && { id: row.id, view: viewWords(stateOf(row)) };
};
/** The server picks the words and keeps the answers. One unfinished game of each kind exists at a time. */
export const startGame = async (db: Db, userId: string, game: WordGameKey, locale: Locale, now = new Date()): Promise<SavedGame> => {
  await assertFree(db, userId, now);
  return db.$transaction(async (tx) => {
    await lockUser(tx, userId);
    const words = await tx.word.findMany({ where: await learnable(tx, userId), take: 500 });
    const pool = words.map((word) => ({
      lemma: word.lemma,
      ipa: word.ipa,
      meaning: locale === 'ru' ? word.meaningRu : word.meaningUz,
      example: word.example,
      audio: word.audioKey,
    }));
    const state = startWords(game, pool, randomInt(1, 2 ** 31));
    if (!state) throw new DomainError('NOT_ENOUGH_WORDS');
    await tx.gameSession.deleteMany({ where: { userId, game, finished: false } });
    const { id } = await tx.gameSession.create({ data: { userId, game, state: asJson(state) } });
    return { id, view: viewWords(state) };
  });
};

/** Coins and XP for the first games of a day that were not lost; every finished game counts as the daily task. */
const payGame = async (tx: Tx, userId: string, sessionId: string, won: boolean, config: EconomyConfig, now: Date) => {
  const paid = await tx.ledgerEntry.count({ where: { userId, currency: 'XP', sourceType: 'GameSession', createdAt: { gte: dayStart(now) } } });
  const entry = { userId, reason: 'GAME' as const, key: `game:${sessionId}:${userId}`, sourceType: 'GameSession', sourceId: sessionId };
  const prize = { coin: config.games.coinPerGame, xp: config.games.xpPerGame };
  const { xp, coins } = won && paid < config.games.paidGamesPerDay ? await pay(tx, entry, prize) : { xp: 0, coins: 0 };
  const trio = await trioTask(tx, userId, 'GAME', config, now);
  return { xp, coins: coins + trio.coins + trio.streakCoins };
};
export const actGame = async (db: Db, userId: string, sessionId: string, action: string, config: EconomyConfig, now = new Date()) => {
  await assertFree(db, userId, now);
  return db.$transaction(async (tx) => {
    await lockUser(tx, userId);
    const row = await tx.gameSession.findFirst({ where: { id: sessionId, userId, finished: false } });
    if (!row) throw new DomainError('NOT_FOUND');
    const state = playWords(stateOf(row), action);
    if (!state) throw new DomainError('INVALID_STATE');
    await tx.gameSession.update({ where: { id: row.id }, data: { state: asJson(state), score: state.score, finished: state.done } });
    const earned = state.done ? await payGame(tx, userId, row.id, state.score > 0, config, now) : { xp: 0, coins: 0 };
    return { id: row.id, view: viewWords(state), ...earned };
  });
};
/** A finished live quiz, reported by the realtime service. */
export const finishTable = (db: Db, game: string, userIds: string[], winners: string[], config: EconomyConfig, now = new Date()) =>
  db.$transaction(async (tx) => {
    for (const userId of [...userIds].sort()) {
      await lockUser(tx, userId);
      const score = winners.includes(userId) ? 1 : 0;
      const { id } = await tx.gameSession.create({ data: { userId, game, state: { table: true }, finished: true, score } });
      await payGame(tx, userId, id, true, config, now);
    }
  });

const shuffled = <T>(items: T[]): T[] => {
  const copy = [...items];
  for (let i = copy.length - 1; i > 0; i -= 1) {
    const j = randomInt(i + 1);
    [copy[i], copy[j]] = [copy[j]!, copy[i]!];
  }
  return copy;
};
/** Questions from a vocabulary deck: the example sentence with a gap and four words to choose from. */
export const deckQuestions = async (db: Db, deckId: string, count: number): Promise<QuizQuestion[]> => {
  const words = await db.word.findMany({ where: { deckId, active: true }, select: { lemma: true, example: true } });
  const usable = words.filter((word) => new RegExp(`\\b${word.lemma}\\b`, 'i').test(word.example));
  if (usable.length < 4) throw new DomainError('NOT_ENOUGH_WORDS');
  return shuffled(usable)
    .slice(0, count)
    .map((word) => {
      const wrong = shuffled(usable.filter((row) => row.lemma !== word.lemma)).slice(0, 3);
      const options = shuffled([word, ...wrong]).map((row) => row.lemma);
      return { prompt: word.example.replace(new RegExp(`\\b${word.lemma}\\b`, 'i'), '____'), options, answer: options.indexOf(word.lemma) };
    });
};

export interface GameStats {
  finished: number;
  wins: number;
  best: number;
}
export const getGameStats = async (db: Db, userId: string): Promise<Map<string, GameStats>> => {
  const rows = await db.$queryRaw<(GameStats & { game: string })[]>`
    SELECT "game", (count(*) FILTER (WHERE "finished"))::int AS "finished", (count(*) FILTER (WHERE "finished" AND "score" > 0))::int AS "wins", max("score")::int AS "best"
    FROM "GameSession" WHERE "userId" = ${userId} GROUP BY "game"`;
  return new Map(rows.map(({ game, ...stats }) => [game, stats]));
};

/** One report a minute is expected; after a longer silence the count simply starts again. */
const PING = { min: 50_000, max: 130_000 };
export const getPlayMinutes = async (db: Db, userId: string, now = new Date()): Promise<number> =>
  (await db.playDay.findUnique({ where: { userId_day: { userId, day: dayKey(now) } }, select: { minutes: true } }))?.minutes ?? 0;
/** The page reports once a minute while it is visible. Extra reports do not add time. */
export const pingPlay = async (db: Db, userId: string, now = new Date()): Promise<{ minutes: number; lockedUntil: Date | null }> => {
  const day = dayKey(now);
  const created = await db.playDay.createMany({ data: [{ userId, day, lastPingAt: now }], skipDuplicates: true });
  if (!created.count) {
    const [newest, oldest] = [new Date(now.getTime() - PING.min), new Date(now.getTime() - PING.max)];
    const counted = await db.playDay.updateMany({
      where: { userId, day, lastPingAt: { lte: newest, gte: oldest } },
      data: { minutes: { increment: 1 }, lastPingAt: now },
    });
    if (!counted.count) await db.playDay.updateMany({ where: { userId, day, lastPingAt: { lt: oldest } }, data: { lastPingAt: now } });
  }
  return { minutes: await getPlayMinutes(db, userId, now), lockedUntil: await getClassLock(db, userId, now) };
};
