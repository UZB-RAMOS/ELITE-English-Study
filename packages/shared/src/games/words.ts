import { searchKey } from '../uz';
import type { WordGameKey } from '../tables';
import { shuffled, type Seeded } from './random';

/**
 * Word games that the server plays. The state with the answers stays in the database; the browser sees only `view`.
 * Every function is pure: the same seed and the same actions always give the same result.
 */
export interface GameWord {
  lemma: string;
  ipa: string;
  meaning: string;
  example: string;
  audio: string | null;
}
type Mark = 'HIT' | 'NEAR' | 'MISS';
export interface WordState {
  game: WordGameKey;
  words: GameWord[];
  order: number[];
  /** Guesses, letters, pairs or answers, in the order they came. */
  actions: string[];
  done: boolean;
  score: number;
}
export interface WordView {
  game: WordGameKey;
  done: boolean;
  score: number;
  max: number;
  step: number;
  steps: number;
  livesLeft: number | null;
  /** Hangman: known letters, null for hidden ones. */
  letters?: (string | null)[];
  used?: string[];
  length?: number;
  rows?: { text: string; marks: Mark[] }[];
  hint?: { meaning: string; ipa: string; audio: string | null };
  left?: string[];
  right?: string[];
  matched?: [number, number][];
  tokens?: string[];
  last?: { right: boolean; answer: string } | null;
  /** The words of a finished game, so the student can learn them. */
  answers?: { lemma: string; ipa: string; meaning: string }[];
}
export const WORD_GAME_RULES = {
  'word-guess': { words: 1, lives: 6 },
  'word-match': { words: 6, lives: 4 },
  'spelling-bee': { words: 5, lives: null },
  hangman: { words: 1, lives: 7 },
  'sentence-builder': { words: 5, lives: null },
} as const;

const indexes = (size: number): number[] => Array.from({ length: size }, (_, index) => index);
export const tokensOf = (sentence: string): string[] => sentence.replace(/[.!?]+$/, '').split(/\s+/);
/** Which words of the vocabulary fit a game. */
export const fitsGame = (game: WordGameKey, word: GameWord): boolean => {
  if (game === 'word-guess') return /^[a-z]{4,7}$/i.test(word.lemma);
  if (game === 'hangman') return /^[a-z]{4,12}$/i.test(word.lemma);
  if (game === 'sentence-builder') return tokensOf(word.example).length >= 4 && tokensOf(word.example).length <= 10;
  return game === 'word-match' || /^[a-z]+$/i.test(word.lemma);
};

export const startWords = (game: WordGameKey, pool: GameWord[], seed: number): WordState | null => {
  const holder: Seeded = { rng: seed };
  const { words: size } = WORD_GAME_RULES[game];
  const fitting = pool.filter((word) => fitsGame(game, word));
  if (fitting.length < size) return null;
  const words = shuffled(fitting, holder).slice(0, size);
  const order = shuffled(indexes(game === 'sentence-builder' ? 12 : size), holder);
  return { game, words, order, actions: [], done: false, score: 0 };
};

const marksOf = (guess: string, word: string): Mark[] => {
  const marks = [...guess].map((letter, index): Mark => (letter === word[index] ? 'HIT' : 'MISS'));
  const spare = [...word].filter((_, index) => marks[index] !== 'HIT');
  return marks.map((mark, index) => {
    const at = mark === 'HIT' ? -1 : spare.indexOf(guess[index]!);
    if (at < 0) return mark;
    spare.splice(at, 1);
    return 'NEAR';
  });
};
const misses = (state: WordState): number => {
  const word = state.words[0]!.lemma.toLowerCase();
  if (state.game === 'hangman') return state.actions.filter((letter) => !word.includes(letter)).length;
  return state.actions.filter((pair) => !isPair(state, pair)).length;
};
const isPair = (state: WordState, pair: string): boolean => {
  const [left, right] = pair.split(':').map(Number) as [number, number];
  return state.order[right] === left;
};
/** The tokens of one sentence in a fixed random order. A sentence that came out right is turned around. */
const mixed = (state: WordState, step: number): string[] => {
  const tokens = tokensOf(state.words[step]!.example);
  const result = state.order.filter((index) => index < tokens.length).map((index) => tokens[index]!);
  return result.join(' ') === tokens.join(' ') ? result.reverse() : result;
};
const answerOf = (state: WordState, step: number): string =>
  state.game === 'sentence-builder' ? tokensOf(state.words[step]!.example).join(' ') : state.words[step]!.lemma;
