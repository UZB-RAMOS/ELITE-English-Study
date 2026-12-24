import { advanceStreak, dayKey, trioReward, type EconomyConfig, type TrioTask } from '@voyage/shared';
import type { Db, Tx } from './client';
import { lockUser, postLedger, type LedgerInput } from './ledger';
import { notify } from './notifications';

/** Any qualifying action counts the day once. The user must be locked. Returns the coins of the day. */
export const touchStreak = async (tx: Tx, userId: string, config: EconomyConfig, now = new Date()): Promise<number> => {
  const day = dayKey(now);
  const saved = await tx.streakState.findUnique({ where: { userId } });
  const next = advanceStreak({ count: saved?.count ?? 0, lastDay: saved?.lastDay ?? null, shields: saved?.shields ?? 0 }, day, config);
  if (!next.changed) return 0;
  const state = { count: next.count, lastDay: next.lastDay, shields: next.shields, best: Math.max(saved?.best ?? 0, next.count) };
  await tx.streakState.upsert({ where: { userId }, create: { userId, ...state }, update: state });
  await postLedger(tx, { userId, currency: 'COIN', amount: next.coin, reason: 'STREAK', key: `streak:${userId}:${day}` });
  if (next.count > 1) await notify(tx, { userId, type: 'STREAK', params: { days: next.count }, href: '/dashboard', key: `streak:${userId}:${day}` });
  return next.coin;
};

export interface TrioResult {
  coins: number;
  streakCoins: number;
}
/** One of the three daily tasks. The user must be locked. A repeat on the same day pays nothing. */
export const trioTask = async (tx: Tx, userId: string, task: TrioTask, config: EconomyConfig, now = new Date()): Promise<TrioResult> => {
  const day = dayKey(now);
  const streakCoins = await touchStreak(tx, userId, config, now);
  const added = await tx.dailyTrioProgress.createMany({ data: [{ userId, day, task }], skipDuplicates: true });
  if (added.count === 0) return { coins: 0, streakCoins };
  const coins = trioReward(await tx.dailyTrioProgress.count({ where: { userId, day } }), config);
  await postLedger(tx, {
    userId,
    currency: 'COIN',
    amount: coins,
    reason: 'TRIO',
    key: `trio:${userId}:${day}:${task}`,
    sourceType: 'TrioTask',
    sourceId: task,
  });
  return { coins, streakCoins };
};
export const completeTrioTask = (db: Db, userId: string, task: TrioTask, config: EconomyConfig, now = new Date()) =>
  db.$transaction(async (tx) => {
    await lockUser(tx, userId);
    return trioTask(tx, userId, task, config, now);
  });

/** XP counts for the ratings and the season. Returns the amount that was really added. */
export const postXp = async (tx: Tx, entry: Omit<LedgerInput, 'currency'>): Promise<number> =>
  (await postLedger(tx, { ...entry, currency: 'XP' })) ? entry.amount : 0;
/** Coins and XP for one finished thing. Returns what was really added, so a repeat reports nothing. */
export const pay = async (tx: Tx, entry: Omit<LedgerInput, 'currency' | 'amount'>, { coin, xp }: { coin: number; xp: number }) => ({
  coins: (await postLedger(tx, { ...entry, currency: 'COIN', amount: coin, key: `${entry.key}:coin` })) ? coin : 0,
  xp: await postXp(tx, { ...entry, amount: xp }),
});
