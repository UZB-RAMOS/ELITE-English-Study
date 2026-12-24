/** Every game is replayable: its randomness comes only from the number kept in `rng`. */
export interface Seeded {
  rng: number;
}
export const draw = (holder: Seeded): number => {
  holder.rng = (holder.rng + 0x6d2b79f5) | 0;
  let t = Math.imul(holder.rng ^ (holder.rng >>> 15), 1 | holder.rng);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return ((t ^ (t >>> 14)) >>> 0) / 4_294_967_296;
};
export const pickOne = <T>(items: readonly T[], holder: Seeded): T => items[Math.floor(draw(holder) * items.length)]!;
export const shuffled = <T>(items: readonly T[], holder: Seeded): T[] => {
  const result = [...items];
  for (let i = result.length - 1; i > 0; i -= 1) {
    const j = Math.floor(draw(holder) * (i + 1));
    [result[i], result[j]] = [result[j]!, result[i]!];
  }
  return result;
};
