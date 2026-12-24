import type { CSSProperties, ReactNode } from 'react';

export type Side = 'left' | 'right' | 'top' | 'bottom';
const SIDES: Record<Side, [x: number, y: number]> = { left: [-1, 0], right: [1, 0], top: [0, -1], bottom: [0, 1] };

/** Which side a part comes from and which turn it takes. Goes on an element with the class `enter` inside a stage. */
export const from = (side: Side, beat = 0): CSSProperties =>
  ({ '--x': SIDES[side][0], '--y': SIDES[side][1], ...(beat ? { '--beat': beat } : {}) }) as CSSProperties;

/** The first word arrives from the left, the last from the right, those between them from below and above in turn. */
const sideOf = (index: number, count: number): Side =>
  index === 0 ? 'left' : index === count - 1 ? 'right' : (['top', 'bottom', 'right'] as const)[(index - 1) % 3]!;

/** A line whose words fly in one by one. For screen readers and for copying it stays plain text. */
export function Words({ text, beat = 0 }: { text: string; beat?: number }): ReactNode {
  const words = text.split(' ');
  return words.map((word, index) => (
    <span key={index}>
      <span className="enter enter-far inline-block" style={from(sideOf(index, words.length), beat + index)}>
        {word}
      </span>
      {index < words.length - 1 && ' '}
    </span>
  ));
}
