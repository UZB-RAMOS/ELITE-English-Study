import { DirectionalLight, ExtrudeGeometry, Group, Mesh, MeshStandardMaterial } from 'three';
import { EMBLEM } from './emblem-shape';
import { solidsOf } from './outline';
import { openRuntime, type Canvas, type SceneOptions, type Stage } from './runtime';
import { studioLight } from './studio';

const HALF = 1500;
const SIZE = 3;
/** The letter stands out of the frame. */
const [DEPTH, LETTER_DEPTH] = [0.3, 0.62];

/** The school emblem as a piece of gold. It sways from the angle of its picture; a push spins it. */
export const openEmblem = (canvas: Canvas, options: SceneOptions): Stage => {
  const { motion } = options;
  const piece = new Group();
  let [spin, speed] = [0, 0];

  const runtime = openRuntime(canvas, options, {
    fov: 24,
    reach: 3.35,
    move: (step, clock) => {
      spin += speed * step;
      speed *= Math.exp(-step * 1.6);
      // Comes back to its face by itself.
      if (motion) spin -= Math.sin(spin) * step * 0.9;
      piece.rotation.set(motion ? Math.sin(clock * 0.45 + 1.03) * 0.14 : 0.12, (motion ? Math.sin(clock * 0.62 - 0.744) * 0.62 : -0.42) + spin, 0);
      camera.position.set(0, 0, runtime.distance());
      camera.lookAt(0, 0, 0);
      return Math.abs(speed) > 0.01;
    },
  });
  const { scene, camera, renderer } = runtime;

  const light = studioLight(renderer);
  const gold = new MeshStandardMaterial({ color: '#ebbd7a', metalness: 1, roughness: 0.27, envMap: light, envMapIntensity: 1.5 });
  for (const { shape, points } of solidsOf(EMBLEM, (x, y) => [((x - HALF) / HALF) * SIZE, ((HALF - y) / HALF) * SIZE])) {
    const tall = points.reduce(([low, high], { y }) => [Math.min(low!, y), Math.max(high!, y)], [9, -9]);
    const height = tall[1]! - tall[0]!;
    const depth = height > 1.8 && height < 3 ? LETTER_DEPTH : DEPTH;
    const geometry = new ExtrudeGeometry(shape, { depth, curveSegments: 4, bevelThickness: 0.035, bevelSize: 0.012, bevelSegments: 2 });
    geometry.translate(0, 0, -depth / 2);
    // Flat faces mirror one single point. A slight dome in the normals lets the lamps glide over the whole piece.
    const [at, normal] = [geometry.getAttribute('position'), geometry.getAttribute('normal')];
    for (let i = 0; i < at.count; i++) {
      const [x, y, z] = [normal.getX(i) + at.getX(i) * 0.13, normal.getY(i) + at.getY(i) * 0.13, normal.getZ(i)];
      const length = Math.hypot(x, y, z);
      normal.setXYZ(i, x / length, y / length, z / length);
    }
    piece.add(new Mesh(geometry, gold));
  }
  const key = new DirectionalLight('#ffe9c4', 1.6);
  key.position.set(-3, 5, 8);
  scene.add(piece, key);

  return {
    show: () => {
      runtime.request();
      if (!motion) runtime.draw();
    },
    repaint: () => runtime.request(),
    resize: (width, height) => {
      runtime.resize(width, height);
      runtime.draw();
    },
    run: runtime.run,
    turn: (dx) => {
      spin += dx * 0.01;
      speed = dx * 0.35;
      runtime.request();
    },
    aim: () => undefined,
    spell: () => undefined,
    cheer: () => {
      speed = 6;
      runtime.request();
    },
    dispose: () => {
      for (const part of piece.children) (part as Mesh).geometry.dispose();
      gold.dispose();
      light.dispose();
      runtime.dispose();
    },
  };
};
