import { randomInt } from 'node:crypto';
import { battleBolts, dayStart, EMOTE_SLOTS, type BattleDifficulty, type BattleResult, type BattleTrack, type EconomyConfig } from '@voyage/shared';
import type { Db, Tx } from './client';
import { DomainError } from './errors';
import type { Currency } from './generated/prisma/enums';
import { getBalances, lockUser, postLedger } from './ledger';
import { notify } from './notifications';
import { pay, trioTask } from './progress';

export interface PlayedQuestion {
  prompt: string;
  options: string[];
  answer: number;
}
const shuffled = <T>(items: T[]): T[] => {
  const copy = [...items];
  for (let i = copy.length - 1; i > 0; i -= 1) {
    const j = randomInt(i + 1);
    [copy[i], copy[j]] = [copy[j]!, copy[i]!];
  }
  return copy;
};
/** Random questions with shuffled options. A level with too few questions is filled from the same track. */
export const pickBattleQuestions = async (db: Db, track: BattleTrack, difficulty: BattleDifficulty, count: number): Promise<PlayedQuestion[]> => {
  const rows = await db.$queryRaw<PlayedQuestion[]>`
    SELECT "prompt", "options", "answer" FROM "BattleQuestion" WHERE "track" = ${track}::"BattleTrack" AND "active"
    ORDER BY ("difficulty" = ${difficulty}::"Difficulty") DESC, random() LIMIT ${count}`;
  if (!rows.length) throw new DomainError('NOT_FOUND');
  return rows.map(({ prompt, options, answer }) => {
    const order = shuffled(options.map((_, index) => index));
    return { prompt, options: order.map((index) => options[index]!), answer: order.indexOf(answer) };
  });
};

export interface MatchSetup {
  track: BattleTrack;
  difficulty: BattleDifficulty;
  seats: number;
  bot: boolean;
  userIds: string[];
}
export const startMatch = async (db: Db, { userIds, ...data }: MatchSetup): Promise<string> =>
  (await db.battleMatch.create({ data: { ...data, state: 'RUNNING', participants: { create: userIds.map((userId) => ({ userId })) } }, select: { id: true } }))
    .id;

/** Matches that were running when the service stopped have no result and pay nothing. */
export const abandonMatches = async (db: Db): Promise<number> =>
  (await db.battleMatch.updateMany({ where: { state: 'RUNNING' }, data: { state: 'ABANDONED' } })).count;

export interface PlayerScore {
  userId: string;
  score: number;
  correct: number;
  answered: number;
  left: boolean;
}

/** Ranks the players, pays bolts for the result, XP for right answers and a coin for a finished match. Runs once per match: a repeat returns nothing new. */
export const finishMatch = async (
  db: Db,
  matchId: string,
  scores: PlayerScore[],
  botScore: number | null,
  questions: number,
  config: EconomyConfig,
  now = new Date(),
): Promise<BattleResult[]> =>
  db.$transaction(async (tx) => {
    // Always in the same order, so two matches of the same students cannot block each other.
    for (const { userId } of [...scores].sort((a, b) => (a.userId < b.userId ? -1 : 1))) await lockUser(tx, userId);
    if (!(await tx.battleMatch.updateMany({ where: { id: matchId, state: 'RUNNING' }, data: { state: 'FINISHED', finishedAt: now } })).count)
      throw new DomainError('ALREADY_DONE');
    const bot = botScore !== null;
    const worth = (player: PlayerScore) => (player.left ? -1 : player.score);
    const all = [...scores.map(worth), ...(bot ? [botScore] : [])];
    const list: BattleResult[] = [];
    for (const player of scores) {
      const rank = 1 + all.filter((score) => score > worth(player)).length;
      const won = rank === 1 && !player.left && player.correct > 0;
      const flawless = !player.left && player.correct === questions;
      const today = { userId: player.userId, createdAt: { gte: dayStart(now) } };
      const firstWin = won && !bot && !(await tx.battleParticipant.count({ where: { ...today, won: true } }));
      const earned =
        (await tx.ledgerEntry.aggregate({ where: { ...today, currency: 'BATTLE_BOLT', reason: 'BATTLE' }, _sum: { amount: true } }))._sum.amount ?? 0;
      const full = player.left || player.answered === 0 ? 0 : battleBolts({ won, flawless, firstWinToday: firstWin, bot }, config);
      const bolts = Math.min(full, Math.max(0, config.battle.dailyBolts - earned));
      // Practice results are kept without a win, so ratings and achievements count real matches only.
      await tx.battleParticipant.update({
        where: { matchId_userId: { matchId, userId: player.userId } },
        data: { score: player.score, correct: player.correct, rank, won: won && !bot, flawless: flawless && !bot, bolts },
      });
      const entry = { userId: player.userId, reason: 'BATTLE' as const, sourceType: 'BattleMatch', sourceId: matchId };
      await postLedger(tx, { ...entry, amount: bolts, currency: 'BATTLE_BOLT', key: `battle:${matchId}:${player.userId}` });
      // XP and the coin follow the bolts: nothing for a bot, for a player who left or did not answer, or above the daily limit.
      const paid = await tx.ledgerEntry.count({ where: { ...today, currency: 'COIN', reason: 'BATTLE' } });
      const prize = {
        coin: bolts && paid < config.battle.paidMatchesPerDay ? config.battle.coinPerMatch : 0,
        xp: bolts ? player.correct * config.battle.xpPerAnswer : 0,
      };
      const earnings = await pay(tx, { ...entry, key: `battle-xp:${matchId}:${player.userId}` }, prize);
      const trio = !player.left && player.answered > 0 ? await trioTask(tx, player.userId, 'GAME', config, now) : { coins: 0, streakCoins: 0 };
      list.push({ id: player.userId, rank, won, flawless, firstWin, bolts, xp: earnings.xp, coins: earnings.coins + trio.coins + trio.streakCoins });
    }
    return list;
  });

