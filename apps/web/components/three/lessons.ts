import { ExtrudeGeometry, type Group, Shape } from 'three';
import { type Ink, type Model, type Point, radians } from './kit';

/** A part of a model that moves on its own. `idle` gets the seconds since the model arrived and a group that nobody else touches. */
export interface Piece {
  build: (m: Model) => void;
  at?: Point;
  /** Degrees around x, y and z. */
  turn?: Point;
  idle?: (group: Group, time: number) => void;
}
const { sin, cos, PI, max, min } = Math;
/** 0 to 1 and back with a rest at both ends, once in `period` seconds. */
const pulse = (time: number, period: number, share = 0.3) => {
  const at = (time % period) / period;
  return at < share ? sin((at / share) * PI) ** 2 : 0;
};
const float =
  (speed: number, height: number, shift = 0) =>
  (group: Group, time: number) =>
    void (group.position.y = sin(time * speed + shift) * height);

/* 1. Letters: three toy blocks. */
const block = (m: Model, char: string, body: Ink, frame: Ink, letter: Ink) => {
  m.box([1.86, 1.86, 1.86], [0, 0, 0], body, { round: 0.17 });
  const face = (at: Point, turn: Point) => {
    m.box([1.42, 1.42, 0.05], at.map((v) => v * 0.925) as unknown as Point, frame, { round: 0.024, turn });
    m.word(char, 0.98, 0.1, at.map((v) => v * 0.97) as unknown as Point, letter, { turn });
  };
  face([0, 0, 1], [0, 0, 0]);
  face([1, 0, 0], [0, 90, 0]);
  face([0, 0, -1], [0, 180, 0]);
  face([-1, 0, 0], [0, -90, 0]);
  face([0, 1, 0], [-90, 0, 0]);
};
const letters: Piece[] = [
  { at: [-1.16, -1.1, 0], turn: [0, 24, 0], build: (m) => block(m, 'A', 'ivory', 'shade', 'dark') },
  { at: [1.12, -1.1, 0.15], turn: [0, -20, 0], build: (m) => block(m, 'B', 'dark', 'deep', 'gold') },
  {
    at: [0.02, 0.98, 0.05],
    turn: [0, 6, 0],
    build: (m) => block(m, 'C', 'gold', 'ivory', 'dark'),
    idle: (group, time) => {
      const hop = pulse(time, 4.2);
      group.position.y = hop * 0.45;
      group.rotation.y = min(1, (time % 4.2) / 1.26) * (PI / 2);
    },
  },
];

/* 2. Words: a fan of flashcards. */
const CARDS: [text: string, body: Ink, ink: Ink][] = [
  ['tea', 'deep', 'ivory'],
  ['cat', 'ivory', 'dark'],
  ['Hi!', 'gold', 'dark'],
];
const words: Piece[] = CARDS.map(([text, body, ink], index) => {
  const angle = -29 + index * 28;
  const reach = 3.1;
  // The next card covers the right side of this one.
  const free = index < CARDS.length - 1 ? -0.24 : 0;
  return {
    at: [sin(radians(angle)) * reach, cos(radians(angle)) * reach - 2.9, index * 0.26 - 0.5],
    turn: [0, 0, -angle],
    build: (m) => {
      m.box([2.15, 3, 0.09], [0, 0, 0], body, { round: 0.045 });
      m.word(text, 0.54, 0.07, [free, 0.5, 0.07], ink);
      m.box([1.2, 0.09, 0.03], [free, -0.4, 0.06], ink === 'dark' ? 'dark' : 'ivory', { round: 0.014 });
      m.box([0.72, 0.09, 0.03], [free, -0.68, 0.06], ink === 'dark' ? 'dark' : 'ivory', { round: 0.014 });
    },
    idle: (group, time) => {
      const lift = pulse(time + 6.4 - index * 1.6, 6.4, 0.25);
      group.position.set(0, lift * 0.55, lift * 0.35);
      group.rotation.x = lift * -0.18;
    },
  };
});

