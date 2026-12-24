import type { EconomyConfig } from '../economy.config';
import { dayNumber } from './format';

/** Leitner scheduling. A day is a Tashkent calendar day, so a card never becomes due in the middle of an evening. */
export const CARD_ANSWERS = ['KNOW', 'UNSURE', 'FORGOT'] as const;
export type CardAnswer = (typeof CARD_ANSWERS)[number];
export interface CardState {
  box: number;
  streak: number;
  learned: boolean;
}
export interface CardResult extends CardState {
  dueDay: string;
}
export const addDays = (day: string, days: number): string => new Date((dayNumber(day) + days) * 86_400_000).toISOString().slice(0, 10);

/** KNOW moves one box up, UNSURE keeps the box, FORGOT returns to the first. `streak` counts review days answered KNOW in a row. */
export const reviewCard = (before: CardState | null, answer: CardAnswer, day: string, config: EconomyConfig): CardResult => {
  const { boxes, learnedAfter } = config.srs;
  const box = before?.box ?? 1;
  const next = answer === 'KNOW' ? (before ? Math.min(boxes.length, box + 1) : 1) : answer === 'UNSURE' ? box : 1;
  const streak = answer === 'KNOW' ? (before?.streak ?? 0) + 1 : 0;
  return { box: next, streak, learned: streak >= learnedAfter, dueDay: addDays(day, boxes[next - 1]!) };
};

/** Due cards first (oldest first), then new ones, never more than the cap. */
export const pickCards = (due: string[], fresh: string[], cap: number): string[] => [...due, ...fresh].slice(0, cap);
