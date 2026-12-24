import { PRACTICE_KINDS, type PracticeKey } from '@voyage/shared';
import type { StepNumber } from './steps';

/** The number of a section leads to its name (`steps` in the messages), its 3D model, its picture and its poster. */
export const sectionNumber = (kind: PracticeKey) => (PRACTICE_KINDS.indexOf(kind) + 1) as StepNumber;
export const sectionPath = (kind: PracticeKey): string => `/practice/${kind.toLowerCase()}`;
export const sectionOf = (name: string): PracticeKey | undefined => PRACTICE_KINDS.find((kind) => kind.toLowerCase() === name);
