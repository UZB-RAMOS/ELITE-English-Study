import {
  type BufferGeometry,
  CatmullRomCurve3,
  CylinderGeometry,
  Euler,
  ExtrudeGeometry,
  Group,
  LatheGeometry,
  Mesh,
  type MeshStandardMaterial,
  Shape,
  SphereGeometry,
  TorusGeometry,
  TubeGeometry,
  Vector2,
  Vector3,
} from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { CAP_HEIGHT, LETTERS } from './letters';
import { solidsOf } from './outline';

/** What a part is made of. The materials live in studio.ts. */
export type Ink = 'ivory' | 'shade' | 'gold' | 'dark' | 'accent' | 'deep';
export type Point = readonly [x: number, y: number, z: number];
interface Turned {
  /** Degrees around x, y and z. */
  turn?: Point;
}
export const radians = (degrees: number) => (degrees * Math.PI) / 180;

/** One word as a flat drawing: every letter gets its place. Returns the letters around the middle of the word, `size` is the height of a capital. */
export const lettersOf = (text: string, size: number): { char: string; x: number; width: number }[] => {
  const scale = size / CAP_HEIGHT;
  let x = 0;
  const row = [...text].map((char) => {
    const width = (LETTERS[char]?.[0] ?? 320) * scale;
    const item = { char, x: x + width / 2, width };
    x += width;
    return item;
  });
  return row.map((item) => ({ ...item, x: item.x - x / 2 }));
};
/** A letter as a solid piece, centred on its own width and on the height of a capital. */
export const letterGeometry = (char: string, size: number, depth: number, bevel = 0.03): BufferGeometry | null => {
  const [width, outline] = LETTERS[char] ?? [0, ''];
  if (!outline) return null;
  const scale = size / CAP_HEIGHT;
  const parts = solidsOf(outline, (x, y) => [(x - width / 2) * scale, (y - CAP_HEIGHT / 2) * scale]).map(({ shape }) =>
    new ExtrudeGeometry(shape, {
      depth,
      curveSegments: 6,
      bevelEnabled: bevel > 0,
      bevelThickness: bevel,
      bevelSize: bevel * 0.5,
      bevelSegments: 2,
    }).translate(0, 0, -depth / 2),
  );
  return parts.length ? mergeGeometries(parts) : null;
};

/** Pieces are added one by one and merged by material, so a whole model costs a handful of draw calls. */
export class Model {
  private readonly parts = new Map<Ink, BufferGeometry[]>();

  add(geometry: BufferGeometry, ink: Ink, at: Point = [0, 0, 0], turn?: Point): this {
    const flat = geometry.index ? geometry.toNonIndexed() : geometry;
    flat.deleteAttribute('uv');
    if (turn) flat.applyQuaternion(new Mesh().quaternion.setFromEuler(new Euler(...(turn.map(radians) as [number, number, number]))));
    flat.translate(...at);
    this.parts.set(ink, [...(this.parts.get(ink) ?? []), flat]);
    return this;
  }
  /** A block with soft edges. `at` is its middle, as everywhere in this class. */
  box(size: Point, at: Point, ink: Ink = 'ivory', { round = 0.05, turn }: Turned & { round?: number } = {}): this {
    return this.add(new RoundedBoxGeometry(...size, 2, Math.min(round, Math.min(...size) * 0.49)), ink, at, turn);
  }
  /** `top` and `bottom` are radii. Stands along y until it is turned. */
  column(top: number, bottom: number, height: number, at: Point, ink: Ink = 'ivory', { sides = 40, turn }: Turned & { sides?: number } = {}): this {
    return this.add(new CylinderGeometry(top, bottom, height, sides), ink, at, turn);
  }
  /** A turned shape: pairs of radius and height from the bottom up. */
  lathe(profile: readonly (readonly [number, number])[], at: Point, ink: Ink = 'ivory', { sides = 48, turn }: Turned & { sides?: number } = {}): this {
    const line = profile.map(([radius, height]) => new Vector2(radius, height));
    return this.add(new LatheGeometry(line, sides), ink, at, turn);
  }
  ball(radius: number, at: Point, ink: Ink = 'ivory', stretch: Point = [1, 1, 1]): this {
    return this.add(new SphereGeometry(radius, 32, 20).scale(...stretch), ink, at);
  }
  ring(radius: number, tube: number, at: Point, ink: Ink = 'gold', { arc = 360, turn }: Turned & { arc?: number } = {}): this {
    return this.add(new TorusGeometry(radius, tube, 14, 64, radians(arc)), ink, at, turn);
  }
  /** A round bar that follows several points in a smooth line. */
  tube(points: readonly Point[], radius: number, ink: Ink = 'gold', steps = 48): this {
    const line = new CatmullRomCurve3(points.map((point) => new Vector3(...point)));
    this.add(new TubeGeometry(line, steps, radius, 12), ink);
    for (const end of [points[0]!, points.at(-1)!]) this.ball(radius, end, ink);
    return this;
  }
  /** A drawing in the x/y plane, pulled out along z and centred there. */
  cut(shape: Shape, depth: number, at: Point, ink: Ink = 'ivory', { bevel = 0.04, turn }: Turned & { bevel?: number } = {}): this {
    const options = { depth, curveSegments: 14, bevelEnabled: bevel > 0, bevelThickness: bevel, bevelSize: bevel, bevelSegments: 3 };
    return this.add(new ExtrudeGeometry(shape, options).translate(0, 0, -depth / 2), ink, at, turn);
  }
  /** A word whose middle lies at `at`. */
  word(text: string, size: number, depth: number, at: Point, ink: Ink = 'gold', { turn, bevel = 0.02 }: Turned & { bevel?: number } = {}): this {
    const pieces = lettersOf(text, size).flatMap(({ char, x }) => letterGeometry(char, size, depth, bevel)?.translate(x, 0, 0) ?? []);
    return pieces.length ? this.add(mergeGeometries(pieces), ink, at, turn) : this;
  }
  build(materials: Record<Ink, MeshStandardMaterial>): Group {
    const group = new Group();
    for (const [ink, list] of this.parts) {
      const mesh = new Mesh(mergeGeometries(list), materials[ink]);
      mesh.castShadow = true;
      mesh.receiveShadow = true;
      group.add(mesh);
    }
    return group;
  }
}

export const release = (group: Group) =>
  group.traverse((item) => {
    if (item instanceof Mesh) item.geometry.dispose();
  });
