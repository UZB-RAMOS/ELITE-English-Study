import { searchKey } from './uz';

export const QUESTION_TYPES = ['SINGLE', 'MULTIPLE', 'SHORT', 'ORDER'] as const;
export type QuestionKind = (typeof QUESTION_TYPES)[number];
export interface GradedQuestion {
  id: string;
  type: QuestionKind;
  answers: string[];
}
export type Answers = Record<string, string[]>;

/** A sentence without its marks: “It is a book.” built from single words counts with the full stop anywhere. */
export const sentenceKey = (text: string): string => searchKey(text.replace(/[.,!?]/g, ''));
/** Every accepted sentence of an ORDER question must be made of exactly the words that the student gets. */
export const fitsWords = (words: string[], sentences: string[]): boolean => {
  const pile = (list: string[]) => list.map(sentenceKey).toSorted().join(' ');
  return words.length >= 2 && sentences.length > 0 && sentences.every((sentence) => pile(sentence.trim().split(/\s+/)) === pile(words));
};

/** Choice answers are option indexes as strings; SHORT and ORDER answers list every accepted text. */
export const isCorrect = (question: GradedQuestion, given: string[] = []): boolean => {
  if (question.type === 'SHORT') return given.length === 1 && question.answers.some((answer) => searchKey(answer) === searchKey(given[0]!));
  if (question.type === 'ORDER') return given.length === 1 && question.answers.some((answer) => sentenceKey(answer) === sentenceKey(given[0]!));
  const chosen = new Set(given);
  return chosen.size === question.answers.length && question.answers.every((answer) => chosen.has(answer));
};
export const gradeQuiz = (questions: GradedQuestion[], answers: Answers) => {
  const correct = questions.filter((question) => isCorrect(question, answers[question.id])).length;
  return { correct, total: questions.length, percent: questions.length ? Math.round((correct / questions.length) * 100) : 0 };
};

/** Words: the flashcard session. Practice: one task of any section. Game: a battle, a typing run or a word game. */
export const TRIO_TASKS = ['WORDS', 'PRACTICE', 'GAME'] as const;
export type TrioTask = (typeof TRIO_TASKS)[number];

/** The fixed order of lesson tabs. */
export const ELEMENT_TYPES = ['THEORY', 'MATERIALS', 'AUDIO', 'QUIZ', 'SPEAKING', 'WRITING', 'PROJECT', 'UPLOAD'] as const;
export type ElementKind = (typeof ELEMENT_TYPES)[number];
/** The open sections in their fixed order; it is also the number of their picture. A section holds tasks of its own kind only. */
export const PRACTICE_KINDS = ['LETTERS', 'WORDS', 'LISTENING', 'SPEAKING', 'READING', 'WRITING', 'GRAMMAR', 'DIALOGUE', 'EXAM'] as const;
export type PracticeKey = (typeof PRACTICE_KINDS)[number];
/** Sections whose tasks are questions with one right option. A voice and a text go to the teacher instead. */
export type QuizSection = Exclude<PracticeKey, 'SPEAKING' | 'WRITING'>;
export const isQuizSection = (kind: PracticeKey): kind is QuizSection => kind !== 'SPEAKING' && kind !== 'WRITING';
export const QUIZ_SECTIONS = PRACTICE_KINDS.filter(isQuizSection);
export const RUBRIC = ['grammar', 'vocabulary', 'fluency', 'task'] as const;
export type RubricKey = (typeof RUBRIC)[number];

export const countWords = (text: string): number => text.match(/[\p{L}\p{N}]+(?:['’ʼʻ-][\p{L}\p{N}]+)*/gu)?.length ?? 0;