/* 3. Listening: headphones with the sound between them. */
const cup = (m: Model, side: 1 | -1) => {
  const turn: Point = [0, 0, side * -90];
  m.lathe(
    [
      [0, 0.62],
      [0.62, 0.6],
      [0.88, 0.46],
      [0.98, 0.2],
      [0.98, 0],
      [0, 0],
    ],
    [side * 1.72, -0.62, 0],
    'ivory',
    { turn },
  );
  m.ring(0.6, 0.055, [side * 2.33, -0.62, 0], 'gold', { turn: [0, 90, 0] });
  m.ring(0.98, 0.06, [side * 1.72, -0.62, 0], 'gold', { turn: [0, 90, 0] });
  m.ring(0.68, 0.29, [side * 1.52, -0.62, 0], 'dark', { turn: [0, 90, 0] });
  m.box([0.16, 1, 0.42], [side * 1.92, 0.42, 0], 'gold', { round: 0.07 });
};
const listening: Piece[] = [
  {
    at: [0, -0.1, 0],
    build: (m) => {
      m.ring(1.92, 0.13, [0, 0.7, 0], 'gold', { arc: 180 }).ring(1.86, 0.2, [0, 0.7, 0], 'dark', { arc: 104, turn: [0, 0, 38] });
      cup(m, 1);
      cup(m, -1);
    },
    idle: float(1.5, 0.08),
  },
  ...[-0.72, -0.36, 0, 0.36, 0.72].map((x, index): Piece => ({
    at: [x, -0.62, 0.1],
    build: (m) => m.box([0.2, 1.7, 0.2], [0, 0, 0], index % 2 ? 'ivory' : 'accent', { round: 0.09 }),
    idle: (group, time) => void (group.scale.y = 0.34 + 0.6 * Math.abs(sin(time * (2.1 + index * 0.37) + index * 1.3))),
  })),
];

/* 4. Speaking: a stage microphone. */
const speaking: Piece[] = [
  {
    at: [-0.25, -0.35, 0],
    turn: [0, 0, 20],
    build: (m) => {
      m.ball(0.96, [0, 1.62, 0], 'dark', [1, 1.12, 1]);
      for (const [height, radius] of [
        [-0.5, 0.86],
        [-0.17, 0.965],
        [0.17, 0.965],
        [0.5, 0.86],
        [0.8, 0.64],
      ] as const)
        m.ring(radius, 0.028, [0, 1.62 + height, 0], 'gold', { turn: [90, 0, 0] });
      for (const turn of [0, 45, 90, 135]) m.add(ringOf(0.985), 'gold', [0, 1.62, 0], [0, turn, 0]);
      m.column(0.76, 0.68, 0.36, [0, 0.62, 0], 'gold').column(0.62, 0.4, 2.9, [0, -0.95, 0], 'ivory');
      m.box([0.2, 0.52, 0.12], [0, -0.15, 0.56], 'gold', { round: 0.05, turn: [4, 0, 0] });
      m.column(0.42, 0.36, 0.24, [0, -2.48, 0], 'gold');
    },
    idle: (group, time) => void (group.rotation.z = sin(time * 1.1) * 0.05),
  },
  ...[1.45, 1.9, 2.35].map((radius, index): Piece => ({
    at: [-0.72, 1.05, 0],
    build: (m) => m.ring(radius, 0.075, [0, 0, 0], 'accent', { arc: 62, turn: [0, 0, -34] }),
    idle: (group, time) => {
      const wave = max(0.02, sin(time * 3 - index * 0.8) * 0.5 + 0.62);
      group.scale.set(0.94 + wave * 0.07, 0.94 + wave * 0.07, wave);
    },
  })),
];
function ringOf(radius: number) {
  const shape = new Shape();
  shape.absarc(0, 0, radius + 0.025, 0, PI * 2);
  const hole = new Shape();
  hole.absarc(0, 0, radius - 0.025, 0, PI * 2);
  shape.holes.push(hole);
  return new ExtrudeGeometry(shape, { depth: 0.045, bevelEnabled: false, curveSegments: 40 }).translate(0, 0, -0.0225).scale(1, 1.12, 1);
}

