import type { EconomyConfig } from '../economy.config';
import { dayNumber } from './format';

const percentOf = (percent: number, amount: number): number => Math.round((Math.min(100, Math.max(0, percent)) * amount) / 100);
export const lessonCoins = (percent: number, config: EconomyConfig): number => percentOf(percent, config.lesson.maxCoins);
export const lessonXp = (percent: number, config: EconomyConfig): number => percentOf(percent, config.lesson.xp);

/** Coins for completing the n-th trio task of the day (1-based), including the all-done bonus. */
export const trioReward = (nth: number, config: EconomyConfig): number => {
  if (nth < 1 || nth > config.trio.tasks) return 0;
  return config.trio.perTask + (nth === config.trio.tasks ? config.trio.bonusAll : 0);
};

export const streakCoins = (day: number, config: EconomyConfig): number =>
  config.streak.tiers.reduce((coin, tier) => (day >= tier.fromDay ? tier.coin : coin), 0);

export interface Streak {
  count: number;
  lastDay: string | null;
  shields: number;
}
export interface StreakResult extends Streak {
  coin: number;
  shieldsUsed: number;
  changed: boolean;
}

/** Counts `today` once. Shields cover missed days one by one; if they cannot cover all of them the streak restarts. */
export const advanceStreak = (state: Streak, today: string, config: EconomyConfig): StreakResult => {
  const gap = state.lastDay === null ? null : dayNumber(today) - dayNumber(state.lastDay);
  if (gap !== null && gap <= 0) return { ...state, coin: 0, shieldsUsed: 0, changed: false };
  const missed = gap === null ? 0 : gap - 1;
  const kept = gap !== null && missed <= state.shields;
  const shieldsUsed = kept ? missed : 0;
  const count = kept ? state.count + 1 : 1;
  return { count, lastDay: today, shields: state.shields - shieldsUsed, coin: streakCoins(count, config), shieldsUsed, changed: true };
};

export interface GateLesson {
  id: string;
  hasTest: boolean;
  bestPercent: number | null;
}
/** The closest earlier lesson that has a quiz must be passed; lessons without a quiz never block. */
export const testGate = (lessons: GateLesson[], index: number, passPercent: number): { open: true } | { open: false; blockedBy: string } => {
  const previous = lessons.slice(0, index).findLast((lesson) => lesson.hasTest);
  return !previous || (previous.bestPercent ?? 0) >= passPercent ? { open: true } : { open: false, blockedBy: previous.id };
};
/** A quiz opens once the reader has viewed enough of the other elements. A lesson that has only a quiz is open at once. */
export const quizGate = (viewed: number, total: number, config: EconomyConfig): { open: boolean; percent: number; missing: number } => {
  const percent = total === 0 ? 100 : Math.round((viewed / total) * 100);
  const needed = Math.ceil((total * config.lesson.quizOpensAt) / 100);
  return { open: viewed >= needed, percent, missing: Math.max(0, needed - viewed) };
};

export const STEPS = 10;
/** The highest step that this amount of XP opens. */
export const stepForXp = (xp: number, config: EconomyConfig): number => config.levels.xp.findLastIndex((needed) => xp >= needed) + 1;
/** Progress from the current step to the next one. A step bought with coins never shows a negative distance. */
export const stepProgress = (level: number, xp: number, config: EconomyConfig) => {
  const target = config.levels.xp[level];
  if (target === undefined) return { last: true as const, percent: 100, missing: 0, target: null };
  const from = Math.min(config.levels.xp[level - 1] ?? 0, xp);
  return {
    last: false as const,
    percent: Math.min(100, Math.floor(((xp - from) / Math.max(1, target - from)) * 100)),
    missing: Math.max(0, target - xp),
    target,
  };
};

export const prixPoints = (rank: number, config: EconomyConfig): number => (rank < 1 ? 0 : (config.prix.pointsByRank[rank - 1] ?? config.prix.pointsForFinish));

export const battleBolts = (result: { won: boolean; flawless: boolean; firstWinToday: boolean; bot: boolean }, config: EconomyConfig): number => {
  if (result.bot) return 0;
  const base = (result.won ? config.battle.win : config.battle.loss) + (result.flawless ? config.battle.flawless : 0);
  return result.won && result.firstWinToday ? base * config.battle.firstWinMultiplier : base;
};

/** The speed class in the typing section grows with the best speed. */
export const typingTier = (bestWpm: number, config: EconomyConfig): number => Math.floor(Math.max(0, bestWpm) / config.typing.tierStepWpm) + 1;
