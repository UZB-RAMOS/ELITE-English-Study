/** Adaptive placement: one step up after a right answer, one step down after a wrong one. The server picks every question. */
export const CEFR_LEVELS = ['PRE_A1', 'A1', 'A2', 'B1', 'B2', 'C1'] as const;
export type Cefr = (typeof CEFR_LEVELS)[number];
export const PLACEMENT_SKILLS = ['GRAMMAR', 'VOCABULARY', 'READING'] as const;
export interface PlacementStep {
  questionId: string;
  level: Cefr;
  correct: boolean;
}
export const FIRST_LEVEL: Cefr = 'A1';
const at = (index: number): Cefr => CEFR_LEVELS[Math.min(CEFR_LEVELS.length - 1, Math.max(0, index))]!;

/** Two right answers in a row move up, one wrong answer moves down, so guessing cannot climb far. */
export const nextLevel = (log: PlacementStep[]): Cefr => {
  const last = log.at(-1);
  if (!last) return FIRST_LEVEL;
  const index = CEFR_LEVELS.indexOf(last.level);
  if (!last.correct) return at(index - 1);
  const before = log.at(-2);
  return before?.correct && before.level === last.level ? at(index + 1) : last.level;
};
/** The highest level with at least three answers and 60 percent of them right; the lowest one when there is none. */
export const placementResult = (log: PlacementStep[]): Cefr =>
  CEFR_LEVELS.findLast((level) => {
    const answers = log.filter((step) => step.level === level);
    return answers.length >= 3 && answers.filter((step) => step.correct).length / answers.length >= 0.6;
  }) ?? 'PRE_A1';
/** ASSUMPTION: the level opens this step of the stairs, so an advanced student does not start from the first one. */
export const STEP_FOR_CEFR: Record<Cefr, number> = { PRE_A1: 1, A1: 1, A2: 2, B1: 3, B2: 4, C1: 5 };
export const CEFR_NAMES: Record<Cefr, string> = { PRE_A1: 'Pre-A1', A1: 'A1', A2: 'A2', B1: 'B1', B2: 'B2', C1: 'C1' };