export const countMatchesToday = (db: Db, now = new Date()) =>
  db.battleMatch.count({ where: { createdAt: { gte: dayStart(now) }, state: { not: 'ABANDONED' } } });

const real = { match: { bot: false, state: 'FINISHED' as const } };
export const getBattleStats = async (db: Db, userId: string, now = new Date()) => {
  const [balances, wins, games, recent, today] = await Promise.all([
    getBalances(db, userId),
    db.battleParticipant.count({ where: { userId, won: true } }),
    db.battleParticipant.count({ where: { userId, ...real } }),
    db.battleParticipant.findMany({ where: { userId, ...real }, orderBy: { createdAt: 'desc' }, take: 100, select: { won: true } }),
    db.battleParticipant.count({ where: { userId, won: true, createdAt: { gte: dayStart(now) } } }),
  ]);
  const lost = recent.findIndex((row) => !row.won);
  return { bolts: balances.BATTLE_BOLT, coins: balances.COIN, wins, games, streak: lost < 0 ? recent.length : lost, wonToday: today > 0 };
};

export interface BattleRow {
  userId: string;
  name: string;
  wins: number;
  games: number;
  bolts: number;
  rank: number;
}
/** Win ratio and bolts of everyone who has played a real match; `groupId` limits it to one group. */
export const getBattleTable = (db: Db, groupId: string | null, limit = 100): Promise<BattleRow[]> => db.$queryRaw<BattleRow[]>`
  SELECT * FROM (
    SELECT p."userId", u."publicName" AS "name", (count(*) FILTER (WHERE p."won"))::int AS "wins", count(*)::int AS "games", sum(p."bolts")::int AS "bolts",
           (row_number() OVER (ORDER BY count(*) FILTER (WHERE p."won") DESC, sum(p."bolts") DESC, max(p."createdAt") FILTER (WHERE p."won")))::int AS "rank"
    FROM "BattleParticipant" p JOIN "BattleMatch" m ON m."id" = p."matchId" AND NOT m."bot" AND m."state" = 'FINISHED'
    JOIN "User" u ON u."id" = p."userId" AND u."active" AND u."role" = 'STUDENT'
    WHERE ${groupId}::text IS NULL OR EXISTS (SELECT 1 FROM "Enrollment" e WHERE e."userId" = u."id" AND e."active" AND e."groupId" = ${groupId})
    GROUP BY 1, 2) t ORDER BY "rank" LIMIT ${limit}`;

export interface EmoteItem {
  key: string;
  currency: Currency | null;
  price: number;
  owned: boolean;
  slot: number | null;
}
/** Free emotes belong to everyone. A student who has never chosen slots starts with the free ones. */
export const getEmotes = async (db: Db | Tx, userId: string): Promise<EmoteItem[]> => {
  const rows = await db.emote.findMany({
    orderBy: [{ currency: { sort: 'asc', nulls: 'first' } }, { price: 'asc' }, { key: 'asc' }],
    include: { owners: { where: { userId } } },
  });
  const chosen = rows.some((row) => row.owners[0]?.slot != null);
  let free = 0;
  return rows.map(({ key, currency, price, owners }) => ({
    key,
    currency,
    price,
    owned: currency === null || owners.length > 0,
    slot: chosen ? (owners[0]?.slot ?? null) : currency === null && free < EMOTE_SLOTS ? free++ : null,
  }));
};
export const getEmoteSlots = async (db: Db, userId: string): Promise<(string | null)[]> => {
  const emotes = await getEmotes(db, userId);
  return Array.from({ length: EMOTE_SLOTS }, (_, slot) => emotes.find((emote) => emote.slot === slot)?.key ?? null);
};
export const buyEmote = (db: Db, userId: string, key: string) =>
  db.$transaction(async (tx) => {
    await lockUser(tx, userId);
    const emote = await tx.emote.findUnique({ where: { key } });
    if (!emote) throw new DomainError('NOT_FOUND');
    if (emote.currency === null || (await tx.userEmote.count({ where: { userId, emoteId: emote.id } }))) throw new DomainError('ALREADY_OWNED');
    await postLedger(tx, {
      userId,
      currency: emote.currency,
      amount: -emote.price,
      reason: 'EMOTE',
      key: `emote:${userId}:${emote.id}`,
      sourceType: 'Emote',
      sourceId: emote.id,
    });
    await tx.userEmote.create({ data: { userId, emoteId: emote.id } });
  });
export const setEmoteSlots = (db: Db, userId: string, slots: (string | null)[]) =>
  db.$transaction(async (tx) => {
    await lockUser(tx, userId);
    const keys = slots.filter((key) => key !== null);
    const emotes = await tx.emote.findMany({ where: { key: { in: keys } }, include: { owners: { where: { userId } } } });
    if (new Set(keys).size !== keys.length || emotes.length !== keys.length || emotes.some((emote) => emote.currency !== null && !emote.owners.length))
      throw new DomainError('NOT_ALLOWED');
    await tx.userEmote.updateMany({ where: { userId }, data: { slot: null } });
    for (const { id: emoteId, key } of emotes)
      await tx.userEmote.upsert({
        where: { userId_emoteId: { userId, emoteId } },
        create: { userId, emoteId, slot: slots.indexOf(key) },
        update: { slot: slots.indexOf(key) },
      });
  });

/** Reaches a student who is not on the Battle page. */
export const notifyInvitation = (db: Db, userId: string, name: string, code: string) =>
  db.$transaction((tx) => notify(tx, { userId, type: 'BATTLE', params: { name }, href: `/battle?join=${code}`, key: `battle:${code}:${userId}` }));
