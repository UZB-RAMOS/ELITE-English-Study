import { Shape, ShapeUtils, type Vector2 } from 'three';

export interface Solid {
  shape: Shape;
  points: Vector2[];
}
/** Reads an outline with absolute numbers: M, L, Q, C and Z. `map` moves a pair of numbers of the drawing to a point of the model. */
const contours = (outline: string, map: (x: number, y: number) => readonly [number, number]): Shape[] =>
  outline
    .split('M')
    .slice(1)
    .map((part) => {
      const shape = new Shape();
      const [start, ...rest] = part.match(/[LQC]?[^LQCZ]+/g)!;
      const read = (text: string) => {
        const raw = (text.match(/-?\d+/g) ?? []).map(Number);
        const points: (readonly [number, number])[] = [];
        for (let i = 0; i < raw.length; i += 2) points.push(map(raw[i]!, raw[i + 1]!));
        return points;
      };
      const [first, ...more] = read(start!);
      shape.moveTo(...first!);
      for (const point of more) shape.lineTo(...point);
      for (const step of rest) {
        const points = read(step);
        if (step.startsWith('L')) for (const point of points) shape.lineTo(...point);
        else if (step.startsWith('Q')) for (let i = 0; i < points.length; i += 2) shape.quadraticCurveTo(...points[i]!, ...points[i + 1]!);
        else for (let i = 0; i < points.length; i += 3) shape.bezierCurveTo(...points[i]!, ...points[i + 1]!, ...points[i + 2]!);
      }
      return shape;
    });
const holds = (outline: Vector2[], { x, y }: Vector2) => {
  let inside = false;
  for (let i = 0, j = outline.length - 1; i < outline.length; j = i++) {
    const [a, b] = [outline[i]!, outline[j]!];
    if (a.y > y !== b.y > y && x < ((b.x - a.x) * (y - a.y)) / (b.y - a.y) + a.x) inside = !inside;
  }
  return inside;
};
/** An outline inside an odd number of others is a hole of the smallest one around it, the even-odd rule of the drawing. */
export const solidsOf = (outline: string, map: (x: number, y: number) => readonly [number, number]): Solid[] => {
  const parts = contours(outline, map)
    .map((shape) => {
      const points = shape.getPoints(3);
      return { shape, points, area: Math.abs(ShapeUtils.area(points)) };
    })
    .sort((a, b) => a.area - b.area);
  return parts.filter((part, index) => {
    const around = parts.slice(index + 1).filter((other) => holds(other.points, part.points[0]!));
    if (around.length % 2 === 0) return true;
    around[0]!.shape.holes.push(part.shape);
    return false;
  });
};
