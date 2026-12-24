import { z } from 'zod';
import { PRACTICE_KINDS } from './src/learning';

/** Every reward, price and limit of the platform. It changes through code review; staff see it read-only. */
const int = z.number().int().nonnegative();
const positive = z.number().int().positive();

export const economySchema = z.object({
  attendance: z.object({ coin: int, confirmedCoin: int }),
  lesson: z.object({ maxCoins: int, xp: int, passPercent: int.max(100), quizOpensAt: int.max(100), retryMinutes: int }),
  survey: z.object({ coin: int }),
  channelCoin: int,
  trio: z.object({ perTask: int, bonusAll: int, tasks: positive }),
  streak: z.object({ tiers: z.array(z.object({ fromDay: positive, coin: int })), shieldPrice: int, shieldMonthlyLimit: int }),
  season: z.object({ prizes: z.array(int), days: positive }),
  srs: z.object({ boxes: z.array(positive).min(1), dailyCap: positive, learnedAfter: positive, sessionCoin: int, sessionXp: int }),
  practice: z.object({ passPercent: int.max(100), rewards: z.record(z.enum(PRACTICE_KINDS), z.object({ coin: int, xp: int })) }),
  homework: z.object({ coin: int }),
  placement: z.object({ questions: positive }),
  battle: z.object({
    win: int,
    loss: int,
    flawless: int,
    xpPerAnswer: int,
    firstWinMultiplier: positive,
    questions: positive,
    secondsPerQuestion: positive,
    queueSeconds: int,
    dailyBolts: int,
    coinPerMatch: int,
    paidMatchesPerDay: int,
  }),
  typing: z.object({
    stories: z.array(z.object({ key: z.string(), wpm: int })),
    tierStepWpm: positive,
    courseAccuracy: int,
    courseMinWpm: int,
    ghostBots: z.array(int),
    xpPerRun: int,
    coinPerRun: int,
    paidRunsPerDay: int,
    topRefreshMinutes: positive,
  }),
  prix: z.object({ stages: int, attemptsPerDay: int, pointsByRank: z.array(int), pointsForFinish: int }),
  games: z.object({ xpPerGame: int, coinPerGame: int, paidGamesPerDay: int }),
  /** Highest amount of coins one student can get from one source in a day. Other sources are limited by their own rules. */
  dailyCaps: z.object({ lesson: int, teacher: int }),
  blog: z.object({ postsPerDay: int, imagesPerPost: int, commentMax: int, heldPosts: int, reportsToHide: positive }),
  contest: z.object({ prizes: z.array(int) }),
  premium: z.object({ plans: z.array(z.object({ key: z.string(), months: positive, som: positive })).min(1), extraCards: int, shieldsPerMonth: int }),
  payments: z.object({ reminderDays: z.array(z.number().int().min(1).max(28)), pendingHours: positive }),
  uploads: z.object({ maxBytes: positive, noteMax: positive }),
  recordings: z.object({ maxSeconds: positive, maxBytes: positive, keepDays: positive }),
  tutor: z.object({ freePerDay: int, premiumPerDay: int }),
});
export type EconomyConfig = z.infer<typeof economySchema>;

const MB = 1024 * 1024;
export const economyConfig: EconomyConfig = {
  /** The student checks in for one coin; a teacher's confirmation raises the same lesson to two. */
  attendance: { coin: 1, confirmedCoin: 2 },
  lesson: { maxCoins: 15, xp: 40, passPercent: 60, quizOpensAt: 50, retryMinutes: 5 },
  survey: { coin: 1 },
  channelCoin: 30,
  trio: { perTask: 1, bonusAll: 2, tasks: 3 },
  streak: {
    tiers: [
      { fromDay: 2, coin: 1 },
      { fromDay: 15, coin: 2 },
      { fromDay: 30, coin: 3 },
    ],
    shieldPrice: 80,
    shieldMonthlyLimit: 2,
  },
  season: { prizes: [300, 200, 70], days: 30 },
  srs: { boxes: [1, 2, 4, 8, 16], dailyCap: 30, learnedAfter: 3, sessionCoin: 2, sessionXp: 20 },
  /** Paid once per task: for a passed quiz, or for a voice or a text that was sent. Everything in the sections is open, coins never unlock study. */
  practice: {
    passPercent: 60,
    rewards: {
      LETTERS: { coin: 5, xp: 10 },
      WORDS: { coin: 5, xp: 10 },
      LISTENING: { coin: 5, xp: 15 },
      SPEAKING: { coin: 5, xp: 15 },
      READING: { coin: 5, xp: 15 },
      WRITING: { coin: 5, xp: 20 },
      GRAMMAR: { coin: 5, xp: 15 },
      DIALOGUE: { coin: 5, xp: 15 },
      EXAM: { coin: 10, xp: 30 },
    },
  },
  /** Paid once per work, when the teacher accepts it. */
  homework: { coin: 5 },
  placement: { questions: 25 },
  battle: {
    win: 15,
    loss: 3,
    flawless: 5,
    xpPerAnswer: 1,
    firstWinMultiplier: 2,
    questions: 10,
    secondsPerQuestion: 10,
    queueSeconds: 30,
    dailyBolts: 300,
    coinPerMatch: 1,
    paidMatchesPerDay: 5,
  },
  typing: {
    stories: [
      { key: 'morning', wpm: 0 },
      { key: 'lesson', wpm: 0 },
      { key: 'family', wpm: 15 },
      { key: 'garden', wpm: 20 },
      { key: 'library', wpm: 25 },
      { key: 'match', wpm: 30 },
      { key: 'invention', wpm: 40 },
      { key: 'letter', wpm: 50 },
    ],
    tierStepWpm: 20,
    courseAccuracy: 95,
    courseMinWpm: 10,
    ghostBots: [20, 35, 50],
    xpPerRun: 5,
    coinPerRun: 1,
    paidRunsPerDay: 5,
    topRefreshMinutes: 6,
  },
  prix: { stages: 52, attemptsPerDay: 3, pointsByRank: [25, 18, 15, 12, 10, 8, 6, 4, 2, 1], pointsForFinish: 1 },
  games: { xpPerGame: 8, coinPerGame: 1, paidGamesPerDay: 5 },
  dailyCaps: { lesson: 200, teacher: 100 },
  blog: { postsPerDay: 5, imagesPerPost: 4, commentMax: 100, heldPosts: 3, reportsToHide: 1 },
  contest: { prizes: [200, 150, 100] },
  /** ASSUMPTION: the reference never states a price. These are placeholders for the school to change. */
  premium: {
    plans: [
      { key: 'month', months: 1, som: 49_000 },
      { key: 'quarter', months: 3, som: 129_000 },
      { key: 'year', months: 12, som: 449_000 },
    ],
    extraCards: 20,
    shieldsPerMonth: 1,
  },
  payments: { reminderDays: [1, 6, 11], pendingHours: 24 },
  uploads: { maxBytes: 40 * MB, noteMax: 256 },
  recordings: { maxSeconds: 120, maxBytes: 10 * MB, keepDays: 90 },
  tutor: { freePerDay: 20, premiumPerDay: 100 },
};
