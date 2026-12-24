export interface QuizQuestion {
  prompt: string;
  options: string[];
  answer: number;
}
export interface QuizState {
  questions: QuizQuestion[];
  players: string[];
  index: number;
  phase: 'QUESTION' | 'REVEAL' | 'OVER';
  since: number;
  answers: Record<string, { option: number; points: number }>;
  scores: Record<string, number>;
}
export const QUIZ_TIME = 20_000;
export const QUIZ_MAX = 60;
const BASE = 500;

export const startQuiz = (players: string[], questions: QuizQuestion[], now: number): QuizState => ({
  questions,
  players,
  index: 0,
  phase: 'QUESTION',
  since: now,
  answers: {},
  scores: Object.fromEntries(players.map((id) => [id, 0])),
});
const reveal = (state: QuizState): QuizState => ({
  ...state,
  phase: 'REVEAL',
  scores: Object.fromEntries(Object.entries(state.scores).map(([id, score]) => [id, score + (state.answers[id]?.points ?? 0)])),
});
/** A right answer is worth 500 and up to 500 more for speed. */
export const answerQuiz = (state: QuizState, player: string, option: number, now: number): QuizState | null => {
  const question = state.questions[state.index]!;
  if (state.phase !== 'QUESTION' || !state.players.includes(player) || state.answers[player] || !question.options[option]) return null;
  const points = option === question.answer ? BASE + Math.round(BASE * Math.max(0, 1 - (now - state.since) / QUIZ_TIME)) : 0;
  const next = { ...state, answers: { ...state.answers, [player]: { option, points } } };
  return next.players.every((id) => next.answers[id]) ? reveal(next) : next;
};
export const nextQuiz = (state: QuizState, now: number): QuizState | null => {
  if (state.phase === 'OVER') return null;
  if (state.phase === 'QUESTION') return reveal(state);
  if (state.index + 1 === state.questions.length) return { ...state, phase: 'OVER' };
  return { ...state, index: state.index + 1, phase: 'QUESTION', since: now, answers: {} };
};
export const leaveQuiz = (state: QuizState, id: string): QuizState => {
  const next = { ...state, players: state.players.filter((player) => player !== id) };
  return next.phase === 'QUESTION' && next.players.length > 0 && next.players.every((player) => next.answers[player]) ? reveal(next) : next;
};
export interface QuizView {
  phase: QuizState['phase'];
  index: number;
  total: number;
  prompt: string;
  options: string[];
  chosen: number | null;
  answer: number | null;
  points: number;
  answered: number;
  scores: { id: string; score: number }[];
}
export const viewQuiz = (state: QuizState, viewer: string): QuizView => {
  const question = state.questions[state.index]!;
  const open = state.phase !== 'QUESTION';
  const mine = state.answers[viewer];
  return {
    phase: state.phase,
    index: state.index,
    total: state.questions.length,
    prompt: question.prompt,
    options: question.options,
    chosen: mine?.option ?? null,
    answer: open ? question.answer : null,
    points: open ? (mine?.points ?? 0) : 0,
    answered: Object.keys(state.answers).length,
    scores: Object.entries(state.scores)
      .map(([id, score]) => ({ id, score }))
      .sort((a, b) => b.score - a.score),
  };
};
