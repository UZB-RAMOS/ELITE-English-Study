import { type BufferGeometry, Group, HemisphereLight, Mesh, type MeshStandardMaterial, Vector3 } from 'three';
import { letterGeometry, lettersOf, Model, radians, release } from './kit';
import { openPages, turningPage } from './lessons';
import { openPose } from './pose';
import { openRuntime, type Canvas, type SceneOptions, type Stage } from './runtime';
import { openFloor, openPaints, studioLight } from './studio';

interface Flyer {
  mesh: Mesh;
  home: Vector3;
  /** Where on the pages the letter comes from and where it leaves to. */
  start: Vector3;
  end: Vector3;
  order: number;
  born: number;
  gone: number;
}
const [WIDE, TALL, WORD_Y] = [5.5, 1.3, 1.42];
const LOOSE = 'AeLoGt';

/** The first thing a visitor sees: letters fly out of an open book and stand together as an English word. `show` calls the next word. */
export const openBook = (canvas: Canvas, options: SceneOptions): Stage => {
  const { motion, words = ['HELLO'] } = options;
  const pose = openPose(motion);
  let [time, shown] = [0, ''];
  const [holder, shelf, air] = [new Group(), new Group(), new Group()];
  const flyers = new Set<Flyer>();
  const shapes = new Map<string, BufferGeometry | null>();

  const runtime = openRuntime(canvas, options, {
    fov: 24,
    reach: 3.25,
    wide: 1,
    move: (step, clock) => {
      time += step;
      const { yaw, pitch, hop, busy } = pose.move(step, clock);
      if (motion) turningPage.idle?.(page, clock);
      shelf.position.y = -1.85 + Math.sin(clock * 1.1) * 0.05 * (motion ? 1 : 0);
      for (const flyer of flyers) fly(flyer, clock);
      if (motion)
        for (const [index, mesh] of loose.entries()) {
          // They leave the pages to both sides and are gone before they reach the word.
          const way = (clock * 0.11 + index / loose.length) % 1;
          const side = index % 2 ? 1 : -1;
          mesh.position.set(side * (0.7 + way * 1.7), -1.4 + way * 1.75, -0.35 - (index % 3) * 0.35);
          mesh.rotation.set(Math.sin(clock * 0.8 + index) * 0.35, clock * 0.6 + index * 2, side * way * 0.5);
          mesh.scale.setScalar(Math.max(0.001, Math.sin(way * Math.PI) * 0.8 * Math.min(1, time / 2)));
        }
      holder.rotation.y = yaw * 0.8;
      holder.position.y = hop * 0.6;
      const height = 0.16 + pitch;
      const far = runtime.distance();
      camera.position.set(0, Math.sin(height) * far, Math.cos(height) * far);
      camera.lookAt(0, 0, 0);
      return busy;
    },
  });
  const { renderer, scene, camera } = runtime;
  const paints = openPaints(studioLight(renderer));
  const closeFloor = openFloor(renderer, scene, -2.75);
  const { gold, ivory, accent } = paints.materials;

  const solid = (build: (m: Model) => void) => {
    const model = new Model();
    build(model);
    return model.build(paints.materials);
  };
  const page = solid(turningPage.build);
  if (!motion) turningPage.idle?.(page, 0.75);
  shelf.add(solid(openPages), page);
  shelf.rotation.x = radians(30);
  const shapeOf = (char: string, size: number, depth: number) => {
    const key = `${char}${size.toFixed(2)}`;
    if (!shapes.has(key)) shapes.set(key, letterGeometry(char, size, depth, size * 0.03));
    return shapes.get(key)!;
  };
  const meshOf = (geometry: BufferGeometry, material: MeshStandardMaterial) => {
    const mesh = new Mesh(geometry, material);
    mesh.castShadow = true;
    return mesh;
  };
  const loose = [...LOOSE].flatMap((char, index) => {
    const geometry = shapeOf(char, 0.46, 0.11);
    return geometry ? [meshOf(geometry, [ivory, gold, accent][index % 3]!)] : [];
  });
  // Without motion nothing hangs in the air beside the word.
  if (motion) air.add(...loose);
  holder.add(shelf, air);
  scene.add(new HemisphereLight('#fff6e4', '#6b4a2a', 0.6), holder);
  paints.repaint(options.paint, true);

  const fly = (flyer: Flyer, clock: number) => {
    const { mesh, home, start, end, order } = flyer;
    const here = motion ? Math.min(1, Math.max(0, (time - flyer.born - order * 0.09) / 1.15)) : 1;
    const eased = 1 - (1 - here) ** 3;
    const away = flyer.gone ? Math.max(0, (time - flyer.gone - order * 0.035) / 0.7) : 0;
    if (away >= 1) {
      air.remove(mesh);
      flyers.delete(flyer);
      return;
    }
    mesh.position.lerpVectors(start, home, eased);
    // A small arc towards the reader; the letters keep their order and never cross.
    mesh.position.z += Math.sin(eased * Math.PI) * 0.9;
    if (motion) mesh.position.y += Math.sin(clock * 1.7 + order * 0.8) * 0.05 * eased;
    if (away) mesh.position.lerp(end, away * away);
    mesh.rotation.set((1 - eased) * -1.4 - away * 0.9, (1 - eased) * 2.6, 0);
    mesh.scale.setScalar(Math.max(0.001, Math.min(1, eased * 1.4) * (1 - away * away)));
  };
  /** Writes a word above the book. Signs that the font does not have are left out. */
  const write = (text: string) => {
    const word = text.toUpperCase().replace(/[ʻʼ'‘`]/g, '’');
    if (word === shown) return;
    const first = !shown;
    shown = word;
    for (const flyer of flyers) flyer.gone ||= time;
    if (!motion) {
      for (const { mesh } of flyers) air.remove(mesh);
      flyers.clear();
    }
    const plain = lettersOf(word, 1);
    const size = Math.min(TALL, WIDE / plain.reduce((sum, { width }) => sum + width, 0));
    for (const [order, { char, x }] of lettersOf(word, size).entries()) {
      const geometry = shapeOf(char, size, 0.3);
      if (!geometry) continue;
      const mesh = meshOf(geometry, order % 2 ? ivory : gold);
      mesh.scale.setScalar(0.001);
      air.add(mesh);
      flyers.add({
        mesh,
        home: new Vector3(x, WORD_Y, 0.5),
        start: new Vector3(x * 0.55, -1.7, 0.4),
        end: new Vector3(x, WORD_Y + 1.3, -0.6),
        order,
        // The first word already stands above the book, as in the picture.
        born: first ? time - 9 : time + 0.45,
        gone: 0,
      });
    }
  };
  const after = () => {
    runtime.request();
    if (shown && !motion) runtime.draw();
  };
  return {
    show: (index) => {
      write(words[index % words.length]!);
      after();
    },
    spell: (word) => {
      write(word);
      after();
    },
    repaint: (paint) => {
      paints.repaint(paint, true);
      after();
    },
    resize: (width, height) => {
      runtime.resize(width, height);
      if (shown) runtime.draw();
    },
    run: runtime.run,
    turn: (dx, dy) => {
      pose.turn(dx, dy);
      after();
    },
    aim: pose.aim,
    cheer: pose.cheer,
    dispose: () => {
      release(shelf);
      for (const geometry of shapes.values()) geometry?.dispose();
      closeFloor();
      paints.dispose();
      runtime.dispose();
    },
  };
};
