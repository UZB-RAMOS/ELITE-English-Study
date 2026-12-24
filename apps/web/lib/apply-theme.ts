import type { Mode, Theme } from './preferences';

/** Themes are pure CSS variables, so changing one attribute restyles the page without a reload. */
export const applyTheme = (theme: Theme): void => {
  document.documentElement.dataset.theme = theme;
};

export const applyMode = (mode: Mode): void => {
  document.documentElement.dataset.mode = mode;
};

export const applyMotion = (reduce: boolean): void => {
  document.documentElement.dataset.motion = reduce ? 'reduce' : 'full';
};
