import { PRACTICE_KINDS } from './learning';

export const ACHIEVEMENT_CATEGORIES = ['LEARNER', 'EXPLORER', 'PLAYER'] as const;
export type AchievementCategory = (typeof ACHIEVEMENT_CATEGORIES)[number];
export type AchievementMetric =
  | 'lessons'
  | 'homework'
  | 'perfectTests'
  | 'attended'
  | 'wordsLearned'
  | 'reviewDays'
  | 'listening'
  | 'speaking'
  | 'writing'
  | 'streakBest'
  | 'practice'
  | 'sections'
  | 'trioDays'
  | 'surveys'
  | 'events'
  | 'purchases'
  | 'battleWins'
  | 'flawless'
  | 'gamesFinished'
  | 'typingRuns'
  | 'bestWpm'
  | 'prixStages'
  | 'contests';
export interface AchievementSeed {
  key: string;
  category: AchievementCategory;
  metric: AchievementMetric;
  target: number;
}
const of = (category: AchievementCategory, rows: [string, AchievementMetric, number][]): AchievementSeed[] =>
  rows.map(([key, metric, target]) => ({ key, category, metric, target }));

/** Badges on the student card. Names are translated under `achievements.<key>`, pictures are public/badges/badge-<key>.png. */
export const ACHIEVEMENTS: AchievementSeed[] = [
  ...of('LEARNER', [
    ['first-lesson', 'lessons', 1],
    ['ten-lessons', 'lessons', 10],
    ['first-homework', 'homework', 1],
    ['perfect-quiz', 'perfectTests', 1],
    ['first-words', 'wordsLearned', 10],
    ['word-collector', 'wordsLearned', 50],
    ['good-listener', 'listening', 5],
    ['brave-voice', 'speaking', 3],
  ]),
  ...of('EXPLORER', [
    ['writer', 'writing', 3],
    ['always-here', 'attended', 10],
    ['streak-week', 'streakBest', 7],
    ['streak-month', 'streakBest', 30],
    ['twenty-tasks', 'practice', 20],
    ['all-sections', 'sections', PRACTICE_KINDS.length],
    ['review-week', 'reviewDays', 7],
    ['trio-ten', 'trioDays', 10],
  ]),
  ...of('PLAYER', [
    ['first-win', 'battleWins', 1],
    ['ten-wins', 'battleWins', 10],
    ['flawless', 'flawless', 1],
    ['first-game', 'gamesFinished', 1],
    ['ten-games', 'gamesFinished', 10],
    ['first-typing', 'typingRuns', 1],
    ['fast-fingers', 'bestWpm', 40],
    ['contest-entry', 'contests', 1],
  ]),
];
