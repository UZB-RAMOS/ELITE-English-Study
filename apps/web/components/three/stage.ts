import { Group, HemisphereLight, Vector3 } from 'three';
import { Model, radians, release } from './kit';
import { LESSON_MODELS } from './lessons';
import { openPose, settle } from './pose';
import { openRuntime, type Canvas, type SceneOptions, type Stage } from './runtime';
import { openFloor, openPaints, studioLight } from './studio';

interface Actor {
  root: Group;
  parts: { outer: Group; inner: Group; home: Vector3; from: Vector3; turn: Vector3; idle?: (group: Group, time: number) => void }[];
}
const FLOOR = -2.95;
/** A moment at which every model looks finished. Pictures and readers without motion see this one. */
const STILL = 5.9;

/** The ten things of a lesson. `show` lets one model fly apart and the next one come together from all sides. */
export const openLesson = (canvas: Canvas, options: SceneOptions): Stage => {
  const { motion } = options;
  const pose = openPose(motion);
  let [shown, wanted, age, leaving] = [-1, -1, 0, 0];
  const holder = new Group();
  const cache = new Map<number, Actor>();

  const runtime = openRuntime(canvas, options, {
    fov: 24,
    reach: 3.2,
    move: (step, clock) => {
      paints.glide(motion ? step : 1);
      if (shown !== wanted) {
        leaving = shown < 0 ? 1 : leaving + step / 0.32;
        if (leaving >= 1) place(shown < 0, (shown = wanted));
      }
      age += step;
      const { yaw, pitch, hop, busy } = pose.move(step, clock);
      const actor = cache.get(shown);
      for (const [index, part] of (actor?.parts ?? []).entries()) {
        const here = motion ? settle((age - index * 0.07) / 0.95) : 1;
        const away = leaving * leaving;
        part.outer.position.copy(part.home).addScaledVector(part.from, 1 - here + away * 0.9);
        part.outer.scale.setScalar(Math.max(0.001, Math.min(1.1, here) * (1 - away)));
        const roll = (1 - here) * (index % 2 ? -2.4 : 2.4);
        part.outer.rotation.set(part.turn.x + roll * 0.5, part.turn.y + roll, part.turn.z);
        part.idle?.(part.inner, motion ? Math.max(0, age - 0.9) + 2 : STILL);
      }
      holder.rotation.y = yaw;
      holder.position.y = hop;
      const height = 0.2 + pitch;
      const far = runtime.distance();
      camera.position.set(0, Math.sin(height) * far, Math.cos(height) * far);
      camera.lookAt(0, 0, 0);
      return busy || shown !== wanted;
    },
  });
  const { renderer, scene, camera } = runtime;
  const paints = openPaints(studioLight(renderer));
  const closeFloor = openFloor(renderer, scene, FLOOR);
  scene.add(new HemisphereLight('#fff6e4', '#8a6a48', 0.7), holder);

  const actorOf = (index: number): Actor => {
    const root = new Group();
    const parts = LESSON_MODELS[index]!.map(({ build, at = [0, 0, 0], turn = [0, 0, 0], idle }) => {
      const model = new Model();
      build(model);
      const [outer, inner] = [new Group(), model.build(paints.materials)];
      outer.add(inner);
      root.add(outer);
      const home = new Vector3(...at);
      const from = new Vector3(at[0] * 1.6, 2.4 + at[1] * 0.8, 1.6 + at[2]);
      return { outer, inner, home, from, turn: new Vector3(...(turn.map(radians) as [number, number, number])), ...(idle && { idle }) };
    });
    return { root, parts };
  };
  /** The first model stands there at once, because it takes over from its picture. */
  const place = (first: boolean, index: number) => {
    if (!cache.has(index)) cache.set(index, actorOf(index));
    holder.clear();
    holder.add(cache.get(index)!.root);
    [age, leaving] = [first ? STILL - 1.1 : 0, 0];
  };
  paints.repaint(options.paint, true);

  /** Without motion there is no loop, so every change asks for its own picture. */
  const after = () => {
    runtime.request();
    if (shown >= 0 && !motion) runtime.draw();
  };
  return {
    show: (index) => {
      wanted = Math.min(LESSON_MODELS.length - 1, Math.max(0, index));
      if (!motion) place(true, (shown = wanted));
      after();
    },
    repaint: (paint) => {
      paints.repaint(paint, !motion);
      after();
    },
    resize: (width, height) => {
      runtime.resize(width, height);
      if (shown >= 0) runtime.draw();
    },
    run: runtime.run,
    turn: (dx, dy) => {
      pose.turn(dx, dy);
      after();
    },
    aim: pose.aim,
    spell: () => undefined,
    cheer: pose.cheer,
    dispose: () => {
      for (const { root } of cache.values()) release(root);
      closeFloor();
      paints.dispose();
      runtime.dispose();
    },
  };
};