/* 5. Reading: an open book whose page turns. The hero scene uses the same book. */
const leaf = (side: 1 | -1, thin: boolean) => {
  const [low, shape] = [thin ? -0.02 : -0.4, new Shape()];
  const at = (x: number, y: number) => [x * side, y] as const;
  shape.moveTo(0, 0);
  shape.bezierCurveTo(...at(0.18, 0.44), ...at(0.7, 0.5), ...at(1.12, 0.4));
  shape.bezierCurveTo(...at(1.5, 0.3), ...at(1.9, 0.27), ...at(2.24, 0.29));
  if (thin) {
    shape.lineTo(...at(2.24, 0.29 + low));
    shape.bezierCurveTo(...at(1.9, 0.27 + low), ...at(1.5, 0.3 + low), ...at(1.12, 0.4 + low));
    shape.bezierCurveTo(...at(0.7, 0.5 + low), ...at(0.2, 0.42), ...at(0.03, 0));
  } else shape.lineTo(...at(2.24, 0.03)).lineTo(0, 0);
  return shape;
};
const LINES = [-1.12, -0.84, -0.56, -0.28, 0, 0.28, 0.56, 0.84];
const printed = (m: Model, side: 1 | -1) => {
  m.word(side < 0 ? 'Aa' : 'Bb', 0.34, 0.02, [side * 0.98, 0.45, -1.12], 'dark', { turn: [-90, 0, 0], bevel: 0 });
  for (const [index, z] of LINES.entries())
    if (index > 0)
      m.box([index % 3 === 2 ? 0.72 : 1.02, 0.02, 0.07], [side * (index % 3 === 2 ? 1.3 : 1.45), 0.352 + (index % 3 === 2 ? 0.02 : 0), z + 0.1], 'shade', {
        round: 0.009,
        turn: [0, 0, side * -8],
      });
};
export const openPages = (m: Model) => {
  for (const side of [1, -1] as const) {
    m.box([2.42, 0.12, 3.14], [side * 1.22, -0.06, 0], 'dark', { round: 0.05 });
    m.box([2.3, 0.04, 3.2], [side * 1.24, -0.01, 0], 'gold', { round: 0.018 });
    m.cut(leaf(side, false), 2.86, [0, 0.01, 0], 'ivory', { bevel: 0 });
    printed(m, side);
  }
  m.column(0.13, 0.13, 3.14, [0, -0.05, 0], 'dark', { turn: [90, 0, 0] });
  m.box([0.24, 0.02, 0.9], [0.1, 0.02, 1.7], 'accent', { round: 0.009 });
};
export const turningPage: Piece = {
  build: (m) => m.cut(leaf(1, true), 2.8, [0, 0.03, 0], 'ivory', { bevel: 0 }),
  idle: (group, time) => {
    const at = min(1, (time % 5) / 1.6);
    const eased = at * at * (3 - 2 * at);
    group.rotation.z = eased * PI * 0.985;
    group.scale.y = 1 - 2 * eased;
  },
};
const reading: Piece[] = [
  {
    at: [0, -0.35, 0],
    turn: [48, 0, 0],
    build: openPages,
  },
  { ...turningPage, at: [0, -0.35, 0], turn: [48, 0, 0] },
];

