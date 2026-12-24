/** Names of the looks, without any server code, so that both sides can read them. */
export const THEMES = ['ELITE', 'ESKI', 'PIXEL', 'NEON'] as const;
export type Theme = (typeof THEMES)[number];
export const MODES = ['SYSTEM', 'LIGHT', 'DARK'] as const;
export type Mode = (typeof MODES)[number];
