import { describe, expect, it } from 'vitest';
import { prixStageNumber, isComplete, measureTyping, pressKey, replayTyping, startTyping, timelineOf, type Keystroke, type TypingRules } from '../src';

const log = (text: string, delta = 100): Keystroke[] => [...text].map((key) => [delta, key]);
const run = (text: string, keys: string, rules?: TypingRules) => replayTyping(text, log(keys), rules);

describe('typing engine', () => {
  it('in word mode one wrong word never shifts the next one', () => {
    const rules = { words: true };
    const state = run('bahr oy yer', 'bar oy yer', rules);
    expect(state.cells.join('|')).toBe('b|a|r|||o|y| |y|e|r');
    expect(isComplete(state)).toBe(true);
    expect(measureTyping('bahr oy yer', log('bar oy yer'), 60_000, rules).correct).toBe(8);
  });
  it('word mode ignores leading spaces, keeps extra letters visible and locks finished words', () => {
    const rules = { words: true };
    expect(run('oy yer', ' ', rules).cells).toHaveLength(0);
    const extra = run('oy yer', 'oyaa', rules);
    expect(extra.extra).toBe('aa');
    expect(pressKey(extra, '\b', rules).extra).toBe('a');
    const locked = run('oy yer', 'ox \b\b', rules);
    expect(locked.cells).toHaveLength(3);
  });
  it('accepts every apostrophe and stops at the end of the text', () => {
    const state = run('oʻgʻil', "o'g’ilxx");
    expect(isComplete(state)).toBe(true);
    expect(state.keys).toBe(6);
    expect(state.hits).toBe(6);
    expect(startTyping('a').cells).toEqual([]);
  });
  it('ghost timeline grows to the whole text', () => {
    expect(timelineOf('abcd', log('abcd', 50))).toEqual([
      [50, 0.25],
      [100, 0.5],
      [150, 0.75],
      [200, 1],
    ]);
  });
  it('maps days to season weeks', () => {
    expect([prixStageNumber('2026-01-01', 52), prixStageNumber('2026-12-19', 52), prixStageNumber('2026-12-31', 52)]).toEqual([1, 51, 52]);
  });
});