/* 6. Writing: a notebook and a pencil that writes. */
const writing: Piece[] = [
  {
    at: [-0.2, 0, -0.2],
    turn: [-8, 0, 4],
    build: (m) => {
      m.box([3.2, 4, 0.12], [0, 0, -0.14], 'dark', { round: 0.055 }).box([3.04, 3.84, 0.2], [0.04, 0, 0], 'ivory', { round: 0.06 });
      for (let i = 0; i < 9; i += 1) m.ring(0.19, 0.042, [-1.5, 1.6 - i * 0.4, 0], 'gold', { turn: [90, 0, 0] });
      m.word('Hello', 0.56, 0.04, [0.12, 1.12, 0.12], 'dark');
      for (let i = 0; i < 5; i += 1) m.box([2.2, 0.045, 0.02], [0.18, 0.5 - i * 0.5, 0.11], 'shade', { round: 0.009 });
    },
    idle: float(1.2, 0.05),
  },
  {
    at: [0.25, -0.05, 0.12],
    turn: [24, 0, -34],
    build: (m) => {
      m.column(0.05, 0.005, 0.14, [0, 0.07, 0], 'dark', { sides: 12 }).column(0.21, 0.05, 0.46, [0, 0.37, 0], 'ivory', { sides: 6 });
      m.column(0.21, 0.21, 2.1, [0, 1.65, 0], 'gold', { sides: 6 }).column(0.215, 0.215, 0.24, [0, 2.82, 0], 'ivory', { sides: 24 });
      m.column(0.19, 0.2, 0.3, [0, 3.08, 0], 'accent', { sides: 24 });
    },
    idle: (group, time) => {
      const line = (time % 3.4) / 3.4;
      const x = line < 0.8 ? line / 0.8 : 1 - (line - 0.8) / 0.2;
      // The group is turned, so a step along the line of the paper is a step along both of its own axes.
      const along = (x - 0.5) * 1.7;
      const up = sin(time * 13) * 0.05 * (line < 0.8 ? 1 : 0) + (line < 0.8 ? 0 : sin(((line - 0.8) / 0.2) * PI) * 0.18);
      const turn = radians(34);
      group.position.set(along * cos(turn) - up * sin(turn), along * sin(turn) + up * cos(turn), 0);
    },
  },
];

/* 7. Grammar: four pieces of a puzzle that only fit in one way. */
const SIDE = 1.78;
/** -1 is a hole, 1 is a knob and 0 a straight side; top, right, bottom, left. */
const jigsaw = (edges: readonly [number, number, number, number]): Shape => {
  const half = SIDE / 2;
  const corners = [
    [-half, half, 0],
    [half, half, -90],
    [half, -half, 180],
    [-half, -half, 90],
  ] as const;
  const shape = new Shape();
  shape.moveTo(-half, half);
  for (const [index, [x, y, turn]] of corners.entries()) {
    const put = (along: number, out: number) => {
      const a = radians(turn);
      shape.lineTo(x + along * cos(a) - out * sin(a), y + along * sin(a) + out * cos(a));
    };
    const way = edges[index]!;
    if (way)
      for (let i = 0; i <= 16; i += 1) {
        const angle = radians(-130 + (i / 16) * 260);
        put(half + sin(angle) * 0.26, way * (0.17 + cos(angle) * 0.26));
      }
    put(SIDE, 0);
  }
  return shape;
};
const PUZZLE: [text: string, edges: readonly [number, number, number, number], body: Ink, ink: Ink, x: number, y: number][] = [
  ['I', [0, 1, -1, 0], 'gold', 'dark', -1, 1],
  ['am', [0, 0, 1, -1], 'ivory', 'dark', 1, 1],
  ['you', [1, -1, 0, 0], 'ivory', 'dark', -1, -1],
  ['are', [-1, 0, 0, 1], 'gold', 'dark', 1, -1],
];
const grammar: Piece[] = PUZZLE.map(([text, edges, body, ink, x, y]) => ({
  at: [(x * (SIDE + 0.09)) / 2, (y * (SIDE + 0.09)) / 2, 0],
  build: (m) => {
    m.cut(jigsaw(edges), 0.34, [0, 0, 0], body, { bevel: 0.035 });
    m.word(text, 0.5, 0.08, [0, y > 0 ? 0.05 : -0.05, 0.24], ink);
  },
  idle: (group, time) => {
    const apart = pulse(time + 1.2, 5, 0.42);
    group.position.set(x * apart * 0.4, y * apart * 0.4, apart * (x === y ? 0.5 : -0.3));
    group.rotation.z = apart * x * y * -0.16;
  },
}));

