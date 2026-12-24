import { describe, expect, it } from 'vitest';
import { addDays, countWords, economyConfig as eco, nextLevel, pickCards, placementResult, reviewCard, type CardState, type PlacementStep } from '../src';
import { playWords, startWords, viewWords, type GameWord, type WordState } from '../src/games/words';

describe('spaced repetition', () => {
  it('moves cards between the boxes 1, 2, 4, 8 and 16 days', () => {
    let state: CardState | null = null;
    const gaps: string[] = [];
    for (let i = 0; i < 6; i += 1) {
      const next = reviewCard(state, 'KNOW', '2026-12-30', eco);
      gaps.push(next.dueDay);
      state = next;
    }
    expect(gaps).toEqual([1, 2, 4, 8, 16, 16].map((days) => addDays('2026-12-30', days)));
    expect(gaps[1]).toBe('2027-01-01');
  });
  it('marks a word as learned after three right days in a row', () => {
    const first = reviewCard(null, 'KNOW', '2026-12-20', eco);
    const second = reviewCard(first, 'KNOW', '2026-12-21', eco);
    expect([first.learned, second.learned, reviewCard(second, 'KNOW', '2026-12-23', eco).learned]).toEqual([false, false, true]);
    expect(reviewCard(second, 'UNSURE', '2026-12-23', eco)).toMatchObject({ box: 2, streak: 0, learned: false });
    expect(reviewCard(second, 'FORGOT', '2026-12-23', eco)).toMatchObject({ box: 1, dueDay: '2026-12-24' });
  });
  it('never shows more cards than the cap and takes due ones first', () => {
    expect(pickCards(['a', 'b'], ['c', 'd'], 3)).toEqual(['a', 'b', 'c']);
    expect(pickCards(Array.from({ length: 90 }, String), ['x'], eco.srs.dailyCap)).toHaveLength(30);
  });
});

describe('placement', () => {
  const step = (level: PlacementStep['level'], correct: boolean): PlacementStep => ({ questionId: 'q', level, correct });
  it('climbs after two right answers and falls after one wrong', () => {
    expect(nextLevel([])).toBe('A1');
    expect(nextLevel([step('A1', true)])).toBe('A1');
    expect(nextLevel([step('A1', true), step('A1', true)])).toBe('A2');
    expect(nextLevel([step('A1', false)])).toBe('PRE_A1');
    expect(nextLevel([step('C1', true), step('C1', true)])).toBe('C1');
  });
  it('needs three answers and sixty percent', () => {
    const run = (level: PlacementStep['level'], right: number, wrong: number) => [
      ...Array.from({ length: right }, () => step(level, true)),
      ...Array.from({ length: wrong }, () => step(level, false)),
    ];
    expect(placementResult([...run('A1', 4, 0), ...run('A2', 3, 2), ...run('B1', 2, 3)])).toBe('A2');
    expect(placementResult([...run('A1', 2, 0)])).toBe('PRE_A1');
  });
});

it('counts words with apostrophes and hyphens', () => {
  expect(countWords("I'm a well-known  teacher. Oʻzbekiston!")).toBe(5);
  expect(countWords('  ')).toBe(0);
});

describe('word games', () => {
  const pool: GameWord[] = ['train', 'beach', 'bread', 'green', 'plane', 'river', 'house'].map((lemma, index) => ({
    lemma,
    ipa: `/${lemma}/`,
    meaning: `maʼno ${index}`,
    example: `We can see the ${lemma} today.`,
    audio: null,
  }));
  const start = (game: WordState['game']) => startWords(game, pool, 42)!;
  const play = (state: WordState, ...actions: string[]) => actions.reduce<WordState>((now, action) => playWords(now, action)!, state);

  it('is the same for the same seed and needs enough words', () => {
    expect(start('word-match')).toEqual(start('word-match'));
    expect(startWords('word-match', pool.slice(0, 3), 1)).toBeNull();
  });
  it('word guess marks letters and never shows the answer early', () => {
    const state = { ...start('word-guess'), words: [pool[3]!] };
    const view = viewWords(play(state, 'eerie'));
    expect(view.rows![0]!.marks).toEqual(['NEAR', 'NEAR', 'NEAR', 'MISS', 'MISS']);
    expect(JSON.stringify(view)).not.toContain('green');
    expect(playWords(state, 'toolong')).toBeNull();
    expect(play(state, 'green')).toMatchObject({ done: true, score: 6 });
    expect(viewWords(play(state, 'train', 'beach', 'bread', 'plane', 'river', 'house'))).toMatchObject({ done: true, score: 0 });
  });
  it('hangman counts only wrong letters', () => {
    const state = { ...start('hangman'), words: [pool[0]!] };
    const view = viewWords(play(state, 't', 'z'));
    expect(view).toMatchObject({ livesLeft: 6, letters: ['t', null, null, null, null] });
    expect(playWords(play(state, 't'), 't')).toBeNull();
    expect(play(state, 't', 'r', 'a', 'i', 'n')).toMatchObject({ done: true, score: 7 });
    expect(play(state, ...'bcdefgh')).toMatchObject({ done: true, score: 0 });
  });
  it('word match accepts each side once and ends after four mistakes', () => {
    const state = start('word-match');
    const pairs = state.order.map((left, right) => `${left}:${right}`);
    expect(play(state, ...pairs)).toMatchObject({ done: true, score: 6 });
    expect(playWords(play(state, pairs[0]!), `${pairs[0]![0]}:${(Number(pairs[0]![2]) + 1) % 6}`)).toBeNull();
    const wrong = state.order.slice(0, 4).map((left, right) => `${(left + 1) % 6}:${right}`);
    expect(play(state, ...wrong)).toMatchObject({ done: true, score: 0 });
  });
  it('spelling bee and sentence builder check every step', () => {
    const bee = start('spelling-bee');
    expect(play(bee, bee.words[0]!.lemma.toUpperCase(), 'zzz')).toMatchObject({ done: false, score: 1 });
    expect(viewWords(play(bee, 'zzz')).last).toEqual({ right: false, answer: bee.words[0]!.lemma });
    const builder = start('sentence-builder');
    const tokens = viewWords(builder).tokens!;
    const sentence = builder.words[0]!.example.replace('.', '');
    expect(tokens.join(' ')).not.toBe(sentence);
    expect([...tokens].sort()).toEqual(sentence.split(' ').sort());
    expect(play(builder, sentence).score).toBe(1);
  });
});
