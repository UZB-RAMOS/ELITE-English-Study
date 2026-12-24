/** Ten formats of learning, from letters to the certificate. The first nine are the open sections of exercises (lib/sections.ts). Each has a 3D model, a picture and a poster. */
export const STEP_NUMBERS = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10] as const;
export type StepNumber = (typeof STEP_NUMBERS)[number];
/** The model as a picture on a clear ground, so it can lie on any poster. */
export const stepPicture = (step: number): string => `/steps/step-${String(step).padStart(2, '0')}.webp`;

const POSTERS = ['gold', 'ink', 'cream', 'bronze', 'umber'] as const;
/** Every one has its own solid colour; the five posters repeat. The classes live in styles/themes.css. */
export const posterOf = (step: number): string => `poster-${POSTERS[(step - 1) % POSTERS.length]}`;
