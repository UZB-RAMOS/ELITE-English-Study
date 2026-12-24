import { advanceStreak, stepForXp, stepProgress, STEPS, dayKey, trioReward, type EconomyConfig, type TrioTask } from '@voyage/shared';
import type { Db, Tx } from './client';
import { DomainError } from './errors';
import { getBalances, lockUser, postLedger } from './ledger';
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

export const getLevelStatus = async (db: Db | Tx, userId: string, config: EconomyConfig) => {
  const [{ level }, balances] = await Promise.all([db.user.findUniqueOrThrow({ where: { id: userId }, select: { level: true } }), getBalances(db, userId)]);
  return { level, xp: balances.XP, ...stepProgress(level, balances.XP, config) };
};

const arrive = async (tx: Tx, userId: string, level: number) => {
  await tx.user.update({ where: { id: userId }, data: { level } });
  await notify(tx, { userId, type: 'LESSON', params: { state: 'STEP', step: level }, href: '/dashboard', key: `step:${userId}:${level}` });
};
/** Call after XP changes, with the user locked. A step is never taken away. Returns the current one. */
export const raiseLevel = async (tx: Tx, userId: string, config: EconomyConfig): Promise<number> => {
  const { level } = await tx.user.findUniqueOrThrow({ where: { id: userId }, select: { level: true } });
  const earned = stepForXp((await getBalances(tx, userId)).XP, config);
  if (earned <= level) return level;
  await arrive(tx, userId, earned);
  return earned;
};
/** `target` is the step the student saw in the dialog, so a repeated request cannot buy two. */
export const skipLevel = (db: Db, userId: string, target: number, config: EconomyConfig) =>
  db.$transaction(async (tx) => {
    if (!config.levels.allowCoinLevelSkip) throw new DomainError('NOT_ALLOWED');
    await lockUser(tx, userId);
    const { level } = await tx.user.findUniqueOrThrow({ where: { id: userId }, select: { level: true } });
    if (target <= level) return { level };
    if (level >= STEPS) throw new DomainError('LAST_LEVEL');
    if (target !== level + 1) throw new DomainError('INVALID_STATE');
    await postLedger(tx, {
      userId,
      currency: 'COIN',
      amount: -config.levels.skipPrice,
      reason: 'LEVEL_SKIP',
      key: `level-skip:${userId}:${target}`,
      sourceType: 'Step',
      sourceId: String(target),
    });
    await arrive(tx, userId, target);
    return { level: target };
  });
/** XP with the step that it may open. Returns the amount that was really added. */
export const postXp = async (
  tx: Tx,
  config: EconomyConfig,
  entry: {
    userId: string;
    amount: number;
    reason: 'LESSON' | 'VOCABULARY' | 'PRACTICE' | 'GAME' | 'BATTLE';
    key: string;
    sourceType?: string;
    sourceId?: string;
  },
): Promise<number> => {
  if (!(await postLedger(tx, { ...entry, currency: 'XP' }))) return 0;
  await raiseLevel(tx, entry.userId, config);
  return entry.amount;
};