/* 8. Conversation: somebody writes, somebody answers. */
const bubble = (width: number, height: number, side: 1 | -1): Shape => {
  const [x, y, r] = [width / 2, height / 2, 0.46];
  const shape = new Shape();
  const at = (px: number, py: number) => [px * side, py] as const;
  shape.moveTo(...at(-x + r, y));
  shape.lineTo(...at(x - r, y));
  shape.quadraticCurveTo(...at(x, y), ...at(x, y - r));
  shape.lineTo(...at(x, -y + r));
  shape.quadraticCurveTo(...at(x, -y), ...at(x - r, -y));
  shape.lineTo(...at(-x + 1.15, -y));
  shape.lineTo(...at(-x + 0.32, -y - 0.6));
  shape.lineTo(...at(-x + 0.5, -y + 0.02));
  shape.quadraticCurveTo(...at(-x, -y), ...at(-x, -y + r));
  shape.lineTo(...at(-x, y - r));
  shape.quadraticCurveTo(...at(-x, y), ...at(-x + r, y));
  return shape;
};
const conversation: Piece[] = [
  { at: [-0.55, 0.95, -0.25], build: (m) => m.cut(bubble(3.5, 2, 1), 0.4, [0, 0, 0], 'gold', { bevel: 0.07 }), idle: float(1.3, 0.09) },
  ...[-0.85, 0, 0.85].map((x, index): Piece => ({
    at: [-0.55 + x, 0.95, 0.05],
    build: (m) => m.ball(0.24, [0, 0, 0], 'dark'),
    idle: (group, time) => void (group.position.y = sin(time * 1.3) * 0.09 + max(0, sin(time * 4.2 - index * 0.75)) * 0.3),
  })),
  {
    at: [0.75, -1.05, 0.45],
    build: (m) => m.cut(bubble(2.9, 1.65, -1), 0.4, [0, 0, 0], 'ivory', { bevel: 0.07 }).word('Yes!', 0.72, 0.1, [0, 0, 0.32], 'dark'),
    idle: float(1.3, 0.09, 2),
  },
];

/* 9. Exam: every answer gets its tick. */
const ROWS = [0.78, -0.12, -1.02];
const exam: Piece[] = [
  {
    at: [-0.2, 0, -0.1],
    turn: [-6, 0, 3],
    build: (m) => {
      m.box([3.2, 4.2, 0.18], [0, 0, -0.1], 'dark', { round: 0.085 }).box([2.76, 3.6, 0.06], [0, -0.14, 0.03], 'ivory', { round: 0.028 });
      m.box([1.3, 0.42, 0.26], [0, 1.84, 0.06], 'gold', { round: 0.11 }).ring(0.24, 0.07, [0, 2.12, 0.06], 'gold');
      for (const y of ROWS) {
        m.box([0.56, 0.56, 0.05], [-0.86, y, 0.08], 'shade', { round: 0.024 });
        m.box([1.36, 0.11, 0.04], [0.36, y + 0.13, 0.08], 'shade', { round: 0.018 }).box([0.92, 0.11, 0.04], [0.14, y - 0.15, 0.08], 'shade', { round: 0.018 });
      }
    },
  },
  ...ROWS.map((y, index): Piece => ({
    at: [-1.06 - y * 0.05, y - 0.05, 0.1],
    turn: [-6, 0, 3],
    build: (m) =>
      m.tube(
        [
          [-0.2, 0.05, 0],
          [-0.05, -0.14, 0],
          [0.34, 0.36, 0],
        ],
        0.075,
        'gold',
        24,
      ),
    idle: (group, time) => {
      const at = (time % 6) - 0.5 - index * 0.7;
      const size = at < 0 ? 0.001 : at > 5 - index * 0.7 ? 1 : min(1, at * 3.4) * (1 + 0.35 * max(0, 1 - at * 2.2));
      group.scale.setScalar(size);
    },
  })),
  {
    at: [1.42, -1.42, 0.62],
    build: (m) =>
      m
        .column(0.86, 0.86, 0.2, [0, 0, 0], 'gold', { turn: [90, 0, 0] })
        .ring(0.8, 0.06, [0, 0, 0.1], 'ivory')
        .word('A+', 0.62, 0.08, [0.02, 0, 0.14], 'dark'),
    idle: (group, time) => {
      group.rotation.y = sin(time * 1.4) * 0.42;
      group.position.y = sin(time * 1.1) * 0.06;
    },
  },
];

