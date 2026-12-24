/** Fails when any theme breaks WCAG AA: 4.5:1 for text, 3:1 for control borders and the focus ring. */
import { readFileSync } from 'node:fs';
import path from 'node:path';

const css = readFileSync(path.resolve(import.meta.dirname, '../styles/themes.css'), 'utf8');
const luminance = (hex: string) => {
  const [r, g, b] = [1, 3, 5].map((i) => {
    const c = parseInt(hex.slice(i, i + 2), 16) / 255;
    return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  }) as [number, number, number];
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
};
const ratio = (a: string, b: string) => {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x) as [number, number];
  return (hi + 0.05) / (lo + 0.05);
};
const TEXT = ['text', 'text-muted', 'primary', 'accent', 'stamp', 'success', 'warning', 'danger', 'coin', 'xp', 'bolt'];
const SURFACES = ['bg', 'surface', 'surface-2'];
const pairs: [string, string, number][] = [
  ...TEXT.flatMap((t) => SURFACES.map((s): [string, string, number] => [t, s, 4.5])),
  ...['border-strong', 'focus-ring'].flatMap((t) => SURFACES.map((s): [string, string, number] => [t, s, 3])),
  ['primary-contrast', 'primary', 4.5],
  ['accent-contrast', 'accent', 4.5],
  ['danger-contrast', 'danger', 4.5],
  ['sun-contrast', 'sun', 4.5],
];
let failures = 0;
const themes = [...css.matchAll(/\[data-theme='(\w+)'\]\s*\{([^}]+)\}/g)];
if (themes.length !== 4) throw new Error(`Expected 4 themes, found ${themes.length}`);
const PAIR = /--([\w-]+):\s*light-dark\((#[0-9a-f]{6}), (#[0-9a-f]{6})\)/g;
const palettes = themes.flatMap(([, name, body]) =>
  ['light', 'dark'].map((mode, index) => ({
    name: `${name} ${mode}`,
    token: Object.fromEntries([...body!.matchAll(PAIR)].map((match) => [match[1]!, match[index + 2]!])),
  })),
);
for (const { name, token } of palettes) {
  let lowest = Infinity;
  for (const [front, back, min] of pairs) {
    if (!token[front] || !token[back]) throw new Error(`${name}: missing --${front} or --${back}`);
    const value = ratio(token[front], token[back]);
    lowest = Math.min(lowest, value / min);
    if (value < min) {
      failures += 1;
      console.error(`${name}: ${front} on ${back} is ${value.toFixed(2)}, needs ${min}`);
    }
  }
  console.log(`${name}: ${pairs.length} pairs, tightest at ${(lowest * 100).toFixed(0)}% of its minimum`);
}
/** Posters keep one ground in every theme. Text also lies on the pressed ground. */
const posters = [...css.matchAll(/\.(poster-\w+)\s*\{([^}]+)\}/g)];
if (posters.length !== 5) throw new Error(`Expected 5 posters, found ${posters.length}`);
for (const [, name, body] of posters) {
  const token = Object.fromEntries([...body!.matchAll(/--([\w-]+):\s*(#[0-9a-f]{6})/g)].map((match) => [match[1]!, match[2]!]));
  for (const [ground, min] of [
    ['tile', 4.5],
    ['tile-deep', 4.5],
  ] as const) {
    const value = ratio(token['on-tile']!, token[ground]!);
    if (value >= min) continue;
    failures += 1;
    console.error(`${name}: on-tile on ${ground} is ${value.toFixed(2)}, needs ${min}`);
  }
}
console.log(`${posters.length} posters checked`);
if (failures) process.exit(1);
