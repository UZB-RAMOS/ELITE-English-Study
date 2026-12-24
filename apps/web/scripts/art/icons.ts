import { circle, line, path, rect, star } from './draw.ts';

/** Icons on a ±110 box in one ink colour. `W` is cut out of it. */
const W = '#000';
const cap = (c: string) =>
  `${path('M0-78 112-26 0 26-112-26Z', c)}${path('M-64 14v44q30 30 64 30t64-30V14L0 44Z', c)}${line('M96-18v66', c, 9)}${circle(96, 60, 13, c)}${line('M0-26 60-8', W, 7)}`;
export const ICONS: Record<string, (ink: string) => string> = {
  'first-lesson': (c) =>
    `${path('M0-40q-50-30-104-8v96Q-50 26 0 60q50-34 104-12v-96Q50-70 0-40Z', c)}${line('M0-36v88', W, 9)}${line('M-78-14q32-8 56 6M-78 14q32-8 56 6M78-14q-32-8-56 6M78 14q-32-8-56 6', W, 7)}`,
  'ten-lessons': (c) =>
    [40, 0, -40].map((y, i) => `${rect(-90 + i * 10, y, 170 - i * 14, 34, c, 8)}${rect(-66 + i * 10, y + 8, 110 - i * 14, 8, W, 4)}`).join('') +
    star(0, -72, 30, c),
  'first-homework': (c) => `${rect(-70, -90, 140, 180, c, 14)}${line('M-40-46h80M-40-10h80', W, 10)}${line('M-34 42l22 22 44-48', W, 14)}`,
  'perfect-quiz': (c) =>
    `<circle r="92" fill="none" stroke="${c}" stroke-width="18"/><circle r="52" fill="none" stroke="${c}" stroke-width="16"/>${circle(0, 0, 20, c)}${line('M10-10 92-92M92-92v34M92-92H58', c, 12)}`,
  'first-words': (c) => `${path('M-100-70q0-20 20-20H80q20 0 20 20V30q0 20-20 20H-20l-44 44V50h-16q-20 0-20-20Z', c)}${line('M-62-46H62M-62-12H20', W, 13)}`,
  'word-collector': (c) =>
    `${path('M-90-20q0-80 90-80t90 80H-90Z', c)}${rect(-90, -10, 180, 100, c, 12)}${line('M-90-14H90', W, 10)}${rect(-20, -30, 40, 46, W, 8)}${circle(0, -8, 9, c)}`,
  'good-listener': (c) => `${line('M-80 30v-20q0-90 80-90t80 90v20', c, 18)}${rect(-100, 6, 46, 80, c, 22)}${rect(54, 6, 46, 80, c, 22)}`,
  'brave-voice': (c) => `${rect(-34, -100, 68, 126, c, 34)}${line('M-66-20q0 80 66 80t66-80M0 62v34M-36 98h72', c, 15)}`,
  writer: (c) => `${path('M-84 84l20-66L56-102l46 46L-18 64Z', c)}${line('M36-82l46 46M-62 24l40 40', W, 9)}${line('M10 94h84', c, 13)}`,
  'always-here': (c) =>
    `${rect(-92, -74, 184, 166, c, 18)}${line('M-50-100v40M50-100v40', c, 16)}${rect(-70, -24, 140, 94, W, 8)}${line('M-34 22l24 24 46-50', c, 14)}`,
  'streak-week': (c) =>
    `${path('M4-110q12 46 52 76t34 78q-12 60-90 60t-90-60q-8-44 26-80 6 26 22 30-4-70 46-104Z', c)}${path('M2 4q34 30 28 60-8 24-30 24t-30-24q-4-30 32-60Z', W)}`,
  'streak-month': (c) =>
    `${path('M-30-110q10 40 44 66t28 68q-10 50-76 50t-76-50q-6-38 22-68 6 22 18 26-2-60 40-92Z', c)}${path('M56-40q8 26 28 44t18 46q-8 34-50 34-18 0-30-8 30-30 22-66-2-28 12-50Z', c)}${path('M-34 4q28 24 22 48-6 18-24 18t-24-18q-2-24 26-48Z', W)}`,
  'twenty-tasks': (c) =>
    `${rect(-102, 40, 68, 50, c, 6)}${rect(-30, -6, 68, 96, c, 6)}${rect(42, -52, 68, 142, c, 6)}${star(76, -88, 26, c)}${line('M-86 66h36M-14 20h36M58-26h36', W, 9)}`,
  'all-sections': (c) => cap(c),
  'review-week': (c) =>
    `${rect(-60, -86, 130, 160, c, 14)}${rect(-86, -60, 130, 160, c, 14)}<rect x="-86" y="-60" width="130" height="160" rx="14" fill="none" stroke="${W}" stroke-width="7"/>${line('M-50 24q0-36 34-36t30 34M14-2v28h-28', W, 11)}`,
  'trio-ten': (c) =>
    `${circle(-58, 40, 42, c)}${circle(58, 40, 42, c)}${circle(0, -50, 42, c)}${line('M-74 40l12 12 20-24M42 40l12 12 20-24M-16-50l12 12 20-24', W, 9)}`,
  'first-win': (c) =>
    `${path('M-56-92H56v60q0 64-56 64t-56-64Z', c)}${line('M-58-74h-36q0 60 46 66M58-74h36q0 60-46 66M0 30v34', c, 13)}${rect(-46, 64, 92, 26, c, 8)}${star(0, -42, 26, W)}`,
  'ten-wins': (c) =>
    `${line('M-84 84 60-60M84 84-60-60', c, 20)}${path('M44-76 98-98 76-44ZM-44-76-98-98-76-44Z', c)}${line('M-88 44l44 44M88 44 44 88', c, 16)}${circle(0, 8, 18, W)}`,
  flawless: (c) => `${path('M0-104 92-36 56 88H-56L-92-36Z', c)}${line('M-92-36H92M0-104-36-36 0 88 36-36Z', W, 7)}`,
  'first-game': (c) =>
    `${path('M-60-50H60q44 0 48 72 2 54-28 54-22 0-38-30h-84q-16 30-38 30-30 0-28-54 4-72 48-72Z', c)}${line('M-52-16v44M-74 6h44', W, 12)}${circle(42, -8, 11, W)}${circle(66, 18, 11, W)}`,
  'ten-games': (c) =>
    `${rect(-96, -30, 110, 110, c, 18)}${rect(-10, -96, 106, 106, c, 18)}<rect x="-10" y="-96" width="106" height="106" rx="18" fill="none" stroke="${W}" stroke-width="7"/>${circle(-66, 0, 10, W)}${circle(-42, 26, 10, W)}${circle(-18, 50, 10, W)}${circle(18, -68, 10, W)}${circle(68, -18, 10, W)}`,
  'first-typing': (c) =>
    `${rect(-100, -50, 200, 116, c, 16)}${[-74, -36, 2, 40].map((x) => rect(x, -30, 26, 22, W, 5) + rect(x + 8, 0, 26, 22, W, 5)).join('')}${rect(-46, 30, 92, 18, W, 5)}`,
  'fast-fingers': (c) =>
    `${line('M-88 60a96 96 0 1 1 176 0', c, 20)}${line('M0 24 48-38', c, 16)}${circle(0, 26, 20, c)}${line('M-60 18h4M0-46v4M62 18h-4', c, 10)}`,
  'contest-entry': (c) =>
    `${path('M-76-96H76q8 78-20 108t-56 30-56-30-20-108Z', c)}${path('M-36 34l-24 70 34-12 16 26 10-50 10 50 16-26 34 12-24-70Z', c)}${star(0, -36, 38, W)}`,
  pencil: (c) => `${path('M-96 96l22-70L50-98q8-8 16 0l32 32q8 8 0 16L-26 74Z', c)}${line('M32-80l48 48M-70 30l40 40', W, 9)}${path('M-96 96l8-26 18 18Z', W)}`,
  book: (c) =>
    `${path('M0-62q-52-34-108-14v138q56-18 108 16 52-34 108-16V-76Q52-96 0-62Z', c)}${line('M0-54V66', W, 9)}${line('M-82-38q30-8 56 8M-82 0q30-8 56 8M82-38q-30-8-56 8M82 0q-30-8-56 8', W, 8)}`,
  lamp: (c) =>
    `${path('M0-104q72 0 72 70 0 38-28 62-10 10-10 26h-68q0-16-10-26-28-24-28-62 0-70 72-70Z', c)}${line('M-28 74h56M-18 98h36', c, 14)}${line('M-20 48v-44l20 18 20-18v44', W, 9)}`,
  cap: (c) => cap(c),
};

/** A height map: the icon is white on black. */
export const iconMask = (icon: string): string =>
  `<svg xmlns="http://www.w3.org/2000/svg" viewBox="-160 -160 320 320" width="1024" height="1024"><rect x="-160" y="-160" width="320" height="320" fill="#000"/>${ICONS[icon]!('#fff')}</svg>`;