const isRight = (state: WordState, step: number): boolean => searchKey(state.actions[step]!) === searchKey(answerOf(state, step));

/** Null refuses the action: the wrong shape, a repeated letter or a game that is over. */
export const playWords = (state: WordState, raw: string): WordState | null => {
  if (state.done) return null;
  const action = raw.trim();
  const add = (value: string) => ({ ...state, actions: [...state.actions, value] });
  const word = state.words[0]!.lemma.toLowerCase();
  switch (state.game) {
    case 'word-guess': {
      const guess = action.toLowerCase();
      if (!/^[a-z]+$/.test(guess) || guess.length !== word.length) return null;
      const next = add(guess);
      const won = guess === word;
      const over = won || next.actions.length >= WORD_GAME_RULES['word-guess'].lives;
      return { ...next, done: over, score: won ? WORD_GAME_RULES['word-guess'].lives + 1 - next.actions.length : 0 };
    }
    case 'hangman': {
      const letter = action.toLowerCase();
      if (!/^[a-z]$/.test(letter) || state.actions.includes(letter)) return null;
      const next = add(letter);
      const won = [...word].every((item) => next.actions.includes(item));
      const left = WORD_GAME_RULES.hangman.lives - misses(next);
      return { ...next, done: won || left === 0, score: won ? left : 0 };
    }
    case 'word-match': {
      const parts = /^(\d):(\d)$/.exec(action);
      if (!parts || Number(parts[1]) >= state.words.length || Number(parts[2]) >= state.words.length || state.actions.includes(action)) return null;
      const matched = state.actions.filter((pair) => isPair(state, pair));
      if (matched.some((pair) => pair[0] === parts[1] || pair[2] === parts[2])) return null;
      const next = add(action);
      const score = next.actions.filter((pair) => isPair(state, pair)).length;
      return { ...next, score, done: score === state.words.length || misses(next) >= WORD_GAME_RULES['word-match'].lives };
    }
    default: {
      if (!action || action.length > 200) return null;
      const next = add(action);
      const score = next.actions.filter((_, step) => isRight(next, step)).length;
      return { ...next, score, done: next.actions.length === state.words.length };
    }
  }
};

export const viewWords = (state: WordState): WordView => {
  const rules = WORD_GAME_RULES[state.game];
  const word = state.words[0]!;
  const lemma = word.lemma.toLowerCase();
  const step = state.actions.length;
  const base: WordView = {
    game: state.game,
    done: state.done,
    score: state.score,
    max: rules.lives !== null && state.game !== 'word-match' ? rules.lives : state.words.length,
    step: Math.min(step, state.words.length),
    steps: state.words.length,
    livesLeft: null,
    ...(state.done && { answers: state.words.map(({ lemma: text, ipa, meaning }) => ({ lemma: text, ipa, meaning })) }),
  };
  const last = step > 0 ? { right: false, answer: '' } : null;
  switch (state.game) {
    case 'word-guess':
      return {
        ...base,
        livesLeft: rules.lives! - step,
        length: lemma.length,
        rows: state.actions.map((text) => ({ text, marks: marksOf(text, lemma) })),
        hint: { meaning: word.meaning, ipa: '', audio: null },
      };
    case 'hangman':
      return {
        ...base,
        livesLeft: rules.lives! - misses(state),
        letters: [...lemma].map((letter) => (state.done || state.actions.includes(letter) ? letter : null)),
        used: state.actions,
        hint: { meaning: word.meaning, ipa: '', audio: null },
      };
    case 'word-match':
      return {
        ...base,
        livesLeft: rules.lives! - misses(state),
        left: state.words.map((item) => item.lemma),
        right: state.order.map((index) => state.words[index]!.meaning),
        matched: state.actions.filter((pair) => isPair(state, pair)).map((pair) => pair.split(':').map(Number) as [number, number]),
        last: last && { right: isPair(state, state.actions.at(-1)!), answer: '' },
      };
    default: {
      const current = state.done ? null : state.words[step]!;
      return {
        ...base,
        last: last && { right: isRight(state, step - 1), answer: answerOf(state, step - 1) },
        ...(current && {
          hint: {
            meaning: current.meaning,
            ipa: state.game === 'spelling-bee' ? current.ipa : '',
            audio: state.game === 'spelling-bee' ? current.audio : null,
          },
        }),
        ...(current && state.game === 'sentence-builder' && { tokens: mixed(state, step) }),
      };
    }
  }
};
