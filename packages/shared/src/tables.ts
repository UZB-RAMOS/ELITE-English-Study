import type { QuizView } from './games/quiz';

/** The live quiz room. This file holds only names and types, so pages stay small. */
export interface TablePlayer {
  id: string;
  name: string;
  online: boolean;
}
export interface TableView {
  code: string;
  phase: 'LOBBY' | 'PLAY' | 'DONE';
  hostId: string;
  hostName: string;
  max: number;
  players: TablePlayer[];
  leftMs: number | null;
  winners: string[] | null;
  state: QuizView | null;
}
/** Word games that one student plays against the server, and classic games that are not built yet. */
export const WORD_GAMES = ['word-guess', 'word-match', 'spelling-bee', 'hangman', 'sentence-builder'] as const;
export type WordGameKey = (typeof WORD_GAMES)[number];
export const SOON_GAMES = ['chess', 'draughts', 'sudoku', 'crossword', 'memory'] as const;
