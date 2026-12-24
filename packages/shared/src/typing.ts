import { normalizeUz } from './uz';

/** [milliseconds since the previous key, typed character]; '\b' is backspace. */
export type Keystroke = readonly [delta: number, key: string];
export interface TypingMetrics {
  wpm: number;
  rawWpm: number;
  accuracy: number;
  consistency: number;
  correct: number;
  typed: number;
  ms: number;
}
export type TypingFlag = 'TOO_FAST' | 'UNIFORM_TIMING' | 'BAD_TIMING' | 'PASTE';
/** `words`: space commits a word and Backspace cannot go behind it. */
export interface TypingRules {
  words?: boolean;
}

/** One cell per target character: the typed character, '' for a skipped one. */
export interface TypingState {
  target: string[];
  cells: string[];
  extra: string;
  committed: number;
  keys: number;
  hits: number;
}
export const startTyping = (text: string): TypingState => ({ target: [...normalizeUz(text)], cells: [], extra: '', committed: 0, keys: 0, hits: 0 });
export const isComplete = (state: TypingState): boolean => state.cells.length >= state.target.length;

/** The whole typing engine. The browser draws its result and the server replays it, so both always agree. */
export const pressKey = (state: TypingState, rawKey: string, rules: TypingRules = {}): TypingState => {
  const { target, committed } = state;
  const cells = [...state.cells];
  const key = normalizeUz(rawKey);
  if (key === '\b') {
    if (state.extra) return { ...state, extra: state.extra.slice(0, -1) };
    if (cells.length <= committed) return state;
    cells.pop();
    return { ...state, cells };
  }
  if (isComplete(state)) return state;
  const expected = target[cells.length];
  const next = { ...state, cells, keys: state.keys + 1, hits: state.hits + (key === expected && !state.extra ? 1 : 0) };
  if (rules.words && key === ' ') {
    if (cells.length === committed) return state;
    const perfect = !state.extra && expected === ' ' && cells.slice(committed).every((cell, index) => cell === target[committed + index]);
    while (cells.length < target.length && target[cells.length] !== ' ') cells.push('');
    if (cells.length < target.length) cells.push(perfect ? ' ' : '');
    return { ...next, extra: '', committed: cells.length };
  }
  if (rules.words && expected === ' ') return { ...next, extra: state.extra.length < 8 ? state.extra + key : state.extra };
  cells.push(key);
  return next;
};

const round1 = (value: number) => Math.round(value * 10) / 10;
const spread = (values: number[]) => {
  const mean = values.reduce((sum, v) => sum + v, 0) / values.length;
  return mean === 0 ? 0 : Math.sqrt(values.reduce((sum, v) => sum + (v - mean) ** 2, 0) / values.length) / mean;
};
export const correctCells = (state: TypingState): number => state.cells.filter((cell, index) => cell !== '' && cell === state.target[index]).length;

export const metricsOf = (state: TypingState, log: readonly Keystroke[], durationMs: number): TypingMetrics => {
  const minutes = durationMs / 60_000;
  const correct = correctCells(state);
  const intervals = log.slice(1).map(([delta]) => delta);
  return {
    wpm: minutes > 0 ? round1(correct / 5 / minutes) : 0,
    rawWpm: minutes > 0 ? round1(state.keys / 5 / minutes) : 0,
    accuracy: state.keys ? round1((state.hits / state.keys) * 100) : 0,
    consistency: intervals.length ? round1(Math.max(0, 1 - spread(intervals)) * 100) : 0,
    correct,
    typed: state.keys,
    ms: durationMs,
  };
};
export const replayTyping = (text: string, log: readonly Keystroke[], rules: TypingRules = {}): TypingState =>
  log.reduce((state, [, key]) => pressKey(state, key, rules), startTyping(text));
/** Server and client share this, but only the server result is stored. */
export const measureTyping = (text: string, log: readonly Keystroke[], durationMs: number, rules: TypingRules = {}): TypingMetrics =>
  metricsOf(replayTyping(text, log, rules), log, durationMs);

const MAX_HUMAN_WPM = 220;
/** A run with any flag is stored for staff review and earns nothing. */
export const typingFlags = (metrics: TypingMetrics, log: readonly Keystroke[]): TypingFlag[] => {
  const flags: TypingFlag[] = [];
  const intervals = log.slice(1).map(([delta]) => delta);
  const total = log.reduce((sum, [delta]) => sum + delta, 0);
  if (metrics.rawWpm > MAX_HUMAN_WPM) flags.push('TOO_FAST');
  if (log.some(([delta]) => !Number.isFinite(delta) || delta < 0) || total > metrics.ms + 1_000) flags.push('BAD_TIMING');
  if (intervals.length >= 30 && spread(intervals) < 0.08) flags.push('UNIFORM_TIMING');
  if (log.some(([, key]) => [...key].length > 1)) flags.push('PASTE');
  return flags;
};

/** Progress of a saved run over time, for the ghost: pairs of [milliseconds, share of the text]. */
export const timelineOf = (text: string, log: readonly Keystroke[], rules: TypingRules = {}): [number, number][] => {
  let state = startTyping(text);
  let at = 0;
  return log.map(([delta, key]) => {
    at += delta;
    state = pressKey(state, key, rules);
    return [at, correctCells(state) / state.target.length];
  });
};

export const WORD_SECONDS = [15, 30, 60, 120] as const;
export const COURSE_LESSONS = 7;
export const PHRASE_SECONDS = 60;
/** Grand Prix stages are weeks of the year; every day of the week has its own qualifying text. */
export const prixStageNumber = (day: string, stages: number): number => {
  const start = Date.parse(`${day.slice(0, 4)}-01-01T00:00:00Z`);
  return Math.min(stages, Math.floor((Date.parse(`${day}T00:00:00Z`) - start) / (7 * 86_400_000)) + 1);
};
