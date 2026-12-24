import { describe, expect, it } from 'vitest';
import {
  advanceStreak,
  battleBolts,
  canonicalUz,
  dayKey,
  economyConfig as eco,
  economySchema,
  prixPoints,
  formatLongDate,
  formatMoney,
  formatNumber,
  formatShortDate,
  formatTime,
  lessonCoins,
  stepForXp,
  stepProgress,
  lessonXp,
  pick,
  publicNameOf,
  quizGate,
  measureTyping,
  msUntilMidnight,
  normalizeUz,
  PAYMENT_STATES,
  paymentTransition,
  searchKey,
  shortName,
  streakCoins,
  testGate,
  trioReward,
  typingFlags,
  typingTier,
  type Keystroke,
} from '../src';

describe('Uzbek text', () => {
  it('folds every apostrophe variant', () => {
    for (const mark of ["'", '‘', '’', 'ʻ', 'ʼ', '`', '´']) expect(normalizeUz(`o${mark}yin`)).toBe("o'yin");
    expect(searchKey('  Oʻyin  KULGI ')).toBe("o'yin kulgi");
  });
  it('writes the canonical marks', () => {
    expect(canonicalUz("O'zbekiston g`alaba a’lo ma'lumot")).toBe('Oʻzbekiston gʻalaba aʼlo maʼlumot');
  });
  it('shortens names', () => {
    expect(shortName('Demo', 'aziz')).toBe('Demo A.');
    expect(shortName('Demo', 'Shahlo')).toBe('Demo Sh.');
    expect(shortName('Demo', "O'tkir")).toBe("Demo O'.");
  });
});

describe('localized content', () => {
  it('falls back to Uzbek and hides surnames', () => {
    const row = { titleUz: 'Salom', titleRu: '', titleEn: 'Hello' };
    expect([pick(row, 'title', 'en'), pick(row, 'title', 'ru')]).toEqual(['Hello', 'Salom']);
    const person = { name: 'Aziza', surname: 'Demo', nameMode: 'INITIAL' as const, nickname: 'Sayyoh' };
    expect(publicNameOf(person)).toBe('Aziza D.');
    expect(publicNameOf({ ...person, nameMode: 'INITIALS' })).toBe('A. D.');
    expect(publicNameOf({ ...person, nameMode: 'NICKNAME' })).toBe('Sayyoh');
    expect(publicNameOf({ ...person, nameMode: 'NICKNAME', nickname: null })).toBe('Aziza D.');
  });
});

describe('formatting', () => {
  it('groups with non-breaking spaces', () => {
    expect(formatNumber(1234567)).toBe('1\u00A0234\u00A0567');
    expect(formatNumber(305999.78)).toBe('305\u00A0999,78');
    expect(formatNumber(-10)).toBe('\u221210');
    expect(formatMoney(150000)).toBe('150\u00A0000\u00A0soʻm');
  });
  it('uses Tashkent days', () => {
    expect(dayKey(new Date('2026-12-18T18:59:59Z'))).toBe('2026-12-18');
    expect(dayKey(new Date('2026-12-18T19:00:00Z'))).toBe('2026-12-19');
    expect(msUntilMidnight(new Date('2026-12-19T18:00:00Z'))).toBe(3_600_000);
  });
  it('writes Uzbek dates', () => {
    const date = new Date('2026-12-19T10:03:00Z');
    expect(formatLongDate(date)).toBe('19-dekabr, shanba');
    expect(`${formatShortDate(date)} ${formatTime(date)}`).toBe('19.12.2026 15:03');
  });
});

