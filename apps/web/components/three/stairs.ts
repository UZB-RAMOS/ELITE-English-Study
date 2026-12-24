import { Group, HemisphereLight, Vector3 } from 'three';
import { type Ink, Model, release } from './kit';
import { LESSON_MODELS } from './lessons';
import { openPose } from './pose';
import { openRuntime, type Canvas, type SceneOptions, type Stage } from './runtime';
import { openFloor, openPaints, studioLight } from './studio';

/** What is printed on the backs of the books, from the bottom of the stairs to the top. */
const LABELS = ['Pre-A1', 'A1', 'A2', 'B1', 'B2', 'C1'];
const [STEP_X, STEP_Y, GROUND] = [1.04, 0.6, -2.35];
const COVERS: Ink[] = ['dark', 'ivory', 'gold', 'accent', 'shade'];
const xOf = (step: number) => (step - (LABELS.length - 1) / 2) * STEP_X;
const topOf = (step: number) => GROUND + (step + 1) * STEP_Y;

const book = (m: Model, x: number, y: number, cover: Ink, turn: number, label?: string) => {
  const spin = [0, turn, 0] as const;
  m.box([0.98, 0.08, 2.1], [x, y + 0.04, 0], cover, { round: 0.03, turn: spin }).box([0.98, 0.08, 2.1], [x, y + STEP_Y - 0.06, 0], cover, {
    round: 0.03,
    turn: spin,
  });
  m.box([0.9, STEP_Y - 0.16, 1.94], [x, y + STEP_Y / 2 - 0.01, -0.05], 'ivory', { round: 0.02, turn: spin });
  m.box([0.98, STEP_Y - 0.02, 0.1], [x, y + STEP_Y / 2 - 0.01, 1.02], cover, { round: 0.04, turn: spin });
  if (label)
    m.word(
      label,
      label.length > 2 ? 0.17 : 0.3,
      0.04,
      [x, y + STEP_Y / 2 - 0.01, 1.09],
      cover === 'ivory' || cover === 'gold' || cover === 'shade' ? 'dark' : 'ivory',
      { bevel: 0.006 },
    );
};

/** The levels of English as stairs of books. The graduation cap jumps to the step that `show` names. */
export const openStairs = (canvas: Canvas, options: SceneOptions): Stage => {
  const { motion } = options;
  const pose = openPose(motion);
  let [step, flight, shown] = [0, 1, false];
  const [holder, cap] = [new Group(), new Group()];
  const [from, to] = [new Vector3(xOf(0), topOf(0), 0.1), new Vector3(xOf(0), topOf(0), 0.1)];

  const runtime = openRuntime(canvas, options, {
    fov: 24,
    reach: 3.75,
    move: (seconds, clock) => {
      paints.glide(motion ? seconds : 1);
      const { yaw, pitch, hop, busy } = pose.move(seconds, clock);
      flight = Math.min(1, flight + seconds / 0.7);
      cap.position.lerpVectors(from, to, flight);
      cap.position.y += Math.sin(flight * Math.PI) * 1.1 + (motion && flight === 1 ? Math.abs(Math.sin(clock * 2.2)) * 0.07 : 0) + hop;
      cap.rotation.y = flight * Math.PI * 2 + 0.3;
      cap.rotation.z = Math.sin(flight * Math.PI) * -0.4;
      holder.rotation.y = yaw * 0.6 - 0.2;
      const height = 0.24 + pitch;
      const far = runtime.distance();
      camera.position.set(0, Math.sin(height) * far, Math.cos(height) * far);
      camera.lookAt(0, -0.45, 0);
      return busy || flight < 1;
    },
  });
  const { renderer, scene, camera } = runtime;
  const paints = openPaints(studioLight(renderer));
  const closeFloor = openFloor(renderer, scene, GROUND);
  const stacks = LABELS.map((label, index) => {
    const model = new Model();
    for (let level = 0; level <= index; level += 1) {
      const top = level === index;
      book(
        model,
        xOf(index),
        GROUND + level * STEP_Y,
        COVERS[(index * 2 + level * 3) % COVERS.length]!,
        top ? 0 : ((index * 7 + level * 5) % 5) - 2,
        top ? label : undefined,
      );
    }
    return model.build(paints.materials);
  });
  const parts = LESSON_MODELS.at(-1)!
    .slice(0, 1)
    .map(({ build }) => {
      const model = new Model();
      build(model);
      return model.build(paints.materials);
    });
  cap.scale.setScalar(0.4);
  for (const part of parts) {
    part.position.y = 0.9;
    cap.add(part);
  }
  holder.add(...stacks, cap);
  scene.add(new HemisphereLight('#fff6e4', '#8a6a48', 0.7), holder);
  paints.repaint(options.paint, true);

  const after = () => {
    runtime.request();
    if (shown && !motion) runtime.draw();
  };
  return {
    show: (index) => {
      const next = Math.min(LABELS.length - 1, Math.max(0, index));
      from.copy(to);
      to.set(xOf(next), topOf(next), 0.1);
      // At first the cap already stands where its picture shows it.
      flight = next === step || !motion || !shown ? 1 : 0;
      step = next;
      shown = true;
      after();
    },
    repaint: (paint) => {
      paints.repaint(paint, !motion);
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
    spell: () => undefined,
    cheer: pose.cheer,
    dispose: () => {
      for (const group of [...stacks, ...parts]) release(group);
      closeFloor();
      paints.dispose();
      runtime.dispose();
    },
  };
};