/* 10. Graduation: the cap and the diploma. */
const graduation: Piece[] = [
  {
    at: [0, 0.55, 0],
    turn: [8, 0, 0],
    build: (m) => {
      m.column(1.2, 1.3, 1, [0, -0.35, 0], 'dark').ring(1.3, 0.06, [0, -0.85, 0], 'gold', { turn: [90, 0, 0] });
      m.box([3.5, 0.1, 3.5], [0, 0.22, 0], 'gold', { round: 0.045, turn: [0, 45, 0] }).box([3.38, 0.14, 3.38], [0, 0.31, 0], 'dark', {
        round: 0.06,
        turn: [0, 45, 0],
      });
      m.ball(0.17, [0, 0.42, 0], 'gold', [1, 0.6, 1]);
      m.tube(
        [
          [0, 0.45, 0],
          [0.7, 0.43, 0.55],
          [1.3, 0.42, 1.05],
          [1.46, 0.3, 1.18],
        ],
        0.045,
        'gold',
      );
    },
    idle: (group, time) => {
      group.position.y = sin(time * 1.2) * 0.1;
      group.rotation.z = sin(time * 0.9) * 0.05;
    },
  },
  {
    at: [1.46, 0.72, 1.12],
    build: (m) =>
      m.column(0.045, 0.045, 0.6, [0, -0.3, 0], 'gold').ball(0.13, [0, -0.62, 0], 'gold').column(0.1, 0.24, 0.62, [0, -0.98, 0], 'accent', { sides: 18 }),
    idle: (group, time) => {
      group.position.y = sin(time * 1.2) * 0.1;
      group.rotation.set(sin(time * 1.7) * 0.12, 0, sin(time * 1.4 + 1) * 0.24);
    },
  },
  {
    at: [-0.25, -1.62, 0.95],
    turn: [0, 14, -7],
    build: (m) => {
      const turn: Point = [0, 0, 90];
      m.column(0.38, 0.38, 3, [0, 0, 0], 'ivory', { turn })
        .ring(0.38, 0.035, [1.5, 0, 0], 'shade', { turn: [0, 90, 0] })
        .ring(0.38, 0.035, [-1.5, 0, 0], 'shade', { turn: [0, 90, 0] });
      m.ring(0.2, 0.035, [1.5, 0, 0], 'shade', { turn: [0, 90, 0] })
        .column(0.415, 0.415, 0.36, [0, 0, 0], 'gold', { turn })
        .ball(0.2, [0, 0, 0.42], 'gold', [1, 1, 0.5]);
      m.box([0.16, 0.7, 0.05], [-0.14, -0.4, 0.42], 'gold', { round: 0.02, turn: [0, 0, -16] }).box([0.16, 0.7, 0.05], [0.14, -0.4, 0.42], 'gold', {
        round: 0.02,
        turn: [0, 0, 16],
      });
    },
    idle: float(1.2, 0.07, 1.6),
  },
];

/** In the order of the ten steps of the course. */
export const LESSON_MODELS: readonly Piece[][] = [letters, words, listening, speaking, reading, writing, grammar, conversation, exam, graduation];