describe('economy rules', () => {
  it('has valid defaults', () => expect(economySchema.parse(eco)).toEqual(eco));
  it('pays the daily trio: +1 each and +2 extra for all three', () => {
    expect([0, 1, 2, 3, 4].map((n) => trioReward(n, eco))).toEqual([0, 1, 1, 3, 0]);
  });
  it('applies streak tiers', () => expect([1, 2, 14, 15, 29, 30, 99].map((d) => streakCoins(d, eco))).toEqual([0, 1, 1, 2, 2, 3, 3]));
  it('counts a day once, continues, and resets', () => {
    const first = advanceStreak({ count: 0, lastDay: null, shields: 0 }, '2026-12-30', eco);
    expect(first).toMatchObject({ count: 1, coin: 0, changed: true });
    expect(advanceStreak(first, '2026-12-30', eco)).toMatchObject({ count: 1, coin: 0, changed: false });
    expect(advanceStreak(first, '2026-12-31', eco)).toMatchObject({ count: 2, coin: 1 });
    expect(advanceStreak({ ...first, count: 20 }, '2027-01-01', eco)).toMatchObject({ count: 1, coin: 0, shieldsUsed: 0 });
  });
  it('spends one shield per missed day and none when they cannot save the streak', () => {
    const state = { count: 20, lastDay: '2026-12-10', shields: 1 };
    expect(advanceStreak(state, '2026-12-12', eco)).toMatchObject({ count: 21, coin: 2, shields: 0, shieldsUsed: 1 });
    expect(advanceStreak(state, '2026-12-13', eco)).toMatchObject({ count: 1, shields: 1, shieldsUsed: 0 });
  });
  it('gates tests at 50 percent and skips lessons without tests', () => {
    const lessons = [
      { id: 'a', hasTest: true, bestPercent: 49 },
      { id: 'b', hasTest: false, bestPercent: null },
      { id: 'c', hasTest: true, bestPercent: null },
    ];
    expect(testGate(lessons, 0, 50)).toEqual({ open: true });
    expect(testGate(lessons, 2, 50)).toEqual({ open: false, blockedBy: 'a' });
    expect(testGate([{ ...lessons[0]!, bestPercent: 50 }, ...lessons.slice(1)], 2, 50)).toEqual({ open: true });
  });
  it('opens steps by XP and never shows a negative distance after a skip', () => {
    expect([0, 99, 100, 789, 790, 99_999].map((xp) => stepForXp(xp, eco))).toEqual([1, 1, 2, 4, 5, 10]);
    expect(stepProgress(1, 50, eco)).toMatchObject({ percent: 50, missing: 50, target: 100 });
    expect(stepProgress(4, 20, eco)).toMatchObject({ percent: 0, missing: 770 });
    expect(stepProgress(10, 9_000, eco)).toMatchObject({ last: true, missing: 0 });
  });
  it('opens the quiz after half of the other elements', () => {
    expect([quizGate(0, 0, eco).open, quizGate(1, 4, eco).open, quizGate(2, 4, eco).open, quizGate(1, 3, eco).open]).toEqual([true, false, true, false]);
    expect(quizGate(1, 4, eco)).toMatchObject({ percent: 25, missing: 1 });
  });
  it('pays lessons, battles and the Grand Prix from config', () => {
    expect([lessonCoins(87, eco), lessonCoins(140, eco), lessonCoins(-5, eco), lessonXp(50, eco)]).toEqual([13, 15, 0, 20]);
    expect(battleBolts({ won: true, flawless: true, firstWinToday: true, bot: false }, eco)).toBe(40);
    expect(battleBolts({ won: false, flawless: false, firstWinToday: true, bot: false }, eco)).toBe(3);
    expect(battleBolts({ won: true, flawless: true, firstWinToday: true, bot: true }, eco)).toBe(0);
    expect([prixPoints(0, eco), prixPoints(1, eco), prixPoints(11, eco)]).toEqual([0, 25, 1]);
    expect([typingTier(0, eco), typingTier(19, eco), typingTier(20, eco)]).toEqual([1, 1, 2]);
  });
});

describe('typing', () => {
  const human = (text: string): Keystroke[] => [...text].map((key, i) => [i === 0 ? 0 : 110 + ((i * 37) % 90), key]);
  it('accepts any apostrophe and measures WPM', () => {
    const metrics = measureTyping('oʻyin gʻalaba', human("o'yin g’alaba"), 6_000);
    expect(metrics).toMatchObject({ correct: 13, accuracy: 100, wpm: 26 });
  });
  it('keeps corrected mistakes in accuracy but not in WPM', () => {
    const metrics = measureTyping(
      'ab',
      [
        [0, 'x'],
        [100, '\b'],
        [120, 'a'],
        [90, 'b'],
      ],
      1_000,
    );
    expect(metrics.correct).toBe(2);
    expect(metrics.accuracy).toBe(66.7);
  });
  it('flags machines and passes people', () => {
    const text = 'kosmik kema yulduzlar orasida asta uchib boradi';
    const ok = human(text);
    const total = ok.reduce((sum, [delta]) => sum + delta, 0);
    expect(typingFlags(measureTyping(text, ok, total), ok)).toEqual([]);
    const robot: Keystroke[] = [...text].map((key) => [20, key]);
    expect(typingFlags(measureTyping(text, robot, 940), robot)).toEqual(expect.arrayContaining(['TOO_FAST', 'UNIFORM_TIMING']));
    const pasted: Keystroke[] = [[0, text]];
    expect(typingFlags(measureTyping(text, pasted, 5_000), pasted)).toContain('PASTE');
    expect(typingFlags(measureTyping(text, ok, 500), ok)).toContain('BAD_TIMING');
  });
});

describe('payment state machine', () => {
  it('allows only the documented transitions', () => {
    const allowed = PAYMENT_STATES.flatMap((from) => PAYMENT_STATES.filter((to) => paymentTransition(from, to) === 'apply').map((to) => `${from}>${to}`));
    expect(allowed).toEqual(['PENDING>PAID', 'PENDING>CANCELLED', 'PAID>REFUNDED']);
    expect(paymentTransition('PAID', 'PAID')).toBe('same');
    expect(paymentTransition('CANCELLED', 'PAID')).toBe('reject');
  });
});
